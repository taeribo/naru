import { useMemo } from 'react'
import { Matrix4, Quaternion, Vector3 } from 'three'
import type { InstancedMesh } from 'three'
import { EntrySteps, Pool } from './OnsenBath'
import { GardenPines } from './GardenPines'
import type { PinePlacement } from './GardenPines'
import { PooledLight } from './lightPool'
import { ROCK_BATH, ROCK_BATH_ENTRY } from './rockBathLayout'
import { SteamPlume } from './SteamPlume'
import { snowMaterial } from './snow'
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
    const add = (x: number, z: number, size: number, flat: number) => {
      const yaw = rand() * 6
      rocks.push({
        position: [x, size * 0.3, z],
        scale: [size * 1.15, size * flat, size],
        yaw,
      })
      caps.push({
        position: [x, size * (0.3 + flat * 0.72), z],
        scale: [size * 1.02, size * flat * 0.4, size * 0.88],
        yaw,
      })
    }
    // 바깥 둘레: 크기가 들쭉날쭉한 바위 무리.
    const count = 26
    for (let k = 0; k < count; k += 1) {
      const angle = (k / count) * Math.PI * 2 + rand() * 0.2
      const reach = 1.35 + rand() * 0.9
      const x = Math.cos(angle) * (a + CURB + reach)
      const z = Math.sin(angle) * (b + CURB + reach)
      if (x < 0 && Math.abs(z) < 2.6) continue
      add(x, z, 0.8 + rand() * 1.25, 0.55 + rand() * 0.3)
    }
    // 물가에 걸친 바위와 물속에 솟은 바위.
    for (let k = 0; k < 9; k += 1) {
      const angle = (k / 9) * Math.PI * 2 + 0.3 + rand() * 0.3
      const inset = k % 3 === 0 ? 0.55 : -0.05
      const x = Math.cos(angle) * (a * 0.88 + inset * 0.2 - 0.1 + (inset < 0 ? CURB : 0))
      const z = Math.sin(angle) * (b * 0.88 + inset * 0.2 - 0.1 + (inset < 0 ? CURB : 0))
      if (x < 0 && Math.abs(z) < 2.6) continue
      add(x, z, 0.5 + rand() * 0.5, 0.7)
    }
    // 관목.
    for (let k = 0; k < 16; k += 1) {
      const angle = rand() * Math.PI * 2
      const reach = 3.2 + rand() * 2.2
      const x = Math.cos(angle) * (a + CURB + reach)
      const z = Math.sin(angle) * (b + CURB + reach)
      if (x < 0 && Math.abs(z) < 3) continue
      const size = 0.55 + rand() * 0.45
      shrubs.push({
        position: [x, size * 0.45, z],
        scale: [size * 1.2, size * 0.85, size * 1.1],
        yaw: rand() * 6,
      })
      shrubCaps.push({
        position: [x, size * 0.45 + size * 0.62, z],
        scale: [size * 0.95, size * 0.22, size * 0.85],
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
        <sphereGeometry args={[1, 10, 6]} />
        <primitive object={snowMaterial} attach="material" />
      </Batch>
      <Batch items={shrubs}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial color="#2f5a3a" roughness={1} />
      </Batch>
      <Batch items={shrubCaps} shadow={false}>
        <sphereGeometry args={[1, 8, 5]} />
        <primitive object={snowMaterial} attach="material" />
      </Batch>
    </>
  )
}

/** 물 위에 선 나무 기둥 정자: 굵은 기둥 넷, 들보, 눈 덮인 사각 지붕. */
function Gazebo() {
  const post = 1.35
  return (
    <group position={[3.2, 0, 0]}>
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh
            key={`${sx}${sz}`}
            position={[sx * post, 1.55, sz * post]}
            castShadow
          >
            <cylinderGeometry args={[0.13, 0.16, 3.1, 8]} />
            <meshStandardMaterial color="#5a4030" roughness={0.95} />
          </mesh>
        )),
      )}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[0, 2.95, s * post]} castShadow>
            <boxGeometry args={[post * 2 + 0.7, 0.18, 0.2]} />
            <meshStandardMaterial color="#4d3828" roughness={0.95} />
          </mesh>
          <mesh position={[s * post, 2.95, 0]} castShadow>
            <boxGeometry args={[0.2, 0.18, post * 2 + 0.7]} />
            <meshStandardMaterial color="#4d3828" roughness={0.95} />
          </mesh>
        </group>
      ))}
      {/* 지붕과 눈 */}
      <mesh position={[0, 3.55, 0]} rotation-y={Math.PI / 4} castShadow>
        <coneGeometry args={[2.75, 1.1, 4]} />
        <meshStandardMaterial color="#3f332c" roughness={0.9} />
      </mesh>
      <mesh position={[0, 3.66, 0]} rotation-y={Math.PI / 4}>
        <coneGeometry args={[2.62, 1.0, 4]} />
        <primitive object={snowMaterial} attach="material" />
      </mesh>
    </group>
  )
}

/** 탕 둘레 모서리에 서는 소나무(월드 좌표). */
const PINES: PinePlacement[] = [
  [[62.2, ONSEN_HEIGHT, 19.4], 0.95],
  [[78.6, ONSEN_HEIGHT, 19.2], 1.05],
  [[79.4, ONSEN_HEIGHT, 1.6], 0.9],
  [[61.6, ONSEN_HEIGHT, 2.2], 0.85],
  [[62.6, ONSEN_HEIGHT, 11.5], 0.75],
]

export function RockBath() {
  return (
    <>
      <group
        position={[ROCK_BATH.x, ONSEN_HEIGHT, ROCK_BATH.z]}
        rotation-y={ROCK_BATH.yaw}
      >
        <Pool a={a} b={b} entry={ROCK_BATH_ENTRY} />
        <EntrySteps entry={ROCK_BATH_ENTRY} />
        <Boulders />
        <Gazebo />
        <SteamPlume
          position={[0, 1.0, 0]}
          radius={5.2}
          height={3.6}
          count={70}
          size={2.2}
          opacity={0.32}
          seed={21}
        />
        <PooledLight
          position={[3.2, 2.6, 0]}
          color="#ffb766"
          intensity={9}
          distance={9}
        />
      </group>
      <GardenPines placements={PINES} />
    </>
  )
}
