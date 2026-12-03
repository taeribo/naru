import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import {
  BoxGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  Matrix4,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three'
import type { BufferGeometry, Group } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { MAIN_ROUTE, makeRoute, stepAlongRoute, unit } from './AmbientCrowd'
import type { Route, WalkState } from './AmbientCrowd'
import { COURT_BENCHES, COURT_BENCH_SCALE } from './plazaGardenLayout'

/**
 * 광장의 작은 동물: 길을 오가는 시바견, 벤치 끝에 앉은 고양이, 하늘을 도는 새와 길가에서 쪼는 참새.
 * 서버와 무관한 장식이다. 한 마리를 꼭짓점 색으로 칠한 한 덩어리로 굽고 다리·날개만 따로 움직인다.
 * 앞(얼굴)은 방문자와 같이 -Z 방향이다.
 */
type Vec3 = [number, number, number]
interface Part {
  geometry: BufferGeometry
  color: string
  position?: Vec3
  scale?: Vec3
  rotation?: Vec3
}

const SPHERE = new SphereGeometry(1, 10, 8)
const CONE = new ConeGeometry(1, 1, 7, 1)
const CYLINDER = new CylinderGeometry(1, 1, 1, 8, 1)
const BOX = new BoxGeometry(1, 1, 1)

function bake(parts: Part[]) {
  const matrix = new Matrix4()
  const quaternion = new Quaternion()
  const euler = new Euler()
  const baked = parts.map(
    ({
      geometry,
      color,
      position = [0, 0, 0],
      scale = [1, 1, 1],
      rotation = [0, 0, 0],
    }) => {
      const copy = geometry.clone()
      matrix.compose(
        new Vector3(...position),
        quaternion.setFromEuler(euler.set(...rotation)),
        new Vector3(...scale),
      )
      copy.applyMatrix4(matrix)
      const tint = new Color(color)
      const colors = new Float32Array(copy.attributes.position.count * 3)
      for (let index = 0; index < colors.length; index += 3) {
        colors[index] = tint.r
        colors[index + 1] = tint.g
        colors[index + 2] = tint.b
      }
      copy.setAttribute('color', new Float32BufferAttribute(colors, 3))
      return copy
    },
  )
  const merged = mergeGeometries(baked)
  baked.forEach((geometry) => geometry.dispose())
  return merged
}

const once = <T,>(make: () => T) => {
  let value: T | undefined
  return () => (value ??= make())
}

/* ------------------------------ 시바견 ------------------------------ */

const FUR = '#d9964b'
const CREAM = '#f4e6cf'
const DARK = '#2a211b'

const dogBody = once(() =>
  bake([
    {
      geometry: SPHERE,
      color: FUR,
      position: [0, 0.37, 0.02],
      scale: [0.17, 0.17, 0.3],
    },
    {
      geometry: SPHERE,
      color: CREAM,
      position: [0, 0.3, -0.16],
      scale: [0.14, 0.12, 0.14],
    },
    {
      geometry: SPHERE,
      color: FUR,
      position: [0, 0.52, -0.33],
      scale: [0.14, 0.13, 0.14],
    },
    {
      geometry: SPHERE,
      color: CREAM,
      position: [0, 0.47, -0.45],
      scale: [0.075, 0.06, 0.09],
    },
    {
      geometry: SPHERE,
      color: CREAM,
      position: [0.09, 0.48, -0.37],
      scale: [0.06, 0.07, 0.07],
    },
    {
      geometry: SPHERE,
      color: CREAM,
      position: [-0.09, 0.48, -0.37],
      scale: [0.06, 0.07, 0.07],
    },
    {
      geometry: SPHERE,
      color: DARK,
      position: [0, 0.49, -0.535],
      scale: [0.026, 0.02, 0.02],
    },
    {
      geometry: SPHERE,
      color: DARK,
      position: [0.06, 0.55, -0.44],
      scale: [0.016, 0.016, 0.016],
    },
    {
      geometry: SPHERE,
      color: DARK,
      position: [-0.06, 0.55, -0.44],
      scale: [0.016, 0.016, 0.016],
    },
    {
      geometry: CONE,
      color: FUR,
      position: [0.085, 0.67, -0.31],
      scale: [0.05, 0.12, 0.05],
      rotation: [0.15, 0, -0.12],
    },
    {
      geometry: CONE,
      color: FUR,
      position: [-0.085, 0.67, -0.31],
      scale: [0.05, 0.12, 0.05],
      rotation: [0.15, 0, 0.12],
    },
    // 위로 말아 올린 꼬리
    {
      geometry: new TorusGeometry(1, 0.38, 6, 12, Math.PI * 1.5),
      color: FUR,
      position: [0, 0.5, 0.34],
      scale: [0.09, 0.09, 0.09],
      rotation: [0, Math.PI / 2, 0.6],
    },
  ]),
)

const dogLeg = once(() =>
  bake([
    {
      geometry: CYLINDER,
      color: FUR,
      position: [0, -0.08, 0],
      scale: [0.032, 0.17, 0.032],
    },
    {
      geometry: CYLINDER,
      color: CREAM,
      position: [0, -0.215, 0],
      scale: [0.034, 0.1, 0.034],
    },
  ]),
)

const DOG_LEGS: Vec3[] = [
  [0.085, 0.3, -0.18],
  [-0.085, 0.3, -0.18],
  [0.085, 0.3, 0.2],
  [-0.085, 0.3, 0.2],
]

/** 캐릭터(2배)와 비율을 맞춰 개·고양이도 키운다. */
const ANIMAL_SCALE = 1.3

function Shiba({ route }: { route: Route }) {
  const group = useRef<Group>(null)
  const legs = useRef<(Group | null)[]>([])
  const body = useRef<Group>(null)
  const phase = useRef(0)
  const walk = useRef<WalkState>({
    distance: route.length * 0.4,
    direction: 1,
    lateral: 0,
  })
  const geometry = useMemo(() => dogBody(), [])
  const leg = useMemo(() => dogLeg(), [])

  useFrame((_state, delta) => {
    const dog = group.current
    if (!dog) return
    stepAlongRoute(dog, walk.current, route, 1.35, 0.85, delta)
    phase.current += delta * 9
    legs.current.forEach((part, index) => {
      if (!part) return
      const diagonal = index === 0 || index === 3 ? 1 : -1
      part.rotation.x = Math.sin(phase.current) * 0.7 * diagonal
    })
    if (body.current)
      body.current.position.y = Math.abs(Math.sin(phase.current)) * 0.012
  })

  return (
    <group ref={group} scale={ANIMAL_SCALE} userData={{ keepOpaque: true }}>
      <group ref={body}>
        <mesh geometry={geometry} castShadow>
          <meshStandardMaterial vertexColors roughness={0.95} />
        </mesh>
        {DOG_LEGS.map((position, index) => (
          <group
            key={index}
            position={position}
            ref={(part) => {
              legs.current[index] = part
            }}
          >
            <mesh geometry={leg}>
              <meshStandardMaterial vertexColors roughness={0.95} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

/* ------------------------------ 고양이 ------------------------------ */

const TABBY = '#8d8780'
const TABBY_DARK = '#5f5a55'

const catBody = once(() =>
  bake([
    {
      geometry: SPHERE,
      color: TABBY,
      position: [0, 0.14, 0.02],
      scale: [0.11, 0.14, 0.14],
    },
    {
      geometry: SPHERE,
      color: CREAM,
      position: [0, 0.13, -0.08],
      scale: [0.07, 0.1, 0.05],
    },
    {
      geometry: SPHERE,
      color: TABBY,
      position: [0, 0.34, -0.06],
      scale: [0.09, 0.08, 0.08],
    },
    {
      geometry: SPHERE,
      color: '#e8b9b0',
      position: [0, 0.325, -0.14],
      scale: [0.012, 0.01, 0.01],
    },
    {
      geometry: SPHERE,
      color: '#9fc77a',
      position: [0.035, 0.35, -0.13],
      scale: [0.014, 0.016, 0.01],
    },
    {
      geometry: SPHERE,
      color: '#9fc77a',
      position: [-0.035, 0.35, -0.13],
      scale: [0.014, 0.016, 0.01],
    },
    {
      geometry: CONE,
      color: TABBY_DARK,
      position: [0.055, 0.42, -0.05],
      scale: [0.04, 0.07, 0.03],
      rotation: [0, 0, -0.15],
    },
    {
      geometry: CONE,
      color: TABBY_DARK,
      position: [-0.055, 0.42, -0.05],
      scale: [0.04, 0.07, 0.03],
      rotation: [0, 0, 0.15],
    },
    {
      geometry: SPHERE,
      color: TABBY_DARK,
      position: [0.07, 0.02, -0.08],
      scale: [0.04, 0.025, 0.06],
    },
    {
      geometry: SPHERE,
      color: TABBY_DARK,
      position: [-0.07, 0.02, -0.08],
      scale: [0.04, 0.025, 0.06],
    },
  ]),
)

const catTail = once(() =>
  bake([
    {
      geometry: CYLINDER,
      color: TABBY_DARK,
      position: [0, 0.14, 0],
      scale: [0.022, 0.28, 0.022],
    },
  ]),
)

function Cat() {
  const tail = useRef<Group>(null)
  const geometry = useMemo(() => catBody(), [])
  const tailGeometry = useMemo(() => catTail(), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (tail.current) tail.current.rotation.z = 0.9 + Math.sin(t * 1.4) * 0.35
  })
  return (
    <group userData={{ keepOpaque: true }}>
      <mesh geometry={geometry} castShadow>
        <meshStandardMaterial vertexColors roughness={0.95} />
      </mesh>
      <group ref={tail} position={[0.07, 0.04, 0.12]} rotation={[0.3, 0, 0.9]}>
        <mesh geometry={tailGeometry}>
          <meshStandardMaterial vertexColors roughness={0.95} />
        </mesh>
      </group>
    </group>
  )
}

/** 벚나무 마당 벤치 한쪽 끝에 앉아 있다. 벤치 앞(+z, 벚나무 쪽)을 보도록 돌린다. */
function BenchCat() {
  const bench = COURT_BENCHES[1]
  const seat = 0.05 + 0.55 * COURT_BENCH_SCALE[1]
  return (
    <group position={[bench.x, 0, bench.z]} rotation-y={bench.yaw}>
      <group
        position={[0.8 * 1.05 * COURT_BENCH_SCALE[0], seat, 0]}
        rotation-y={Math.PI}
        scale={ANIMAL_SCALE}
      >
        <Cat />
      </group>
    </group>
  )
}

/* ------------------------------ 새 ------------------------------ */

const birdBody = once(() =>
  bake([
    {
      geometry: SPHERE,
      color: '#8a6c4d',
      position: [0, 0, 0],
      scale: [0.05, 0.045, 0.085],
    },
    {
      geometry: SPHERE,
      color: '#efe6d6',
      position: [0, -0.02, -0.015],
      scale: [0.04, 0.03, 0.06],
    },
    {
      geometry: SPHERE,
      color: '#7a5d41',
      position: [0, 0.035, -0.07],
      scale: [0.036, 0.034, 0.036],
    },
    {
      geometry: CONE,
      color: '#e0a55a',
      position: [0, 0.03, -0.115],
      scale: [0.012, 0.03, 0.012],
      rotation: [-Math.PI / 2, 0, 0],
    },
    {
      geometry: BOX,
      color: '#6b5238',
      position: [0, 0.005, 0.1],
      scale: [0.04, 0.008, 0.07],
    },
  ]),
)
const birdWing = once(() =>
  bake([
    {
      geometry: BOX,
      color: '#6f553b',
      position: [0.07, 0, 0],
      scale: [0.14, 0.008, 0.07],
    },
  ]),
)

function Bird({
  flying,
  pose,
  index,
}: {
  flying: boolean
  pose: Vec3
  index: number
}) {
  const group = useRef<Group>(null)
  const left = useRef<Group>(null)
  const right = useRef<Group>(null)
  const body = useMemo(() => birdBody(), [])
  const wing = useMemo(() => birdWing(), [])
  const seed = unit(index, 9) * 6.28
  const radius = 11 + unit(index, 10) * 16
  const height = 8 + unit(index, 11) * 6
  const speed = (0.12 + unit(index, 12) * 0.1) * (index % 2 ? 1 : -1)

  useFrame(({ clock }) => {
    const bird = group.current
    if (!bird) return
    const t = clock.elapsedTime
    if (flying) {
      const angle = seed + t * speed
      const x = Math.cos(angle) * radius
      const z = 4 + Math.sin(angle) * radius * 0.75
      bird.position.set(x, height + Math.sin(t * 0.6 + seed) * 1.2, z)
      // 진행 방향(원의 접선)을 본다.
      bird.rotation.y = Math.atan2(
        Math.sin(angle) * Math.sign(speed),
        -Math.cos(angle) * 0.75 * Math.sign(speed),
      )
      const flap = Math.sin(t * 16 + seed) * 0.8
      if (left.current) left.current.rotation.z = flap
      if (right.current) right.current.rotation.z = -flap
    } else {
      // 쪼다가 가끔 폴짝 뛴다.
      const cycle = Math.sin(t * 0.7 + seed * 3)
      const hop = cycle > 0.8 ? Math.abs(Math.sin(t * 9 + seed)) * 0.06 : 0
      bird.position.set(pose[0], pose[1] + hop, pose[2])
      bird.rotation.x = cycle < -0.2 ? 0.45 + Math.sin(t * 6 + seed) * 0.15 : 0
      if (cycle > 0.8) bird.rotation.y = seed + Math.floor(t * 0.5 + seed) * 0.7
    }
  })

  return (
    <group
      ref={group}
      position={flying ? [0, height, 0] : pose}
      scale={flying ? 1.15 : 1}
      userData={{ keepOpaque: true }}
    >
      <mesh geometry={body}>
        <meshStandardMaterial vertexColors roughness={0.9} />
      </mesh>
      {flying && (
        <>
          <group ref={left} position={[0.03, 0.02, -0.01]}>
            <mesh geometry={wing}>
              <meshStandardMaterial vertexColors roughness={0.9} />
            </mesh>
          </group>
          <group ref={right} position={[-0.03, 0.02, -0.01]} scale={[-1, 1, 1]}>
            <mesh geometry={wing}>
              <meshStandardMaterial vertexColors roughness={0.9} />
            </mesh>
          </group>
        </>
      )}
    </group>
  )
}

const FLYING_BIRDS = 5
/** 길 위 위치(0~1)와 길 중심에서 옆으로 떨어진 거리. 길 가장자리 석판에서 쪼는 참새들. */
const GROUND_BIRDS: [number, number][] = [
  [0.26, 2.2],
  [0.28, 2.5],
  [0.52, -2.3],
  [0.54, -2.0],
  [0.74, 2.3],
]

export function Animals() {
  const route = useMemo(() => makeRoute(MAIN_ROUTE), [])
  const ground = useMemo(
    () =>
      GROUND_BIRDS.map(([u, lateral]): Vec3 => {
        const center = route.curve.getPointAt(u)
        const along = route.curve.getTangentAt(u)
        return [
          center.x - along.z * lateral,
          0.05,
          center.z + along.x * lateral,
        ]
      }),
    [route],
  )
  return (
    <group name="animals">
      <Shiba route={route} />
      <BenchCat />
      {Array.from({ length: FLYING_BIRDS }, (_, index) => (
        <Bird key={`fly-${index}`} flying pose={[0, 0, 0]} index={index} />
      ))}
      {ground.map((pose, index) => (
        <Bird
          key={`ground-${index}`}
          flying={false}
          pose={pose}
          index={index + 20}
        />
      ))}
    </group>
  )
}
