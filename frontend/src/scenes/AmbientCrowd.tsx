import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { CatmullRomCurve3, Vector3 } from 'three'
import type { Group } from 'three'
import { LOOP_PATH } from './plazaGardenLayout'
import type { Point } from './plazaGardenLayout'
import { groundHeight } from './terrain'
import { VisitorModel, lookFor } from './VisitorModel'
import { IS_PHONE } from './device'

/**
 * 광장에 분위기를 더하는 가짜 군중(서버와 무관한 장식). 참배로와 곁길을 따라 오가는 사람과
 * 길가에서 마주 서서 이야기하는 사람들이다. 이름표가 없고 누를 수 없으며, 길 폭 안에서만 움직인다.
 * 한 명당 그리기 5번이라 인원은 WALKERS_ON_MAIN·STANDING_PAIRS로 조절한다.
 */
// 휴대폰은 걷는 사람을 절반으로(한 명당 그리기 5번).
const WALKERS = IS_PHONE ? 7 : 14
/** 마주 서는 쌍: 길 따라 잰 거리(m)와 중심선에서 떨어진 거리. 입구 직선은 폭 5.4m, 순환길은 3.25m다. */
const ALL_STANDING_PAIRS = [
  { distance: 6, offset: 1.75 },
  { distance: 13, offset: 1.75 },
  { distance: 70, offset: 0.95 },
  { distance: 170, offset: 0.95 },
]
/** 휴대폰은 서서 이야기하는 짝도 가까운 둘만. */
const STANDING_PAIRS = IS_PHONE
  ? ALL_STANDING_PAIRS.slice(0, 2)
  : ALL_STANDING_PAIRS
const WALK_OFFSET = 0.5

/** 입구 앞 곧은 길(스폰 쪽)에서 시작해 순환 산책길을 한 바퀴 도는 길. */
export const MAIN_ROUTE: Point[] = [[0, 41], ...LOOP_PATH, LOOP_PATH[0]]

export interface Route {
  curve: CatmullRomCurve3
  length: number
}

export function makeRoute(points: Point[]): Route {
  const curve = new CatmullRomCurve3(
    points.map(([x, z]) => new Vector3(x, 0, z)),
    false,
    'centripetal',
  )
  return { curve, length: curve.getLength() }
}

/** 이름 대신 번호로 정하는 같은 차림(새로고침해도 같은 사람들). */
const lookOf = (index: number) => lookFor(`crowd-${index}`)

/** 0~1 사이의 고정된 가짜 난수(번호마다 같은 값). */
export const unit = (index: number, salt: number) => {
  const value = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453
  return value - Math.floor(value)
}

const point = new Vector3()
const tangent = new Vector3()

export interface WalkState {
  distance: number
  direction: 1 | -1
  lateral: number
}

/** 길을 따라 한 걸음 걷는다. 끝에 닿으면 돌아서고, 오가는 방향마다 길의 한쪽을 쓴다. */
export function stepAlongRoute(
  body: Group,
  state: WalkState,
  route: Route,
  speed: number,
  lane: number,
  delta: number,
) {
  state.distance += state.direction * speed * Math.min(delta, 0.1)
  if (state.distance >= route.length) {
    state.distance = route.length
    state.direction = -1
  } else if (state.distance <= 0) {
    state.distance = 0
    state.direction = 1
  }
  const u = state.distance / route.length
  route.curve.getPointAt(u, point)
  route.curve.getTangentAt(u, tangent)
  state.lateral +=
    (lane * state.direction - state.lateral) * (1 - Math.exp(-4 * delta))
  const x = point.x - tangent.z * state.lateral
  const z = point.z + tangent.x * state.lateral
  body.position.set(x, groundHeight(x, z, 0), z)
  const turn =
    Math.atan2(-tangent.x * state.direction, -tangent.z * state.direction) -
    body.rotation.y
  body.rotation.y +=
    Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-6 * delta))
}

function Walker({
  route,
  index,
  lane,
}: {
  route: Route
  index: number
  lane: number
}) {
  const group = useRef<Group>(null)
  const motion = useRef(0)
  const walk = useRef<WalkState>({
    distance: unit(index, 1) * route.length,
    direction: unit(index, 2) < 0.5 ? 1 : -1,
    lateral: 0,
  })
  const speed = 0.95 + unit(index, 3) * 0.55
  const look = useMemo(() => lookOf(index), [index])

  useFrame((_state, delta) => {
    const body = group.current
    if (!body) return
    stepAlongRoute(body, walk.current, route, speed, lane, delta)
    motion.current = 1
  })

  return (
    <group ref={group} userData={{ keepOpaque: true }}>
      <VisitorModel look={look} motion={motion} />
    </group>
  )
}

function Stander({
  route,
  index,
  distance,
  offset,
  side,
}: {
  route: Route
  index: number
  distance: number
  offset: number
  side: 1 | -1
}) {
  const look = useMemo(() => lookOf(index), [index])
  const { position, yaw } = useMemo(() => {
    const u = distance / route.length
    const center = route.curve.getPointAt(u)
    const along = route.curve.getTangentAt(u)
    // 길 중심선의 법선(왼쪽이 +). side 쪽에 서서 길 건너편 사람을 마주 본다.
    const x = center.x - along.z * offset * side
    const z = center.z + along.x * offset * side
    const faceX = along.z * side
    const faceZ = -along.x * side
    return {
      position: [x, groundHeight(x, z, 0), z] as [number, number, number],
      yaw: Math.atan2(-faceX, -faceZ) + (unit(index, 4) - 0.5) * 0.5,
    }
  }, [route, distance, offset, side, index])
  return (
    <group position={position} rotation-y={yaw} userData={{ keepOpaque: true }}>
      <VisitorModel look={look} />
    </group>
  )
}

export function AmbientCrowd() {
  const route = useMemo(() => makeRoute(MAIN_ROUTE), [])
  return (
    <group name="ambient-crowd">
      {Array.from({ length: WALKERS }, (_, index) => (
        <Walker key={index} index={index} route={route} lane={WALK_OFFSET} />
      ))}
      {STANDING_PAIRS.flatMap(({ distance, offset }, pair) =>
        ([1, -1] as const).map((side) => {
          const index = WALKERS + pair * 2 + (side === 1 ? 0 : 1)
          return (
            <Stander
              key={index}
              index={index}
              route={route}
              distance={distance}
              offset={offset}
              side={side}
            />
          )
        }),
      )}
    </group>
  )
}
