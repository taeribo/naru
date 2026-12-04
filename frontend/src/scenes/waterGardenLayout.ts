// 성 옆 물가 정원(수변 정원)의 배치와 높이. 다른 장면 파일에 의존하지 않아 terrain.ts가 불러 쓸 수 있다.
// 걸을 수 있는 구역(WATER_GARDEN_AREAS)은 서버(WorldRooms.java)의 AREAS와 같아야 한다.

/** [minX, maxX, minZ, maxZ] */
export type Rect = [number, number, number, number]
export type Point = [number, number]

export const WATER_Y = -0.05
/** 광장(WORLD_BOUNDS) 북쪽 끝. 이 선 위로는 물가 둔덕을 올리지 않는다. */
const PLAZA_NORTH_Z = -38

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value))
}

export function smoothstep(edge0: number, edge1: number, value: number) {
  const t = clamp01((value - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

/** 점들을 부드럽게 지나는 열린 곡선. */
export function smoothCurve(points: Point[], steps: number): Point[] {
  const result: Point[] = []
  for (let index = 0; index < points.length - 1; index += 1) {
    const p0 = points[Math.max(index - 1, 0)]
    const p1 = points[index]
    const p2 = points[index + 1]
    const p3 = points[Math.min(index + 2, points.length - 1)]
    for (let step = 0; step < steps; step += 1) {
      const t = step / steps
      const t2 = t * t
      const t3 = t2 * t
      const blend = (a: number, b: number, c: number, d: number) =>
        0.5 *
        (2 * b +
          (-a + c) * t +
          (2 * a - 5 * b + 4 * c - d) * t2 +
          (-a + 3 * b - 3 * c + d) * t3)
      result.push([
        blend(p0[0], p1[0], p2[0], p3[0]),
        blend(p0[1], p1[1], p2[1], p3[1]),
      ])
    }
  }
  result.push(points[points.length - 1])
  return result
}

/**
 * 물가선: 북서쪽 모서리에서 서쪽 호안을 따라 내려와 광장 북쪽 변을 따라 동쪽으로 간다.
 * 물가와 광장 사이의 땅 폭이 구간마다 다르다(좁은 곳 3m, 만처럼 들어간 곳 5m).
 */
const SHORE_CONTROLS: Point[] = [
  [-25, -100],
  [-26, -86],
  [-24.4, -72],
  [-26, -60],
  [-26, -50],
  [-23.6, -44],
  [-21.5, -40.8],
  [-14, -41.9],
  [-7, -41],
  [0, -42.3],
  [7, -41.3],
  [13, -42.1],
  [21, -40.4],
  [30, -43.4],
  [39, -40],
  [47, -38.7],
]
export const SHORE: Point[] = smoothCurve(SHORE_CONTROLS, 8)

export function distanceToPolyline(x: number, z: number, line: Point[]) {
  let best = Infinity
  for (let index = 0; index < line.length - 1; index += 1) {
    const [ax, az] = line[index]
    const [bx, bz] = line[index + 1]
    const dx = bx - ax
    const dz = bz - az
    const length2 = dx * dx + dz * dz
    const t = length2 ? clamp01(((x - ax) * dx + (z - az) * dz) / length2) : 0
    best = Math.min(best, Math.hypot(x - (ax + dx * t), z - (az + dz * t)))
  }
  return best
}

/** 물가 둔덕: 물에 닿는 땅을 살짝 올려 물보다 높게 둔다. 광장 쪽으로 갈수록 낮아진다. */
export function shoreBerm(x: number, z: number) {
  const reach = 1 - smoothstep(0, 4.5, distanceToPolyline(x, z, SHORE))
  return 0.2 * reach * smoothstep(PLAZA_NORTH_Z - 0.2, PLAZA_NORTH_Z - 1.8, z)
}

// ── 섬(정자가 앉는 곳) ──
export const ISLAND = { x: 1.5, z: -68.5, radiusX: 27, radiusZ: 19 }
export const ISLAND_TOP = 0.32

export function islandRadius(x: number, z: number) {
  const dx = (x - ISLAND.x) / ISLAND.radiusX
  const dz = (z - ISLAND.z) / ISLAND.radiusZ
  const angle = Math.atan2(dz, dx)
  const wobble =
    1 +
    0.09 * Math.sin(2 * angle + 1.3) +
    0.06 * Math.sin(3 * angle + 0.4) +
    0.035 * Math.sin(5 * angle + 2)
  return Math.hypot(dx, dz) / wobble
}

/**
 * 섬 바닥(평평한 부분) 안인지. 걸을 수 있는 섬 전체이며 서버의 onIsland와 같은 식이다.
 * 윤곽(r=1)에서 안쪽 7%는 물에 닿는 비탈이라 남긴다(0.9 안쪽은 평지, 그 밖은 물가로 완만히 낮아진다).
 */
export const ISLAND_WALK_RADIUS = 0.93
export function onIslandFloor(x: number, z: number) {
  return islandRadius(x, z) < ISLAND_WALK_RADIUS
}

/** 종루 섬 바닥, 나무다리, 징검다리(양끝·둘레 여유 포함). 이 안에서는 보이는 물체와 상관없이 걸음을 막지 않는다. */
export function inBellZone(x: number, z: number) {
  return (
    onIslandFloor(x, z) ||
    inside(x, z, STEPPING_LANDING) ||
    (Math.abs(x - STEPPING.x) <= STEPPING.halfWidth + 0.4 &&
      z <= STEPPING.shoreZ + 1 &&
      z >= STEPPING.islandZ - 4) ||
    (Math.abs(x - BRIDGE.x) <= BRIDGE.halfWidth + 0.4 &&
      z <= BRIDGE.z0 + 1 &&
      z >= BRIDGE.z1 - 1)
  )
}

/** 섬 윤곽 위 한 점: angle(rad, 0 = 동쪽, 증가하면 남쪽으로 돈다), 반지름 비율 ratio. */
export function islandPoint(angle: number, ratio = 1): Point {
  const wobble =
    1 +
    0.09 * Math.sin(2 * angle + 1.3) +
    0.06 * Math.sin(3 * angle + 0.4) +
    0.035 * Math.sin(5 * angle + 2)
  return [
    ISLAND.x + Math.cos(angle) * ISLAND.radiusX * ratio * wobble,
    ISLAND.z + Math.sin(angle) * ISLAND.radiusZ * ratio * wobble,
  ]
}

/** 섬 윤곽을 따라 반지름 비율 ratio 위치의 점들. 호안 석축과 살얼음 둘레에 쓴다. */
export function islandOutline(ratio: number, count = 72): Point[] {
  return Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2
    const wobble =
      1 +
      0.09 * Math.sin(2 * angle + 1.3) +
      0.06 * Math.sin(3 * angle + 0.4) +
      0.035 * Math.sin(5 * angle + 2)
    return [
      ISLAND.x + Math.cos(angle) * ISLAND.radiusX * ratio * wobble,
      ISLAND.z + Math.sin(angle) * ISLAND.radiusZ * ratio * wobble,
    ]
  })
}

/** 섬 땅 높이. 섬 바깥이면 undefined. 가장자리는 물가(r=1)에서 물 높이와 만난다. */
export function islandHeight(x: number, z: number) {
  const r = islandRadius(x, z)
  if (r > 1.25) return undefined
  if (r < 0.9) return ISLAND_TOP
  if (r < 1) {
    return ISLAND_TOP + (WATER_Y + 0.02 - ISLAND_TOP) * smoothstep(0.9, 1, r)
  }
  return WATER_Y + 0.02 - 0.4 * smoothstep(1, 1.25, r)
}

export const WATER_GARDEN_PINES: [number, number, number][] = [
  // 섬 남쪽: 종루 뒤쪽에 둔다.
  [-12, -80, 1.1],
  [-7, -82, 1.25],
  [-2, -81, 1.05],
  [4, -82, 1.2],
  [9, -81, 1],
  [14, -79.5, 0.9],
  [-9, -79.5, 0.85],
  [-15, -78, 0.95],
  // 물가 땅(동쪽 물가는 나무를 비우고 작은 돌 사당을 둔다: NorthShrine)
  [-19.8, -39.8, 0.85],
]
export const WATER_GARDEN_MAPLES: [number, number, number][] = [
  [-5, -80, 1.1],
  [1, -80.5, 0.95],
  [12, -80.5, 1.05],
  [-18.8, -40.2, 1.1],
]
// 줄기 반경과 캐릭터 몸 여유. 서버의 WATER_GARDEN_TRUNKS와 동기화한다.
const TRUNKS = [...WATER_GARDEN_PINES, ...WATER_GARDEN_MAPLES].map(
  ([x, z, scale]) => ({ x, z, radius: 0.27 * scale + 0.28 }),
)

export function insideWaterGardenTrunk(x: number, z: number) {
  if (z > -38.7 || z < -90 || x < -21 || x > 34) return false
  return TRUNKS.some(
    (trunk) => Math.hypot(x - trunk.x, z - trunk.z) < trunk.radius,
  )
}

// ── 다리: 광장 중앙축(x 0)에서 물을 건너 섬으로 ──
export const BRIDGE = { x: 0, halfWidth: 1.7, z0: -38, z1: -53.9, arch: 0.8 }

/** 다리 상판 높이. z0에서 광장 바닥, z1에서 섬 바닥과 같고 가운데가 솟는다. */
export function bridgeHeight(z: number) {
  const t = clamp01((BRIDGE.z0 - z) / (BRIDGE.z0 - BRIDGE.z1))
  return 0.02 + (ISLAND_TOP - 0.02) * t + BRIDGE.arch * 4 * t * (1 - t)
}

// ── 징검다리: 섬 동쪽에서 물가로 ──
export const STEPPING = {
  x: 9.2,
  halfWidth: 0.8,
  shoreZ: -41.7,
  islandZ: -53.4,
}
export const STEPPING_TOP = 0.13

// ── 종각: 다리 건너 섬 위, 남쪽 계단에서 오른다 ──
export const ISLAND_BELL = {
  x: 1.5,
  z: -68,
  halfWidth: 17.4,
  halfDepth: 8.8,
  podium: 0.42,
}
export const ISLAND_BELL_STEPS = { halfWidth: 2.8, depth: 1.2, count: 2 }
const PODIUM: Rect = [
  ISLAND_BELL.x - ISLAND_BELL.halfWidth,
  ISLAND_BELL.x + ISLAND_BELL.halfWidth,
  ISLAND_BELL.z - ISLAND_BELL.halfDepth,
  ISLAND_BELL.z + ISLAND_BELL.halfDepth,
]
const BELL_STAIR: Rect = [
  ISLAND_BELL.x - ISLAND_BELL_STEPS.halfWidth,
  ISLAND_BELL.x + ISLAND_BELL_STEPS.halfWidth,
  PODIUM[3],
  PODIUM[3] + ISLAND_BELL_STEPS.depth,
]

export const ISLAND_BELL_APPROACH = {
  x: ISLAND_BELL.x,
  z: BELL_STAIR[3] + 0.25,
}

const BRIDGE_AREA: Rect = [
  BRIDGE.x - BRIDGE.halfWidth,
  BRIDGE.x + BRIDGE.halfWidth,
  BRIDGE.z1,
  BRIDGE.z0,
]
// 렌더링된 남쪽 호안의 표본. 서버의 SOUTH_SHORE와 같은 값을 쓴다.
const SOUTH_SHORE: Point[] = [
  [-21.5, -40.8],
  [-18.056, -41.206],
  [-14, -41.9],
  [-10.469, -41.438],
  [-7, -41],
  [-3.5, -41.656],
  [0, -42.3],
  [3.563, -41.831],
  [7, -41.3],
  [9.938, -41.744],
  [13, -42.1],
  [16.813, -41.113],
  [21, -40.4],
  [25.438, -42.006],
  [30, -43.4],
  [34.563, -41.969],
  [39, -40],
  [43.563, -39.138],
  [47, -38.7],
]

export function onSouthShore(x: number, z: number) {
  if (z > PLAZA_NORTH_Z || x < SOUTH_SHORE[0][0]) return false
  for (let index = 1; index < SOUTH_SHORE.length; index += 1) {
    const [rightX, rightZ] = SOUTH_SHORE[index]
    if (x > rightX) continue
    const [leftX, leftZ] = SOUTH_SHORE[index - 1]
    const t = (x - leftX) / (rightX - leftX)
    return z >= leftZ + (rightZ - leftZ) * t + 0.85
  }
  return false
}

const STEPPING_AREA: Rect = [
  STEPPING.x - STEPPING.halfWidth,
  STEPPING.x + STEPPING.halfWidth,
  -57.2,
  PLAZA_NORTH_Z,
]
/** 징검다리 끝과 섬 눈밭 사이 물가 띠. 징검돌 폭(±0.8)만 걷게 두면 섬 가장자리 돌 앞에서 길이 끊겨, 경계석을 따라 넓게 잇는다. */
export const STEPPING_LANDING: Rect = [4.2, 14.2, -54.5, -50.2]
export const ISLAND_YARD: Rect = [-16.7, 19.7, -77.6, -57]
export const ISLAND_NECK: Rect = [-3, 5, -57.2, -53.8]

/** 서버(WorldRooms.java)의 AREAS와 같아야 한다. */
export const WATER_GARDEN_AREAS: Rect[] = [
  BRIDGE_AREA,
  STEPPING_AREA,
  STEPPING_LANDING,
  ISLAND_YARD,
  ISLAND_NECK,
]

function inside(x: number, z: number, [x0, x1, z0, z1]: Rect) {
  return x >= x0 && x <= x1 && z >= z0 && z <= z1
}

/**
 * 정원 안 걷는 자리의 발밑 높이. 정원 밖이면 undefined.
 * baseY는 그 자리의 지형 높이(elevation)로, 물가 땅에서 둔덕과 함께 쓴다.
 */
export function gardenHeight(x: number, z: number, baseY: number) {
  if (z > PLAZA_NORTH_Z || z < ISLAND.z - ISLAND.radiusZ - 2) return undefined
  if (inside(x, z, BRIDGE_AREA)) return bridgeHeight(z)
  if (inside(x, z, BELL_STAIR)) {
    const { depth, count } = ISLAND_BELL_STEPS
    const index = Math.min(
      count - 1,
      Math.floor(((BELL_STAIR[3] - z) / depth) * count),
    )
    return ISLAND_TOP + (ISLAND_BELL.podium / count) * (index + 1)
  }
  if (inside(x, z, PODIUM)) return ISLAND_TOP + ISLAND_BELL.podium
  if (inside(x, z, ISLAND_YARD) || inside(x, z, ISLAND_NECK)) return ISLAND_TOP
  if (onIslandFloor(x, z)) return islandHeight(x, z) ?? ISLAND_TOP
  if (inside(x, z, STEPPING_LANDING))
    return Math.max(STEPPING_TOP, islandHeight(x, z) ?? STEPPING_TOP)
  if (inside(x, z, STEPPING_AREA)) {
    if (z >= STEPPING.shoreZ) return baseY + shoreBerm(x, z)
    return Math.max(STEPPING_TOP, islandHeight(x, z) ?? STEPPING_TOP)
  }
  if (onSouthShore(x, z)) return baseY + shoreBerm(x, z)
  return undefined
}

/**
 * 정원 안에서 돌을 밟는 자리(다리, 징검다리 돌, 종각 기단과 계단)인지.
 * 나머지 물가 땅과 섬 마당은 눈이다. 발소리를 고를 때 쓴다.
 */
export function gardenStone(x: number, z: number) {
  return (
    inside(x, z, BRIDGE_AREA) ||
    inside(x, z, PODIUM) ||
    inside(x, z, BELL_STAIR) ||
    (inside(x, z, STEPPING_AREA) && z < STEPPING.shoreZ)
  )
}

/** 물에 비치는 불빛(x, z, 세기). 석등 옆 물 위에 흔들리는 금빛이 번진다. */
export const WATER_GLOWS: [number, number, number][] = [
  [2.6, -44.6, 0.6],
  [-3.6, -50, 0.55],
  [11.2, -44.2, 0.5],
]

export function createRandom(seed: number) {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

export interface Sample {
  x: number
  z: number
  /** 진행 방향 단위 벡터. */
  tx: number
  tz: number
}

/** 선을 일정한 간격(m)으로 다시 찍는다. */
export function resample(line: Point[], spacing: number): Sample[] {
  const result: Sample[] = []
  let travelled = 0
  let nextAt = 0
  for (let index = 0; index < line.length - 1; index += 1) {
    const [ax, az] = line[index]
    const [bx, bz] = line[index + 1]
    const length = Math.hypot(bx - ax, bz - az)
    if (!length) continue
    const tx = (bx - ax) / length
    const tz = (bz - az) / length
    while (nextAt <= travelled + length) {
      const at = nextAt - travelled
      result.push({ x: ax + tx * at, z: az + tz * at, tx, tz })
      nextAt += spacing
    }
    travelled += length
  }
  return result
}

/** 물가에서 석축을 쌓을 자리와 갈대가 설 자리를 가르는 값. 작을수록 갈대가 선다. */
export function shoreGap(x: number, z: number) {
  return Math.sin(x * 0.37 + z * 0.21) + Math.sin(x * 0.13 - z * 0.29 + 1.7)
}
