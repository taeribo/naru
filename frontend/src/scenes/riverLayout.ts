// 성 북쪽을 흐르는 개울의 윤곽·수심·흐름. 물가선은 서쪽·남쪽 SHORE와 북쪽 맞은편 둑(NORTH_BANK)이다.
// 개울은 북서쪽 숲에서 내려와 성 동쪽 비탈 밑에서 꺾여 광장 북쪽을 따라 동쪽으로 빠진다.
// 광장 쪽(남쪽) 땅 높이는 waterGardenLayout.ts의 shoreBerm과 같아야 걷는 높이가 어긋나지 않는다.
import { ONSEN_TERRACE, inRect } from './terrain'
import {
  ISLAND_TOP,
  SHORE,
  WATER_Y,
  createRandom,
  distanceToPolyline,
  islandHeight,
  islandPoint,
  islandRadius,
  resample,
  shoreBerm,
  smoothCurve,
  smoothstep,
} from './waterGardenLayout'
import type { Point } from './waterGardenLayout'

export const END_X = 146

/** 광장 북쪽 변을 따라 동쪽으로 이어지는 남쪽 둑(SHORE 뒤쪽 연장). */
const SOUTH_BANK_EAST: Point[] = smoothCurve(
  [
    [39, -40],
    [47, -38.7],
    [54, -40.4],
    [62, -41.9],
    [76, -42.5],
    [92, -42],
    [104, -43.4],
    [124, -49.5],
    [END_X, -60],
  ],
  8,
).filter(([x]) => x > 47)

/** 북쪽 둑을 동쪽 끝에서 섬 동남쪽까지(동 → 서). 좁은 목은 x 31 부근이다. */
const NORTH_BANK_EAST: Point[] = smoothCurve(
  [
    [END_X, -76],
    [125, -65],
    [105, -54.5],
    [92, -50.5],
    [75, -50.6],
    [60, -49.8],
    [46, -47.4],
    [38, -47.6],
    [31, -48.3],
    [24, -50.4],
    [20, -52.4],
  ],
  8,
)

/** 섬 남쪽 물가: 동남쪽에서 남쪽 끝을 지나 서남쪽까지 섬 땅을 따라 도는 호안(동 → 서). */
export const ISLAND_SOUTH_ARC: Point[] = Array.from({ length: 15 }, (_, i) =>
  islandPoint(0.6 + i * 0.1, 1),
)

/** 북쪽 둑을 섬에서 서쪽 비탈 밑 물길 안쪽 둑을 따라 북쪽 끝까지(남 → 북). */
const NORTH_BANK_WEST: Point[] = smoothCurve(
  [
    [-9, -53.6],
    [-14.2, -56.4],
    [-16.6, -63],
    [-16.4, -72],
    [-15.6, -82],
    [-16.4, -92],
    [-15, -100.5],
    [-18, -104.5],
    [-22.5, -104],
  ],
  8,
)

/** 물의 윤곽: 서·남쪽 SHORE → 동쪽 남쪽 둑 → 북쪽 둑(동 → 서) → 섬 남쪽 호안 → 서쪽 안쪽 둑. */
export const OUTLINE: Point[] = [
  ...SHORE,
  ...SOUTH_BANK_EAST,
  ...NORTH_BANK_EAST,
  ...ISLAND_SOUTH_ARC,
  ...NORTH_BANK_WEST,
]

/** 흐름 방향을 재는 개울 가운데 선(상류 북쪽 → 동쪽 하류). */
const CENTER: Point[] = smoothCurve(
  [
    [-21, -104],
    [-21, -92],
    [-21, -80],
    [-20.5, -68],
    [-20.5, -58],
    [-18, -48],
    [-9, -46.8],
    [2, -46.8],
    [14, -46.2],
    [26, -45.8],
    [36, -44.6],
    [46, -44],
    [60, -45.4],
    [76, -46.2],
    [92, -46.2],
    [105, -48.5],
    [125, -56],
    [END_X, -67],
  ],
  6,
)

/**
 * 윤곽 선분을 평평한 배열로 둔다(ax, az, bx, bz). 지형·수심 지도를 만들 때 수만 번 불려
 * 튜플 해체와 Math.hypot 비용이 시작 시간을 좌우했다.
 */
const EDGES = (() => {
  const edges = new Float64Array(OUTLINE.length * 4)
  for (let a = 0, b = OUTLINE.length - 1; a < OUTLINE.length; b = a, a += 1) {
    edges.set([...OUTLINE[a], ...OUTLINE[b]], a * 4)
  }
  return edges
})()

// 한 지점에서 안팎 판정과 거리를 연달아 묻는 호출이 많아 마지막 결과를 기억한다.
let insideX = NaN
let insideZ = NaN
let insideValue = false
let distanceX = NaN
let distanceZ = NaN
let distanceValue = 0

export function insideOutline(x: number, z: number) {
  if (insideX === x && insideZ === z) return insideValue
  let inside = false
  for (let index = 0; index < EDGES.length; index += 4) {
    const ax = EDGES[index]
    const az = EDGES[index + 1]
    const bx = EDGES[index + 2]
    const bz = EDGES[index + 3]
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax)
      inside = !inside
  }
  insideX = x
  insideZ = z
  insideValue = inside
  return inside
}

export function distanceToOutline(x: number, z: number) {
  if (distanceX === x && distanceZ === z) return distanceValue
  let best = Infinity
  for (let index = 0; index < EDGES.length; index += 4) {
    const ax = EDGES[index]
    const az = EDGES[index + 1]
    const dx = EDGES[index + 2] - ax
    const dz = EDGES[index + 3] - az
    const length2 = dx * dx + dz * dz
    const t = length2
      ? Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / length2))
      : 0
    const ex = x - (ax + dx * t)
    const ez = z - (az + dz * t)
    const squared = ex * ex + ez * ez
    if (squared < best) best = squared
  }
  const value = Math.sqrt(best)
  distanceX = x
  distanceZ = z
  distanceValue = value
  return value
}

/** 물 위이거나 물가에서 margin(m) 안인가. 나무·건물을 비울 때 쓴다. */
export function isNearWater(x: number, z: number, margin = 0) {
  if (x < -32 || x > END_X + 4 || z < -108 || z > -30) return false
  return insideOutline(x, z) || (margin > 0 && distanceToOutline(x, z) < margin)
}

/** 가운데 선 구간(ax, az, 진행 dx, dz). 길이가 0인 구간은 뺀다. */
const CENTER_SEGMENTS = (() => {
  const segments: number[] = []
  for (let index = 0; index < CENTER.length - 1; index += 1) {
    const [ax, az] = CENTER[index]
    const dx = CENTER[index + 1][0] - ax
    const dz = CENTER[index + 1][1] - az
    if (dx * dx + dz * dz) segments.push(ax, az, dx, dz)
  }
  return new Float64Array(segments)
})()

/** 흐름 방향(단위 벡터): 가장 가까운 가운데 선 구간의 진행 방향. */
export function flowAt(x: number, z: number): Point {
  let best = Infinity
  let found = -1
  for (let index = 0; index < CENTER_SEGMENTS.length; index += 4) {
    const ax = CENTER_SEGMENTS[index]
    const az = CENTER_SEGMENTS[index + 1]
    const dx = CENTER_SEGMENTS[index + 2]
    const dz = CENTER_SEGMENTS[index + 3]
    const t = Math.min(
      1,
      Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)),
    )
    const ex = x - (ax + dx * t)
    const ez = z - (az + dz * t)
    const squared = ex * ex + ez * ez
    if (squared < best) {
      best = squared
      found = index
    }
  }
  if (found < 0) return [1, 0]
  const dx = CENTER_SEGMENTS[found + 2]
  const dz = CENTER_SEGMENTS[found + 3]
  const length = Math.sqrt(dx * dx + dz * dz)
  return [dx / length, dz / length]
}

/** 물가에서 d(m) 안쪽의 강바닥 깊이(m, 수면 아래). 가장자리는 가파르게 떨어지고 안쪽이 서서히 깊어진다. */
function bedDepth(d: number) {
  return 0.15 + 0.75 * smoothstep(0, 1.5, d) + 1.0 * smoothstep(1.5, 6, d)
}

/** 수면 아래 깊이(m). 물 밖이거나 섬이 수면 위로 솟아 있으면 0. */
export function waterDepth(x: number, z: number) {
  if (x < -32 || x > END_X + 4 || z < -108 || z > -30) return 0
  if (inRect(x, z, ONSEN_TERRACE) || !insideOutline(x, z)) return 0
  const bed = WATER_Y - bedDepth(distanceToOutline(x, z))
  const island = islandHeight(x, z)
  const floor = island === undefined ? bed : Math.max(bed, island)
  return Math.max(0, WATER_Y - floor)
}

/**
 * 강바닥과 물가 땅 높이. 물 안은 가장자리에서 가파르게 파이고, 북쪽 둑은 가장자리에서 계곡 벽처럼 솟는다.
 * 섬은 물에서 북서쪽 땅과 이어지는 곶이라 물이 닿지 않는 쪽은 섬 높이로 지형에 이어진다.
 */
export function riverbedHeight(x: number, z: number, terrainY: number) {
  if (x < -32 || x > END_X + 4 || z < -108 || z > -30) return terrainY
  if (inRect(x, z, ONSEN_TERRACE)) return terrainY
  const inside = insideOutline(x, z)
  const d = distanceToOutline(x, z)
  if (inside) {
    const bed = WATER_Y - bedDepth(d)
    const island = islandHeight(x, z)
    return island === undefined ? bed : Math.max(bed, island)
  }
  let ground = terrainY + shoreBerm(x, z)
  // 섬 곶: 물이 닿지 않는 북쪽·서쪽은 섬 높이에서 지형으로 부드럽게 이어진다.
  const mound = 1 - smoothstep(0.9, 1.9, islandRadius(x, z))
  const north = smoothstep(-49, -51.5, z)
  ground += (ISLAND_TOP - ground) * mound * north
  // 둑 가장자리: 지면이 물보다 훨씬 높으면 2.2m 안에 가파르게 내려가 물가 바위벽이 된다.
  const edge = WATER_Y + 0.12 + 0.25
  ground -= (1 - smoothstep(0, 2.2, d)) * Math.max(0, ground - edge)
  return ground
}

/** 물가 땅과 섬 비탈에 눈이 덮인 정도(0~1). 지형 색에 쓴다. */
export function bankSnow(x: number, z: number) {
  const island = islandRadius(x, z)
  const onIsland =
    island < 1.2 && z < -49 ? 0.92 * (1 - smoothstep(1.02, 1.2, island)) : 0
  if (z > -38.2 || x < -34 || x > END_X || z < -106) return onIsland
  if (insideOutline(x, z)) return onIsland
  const patchy =
    0.82 + 0.18 * Math.sin(x * 0.9 + z * 0.4) * Math.cos(z * 1.3 - x * 0.2)
  const d = distanceToOutline(x, z)
  // 둑 가까이는 두껍게 덮고, 물이 좁아져 새로 드러난 둑 너머 땅도 눈밭으로 이어진다.
  const cover = Math.max(
    1 - smoothstep(0, 7, d),
    0.94 * (1 - smoothstep(22, 78, d)),
  )
  return Math.max(onIsland, cover * smoothstep(-38.1, -38.9, z) * patchy)
}

/** 북쪽·동쪽 둑 바깥에 심는 소나무 군집(x, z, 크기). 둑에서 4~16m 떨어진 곳에 높이를 섞어 심는다. */
export const STREAM_TREES: [number, number, number][] = (() => {
  const random = createRandom(2711)
  const result: [number, number, number][] = []
  const lines: Point[][] = [
    NORTH_BANK_EAST.filter(([x]) => x > 24),
    NORTH_BANK_WEST,
  ]
  for (const line of lines) {
    const samples = resample(line, 4.6)
    for (const { x, z, tx, tz } of samples) {
      // 물을 등지고 서는 방향: 둑 진행 방향의 왼쪽이 바깥(북·동)이다.
      const nx = -tz
      const nz = tx
      const count = 1 + Math.floor(random() * 2)
      for (let index = 0; index < count; index += 1) {
        const reach = 4 + random() * 12
        const px = x + nx * reach + tx * (random() - 0.5) * 3
        const pz = z + nz * reach + tz * (random() - 0.5) * 3
        if (distanceToPolyline(px, pz, SHORE) < 6) continue
        // 섬 곶과 정자 터, 물 위는 비운다.
        if (islandRadius(px, pz) < 1.7 || insideOutline(px, pz)) continue
        result.push([px, pz, 0.74 + random() * 0.62])
      }
    }
  }
  return result
})()

/**
 * 바위벽과 강 속 바위를 놓을 둑 선분. 모두 진행 방향에서 (-tz, tx) 쪽이 땅이다.
 * 남쪽 둑 SHORE 중 광장 쪽(z > -72)은 수변 정원(WaterGarden)이 석축으로 이미 쌓는다.
 */
export const ROCK_BANKS: Point[][] = [
  NORTH_BANK_EAST,
  NORTH_BANK_WEST,
  SOUTH_BANK_EAST,
  SHORE.filter(([, z]) => z < -72),
]
