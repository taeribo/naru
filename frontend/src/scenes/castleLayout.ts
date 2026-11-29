/**
 * 성 배치 수치(월드 좌표, m). Castle.tsx, 실내 장면, terrain.ts, 서버 Floors.java·WorldRooms.AREAS가
 * 함께 쓰므로, 값을 바꾸면 서버의 같은 수치도 맞춘다.
 * Rect는 [minX, maxX, minZ, maxZ]다.
 */
export type Rect = readonly [number, number, number, number]

/** 기단과 천수각 그룹의 스케일(원래 모델 단위 → m). */
export const CASTLE_SCALE = 0.88
/** 기단 중심. 아래 앞면이 참배길 끝(z −50)에 닿는다. 성 평면은 처음 설계의 2배다. */
export const CASTLE_BASE_CENTER: readonly [number, number] = [-48, -75.5]
/** 기단 윗면 높이 = 성 1층 바닥 높이. */
export const CASTLE_FLOOR_Y = 5
/** 천수각 중심. 앞마당 공간을 위해 기단 중심에서 4.4m 뒤로 물렸다. */
export const CASTLE_TOWER: readonly [number, number] = [-48, -79.9]

/** 층 한 칸의 원래 모델 치수(평면은 처음의 2배, 높이는 1.3배). 층 사이에 EAVE_GAP의 처마가 낀다. */
const RAW_TIERS = [
  { width: 32, depth: 24, height: 7.2 },
  { width: 25, depth: 19, height: 5.9 },
  { width: 19, depth: 15, height: 5.2 },
  { width: 13, depth: 11, height: 4.7 },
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

/** 세 방의 경계 z(북에서 남으로): 일지간(상단) / 이지간 / 삼지간. 상단은 한 단 높다. */
export const ROOM_Z = {
  dais: [INNER_1F.z0, INNER_1F.z0 + 8.5],
  middle: [INNER_1F.z0 + 8.5, INNER_1F.z0 + 14.5],
  entry: [INNER_1F.z0 + 14.5, INNER_1F.z1],
} as const
export const DAIS_RISE = 0.3

/** 현관 문은 성 중심축에 놓인다. */
export const DOOR_WIDTH = 4
export const DOOR_HEIGHT = 4.2

/* ------------------------- 바깥: 계단, 문, 앞마당 ------------------------- */

/** 참배길 돌계단: 광장 북쪽 변(z −38)에서 기단 윗면까지 30단. */
export const OUTER_STAIRS = {
  rect: [-52, -44, -56.2, -38.1] as Rect,
  steps: 30,
  rise: CASTLE_FLOOR_Y / 30,
}
/** 기단 윗면 앞마당(걸을 수 있는 구역). 계단 끝에서 천수각 현관 앞까지. */
export const FORECOURT: Rect = [BASE_TOP.x0, BASE_TOP.x1, t1.z1, -56.2]
/** 약수문: 기둥 네 개, 박공 지붕. */
export const GATE = {
  x: -48,
  z0: -58.8,
  z1: -56.6,
  halfWidth: 6.5,
  height: 10,
}

/* ------------------------- 안: 1층과 2층 걷기 구역 ------------------------- */

/**
 * 안쪽 계단(직선, 남쪽으로 오른다). 입구(아래 끝)는 1층 대청 북동쪽 모서리에 있고,
 * 위 끝은 2층 방 남동쪽으로 오른다. 서쪽 방과는 칸막이 벽으로 나뉘고, 북쪽 끝에서만 열린다.
 */
export const STAIR_X: readonly [number, number] = [-40.8, -37.4]
export const STAIR_Z: readonly [number, number] = [-89.8, -74.5]
export const INNER_STAIR: Rect = [
  STAIR_X[0],
  STAIR_X[1],
  STAIR_Z[0],
  STAIR_Z[1],
]
export const INNER_STAIR_LOWER: Rect = [
  STAIR_X[0],
  STAIR_X[1],
  STAIR_Z[0],
  STAIR_Z[0] + 0.6,
]
export const INNER_STAIR_UPPER: Rect = [
  STAIR_X[0],
  STAIR_X[1],
  STAIR_Z[1] - 0.6,
  STAIR_Z[1],
]
export const INNER_STAIR_STEPS = 30
/** 칸막이 벽(계단통 서쪽 벽)의 방 쪽 면. 방(일지간·이지간·삼지간)의 동쪽 끝이다. */
export const HALL_X1 = STAIR_X[0] - 0.6
/** 계단통 서쪽 벽이 시작하는 z. 이 북쪽은 입구로 열려 있다. */
export const STAIR_ENTRY_Z = -87.7
/** 계단통 동쪽 벽 두께와 남쪽 끝벽 두께. */
export const STAIR_WALL = 0.4
/** 계단 위 끝의 끝벽 남쪽 면. 이 남쪽부터 1층을 걸을 수 있다. */
export const STAIR_CAP_Z = STAIR_Z[1] + 0.6

export const DOOR_AREA: Rect = [
  CASTLE_TOWER[0] - DOOR_WIDTH / 2,
  CASTLE_TOWER[0] + DOOR_WIDTH / 2,
  t1.z1 - 0.4,
  t1.z1 + 0.1,
]

/** 1층(바닥 5.0m)을 걸을 수 있는 구역. 계단통은 벽으로 막고 북쪽 입구로만 이어진다. */
export const AREAS_1F: Rect[] = [
  [INNER_1F.x0, HALL_X1, INNER_1F.z0, INNER_1F.z1],
  [HALL_X1, INNER_1F.x1, INNER_1F.z0, STAIR_ENTRY_Z],
  [STAIR_X[1] + STAIR_WALL, INNER_1F.x1, STAIR_ENTRY_Z, INNER_1F.z1],
  [HALL_X1, STAIR_X[1] + STAIR_WALL, STAIR_CAP_Z, INNER_1F.z1],
]

/** 2층(바닥 13.1m)에서 계단 구멍이 뚫리는 구간(계단 위 끝 2.6m). */
export const UPPER_HOLE_Z: readonly [number, number] = [
  STAIR_Z[1] - 2.6,
  STAIR_Z[1],
]
/** 2층 남쪽·동쪽 회랑의 반 폭(성 중심 기준)과 남쪽 회랑 깊이. */
export const BALCONY_X = 13
export const DECK_OUT = 3

/** 2층(바닥 13.1m)을 걸을 수 있는 구역: 방, 계단 끝 옆 띠, 남·동쪽 회랑. */
export const AREAS_2F: Rect[] = [
  [INNER_2F.x0, HALL_X1, INNER_2F.z0, INNER_2F.z1],
  [HALL_X1, INNER_2F.x1, STAIR_Z[1], INNER_2F.z1],
  [
    CASTLE_TOWER[0] - BALCONY_X,
    CASTLE_TOWER[0] + BALCONY_X,
    INNER_2F.z1,
    INNER_2F.z1 + DECK_OUT,
  ],
  [INNER_2F.x1, CASTLE_TOWER[0] + BALCONY_X, INNER_2F.z0, INNER_2F.z1],
]
