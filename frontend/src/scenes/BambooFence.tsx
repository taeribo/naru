import { useMemo } from 'react'
import {
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Matrix4,
  Vector3,
} from 'three'
import type { InstancedMesh } from 'three'
import { IS_PHONE } from './device'
import { bake } from './bakedParts'
import type { Part, Vec3 } from './bakedParts'
import { BAMBOO_EAST, POND_CENTER, POND_HALF } from './plazaGardenLayout'
import { insideOutline, riverbedHeight } from './riverLayout'
import { ONSEN_TERRACE, elevation } from './terrain'

/**
 * 연못 뒤(광장에서 먼 남쪽)를 두르는 대나무 담장: 마디가 있는 높고 곧은 줄기에 가는 곁가지를 내고,
 * 가지 끝마다 가늘고 긴 댓잎이 몇 장씩 늘어진다. 무리 모양은 세 가지를 번갈아 쓰고 인스턴스로 그린다.
 */
const CULM = new CylinderGeometry(1, 1, 1, 5, 1, true)

/** 댓잎 한 장: 밑동에서 폭이 넓어졌다가 끝이 좁아지는 길쭉한 피침형(삼각형 둘). 길이 1, 폭 2. */
const LEAF = (() => {
  const geometry = new BufferGeometry()
  geometry.setAttribute(
    'position',
    new Float32BufferAttribute(
      [0, 0, 0, 1, 0.42, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, -1, 0.42, 0],
      3,
    ),
  )
  geometry.setAttribute(
    'normal',
    new Float32BufferAttribute(
      [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1],
      3,
    ),
  )
  geometry.setAttribute(
    'uv',
    new Float32BufferAttribute([0, 0, 1, 0.4, 0.5, 1, 0, 0, 0.5, 1, 0, 0.4], 2),
  )
  // 원통과 합칠 수 있게 인덱스 형식을 맞춘다.
  geometry.setIndex([0, 1, 2, 3, 4, 5])
  return geometry
})()

const CULM_GREENS = ['#5b7b3b', '#67863f', '#587536', '#6f8c47']
const NODE_GREEN = '#b3ba78'
const LEAF_GREENS = ['#6b8f3a', '#7da048', '#5a8035', '#86a652']
const TWIG = '#7a6a3f'

/** 방향 벡터(단위)에 +Y 축으로 놓인 도형을 맞추는 오일러 각. */
function aim(x: number, y: number, z: number): Vec3 {
  const horizontal = Math.hypot(x, z)
  return [0, Math.atan2(-z, x), Math.atan2(-horizontal, y)]
}

/** 높이와 기울기가 조금씩 다른 한 무리(4그루)를 한 덩어리로 굽는다. */
function bambooClump(seed: number) {
  let state = seed * 7919 + 13
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
  const parts: Part[] = []
  for (let culm = 0; culm < 4; culm += 1) {
    const angle = random() * Math.PI * 2
    const spread = 0.12 + random() * 0.55
    const bx = Math.cos(angle) * spread
    const bz = Math.sin(angle) * spread
    const height = 8.5 + random() * 3
    const lean = 0.012 + random() * 0.03
    const leanAngle = random() * 6.28
    const tx = Math.cos(leanAngle) * lean
    const tz = Math.sin(leanAngle) * lean
    const green = CULM_GREENS[culm % CULM_GREENS.length]
    // 곧은 줄기를 네 토막으로 나누고, 이음새마다 연한 마디 고리를 둔다.
    const pieces = 4
    const length = height / pieces
    for (let piece = 0; piece < pieces; piece += 1) {
      const t = (piece + 0.5) * length
      const radius = (0.035 - piece * 0.0055) * 5
      parts.push({
        geometry: CULM,
        color: green,
        position: [bx + tx * t, t, bz + tz * t],
        scale: [radius, length, radius],
        rotation: [tz, 0, -tx],
      })
      const knot = (piece + 1) * length
      parts.push({
        geometry: CULM,
        color: NODE_GREEN,
        position: [bx + tx * knot, knot, bz + tz * knot],
        scale: [radius * 1.3, 0.06, radius * 1.3],
      })
    }
    // 위쪽 절반에서 가는 곁가지가 뻗고, 가지 끝에 댓잎이 달린다.
    const tiers = 9
    for (let tier = 0; tier < tiers; tier += 1) {
      const at = height * (0.4 + (tier / (tiers - 1)) * 0.6)
      const px = bx + tx * at
      const pz = bz + tz * at
      for (let branch = 0; branch < 2; branch += 1) {
        const phi = tier * 2.4 + branch * Math.PI + random() * 0.8
        const rise = 0.25 - random() * 0.2
        const out = Math.sqrt(1 - rise * rise)
        const dx = Math.cos(phi) * out
        const dy = rise
        const dz = -Math.sin(phi) * out
        const twig = 0.7 + random() * 0.45
        parts.push({
          geometry: LEAF,
          color: TWIG,
          position: [px, at, pz],
          scale: [0.01, twig, 1],
          rotation: aim(dx, dy, dz),
        })
        const ex = px + dx * twig
        const ey = at + dy * twig
        const ez = pz + dz * twig
        // 가지 끝에서 부채처럼 퍼지며 처지는 크고 풍성한 댓잎 일곱 장.
        for (let blade = 0; blade < 7; blade += 1) {
          const spreadAngle = phi + (blade - 3) * 0.33
          const drop = 0.45 + random() * 0.3
          const horizontal = Math.sqrt(1 - drop * drop)
          const lx = Math.cos(spreadAngle) * horizontal
          const ly = -drop
          const lz = -Math.sin(spreadAngle) * horizontal
          parts.push({
            geometry: LEAF,
            color: LEAF_GREENS[Math.floor(random() * LEAF_GREENS.length)],
            position: [ex, ey, ez],
            scale: [0.05, 0.46 + random() * 0.16, 1],
            rotation: aim(lx, ly, lz),
          })
        }
      }
    }
  }
  return bake(parts)
}

/** 담장이 서는 자리(월드 좌표 x, z). 연못 뒤(남)쪽 두 줄과 서쪽 담 바깥 두 줄. */
function fencePositions() {
  const spots: [number, number][] = []
  const south = POND_CENTER[1] + POND_HALF.z + 2.7
  const west = POND_CENTER[0] - POND_HALF.x - 5
  const rows = IS_PHONE ? [0] : [0, 1]
  rows.forEach((row) => {
    for (let x = west + 4; x <= BAMBOO_EAST; x += 1.95) {
      spots.push([x + (row ? 0.65 : 0), south + row * 1.2 + ((x * 7) % 0.4)])
    }
    for (let z = POND_CENTER[1]; z <= 46.5; z += 2.25) {
      spots.push([-55.2 - row * 1.5, z + (row ? 0.7 : 0)])
    }
  })
  return spots
}

/** 대나무 담장 앞의 낮은 울타리: 말린 대나무 기둥 사이에 가로대 셋을 걸고 가는 대를 촘촘히 세운다. */
function lowFence() {
  const west = POND_CENTER[0] - POND_HALF.x - 1
  const east = BAMBOO_EAST
  const z = POND_CENTER[1] + POND_HALF.z + 1.4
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
    parts.push({
      geometry: CULM,
      color: '#a98b55',
      position: [x, 0.9, z],
      scale: [0.075, 1.8, 0.075],
    })
  }
  for (let x = west + 0.15; x <= east; x += 0.3) {
    parts.push({
      geometry: CULM,
      color: '#b8a05f',
      position: [x, 0.78, z - 0.06],
      scale: [0.032, 1.56, 0.032],
    })
  }
  return bake(parts)
}

/** 온천 테라스 북쪽 바깥(후지산 쪽) 땅에 두 줄로 선 대나무 담장 자리. */
function onsenPositions() {
  const spots: [number, number][] = []
  const rows = IS_PHONE ? [0] : [0, 1]
  // 북쪽(후지산 쪽)과, 탕을 바라볼 때 오른쪽인 남쪽에 대칭으로 두른다.
  for (const side of [-1, 1]) {
    const edge = side < 0 ? ONSEN_TERRACE[2] : ONSEN_TERRACE[3]
    rows.forEach((row) => {
      for (let x = ONSEN_TERRACE[0] + 1; x <= ONSEN_TERRACE[1] + 3; x += 1.95) {
        const z = edge + side * (1.6 + row * 1.3) + ((x * 7) % 0.4)
        const sx = x + (row ? 0.65 : 0)
        if (!insideOutline(sx, z)) spots.push([sx, z])
      }
    })
  }
  return spots
}

export function OnsenBamboo() {
  const spots = useMemo(onsenPositions, [])
  return <BambooRows spots={spots} />
}

export function BambooFence() {
  const rail = useMemo(lowFence, [])
  const spots = useMemo(fencePositions, [])
  return (
    <group name="bamboo-fence">
      <mesh geometry={rail}>
        <meshStandardMaterial vertexColors roughness={0.9} />
      </mesh>
      <BambooRows spots={spots} />
    </group>
  )
}

function BambooRows({ spots }: { spots: [number, number][] }) {
  const groups = useMemo(() => {
    const variants = [bambooClump(1), bambooClump(2), bambooClump(3)]
    const buckets: number[][][] = [[], [], []]
    spots.forEach(([x, z], index) => {
      buckets[index % 3].push([
        x,
        z,
        index,
        riverbedHeight(x, z, elevation(x, z)),
      ])
    })
    return variants.map((geometry, variant) => ({
      geometry,
      items: buckets[variant],
    }))
  }, [spots])
  return (
    <group>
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
  items.forEach(([x, z, index, y], slot) => {
    const grow = 0.85 + ((index * 37) % 10) / 25
    matrix
      .makeRotationY(index * 2.1)
      .scale(scale.set(grow, 0.9 + ((index * 13) % 7) / 18, grow))
      .setPosition(x, y ?? 0, z)
    mesh.setMatrixAt(slot, matrix)
  })
  mesh.instanceMatrix.needsUpdate = true
  mesh.computeBoundingSphere()
}
