// 중앙 벚꽃나무와 네 체험 구역, 남쪽의 입장 계단과 도리이.
// 입장 계단·스폰 값은 서버(WorldRooms.java)의 스폰·이동 제한과 같아야 한다.

/** Keep the front movement limit and spawn synchronized with WorldRooms.java. */
export const WORLD_BOUNDS = { minX: -54, maxX: 54, minZ: -38, maxZ: 46 }
export const FRONT_WALL_Z = WORLD_BOUNDS.maxZ + 1.6
export const ENTRY_STALL_WALL_SHIFT = 3.2
export const ENTRY_SPAWN_Z = WORLD_BOUNDS.maxZ - 2.5

export const COURTYARD = {
  width: WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX,
  depth: WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ,
  centerX: (WORLD_BOUNDS.minX + WORLD_BOUNDS.maxX) / 2,
  centerZ: (WORLD_BOUNDS.minZ + WORLD_BOUNDS.maxZ) / 2,
}

/** 확장된 맵 전체. 바깥쪽 숲과 언덕까지 포함하며 걸을 수 있는 곳은 WALKABLE_AREAS뿐이다. */
export const MAP_BOUNDS = { minX: -70, maxX: 100, minZ: -108, maxZ: 46 }

import {
  APRON,
  AREAS_1F,
  AREAS_2F,
  CASTLE_FLOOR_Y,
  CASTLE_PLAZA_OBSTACLE,
  CASTLE_UPPER_Y,
  DOOR_AREA,
  EXIT_PASSAGE,
  FORECOURT,
  GARDEN_AREAS,
  INNER_STAIR,
  INNER_STAIR_LOWER,
  INNER_STAIR_UPPER,
  OUTER_STAIRS,
} from './castleLayout'
import type { Rect } from './castleLayout'
import {
  ISLAND_BELL,
  WATER_GARDEN_AREAS,
  gardenHeight,
  insideWaterGardenTrunk,
  onIslandFloor,
  onSouthShore,
} from './waterGardenLayout'

/** [minX, maxX, minZ, maxZ] */
export type { Rect }

/** 광장 북쪽 변 왼쪽(11시 쪽) 틈에서 곧게 올라 성 앞마당 단(APRON)에 닿는 참배길(폭 8). */
export const AVENUE: Rect[] = [OUTER_STAIRS.rect]

/**
 * 온천 테라스: 광장 동쪽 바깥에 ONSEN_HEIGHT만큼 돋운 판. 광장 동쪽 변에서 돌계단(ONSEN_STAIRS)으로
 * 오르고, 광장 쪽은 석재 난간으로 열려 있다. 탕·본채·참배길 소품은 모두 이 판 위에 놓인다.
 * 계단은 광장 경계(x 54) 바깥에서 시작해, 광장 걷기 지도(walkable.png)와 겹치지 않는다.
 */
export const ONSEN_HEIGHT = 3.5
export const ONSEN_TERRACE: Rect = [60, 104, -40, 22]
export const ONSEN_WALL_X = ONSEN_TERRACE[0]
export const ONSEN_STAIRS = {
  x0: 54,
  x1: ONSEN_TERRACE[0],
  /** 계단이 놓이는 z 구간. 난간도 이 구간만 열린다. */
  z0: -17,
  z1: -11,
  steps: 7,
} as const
export const ONSEN_ACCESS: Rect[] = [
  [ONSEN_STAIRS.x0, ONSEN_STAIRS.x1, ONSEN_STAIRS.z0, ONSEN_STAIRS.z1],
]
/** 걸을 수 있는 온천 앞마당. 동쪽 본채의 기단과 현관은 제외한다. */
const ONSEN_YARD: Rect = [60, 80.5, -27, 20.5]
/** 탕 북쪽 앞마당: 후지산을 마주 보는 북쪽 난간 앞까지. 달걀 삶기 시설이 선다. 서버 AREAS와 같다. */
const ONSEN_NORTH_YARD: Rect = [60, 80.5, -38.8, -27]
/** 지형·나무·마을 배치에서 비우는 온천 구역(계단 포함). */
export const ONSEN_SITE: Rect = [ONSEN_STAIRS.x0, 104, -40, 22]

/** 성은 광장 북서쪽에 높은 기단 위로 선다. 지형이 평평하게 유지되는 구역: 광장, 참배길, 성·온천 부지. */
export const CASTLE_SITE: Rect = [-75, -21, -108, -36]
const FLAT_AREAS: Rect[] = [
  [WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX, WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ],
  ...AVENUE,
  CASTLE_SITE,
  ONSEN_SITE,
]

/**
 * 방문객이 걸을 수 있는 구역. 서버(WorldRooms.java)의 AREAS와 같아야 한다.
 * 나머지 숲과 언덕은 접근할 수 없다.
 */
export const WALKABLE_AREAS: Rect[] = [
  [WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX, WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ],
  ...AVENUE,
  ...ONSEN_ACCESS,
  [54, 58.8, 15, 21], // Demizuya approach beside the west retaining wall.
  ONSEN_YARD,
  ONSEN_NORTH_YARD,
  APRON,
  FORECOURT,
  DOOR_AREA,
  ...AREAS_1F,
  EXIT_PASSAGE,
  ...GARDEN_AREAS,
  ...WATER_GARDEN_AREAS,
]

/**
 * 성의 2층 구성. 서버(Floors.java)와 같아야 하고 docs/NARU_FLOORS.md의 규칙을 따른다.
 * stair는 두 층에서 모두 걸을 수 있고, 아래·위 끝(landing)에 닿으면 층이 바뀐다.
 * height는 2층 바닥의 절대 높이이고, 1층 바닥은 CASTLE_FLOOR_Y다.
 */
export interface Floors {
  stair: Rect
  lowerLanding: Rect
  upperLanding: Rect
  upperAreas: Rect[]
  /** 2층 바닥의 높이. */
  height: number
}
export const CASTLE_FLOORS: Floors | null = {
  stair: INNER_STAIR,
  lowerLanding: INNER_STAIR_LOWER,
  upperLanding: INNER_STAIR_UPPER,
  upperAreas: AREAS_2F,
  height: CASTLE_UPPER_Y,
}

export function inRect(
  x: number,
  z: number,
  [x0, x1, z0, z1]: Rect,
  margin = 0,
) {
  return (
    x >= x0 - margin && x <= x1 + margin && z >= z0 - margin && z <= z1 + margin
  )
}

export function isWalkable(
  x: number,
  z: number,
  floor = 0,
  floors: Floors | null = CASTLE_FLOORS,
) {
  if (floors && inRect(x, z, floors.stair)) return true
  if (floor > 0) return !!floors?.upperAreas.some((area) => inRect(x, z, area))
  if (inRect(x, z, CASTLE_PLAZA_OBSTACLE))
    return inRect(x, z, OUTER_STAIRS.rect) || inRect(x, z, APRON)
  return (
    !insideWaterGardenTrunk(x, z) &&
    (onSouthShore(x, z) ||
      onIslandFloor(x, z) ||
      WALKABLE_AREAS.some((area) => inRect(x, z, area)))
  )
}

/** 목표가 막혀 있으면 한 축씩 미끄러지고, 그래도 안 되면 제자리에 둔다. */
export function stepToward(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
): [number, number] {
  if (isWalkable(toX, toZ)) return [toX, toZ]
  if (isWalkable(toX, fromZ)) return [toX, fromZ]
  if (isWalkable(fromX, toZ)) return [fromX, toZ]
  return [fromX, fromZ]
}

/**
 * 입장 계단: 남쪽(z 큼)에서 북쪽으로 오르고, 위 단(착지대)에 붉은 도리이가 서며,
 * 도리이를 지나면 반대편 계단으로 내려와 광장에 닿는다.
 */
export const STAIRS = {
  halfWidth: 4.5,
  rise: 0.2,
  run: 0.8,
  upSteps: 6,
  downSteps: 5,
  bottomZ: 32.6, // 올라가는 계단의 맨 아래
  landingDepth: 2.6,
}
/**
 * 입장 계단을 쓸지. false면 계단과 착지대 없이 평평한 길 위에 도리이가 바로 선다.
 * (초안: 입구 기둥 쪽 계단 없애기. 계단 치수는 다시 켤 때를 위해 그대로 둔다.)
 */
export const ENTRY_STAIRS = false
export const STAIRS_TOP_Z = STAIRS.bottomZ - STAIRS.upSteps * STAIRS.run
export const LANDING_END_Z = STAIRS_TOP_Z - STAIRS.landingDepth
export const STAIRS_END_Z = LANDING_END_Z - STAIRS.downSteps * STAIRS.run
export const LANDING_HEIGHT = STAIRS.rise * STAIRS.upSteps // 1.2
/** 도리이 기둥이 서는 높이: 계단이 있으면 착지대 위, 없으면 바닥. */
export const TORII_BASE_Y = ENTRY_STAIRS ? LANDING_HEIGHT : 0
/** 도리이는 착지대 한가운데에 선다. */
export const TORII_Z = (STAIRS_TOP_Z + LANDING_END_Z) / 2 + 1.5

// Referenced by the server's plaza collision check.
export const CHERRY_POSITION: [number, number, number] = [-7.8, 0, 2.5]

export const ZONES = {
  fortune: [-49.3, 10],
  wish: [-52.7, -10],
  bell: [ISLAND_BELL.x, ISLAND_BELL.z],
  // 첫 탕: 입구 계단에서 달걀 마당(북쪽)으로 가는 길이 넓도록 본채 쪽(동쪽)으로 물려 둔다.
  rest: [72, -16],
} as const

export const WEST_EXPERIENCE_APPROACH = {
  fortune: { x: ZONES.fortune[0] + 4.5, z: ZONES.fortune[1] },
  wish: { x: ZONES.wish[0] + 5.8, z: ZONES.wish[1] },
}
export const ONSEN_HOUSE = { x: 91.5, z: -9, yaw: -Math.PI / 2 }
/** 본채(기단 포함) 확대 배율. 계란 삶기 건물에 맞춰 두 배로 키웠다. */
export const ONSEN_HOUSE_SCALE = 2
export const ONSEN_BATH_YAW = Math.PI / 2
// 남쪽 돌계단 앞에서 멈추고, 탕으로는 직접 걸어 들어간다.
export const ONSEN_ENTRY_APPROACH = {
  x: ZONES.rest[0] - 1,
  z: ZONES.rest[1] + 11,
}

/** (x, z) 지점에서 걷는 사람 발밑의 높이: 계단 위면 계단 높이, 아니면 바닥. */
function center([x0, x1, z0, z1]: Rect) {
  return { x: (x0 + x1) / 2, z: (z0 + z1) / 2 }
}

/** 계단 위의 위치 비율(0 = 아래 끝, 1 = 위 끝)로 높이를 이어 준다. */
function stairHeight(x: number, z: number, floors: Floors) {
  const from = center(floors.lowerLanding)
  const to = center(floors.upperLanding)
  const run = Math.hypot(to.x - from.x, to.z - from.z)
  const t =
    ((x - from.x) * (to.x - from.x) + (z - from.z) * (to.z - from.z)) /
    (run * run)
  return (
    CASTLE_FLOOR_Y +
    (floors.height - CASTLE_FLOOR_Y) * Math.max(0, Math.min(1, t))
  )
}

/** floor는 서버가 정한 층이다(0 = 1층, 1 = 2층). 같은 (x, z)라도 층에 따라 높이가 다르다. */
export function groundHeight(
  x: number,
  z: number,
  floor = 0,
  floors: Floors | null = CASTLE_FLOORS,
) {
  if (floors) {
    if (inRect(x, z, floors.stair)) return stairHeight(x, z, floors)
    if (floor > 0) return floors.height
  }
  if (inRect(x, z, OUTER_STAIRS.rect)) {
    const [, , top, bottom] = OUTER_STAIRS.rect
    const run = (bottom - top) / OUTER_STAIRS.steps
    const index = Math.floor((bottom - z) / run)
    return OUTER_STAIRS.rise * (Math.min(index, OUTER_STAIRS.steps - 1) + 1)
  }
  if (inRect(x, z, APRON) || inRect(x, z, FORECOURT) || inRect(x, z, DOOR_AREA))
    return CASTLE_FLOOR_Y
  if (AREAS_1F.some((area) => inRect(x, z, area))) return CASTLE_FLOOR_Y
  if (
    inRect(x, z, EXIT_PASSAGE) ||
    GARDEN_AREAS.some((area) => inRect(x, z, area))
  )
    return CASTLE_FLOOR_Y
  if (inRect(x, z, ONSEN_TERRACE)) return ONSEN_HEIGHT
  if (inRect(x, z, ONSEN_ACCESS[0])) {
    const { x0, x1, steps } = ONSEN_STAIRS
    const index = Math.floor(((x - x0) / (x1 - x0)) * steps)
    return (ONSEN_HEIGHT / steps) * (Math.min(index, steps - 1) + 1)
  }
  if (z <= WORLD_BOUNDS.minZ) {
    const garden = gardenHeight(x, z, elevation(x, z))
    if (garden !== undefined) return garden
  }
  if (!ENTRY_STAIRS) return 0
  if (Math.abs(x) > STAIRS.halfWidth || z >= STAIRS.bottomZ) return 0
  const { rise, run, upSteps } = STAIRS
  if (z >= STAIRS_TOP_Z) {
    const index = Math.floor((STAIRS.bottomZ - z) / run)
    return rise * (Math.min(index, upSteps - 1) + 1)
  }
  if (z >= LANDING_END_Z) return LANDING_HEIGHT
  if (z >= STAIRS_END_Z) {
    const index = Math.floor((LANDING_END_Z - z) / run)
    return Math.max(0, rise * (upSteps - index - 1))
  }
  return 0
}

/** 평평한 구역(광장, 참배길, 성·온천 부지)에서 얼마나 멀리 떨어졌는지(m). 구역 안은 0. */
export function distanceBeyondFlat(x: number, z: number) {
  return Math.min(
    ...FLAT_AREAS.map(([x0, x1, z0, z1]) =>
      Math.max(x0 - x, x - x1, z0 - z, z - z1, 0),
    ),
  )
}

// 평평한 구역(광장, 참배길, 성 부지) 바깥으로 갈수록 언덕이 솟는다.
export function elevation(x: number, z: number) {
  const beyond = distanceBeyondFlat(x, z)
  const rise = Math.min(beyond / 18, 1)
  const wave = Math.sin(x * 0.064 + Math.cos(z * 0.047) * 1.7)
  return -0.045 + rise * rise * (1.8 + wave * 0.77 + Math.sin(z * 0.08) * 0.5)
}
