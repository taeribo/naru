import { useMemo } from 'react'
import {
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Matrix4,
  Vector3,
} from 'three'
import type { InstancedMesh } from 'three'
import { IS_PHONE } from './device'
import { bake } from './bakedParts'
import type { Part, Vec3 } from './bakedParts'
import { POND_CENTER, POND_HALF } from './plazaGardenLayout'

/**
 * 연못 뒤편을 두르는 대나무 담장: 마디가 있는 곧은 줄기와 끝이 늘어진 댓잎이 빽빽한 무리를
 * 줄지어 세워 담처럼 보이게 한다. 무리 모양은 세 가지를 번갈아 쓰고 인스턴스로 그린다.
 */
const CULM = new CylinderGeometry(1, 1, 1, 5, 1, true)
const LEAF = new ConeGeometry(1, 1, 3, 1)

const CULM_GREENS = ['#4f6d44', '#5d7b4d', '#476640', '#6a8657']
const NODE_GREEN = '#8aa56a'
const LEAF_GREENS = ['#4e7342', '#5f8650', '#6e9559', '#44663b']

/** 줄기마다 기울기와 높이가 조금씩 다른 한 무리(7그루)를 한 덩어리로 굽는다. */
function bambooClump(seed: number) {
  let state = seed * 7919 + 13
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
  const parts: Part[] = []
  for (let culm = 0; culm < 7; culm += 1) {
    const angle = random() * Math.PI * 2
    const spread = 0.15 + random() * 0.5
    const bx = Math.cos(angle) * spread
    const bz = Math.sin(angle) * spread
    const height = 4.6 + random() * 2
    const lean = 0.03 + random() * 0.07
    const tx = Math.cos(random() * 6.28) * lean
    const tz = Math.sin(random() * 6.28) * lean
    const green = CULM_GREENS[culm % CULM_GREENS.length]
    // 곧은 줄기를 세 토막으로 나누고, 이음새마다 마디 고리를 둔다.
    const pieces = 3
    const length = height / pieces
    for (let piece = 0; piece < pieces; piece += 1) {
      const t = (piece + 0.5) * length
      const radius = 0.062 - piece * 0.012
      parts.push({
        geometry: CULM,
        color: green,
        position: [bx + tx * t, t, bz + tz * t] as Vec3,
        scale: [radius, length, radius] as Vec3,
        rotation: [tz, 0, -tx] as Vec3,
      })
      const knot = (piece + 1) * length
      parts.push({
        geometry: CULM,
        color: NODE_GREEN,
        position: [bx + tx * knot, knot, bz + tz * knot] as Vec3,
        scale: [radius * 1.35, 0.07, radius * 1.35] as Vec3,
      })
    }
    // 줄기 위쪽에서 사방으로 늘어지는 댓잎.
    const topX = bx + tx * height
    const topZ = bz + tz * height
    for (let tier = 0; tier < 3; tier += 1) {
      const at = height * (0.62 + tier * 0.17)
      const px = bx + tx * at
      const pz = bz + tz * at
      for (let blade = 0; blade < 5; blade += 1) {
        const phi = random() * Math.PI * 2
        const reach = 0.5 + random() * 0.45
        const drop = 0.3 + random() * 0.25
        const out = Math.sqrt(1 - drop * drop)
        const dirX = Math.cos(phi) * out
        const dirY = -drop
        const dirZ = -Math.sin(phi) * out
        parts.push({
          geometry: LEAF,
          color: LEAF_GREENS[Math.floor(random() * LEAF_GREENS.length)],
          position: [
            px + dirX * reach * 0.5,
            at + dirY * reach * 0.5,
            pz + dirZ * reach * 0.5,
          ] as Vec3,
          scale: [0.07, reach, 0.015] as Vec3,
          rotation: [0, phi, -(Math.PI / 2 + Math.asin(drop))] as Vec3,
        })
      }
    }
    // 꼭대기 잎다발.
    parts.push({
      geometry: LEAF,
      color: LEAF_GREENS[culm % LEAF_GREENS.length],
      position: [topX, height + 0.15, topZ] as Vec3,
      scale: [0.16, 0.5, 0.05] as Vec3,
    })
  }
  return bake(parts)
}

/** 담장이 서는 자리(월드 좌표 x, z). 연못 뒤(북)쪽 두 줄과 서쪽 담 바깥 두 줄. */
function fencePositions() {
  const spots: [number, number][] = []
  const north = POND_CENTER[1] - POND_HALF.z - 2.2
  const west = POND_CENTER[0] - POND_HALF.x - 5
  const rows = IS_PHONE ? [0] : [0, 1]
  rows.forEach((row) => {
    for (let x = west + 4; x <= -7; x += 1.15) {
      spots.push([x + (row ? 0.6 : 0), north - row * 1.1 + ((x * 7) % 0.4)])
    }
    for (let z = north - 1; z <= 46.5; z += 1.5) {
      spots.push([-55.2 - row * 1.5, z + (row ? 0.7 : 0)])
    }
  })
  return spots
}

/** 대나무 담장 앞의 낮은 울타리: 말린 대나무 기둥 사이에 가로대 셋을 걸고 가는 대를 촘촘히 세운다. */
function lowFence() {
  const west = POND_CENTER[0] - POND_HALF.x - 1
  const east = -7
  const z = POND_CENTER[1] - POND_HALF.z - 1.2
  const parts: Part[] = []
  const dry = '#c2a86e'
  const length = east - west
  for (const y of [0.5, 1.0, 1.45]) {
    parts.push({
      geometry: CULM,
      color: dry,
      position: [(west + east) / 2, y, z],
      scale: [0.05, length, 0.05],
      rotation: [0, 0, Math.PI / 2],
    })
  }
  for (let x = west; x <= east; x += 2.4) {
    parts.push({ geometry: CULM, color: '#a98b55', position: [x, 0.9, z], scale: [0.075, 1.8, 0.075] })
  }
  for (let x = west + 0.15; x <= east; x += 0.3) {
    parts.push({
      geometry: CULM,
      color: '#b8a05f',
      position: [x, 0.78, z + 0.06],
      scale: [0.032, 1.56, 0.032],
    })
  }
  return bake(parts)
}

export function BambooFence() {
  const rail = useMemo(lowFence, [])
  const groups = useMemo(() => {
    const variants = [bambooClump(1), bambooClump(2), bambooClump(3)]
    const buckets: number[][][] = [[], [], []]
    fencePositions().forEach(([x, z], index) => {
      buckets[index % 3].push([x, z, index])
    })
    return variants.map((geometry, variant) => ({
      geometry,
      items: buckets[variant],
    }))
  }, [])
  return (
    <group name="bamboo-fence">
      <mesh geometry={rail}>
        <meshStandardMaterial vertexColors roughness={0.9} />
      </mesh>
      {groups.map(({ geometry, items }, variant) => (
        <instancedMesh
          key={variant}
          args={[geometry, undefined, items.length]}
          ref={(mesh) => place(mesh, items)}
        >
          <meshStandardMaterial
            vertexColors
            side={DoubleSide}
            roughness={0.85}
          />
        </instancedMesh>
      ))}
    </group>
  )
}

function place(mesh: InstancedMesh | null, items: number[][]) {
  if (!mesh) return
  const matrix = new Matrix4()
  const scale = new Vector3()
  items.forEach(([x, z, index], slot) => {
    const grow = 0.85 + ((index * 37) % 10) / 25
    matrix
      .makeRotationY(index * 2.1)
      .scale(scale.set(grow, 0.9 + ((index * 13) % 7) / 18, grow))
      .setPosition(x, 0, z)
    mesh.setMatrixAt(slot, matrix)
  })
  mesh.instanceMatrix.needsUpdate = true
  mesh.computeBoundingSphere()
}
