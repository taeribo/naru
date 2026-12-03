import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { Matrix4, Quaternion, Vector3 } from 'three'
import type { Group, InstancedMesh } from 'three'
import { SPHERE, bake } from './bakedParts'
import type { Part } from './bakedParts'
import { EntrySteps, Pool, SOFT_SNOW } from './OnsenBath'
import { GardenPines } from './GardenPines'
import type { PinePlacement } from './GardenPines'
import { PooledLight } from './lightPool'
import { ROCK_BATH, ROCK_BATH_ENTRY } from './rockBathLayout'
import { SteamPlume } from './SteamPlume'
import { useSurface } from './surfaces'
import { ONSEN_HEIGHT } from './terrain'

/**
 * 둘째 탕: 눈 쌓인 자연 바위로 둘러싼 노천탕. 물 위에 선 나무 기둥 정자(캐노피), 큰 바위와 눈,
 * 둘레의 소나무와 관목으로 숲속에 들어앉은 느낌을 낸다. 떠다니는 소품은 두지 않는다.
 */
const { a, b } = ROCK_BATH
const CURB = 0.95

function random(seed: number) {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

interface Item {
  position: [number, number, number]
  scale: [number, number, number]
  yaw: number
}

/** 같은 도형을 여러 번 놓는 인스턴스 묶음. */
function Batch({
  items,
  children,
  shadow = true,
}: {
  items: Item[]
  children: React.ReactNode
  shadow?: boolean
}) {
  return (
    <instancedMesh
      args={[undefined, undefined, items.length]}
      castShadow={shadow}
      receiveShadow
      frustumCulled={false}
      onUpdate={(mesh: InstancedMesh) => {
        const up = new Vector3(0, 1, 0)
        items.forEach(({ position, scale, yaw }, index) => {
          mesh.setMatrixAt(
            index,
            new Matrix4().compose(
              new Vector3(...position),
              new Quaternion().setFromAxisAngle(up, yaw),
              new Vector3(...scale),
            ),
          )
        })
        mesh.instanceMatrix.needsUpdate = true
      }}
    >
      {children}
    </instancedMesh>
  )
}

/** 탕 둘레의 큰 바위(눈 쌓임)와 물속 바위, 가장자리 관목. 돌계단 자리는 비운다. */
function Boulders() {
  const stone = useSurface('stone')
  const { rocks, caps, shrubs, shrubCaps } = useMemo(() => {
    const rand = random(77)
    const rocks: Item[] = []
    const caps: Item[] = []
    const shrubs: Item[] = []
    const shrubCaps: Item[] = []
    // 마당(걷는 구역) 밖으로 삐져나가는 자리는 건너뛴다. 월드 x = 중심 x - 로컬 z, 월드 z = 중심 z + 로컬 x.
    const outside = (x: number, z: number) => {
      const wx = ROCK_BATH.x - z
      const wz = ROCK_BATH.z + x
      return wx < 61.2 || wx > 79.6 || wz > 20.4
    }
    const add = (x: number, z: number, size: number, flat: number) => {
      const yaw = rand() * 6
      rocks.push({
        position: [x, size * 0.3, z],
        scale: [size * 1.15, size * flat, size],
        yaw,
      })
      // 눈은 바위 절반쯤에만 얇게 얹는다.
      if (rand() > 0.5) return
      caps.push({
        position: [x, size * (0.3 + flat * 0.72), z],
        scale: [size * 0.9, size * flat * 0.22, size * 0.72],
        yaw,
      })
    }
    // 바깥 둘레: 크기가 들쭉날쭉한 바위 무리.
    const count = 34
    for (let k = 0; k < count; k += 1) {
      const angle = (k / count) * Math.PI * 2 + rand() * 0.2
      const reach = 0.9 + rand() * 0.8
      const x = Math.cos(angle) * (a + CURB + reach)
      const z = Math.sin(angle) * (b + CURB + reach)
      if ((x < 0 && Math.abs(z) < 2.6) || outside(x, z)) continue
      add(x, z, 0.45 + rand() * 0.6, 0.6 + rand() * 0.3)
    }
    // 물가에 걸친 바위와 물속에 솟은 바위.
    for (let k = 0; k < 9; k += 1) {
      const angle = (k / 9) * Math.PI * 2 + 0.3 + rand() * 0.3
      const inset = k % 3 === 0 ? 0.55 : -0.05
      const x = Math.cos(angle) * (a * 0.88 + inset * 0.2 - 0.1 + (inset < 0 ? CURB : 0))
      const z = Math.sin(angle) * (b * 0.88 + inset * 0.2 - 0.1 + (inset < 0 ? CURB : 0))
      if (x < 0 && Math.abs(z) < 2.6) continue
      add(x, z, 0.35 + rand() * 0.35, 0.7)
    }
    // 관목.
    for (let k = 0; k < 16; k += 1) {
      const angle = rand() * Math.PI * 2
      const reach = 2.4 + rand() * 1.6
      const x = Math.cos(angle) * (a + CURB + reach)
      const z = Math.sin(angle) * (b + CURB + reach)
      if ((x < 0 && Math.abs(z) < 3) || outside(x, z)) continue
      const size = 0.55 + rand() * 0.45
      shrubs.push({
        position: [x, size * 0.45, z],
        scale: [size * 1.2, size * 0.85, size * 1.1],
        yaw: rand() * 6,
      })
      shrubCaps.push({
        position: [x, size * 0.45 + size * 0.62, z],
        scale: [size * 0.8, size * 0.12, size * 0.7],
        yaw: 0,
      })
    }
    return { rocks, caps, shrubs, shrubCaps }
  }, [])
  return (
    <>
      <Batch items={rocks}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial {...stone} color="#7e7a82" roughness={1} />
      </Batch>
      <Batch items={caps} shadow={false}>
        <sphereGeometry args={[1, 14, 8]} />
        <primitive object={SOFT_SNOW} attach="material" />
      </Batch>
      <Batch items={shrubs}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial color="#2f5a3a" roughness={1} />
      </Batch>
      <Batch items={shrubCaps} shadow={false}>
        <sphereGeometry args={[1, 12, 7]} />
        <primitive object={SOFT_SNOW} attach="material" />
      </Batch>
    </>
  )
}

/** 물 위에 선 나무 기둥 정자: 굵은 기둥 넷, 들보, 눈 덮인 사각 지붕. */
function Gazebo() {
  const post = 2.0
  return (
    <group position={[3.8, 0, 0]}>
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh
            key={`${sx}${sz}`}
            position={[sx * post, 2.0, sz * post]}
            castShadow
          >
            <cylinderGeometry args={[0.18, 0.22, 4.0, 8]} />
            <meshStandardMaterial color="#5a4030" roughness={0.95} />
          </mesh>
        )),
      )}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[0, 3.85, s * post]} castShadow>
            <boxGeometry args={[post * 2 + 0.9, 0.24, 0.26]} />
            <meshStandardMaterial color="#4d3828" roughness={0.95} />
          </mesh>
          <mesh position={[s * post, 3.85, 0]} castShadow>
            <boxGeometry args={[0.26, 0.24, post * 2 + 0.9]} />
            <meshStandardMaterial color="#4d3828" roughness={0.95} />
          </mesh>
        </group>
      ))}
      {/* 지붕과 눈 */}
      <mesh position={[0, 4.6, 0]} rotation-y={Math.PI / 4} castShadow>
        <coneGeometry args={[3.9, 1.5, 4]} />
        <meshStandardMaterial color="#3f332c" roughness={0.9} />
      </mesh>
      <mesh position={[0, 4.74, 0]} rotation-y={Math.PI / 4}>
        <coneGeometry args={[3.7, 1.35, 4]} />
        <primitive object={SOFT_SNOW} attach="material" />
      </mesh>
    </group>
  )
}

/* ------------------------------ 원숭이 ------------------------------ */

const FUR = '#a69685'
const FUR_DARK = '#7d6f63'
const FACE = '#d98878'

/** 물에 몸을 담근 일본원숭이의 윗몸(머리가 -z 쪽). 원점은 물 밑 엉덩이 자리. */
function monkeyBody(): Part[] {
  return [
    { geometry: SPHERE, color: FUR, position: [0, 0.3, 0.02], scale: [0.21, 0.28, 0.18] },
    { geometry: SPHERE, color: FUR_DARK, position: [0, 0.5, 0.06], scale: [0.2, 0.12, 0.16] },
    { geometry: SPHERE, color: FUR, position: [0.2, 0.42, -0.05], scale: [0.075, 0.16, 0.075] },
    { geometry: SPHERE, color: FUR, position: [-0.2, 0.42, -0.05], scale: [0.075, 0.16, 0.075] },
  ]
}
function monkeyHead(): Part[] {
  return [
    { geometry: SPHERE, color: FUR, position: [0, 0, 0], scale: [0.13, 0.12, 0.12] },
    { geometry: SPHERE, color: FUR_DARK, position: [0, 0.07, 0.01], scale: [0.12, 0.06, 0.11] },
    { geometry: SPHERE, color: FACE, position: [0, -0.015, -0.085], scale: [0.095, 0.085, 0.06] },
    { geometry: SPHERE, color: '#e9a396', position: [0, -0.045, -0.13], scale: [0.04, 0.03, 0.03] },
    { geometry: SPHERE, color: '#1b1411', position: [0.04, 0.02, -0.13], scale: [0.014, 0.014, 0.014] },
    { geometry: SPHERE, color: '#1b1411', position: [-0.04, 0.02, -0.13], scale: [0.014, 0.014, 0.014] },
    { geometry: SPHERE, color: FACE, position: [0.135, 0, 0.0], scale: [0.03, 0.045, 0.025] },
    { geometry: SPHERE, color: FACE, position: [-0.135, 0, 0.0], scale: [0.03, 0.045, 0.025] },
    // 머리 위에 소복이 앉은 눈.
    { geometry: SPHERE, color: '#eef1f5', position: [0, 0.115, 0.01], scale: [0.075, 0.03, 0.07] },
  ]
}

const MONKEY_SPOTS: { x: number; z: number; yaw: number; phase: number }[] = [
  { x: -3.4, z: 2.4, yaw: 0.9, phase: 0.3 },
  { x: -1.8, z: -2.9, yaw: -2.2, phase: 2.1 },
  { x: 0.4, z: 3.9, yaw: 2.6, phase: 4.2 },
]

function Monkey({ x, z, yaw, phase, body, head }: (typeof MONKEY_SPOTS)[number] & {
  body: ReturnType<typeof bake>
  head: ReturnType<typeof bake>
}) {
  const group = useRef<Group>(null)
  const neck = useRef<Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + phase
    if (group.current) group.current.position.y = 0.82 - 0.32 + Math.sin(t * 0.9) * 0.012
    // 느긋하게 두리번거리고 가끔 고개를 숙인다.
    if (neck.current) {
      neck.current.rotation.y = Math.sin(t * 0.35) * 0.7
      neck.current.rotation.x = Math.max(0, Math.sin(t * 0.21 + 1)) * 0.35
    }
  })
  return (
    <group ref={group} position={[x, 0.5, z]} rotation-y={yaw} scale={1.25}>
      <mesh geometry={body} castShadow>
        <meshStandardMaterial vertexColors roughness={1} />
      </mesh>
      <group ref={neck} position={[0, 0.66, -0.03]}>
        <mesh geometry={head} castShadow>
          <meshStandardMaterial vertexColors roughness={1} />
        </mesh>
      </group>
    </group>
  )
}

/** 따뜻한 물에 몸을 담그고 쉬는 눈 원숭이 세 마리. */
function SnowMonkeys() {
  const geometry = useMemo(() => ({ body: bake(monkeyBody()), head: bake(monkeyHead()) }), [])
  return (
    <>
      {MONKEY_SPOTS.map((spot, index) => (
        <Monkey key={index} {...spot} body={geometry.body} head={geometry.head} />
      ))}
    </>
  )
}

/** 탕 둘레 모서리에 서는 소나무(월드 좌표). */
const PINES: PinePlacement[] = [
  [[62.2, ONSEN_HEIGHT, 19.4], 0.95],
  [[79.6, ONSEN_HEIGHT, 19.4], 1.05],
  [[79.8, ONSEN_HEIGHT, 1.8], 0.9],
  [[61.4, ONSEN_HEIGHT, 2.2], 0.85],
  [[61.3, ONSEN_HEIGHT, 11.5], 0.7],
]

export function RockBath() {
  return (
    <>
      <group
        position={[ROCK_BATH.x, ONSEN_HEIGHT, ROCK_BATH.z]}
        rotation-y={ROCK_BATH.yaw}
      >
        <Pool
          a={a}
          b={b}
          entry={ROCK_BATH_ENTRY}
          waterColor="#19c08c"
          waterGlow="#0b8c68"
          snow={0.25}
        />
        <EntrySteps entry={ROCK_BATH_ENTRY} />
        <Boulders />
        <Gazebo />
        <SnowMonkeys />
        <SteamPlume
          position={[0, 1.0, 0]}
          radius={6.4}
          height={3.6}
          count={70}
          size={2.2}
          opacity={0.32}
          seed={21}
        />
        <PooledLight
          position={[3.8, 3.4, 0]}
          color="#ffb766"

          intensity={9}
          distance={9}
        />
      </group>
      <GardenPines placements={PINES} />
    </>
  )
}
