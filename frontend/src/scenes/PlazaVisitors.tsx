import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, useState } from 'react'
import { BufferGeometry, DoubleSide, Float32BufferAttribute } from 'three'
import type { RefObject } from 'react'
import type { Group } from 'three'
import type { WorldPlayer } from '../services/world'
import {
  AREAS_2F,
  BASE_TOP,
  CASTLE_FLOOR_Y,
  CASTLE_UPPER_Y,
  EXIT_PASSAGE,
  GARDEN,
  INNER_STAIR,
  OUTER_STAIRS,
} from './castleLayout'
import { castleView } from './castleView'
import { hallFloor } from './hallLayout'
import { SledModel } from './Sled'
import { SLED_SEAT_HEIGHT, SLED_SNOW_CLEARANCE } from './sledLayout'
import {
  MAP_BOUNDS,
  ONSEN_HEIGHT,
  ONSEN_TERRACE,
  ONSEN_STAIRS,
  groundHeight,
  isWalkable,
} from './terrain'
import type { Rect } from './terrain'
import {
  BRIDGE,
  ISLAND_NECK,
  ISLAND_TOP,
  ISLAND_YARD,
  bridgeHeight,
} from './waterGardenLayout'
import { VISITOR_SCALE, VisitorModel, lookFor } from './VisitorModel'
import type { OutfitColorId, VisitorEmote, VisitorOutfit } from './VisitorModel'
import type { Snack } from './OnsenTamago'
import type { ShopKind } from './shopStyles'
import { nicknamesFor } from './nickname'
import { useVisitorProfile } from '../features/visitorProfile'
import { usePhotoPose } from '../features/photoState'
import { insideBath, isBathing, onsenGround } from './onsenEntry'
import { useOwnSounds } from './ownSounds'

/** 탕 안에서 이만큼(초) 가만히 있으면 물속에 앉아 몸을 담근다. */
const SOAK_AFTER = 0.8

/** 이름표가 또렷이 보이는 거리와 사라지는 거리. */
const TAG_NEAR = 9
const TAG_FAR = 16
/** 가까이 있을 때 이름표 글자의 불투명도(app.css의 .visitor-tag와 같게). */
const TAG_OPACITY = 0.6

function Visitor({
  player,
  own,
  ownPose,
  emote,
  nickname,
  color,
  outfit,
  snack,
  tray,
  sledding = false,
}: {
  player: WorldPlayer
  own: boolean
  ownPose: RefObject<Group | null>
  emote: VisitorEmote | null
  nickname: string
  /** 입장 화면에서 고른 옷 색(내 캐릭터만). */
  color?: OutfitColorId | null
  /** 입장 화면에서 등불과 함께 뽑은 차림(내 캐릭터만). */
  outfit?: VisitorOutfit | null
  /** 내 캐릭터의 온천 달걀 체험 자리와 자세(내 화면에서만 보인다). */
  snack?: Snack | null
  /** 노점에서 여러 개 담은 음식(내 캐릭터만). 자리에 앉기 전까지 쟁반째 들고 다닌다. */
  tray?: ShopKind[]
  /** 눈밭 썰매를 타는 중. 내 캐릭터는 내 화면의 썰매 상태, 다른 방문자는 서버가 전한 상태. */
  sledding?: boolean
}) {
  const localPose = useRef<Group>(null)
  const group = own ? ownPose : localPose
  const tag = useRef<HTMLSpanElement>(null)
  const initial = useRef<[number, number, number]>([player.x, 0, player.z])
  const look = useMemo(
    () => lookFor(player.id, color, outfit),
    [player.id, color, outfit],
  )
  // 걷기 세기(0~1). 실제로 움직인 거리로 정해 팔다리 흔들림에 쓴다.
  const motion = useRef(0)
  const still = useRef(0)
  const [soaking, setSoaking] = useState(false)
  const photoPose = usePhotoPose()
  // 탕 안(테두리를 넘는 디딤판부터)에서는 목욕 차림으로 갈아입는다.
  const bathing = isBathing(player.x, player.z)
  useOwnSounds(own, group, motion, sledding, !!snack?.arrived)

  useFrame(({ camera }, delta) => {
    if (!group.current) return
    // 1인칭 시점(성 2층)에서는 내 캐릭터가 시야를 가리지 않게 숨긴다.
    group.current.visible = !(own && castleView.firstPerson)
    const blend = 1 - Math.exp(-12 * delta)
    // 정해진 자리에 도착하면 그 높이·방향에 맞춰 서거나 앉는다.
    const seat = snack?.arrived ? snack.spot : null
    if (seat) {
      group.current.position.x += (seat.x - group.current.position.x) * blend
      group.current.position.z += (seat.z - group.current.position.z) * blend
      group.current.position.y += (seat.y - group.current.position.y) * blend
      const turn = seat.yaw - group.current.rotation.y
      group.current.rotation.y +=
        Math.atan2(Math.sin(turn), Math.cos(turn)) * blend
      motion.current = 0
      return
    }
    const dx = player.x - group.current.position.x
    const dz = player.z - group.current.position.z
    // 썰매는 미끄러지듯 따라가고, 방향도 천천히 튼다.
    const follow = sledding ? 1 - Math.exp(-5 * delta) : blend
    if (Math.hypot(dx, dz) > 0.025) {
      const turn = Math.atan2(-dx, -dz) - group.current.rotation.y
      group.current.rotation.y +=
        Math.atan2(Math.sin(turn), Math.cos(turn)) *
        (sledding ? 1 - Math.exp(-4 * delta) : blend)
    }
    if (emote && !sledding && !soaking) {
      // 내 카메라를 향해 표정과 인사 동작을 보여 준다.
      const turn =
        Math.atan2(
          group.current.position.x - camera.position.x,
          group.current.position.z - camera.position.z,
        ) - group.current.rotation.y
      group.current.rotation.y +=
        Math.atan2(Math.sin(turn), Math.cos(turn)) * blend
    }
    group.current.position.x += dx * follow
    group.current.position.z += dz * follow
    const pace = Math.min(1, (Math.hypot(dx, dz) * follow) / delta / 2.2)
    motion.current += (pace - motion.current) * Math.min(1, delta * 10)
    if (motion.current < 0.02) motion.current = 0
    // 계단·온천 돌계단을 오르내릴 때 높이가 툭툭 튀지 않게 부드럽게 따라간다.
    const { x, z } = group.current.position
    group.current.position.y +=
      (Math.max(
        groundHeight(x, z, player.floor),
        onsenGround(x, z),
        hallFloor(x, z),
      ) +
        (sledding ? SLED_SEAT_HEIGHT + SLED_SNOW_CLEARANCE : 0) -
        group.current.position.y) *
      blend
    // 탕 안에서 멈춰 있으면 물속에 앉아 쉬고, 움직이면 일어난다.
    still.current = motion.current === 0 ? still.current + delta : 0
    const soak = still.current > SOAK_AFTER && insideBath(x, z, 0.95)
    if (soak !== soaking) setSoaking(soak)
    // 멀리 있는 사람의 이름표는 흐려지다 사라진다. 내 이름표는 늘 보인다.
    if (tag.current && !own) {
      const distance = camera.position.distanceTo(group.current.position)
      const fade = (TAG_FAR - distance) / (TAG_FAR - TAG_NEAR)
      tag.current.style.opacity = String(
        TAG_OPACITY * Math.max(0, Math.min(1, fade)),
      )
    }
  }, -0.5)

  return (
    <group
      ref={group}
      position={initial.current}
      userData={{ keepOpaque: true }}
    >
      <VisitorModel
        look={look}
        motion={motion}
        emote={emote}
        pose={
          sledding
            ? 'sled'
            : snack?.arrived
              ? snack.pose
              : soaking
                ? 'sit'
                : own && photoPose
                  ? photoPose
                  : 'stand'
        }
        bathing={bathing}
        food={snack?.food ?? null}
        tray={tray?.length && !snack?.arrived ? tray : null}
      />
      {sledding && (
        <group position-y={-SLED_SEAT_HEIGHT}>
          <SledModel />
        </group>
      )}
      <Html position-y={1.72 * VISITOR_SCALE} center zIndexRange={[1, 0]}>
        <span
          ref={tag}
          className={own ? 'visitor-tag visitor-tag--own' : 'visitor-tag'}
        >
          {nickname}
        </span>
      </Html>
      {own &&
        !bathing &&
        !sledding &&
        !(snack?.arrived && snack.spot.y > 0.1) && (
          <mesh
            rotation-x={-Math.PI / 2}
            position-y={0.025}
            scale={VISITOR_SCALE}
          >
            <ringGeometry args={[0.37, 0.43, 22]} />
            <meshBasicMaterial color="#ffe2a2" />
          </mesh>
        )}
    </group>
  )
}

/**
 * 클릭을 받는 보이지 않는 바닥들. 높이가 다른 바닥(온천 테라스, 성 기단·1층, 2층)마다 한 장씩 깔아
 * 위에서 내려다본 클릭이 실제 바닥 위치에 닿게 한다. 가까운 바닥이 먼저 받는다.
 */
const CLICK_LEVELS: { rect: Rect; y: number; upper?: boolean }[] = [
  {
    rect: [MAP_BOUNDS.minX, MAP_BOUNDS.maxX, MAP_BOUNDS.minZ, MAP_BOUNDS.maxZ],
    y: 0.015,
  },
  { rect: ONSEN_TERRACE, y: ONSEN_HEIGHT + 0.015 },
  { rect: ISLAND_NECK, y: ISLAND_TOP + 0.015 },
  { rect: ISLAND_YARD, y: ISLAND_TOP + 0.015 },
  {
    rect: [BASE_TOP.x0, BASE_TOP.x1, BASE_TOP.z0, BASE_TOP.z1],
    y: CASTLE_FLOOR_Y + 0.015,
  },
  { rect: EXIT_PASSAGE, y: CASTLE_FLOOR_Y + 0.015 },
  { rect: GARDEN, y: CASTLE_FLOOR_Y + 0.015 },
  ...AREAS_2F.map((rect) => ({ rect, y: CASTLE_UPPER_Y + 0.025, upper: true })),
]

function clickableRamp(rect: Rect, start: number, end: number, alongX = false) {
  const [x0, x1, z0, z1] = rect
  const geometry = new BufferGeometry()
  geometry.setAttribute(
    'position',
    new Float32BufferAttribute(
      [
        x0,
        start,
        z0,
        x1,
        alongX ? end : start,
        z0,
        x0,
        alongX ? start : end,
        z1,
        x1,
        end,
        z1,
      ],
      3,
    ),
  )
  geometry.setIndex([0, 2, 1, 1, 2, 3])
  return geometry
}

const CLICKABLE_SLOPES = [
  clickableRamp(OUTER_STAIRS.rect, CASTLE_FLOOR_Y + 0.03, 0.19),
  clickableRamp(INNER_STAIR, CASTLE_UPPER_Y + 0.03, CASTLE_FLOOR_Y + 0.03),
  clickableRamp(
    [ONSEN_STAIRS.x0, ONSEN_STAIRS.x1, ONSEN_STAIRS.z0, ONSEN_STAIRS.z1],
    0.23,
    ONSEN_HEIGHT + 0.02,
    true,
  ),
  ...Array.from({ length: 8 }, (_, index) => {
    const segment = (BRIDGE.z0 - BRIDGE.z1) / 8
    const near = BRIDGE.z0 - index * segment
    const far = near - segment
    return clickableRamp(
      [BRIDGE.x - BRIDGE.halfWidth, BRIDGE.x + BRIDGE.halfWidth, far, near],
      bridgeHeight(far) + 0.02,
      bridgeHeight(near) + 0.02,
    )
  }),
]

export function PlazaVisitors({
  players,
  ownId,
  emote,
  ownPose,
  onMove,
  snack,
  tray,
  sledding = false,
}: {
  players: WorldPlayer[]
  ownId: string | null
  emote: VisitorEmote | null
  ownPose: RefObject<Group | null>
  onMove: (x: number, z: number) => void
  snack?: Snack | null
  tray?: ShopKind[]
  sledding?: boolean
}) {
  const profile = useVisitorProfile()
  const nicknames = useMemo(() => {
    const names = nicknamesFor(players.map((player) => player.id))
    if (profile && ownId) names.set(ownId, profile.nickname)
    return names
  }, [players, profile, ownId])
  const ownFloor = players.find((player) => player.id === ownId)?.floor ?? 0
  return (
    <>
      {ownId !== null &&
        CLICK_LEVELS.map(({ rect, y, upper }, index) => {
          if (upper && ownFloor === 0) return null
          const [x0, x1, z0, z1] = rect
          return (
            <mesh
              key={index}
              rotation-x={-Math.PI / 2}
              position={[(x0 + x1) / 2, y, (z0 + z1) / 2]}
              onClick={(event) => {
                if (event.delta > 5) return
                if (!isWalkable(event.point.x, event.point.z, ownFloor)) return
                event.stopPropagation()
                onMove(event.point.x, event.point.z)
              }}
            >
              <planeGeometry args={[x1 - x0, z1 - z0]} />
              <meshBasicMaterial visible={false} />
            </mesh>
          )
        })}
      {ownId !== null &&
        CLICKABLE_SLOPES.map((geometry, index) => (
          <mesh
            key={index}
            geometry={geometry}
            dispose={null}
            onClick={(event) => {
              if (event.delta > 5 || (index !== 1 && ownFloor > 0)) return
              event.stopPropagation()
              onMove(event.point.x, event.point.z)
            }}
          >
            <meshBasicMaterial visible={false} side={DoubleSide} />
          </mesh>
        ))}
      {players.map((player) => (
        <Visitor
          key={player.id}
          player={player}
          own={player.id === ownId}
          emote={player.id === ownId ? emote : null}
          ownPose={ownPose}
          nickname={nicknames.get(player.id) ?? ''}
          color={player.id === ownId ? profile?.color : null}
          outfit={player.id === ownId ? profile?.outfit : null}
          snack={player.id === ownId ? snack : null}
          tray={player.id === ownId ? tray : undefined}
          sledding={player.id === ownId ? sledding : !!player.sled}
        />
      ))}
    </>
  )
}
