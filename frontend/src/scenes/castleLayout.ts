/**
 * 성 배치 수치(월드 좌표, m). Castle.tsx, 실내 장면, terrain.ts, 서버 Floors.java·WorldRooms.AREAS가
 * 함께 쓰므로, 값을 바꾸면 서버의 같은 수치도 맞춘다.
 * Rect는 [minX, maxX, minZ, maxZ]다.
 */
export type Rect = readonly [number, number, number, number]

/** 약수문 중심을 기존 바깥 계단의 첫 단(z -38.1)에 맞춘다. */
const CASTLE_FORWARD_Z = 14
const castleZ = (z: number) => z + CASTLE_FORWARD_Z

/** 기단과 천수각 그룹의 스케일(원래 모델 단위 → m). */
export const CASTLE_SCALE = 0.88
/** 기단 중심. 앞쪽 약수문과 참배 계단을 포함해 전진한 위치. */
export const CASTLE_BASE_CENTER: readonly [number, number] = [
  -48,
  castleZ(-75.5),
]
/** 기단 윗면 높이 = 성 1층 바닥 높이. */
export const CASTLE_FLOOR_Y = 5
/** 천수각 중심. 앞마당 공간을 위해 기단 중심에서 4.4m 뒤로 물렸다. */
export const CASTLE_TOWER: readonly [number, number] = [-48, castleZ(-79.9)]

/** 층 한 칸의 원래 모델 치수(폭은 기존보다 20% 넓고, 네 단의 합계 높이는 약 2.71m 높다). 층 사이에 EAVE_GAP의 처마가 낀다. */
const RAW_TIERS = [
  { width: 38.4, depth: 24, height: 7.97 },
  { width: 30, depth: 19, height: 6.67 },
  { width: 22.8, depth: 15, height: 5.97 },
  { width: 15.6, depth: 11, height: 5.47 },
] as const
const EAVE_GAP = 2

/** 기단 윗면(월드). 돌담 원통의 반지름(원래 단위) 31이 사각뿔대의 윗변이 된다. */
const BASE_TOP_HALF = 31 * Math.SQRT1_2 * CASTLE_SCALE
export const BASE_TOP = {
  x0: CASTLE_BASE_CENTER[0] - BASE_TOP_HALF,
  x1: CASTLE_BASE_CENTER[0] + BASE_TOP_HALF,
  z0: CASTLE_BASE_CENTER[1] - BASE_TOP_HALF,
  z1: CASTLE_BASE_CENTER[1] + BASE_TOP_HALF,
}

export interface TierBox {
  /** 벽 바깥 면. */
  x0: number
  x1: number
  z0: number
  z1: number
  /** 벽 아래·위 높이(월드). */
  y0: number
  y1: number
  width: number
  depth: number
  /** 지붕이 처마까지 뻗는 반 폭·반 깊이(월드). */
  roofHalfWidth: number
  roofHalfDepth: number
}

export const CASTLE_TIER_BOXES: TierBox[] = (() => {
  let base = CASTLE_FLOOR_Y / CASTLE_SCALE
  return RAW_TIERS.map((tier) => {
    const width = tier.width * CASTLE_SCALE
    const depth = tier.depth * CASTLE_SCALE
    const box: TierBox = {
      x0: CASTLE_TOWER[0] - width / 2,
      x1: CASTLE_TOWER[0] + width / 2,
      z0: CASTLE_TOWER[1] - depth / 2,
      z1: CASTLE_TOWER[1] + depth / 2,
      y0: base * CASTLE_SCALE,
      y1: (base + tier.height) * CASTLE_SCALE,
      width,
      depth,
      roofHalfWidth: ((tier.width + 8) / 2) * CASTLE_SCALE,
      roofHalfDepth: ((tier.depth + 8) / 2) * CASTLE_SCALE,
    }
    base += tier.height + EAVE_GAP
    return box
  })
})()

/** 천수각 꼭대기(샤치호코 끝) 높이의 기준. */
export const CASTLE_TOP_Y =
  (CASTLE_TIER_BOXES[3].y1 / CASTLE_SCALE + 3.4) * CASTLE_SCALE

/** 1·2층 벽 두께. */
export const WALL_1F = 0.34
export const WALL_2F = 0.3

const t1 = CASTLE_TIER_BOXES[0]
const t2 = CASTLE_TIER_BOXES[1]

/** 1층 안쪽 면(벽 두께를 뺀 값). */
export const INNER_1F = {
  x0: t1.x0 + WALL_1F,
  x1: t1.x1 - WALL_1F,
  z0: t1.z0 + WALL_1F,
  z1: t1.z1 - WALL_1F,
}
/** 2층 안쪽 면. */
export const INNER_2F = {
  x0: t2.x0 + WALL_2F,
  x1: t2.x1 - WALL_2F,
  z0: t2.z0 + WALL_2F,
  z1: t2.z1 - WALL_2F,
}

/** 2층 바닥 높이(2층 벽 아래). */
export const CASTLE_UPPER_Y = t2.y0

/** 세 방의 경계 z(북에서 남으로): 일지간(상단) / 이지간 / 삼지간. */
export const ROOM_Z = {
  dais: [INNER_1F.z0, INNER_1F.z0 + 8.5],
  middle: [INNER_1F.z0 + 8.5, INNER_1F.z0 + 14.5],
  entry: [INNER_1F.z0 + 14.5, INNER_1F.z1],
} as const

/** 현관 문은 성 중심축에 놓인다. */
export const DOOR_WIDTH = 4
export const DOOR_HEIGHT = 4.2

/* ------------------------- 바깥: 계단, 문, 앞마당 ------------------------- */

/** 기단 앞으로 내민 앞마당 단의 정면 z. 계단은 여기서 시작해 광장 쪽으로 내려간다. */
export const APRON_FRONT_Z = castleZ(-50)

/** 참배길 돌계단: 앞마당 단에서 광장 쪽으로 내려오는 30단. */
export const OUTER_STAIRS = {
  rect: [-52, -44, APRON_FRONT_Z, castleZ(-38.1)] as Rect,
  steps: 30,
  rise: CASTLE_FLOOR_Y / 30,
}
/** 기단 윗면 앞마당(걸을 수 있는 구역). 계단 끝에서 천수각 현관 앞까지. */
export const FORECOURT: Rect = [BASE_TOP.x0, BASE_TOP.x1, t1.z1, castleZ(-56.2)]
/** 기단 앞면에서 계단 쪽으로 내민 석단. 약수문과 계단 시작점이 이 위에 있다. */
export const APRON: Rect = [-57, -39, castleZ(-56.2), APRON_FRONT_Z]
/** 광장 안에서 높은 석단과 계단 날개벽이 차지하는 영역. */
export const CASTLE_PLAZA_OBSTACLE: Rect = [
  APRON[0],
  APRON[1],
  -38,
  OUTER_STAIRS.rect[3],
]
/** 약수문: 기둥 네 개, 박공 지붕. 앞마당 단의 앞쪽에 서서 계단 시작점을 이룬다. */
export const GATE = {
  x: -48,
  z0: castleZ(-53.2),
  z1: castleZ(-51),
  halfWidth: 6.5,
  height: 10,
}

/* ------------------------- 안: 1층과 2층 걷기 구역 ------------------------- */

/**
 * 안쪽 계단은 현관 오른쪽에서 시작해 북쪽으로 오른다.
 * 칸막이 벽으로 대청과 나뉘며, 1층에서는 남쪽 끝으로 진입한다.
 */
export const STAIR_X: readonly [number, number] = [-38.6, -35.2]
export const STAIR_Z: readonly [number, number] = [
  castleZ(-85.7),
  castleZ(-72.2),
]
export const INNER_STAIR: Rect = [
  STAIR_X[0],
  STAIR_X[1],
  STAIR_Z[0],
  STAIR_Z[1],
]
export const INNER_STAIR_LOWER: Rect = [
  STAIR_X[0],
  STAIR_X[1],
  STAIR_Z[1] - 0.6,
  STAIR_Z[1],
]
export const INNER_STAIR_UPPER: Rect = [
  STAIR_X[0],
  STAIR_X[1],
  STAIR_Z[0],
  STAIR_Z[0] + 0.6,
]
export const INNER_STAIR_STEPS = 33
/** 칸막이 벽(계단통 서쪽 벽)의 방 쪽 면. 방(일지간·이지간·삼지간)의 동쪽 끝이다. */
export const HALL_X1 = STAIR_X[0] - 0.6
/** 계단통 서쪽 벽이 시작하는 z. 이 남쪽은 입구로 열려 있다. */
export const STAIR_ENTRY_Z = castleZ(-73.6)

export const DOOR_AREA: Rect = [
  CASTLE_TOWER[0] - DOOR_WIDTH / 2,
  CASTLE_TOWER[0] + DOOR_WIDTH / 2,
  t1.z1 - 0.4,
  t1.z1 + 0.1,
]

/** 1층(바닥 5.0m)을 걸을 수 있는 구역. 계단통은 벽으로 막고 남쪽 입구로 이어진다. */
export const AREAS_1F: Rect[] = [
  [INNER_1F.x0, HALL_X1, INNER_1F.z0, INNER_1F.z1],
  [HALL_X1, STAIR_X[1], STAIR_ENTRY_Z, INNER_1F.z1],
  [STAIR_X[1], INNER_1F.x1, STAIR_Z[1], INNER_1F.z1],
]

export const CASTLE_GROUND_AREAS = [
  OUTER_STAIRS.rect,
  APRON,
  FORECOURT,
  DOOR_AREA,
  INNER_STAIR,
  ...AREAS_1F,
]
export const CASTLE_ENTRY_Z = OUTER_STAIRS.rect[3]

/** 2층 남쪽·동쪽 회랑의 반 폭(성 중심 기준)과 남쪽 회랑 깊이. */
export const BALCONY_X = 15.2
export const DECK_OUT = 3

/** 2층(바닥 13.77m)을 걸을 수 있는 구역: 방, 계단 위 착지 공간, 남·동쪽 회랑. */
export const AREAS_2F: Rect[] = [
  [INNER_2F.x0, STAIR_X[0], INNER_2F.z0, INNER_2F.z1],
  [STAIR_X[0], STAIR_X[1], INNER_2F.z0, INNER_STAIR_UPPER[3]],
  [STAIR_X[0], STAIR_X[1], STAIR_Z[1], INNER_2F.z1],
  [
    CASTLE_TOWER[0] - BALCONY_X,
    CASTLE_TOWER[0] + BALCONY_X,
    INNER_2F.z1,
    INNER_2F.z1 + DECK_OUT,
  ],
  [STAIR_X[1], CASTLE_TOWER[0] + BALCONY_X, INNER_2F.z0, INNER_2F.z1],
]
