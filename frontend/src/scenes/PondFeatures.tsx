import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { Matrix4 } from 'three'
import type { Group, InstancedMesh } from 'three'
import { BOX, CYLINDER, SPHERE, bake } from './bakedParts'
import type { Part } from './bakedParts'
import { POND_FOUNTAIN, POND_WHEEL } from './plazaGardenLayout'
import { POND_WATER_Y } from './PondWater'

const unit = (index: number, salt: number) => {
  const value = Math.sin(index * 53.1 + salt * 181.9) * 43758.5453
  return value - Math.floor(value)
}

/* ------------------------------ 돌 분수 ------------------------------ */

const DROPLETS = 44

/** 물속에 선 작은 돌 섬과 대나무 물받이: 가는 물줄기가 솟았다가 포물선으로 떨어진다. */
function fountainParts(): Part[] {
  const stone = ['#8c8884', '#7f7b78', '#99948e']
  const parts: Part[] = []
  for (let k = 0; k < 6; k += 1) {
    const angle = (k / 6) * Math.PI * 2 + 0.3
    parts.push({
      geometry: SPHERE,
      color: stone[k % 3],
      position: [Math.cos(angle) * 0.62, 0.14, Math.sin(angle) * 0.62],
      scale: [0.4 + unit(k, 1) * 0.15, 0.26, 0.36 + unit(k, 2) * 0.12],
    })
  }
  // 돌 받침과 얕은 돌 수반.
  parts.push({ geometry: CYLINDER, color: '#9a958d', position: [0, 0.42, 0], scale: [0.36, 0.62, 0.36] })
  parts.push({ geometry: CYLINDER, color: '#a8a39a', position: [0, 0.78, 0], scale: [0.55, 0.14, 0.55] })
  parts.push({ geometry: CYLINDER, color: '#4f7d86', position: [0, 0.86, 0], scale: [0.45, 0.02, 0.45] })
  // 수반 위로 솟은 대나무 물받이(카케이): 비스듬히 기운 마디 있는 대.
  parts.push({ geometry: CYLINDER, color: '#6d8a45', position: [0.32, 1.12, 0], scale: [0.045, 0.85, 0.045], rotation: [0, 0, -0.95] })
  parts.push({ geometry: CYLINDER, color: '#b3ba78', position: [0.05, 0.9, 0], scale: [0.058, 0.05, 0.058], rotation: [0, 0, -0.95] })
  parts.push({ geometry: CYLINDER, color: '#b3ba78', position: [0.55, 1.34, 0], scale: [0.058, 0.05, 0.058], rotation: [0, 0, -0.95] })
  return parts
}

function PondFountain() {
  const geometry = useMemo(() => bake(fountainParts()), [])
  const jets = useRef<InstancedMesh>(null)
  const matrix = useMemo(() => new Matrix4(), [])
  useFrame(({ clock }) => {
    const mesh = jets.current
    if (!mesh) return
    const t = clock.elapsedTime
    for (let k = 0; k < DROPLETS; k += 1) {
      // 앞 절반은 중앙 분수(높이 솟음), 나머지는 물받이 끝에서 떨어지는 가는 물줄기.
      const central = k < DROPLETS * 0.55
      const phase = (t * (central ? 0.85 : 1.3) + k / DROPLETS) % 1
      let x: number
      let y: number
      let z: number
      if (central) {
        const angle = k * 2.4
        const reach = 0.25 + unit(k, 3) * 0.55
        x = Math.cos(angle) * reach * phase
        z = Math.sin(angle) * reach * phase
        y = 0.9 + 1.35 * 4 * phase * (1 - phase)
      } else {
        // 물받이 끝(수반 가장자리 바깥)에서 포물선으로 물 위에 떨어진다.
        x = 0.62 + 0.45 * phase
        z = (unit(k, 4) - 0.5) * 0.06
        y = 1.52 - 1.52 * phase * phase + 0.05
      }
      const size = 0.7 + unit(k, 5) * 0.5
      matrix.makeScale(size, size, size).setPosition(
        POND_FOUNTAIN[0] + x,
        POND_WATER_Y + y - (central ? 0.1 : 0.35),
        POND_FOUNTAIN[1] + z,
      )
      mesh.setMatrixAt(k, matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })
  return (
    <group>
      <mesh
        geometry={geometry}
        position={[POND_FOUNTAIN[0], POND_WATER_Y - 0.04, POND_FOUNTAIN[1]]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial vertexColors roughness={0.95} />
      </mesh>
      <instancedMesh
        ref={jets}
        args={[undefined, undefined, DROPLETS]}
        frustumCulled={false}
      >
        <sphereGeometry args={[0.035, 6, 5]} />
        <meshStandardMaterial
          color="#e6f4f7"
          emissive="#b9dfe8"
          emissiveIntensity={0.25}
          transparent
          opacity={0.85}
          roughness={0.2}
        />
      </instancedMesh>
    </group>
  )
}

/* ------------------------------ 물레방아 ------------------------------ */

/** 대나무(높이 8.5~11.5m)의 절반쯤 되는 큰 물레방아: 바퀴 지름 약 5m. */
const WHEEL_SCALE = 2
const WHEEL_RADIUS = 1.25
const WHEEL_HEIGHT = 1.05
const PADDLES = 12
const WOOD = '#8a6a47'
const DARK_WOOD = '#6b4f33'

/** 바퀴: 양쪽 테두리 고리, 여덟 살, 물받이 널빤지 열둘. 축은 z 방향(광장 쪽에서 정면으로 보인다). */
function wheelParts(): Part[] {
  const parts: Part[] = []
  const segments = 24
  for (const side of [-0.22, 0.22]) {
    for (let k = 0; k < segments; k += 1) {
      const angle = (k / segments) * Math.PI * 2
      const length = (2 * Math.PI * WHEEL_RADIUS) / segments + 0.02
      parts.push({
        geometry: BOX,
        color: DARK_WOOD,
        position: [Math.cos(angle) * WHEEL_RADIUS, Math.sin(angle) * WHEEL_RADIUS, side],
        scale: [length, 0.1, 0.06],
        rotation: [0, 0, angle + Math.PI / 2],
      })
    }
    for (let k = 0; k < 8; k += 1) {
      const angle = (k / 8) * Math.PI * 2
      parts.push({
        geometry: BOX,
        color: WOOD,
        position: [Math.cos(angle) * WHEEL_RADIUS * 0.5, Math.sin(angle) * WHEEL_RADIUS * 0.5, side],
        scale: [WHEEL_RADIUS, 0.09, 0.06],
        rotation: [0, 0, angle],
      })
    }
  }
  for (let k = 0; k < PADDLES; k += 1) {
    const angle = (k / PADDLES) * Math.PI * 2
    parts.push({
      geometry: BOX,
      color: WOOD,
      position: [Math.cos(angle) * (WHEEL_RADIUS - 0.04), Math.sin(angle) * (WHEEL_RADIUS - 0.04), 0],
      scale: [0.34, 0.07, 0.52],
      rotation: [0, 0, angle + Math.PI / 2 + 0.25],
    })
  }
  parts.push({ geometry: CYLINDER, color: DARK_WOOD, position: [0, 0, 0], scale: [0.16, 0.7, 0.16], rotation: [Math.PI / 2, 0, 0] })
  return parts
}

/** 받침 기둥, 물을 대는 대나무 홈통과 받침대. */
function frameParts(): Part[] {
  const parts: Part[] = []
  for (const z of [-0.5, 0.5]) {
    parts.push({ geometry: BOX, color: '#9a958d', position: [0, 0.18, z], scale: [0.55, 0.36, 0.3] })
    parts.push({ geometry: BOX, color: DARK_WOOD, position: [0, WHEEL_HEIGHT / 2 + 0.2, z], scale: [0.2, WHEEL_HEIGHT - 0.1, 0.18] })
  }
  // 바퀴 위로 이어지는 홈통(남쪽 대숲 쪽에서 비스듬히 내려온다).
  parts.push({ geometry: BOX, color: '#7f9a52', position: [0, 2.62, 1.6], scale: [0.34, 0.1, 3.1], rotation: [0.1, 0, 0] })
  parts.push({ geometry: BOX, color: '#6d8a45', position: [0.19, 2.7, 1.6], scale: [0.05, 0.16, 3.1], rotation: [0.1, 0, 0] })
  parts.push({ geometry: BOX, color: '#6d8a45', position: [-0.19, 2.7, 1.6], scale: [0.05, 0.16, 3.1], rotation: [0.1, 0, 0] })
  parts.push({ geometry: BOX, color: '#a6c8d2', position: [0, 2.68, 1.6], scale: [0.26, 0.03, 3.0], rotation: [0.1, 0, 0] })
  for (const z of [1.5, 2.9]) {
    parts.push({ geometry: BOX, color: DARK_WOOD, position: [0.3, 1.3, z], scale: [0.12, 2.6, 0.12] })
    parts.push({ geometry: BOX, color: DARK_WOOD, position: [-0.3, 1.3, z], scale: [0.12, 2.6, 0.12] })
  }
  return parts
}

const STREAM = 14

function Waterwheel() {
  const wheel = useRef<Group>(null)
  const stream = useRef<InstancedMesh>(null)
  const wheelGeometry = useMemo(() => bake(wheelParts()), [])
  const frameGeometry = useMemo(() => bake(frameParts()), [])
  const matrix = useMemo(() => new Matrix4(), [])
  useFrame(({ clock }, delta) => {
    if (wheel.current) wheel.current.rotation.z -= delta * 0.42
    const drops = stream.current
    if (!drops) return
    const t = clock.elapsedTime
    for (let k = 0; k < STREAM; k += 1) {
      const phase = (t * 1.6 + k / STREAM) % 1
      // 홈통 끝에서 바퀴 위쪽 널빤지로 떨어지는 물줄기.
      const y = (2.62 - phase * 1.45) * WHEEL_SCALE
      const size = 0.7 + unit(k, 6) * 0.4
      matrix.makeScale(size, size * 1.8, size).setPosition(
        POND_WHEEL[0] + (unit(k, 7) - 0.5) * 0.22 * WHEEL_SCALE,
        y,
        POND_WHEEL[1] + (unit(k, 8) - 0.5) * 0.3 * WHEEL_SCALE,
      )
      drops.setMatrixAt(k, matrix)
    }
    drops.instanceMatrix.needsUpdate = true
  })
  return (
    <group>
      <group
        position={[POND_WHEEL[0], 0, POND_WHEEL[1]]}
        scale={WHEEL_SCALE}
      >
        <mesh geometry={frameGeometry} castShadow receiveShadow position={[0, 0.05, 0]}>
          <meshStandardMaterial vertexColors roughness={0.9} />
        </mesh>
        <group ref={wheel} position={[0, WHEEL_HEIGHT, 0]}>
          <mesh geometry={wheelGeometry} castShadow receiveShadow>
            <meshStandardMaterial vertexColors roughness={0.9} />
          </mesh>
        </group>
      </group>
      <instancedMesh ref={stream} args={[undefined, undefined, STREAM]} frustumCulled={false}>
        <sphereGeometry args={[0.03, 6, 5]} />
        <meshStandardMaterial color="#e6f4f7" transparent opacity={0.85} roughness={0.2} />
      </instancedMesh>
    </group>
  )
}

export function PondFeatures() {
  return (
    <group name="pond-features">
      <PondFountain />
      <Waterwheel />
    </group>
  )
}
