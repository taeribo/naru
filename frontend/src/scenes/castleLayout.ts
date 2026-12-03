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

/* ------------------------- 1층 노 무대와 뒤편 정원 ------------------------- */

const TX = CASTLE_TOWER[0]
const TZ = CASTLE_TOWER[1]

/** 성 중심 기준 좌표(lx, lz)를 월드 좌표 사각형으로 바꾼다. */
const fromTower = (x0: number, x1: number, z0: number, z1: number): Rect => [
  TX + x0,
  TX + x1,
  TZ + z0,
  TZ + z1,
]

/**
 * 노 무대(북쪽 상단). 좌표는 성 중심 기준이다.
 * 본무대 6×6m, 서쪽의 하시가카리(출연 통로), 동쪽의 지우타이자(합창), 뒤쪽 아토자(악사 자리)를 포함한다.
 * 무대 바닥 높이는 STAGE_TOP이고, 걸을 수 없는 구역은 NOH_BLOCKS다.
 */
export const NOH = {
  /** 본무대(바닥에서 STAGE_TOP 높이). */
  stage: [-6, 0, -9.2, -3.2] as Rect,
  /** 뒤쪽 아토자: 악사 네 명이 앉는다. */
  atoza: [-5.6, -0.4, -10.0, -9.2] as Rect,
  /** 동쪽 지우타이자: 합창 여섯 명. */
  jiutai: [0, 1.6, -9.2, -4.0] as Rect,
  /** 서쪽 하시가카리. 끝에 오색 아게마쿠가 걸린다. */
  bridge: [-15.6, -6, -8.8, -7.2] as Rect,
  top: 0.9,
}
/** 무대·하시가카리 영역(걸을 수 없다). 서쪽 막대는 하시가카리와 그 뒤, 동쪽 막대는 무대와 지우타이자. */
export const NOH_BLOCKS: Rect[] = [
  fromTower(-17, -6, -10.4, -7),
  fromTower(-6, 1.8, -10.4, -2.6),
]

/**
 * 북쪽 출구: 정원으로 나가는 큰 열린 문. 성 중심에서 동쪽으로 2.4~8.2m(폭 5.8m)이며
 * 남쪽 현관에서 들어서면 한눈에 정원이 보인다.
 */
export const EXIT_DOOR = {
  x0: TX + 2.4,
  x1: TX + 8.2,
  width: 5.8,
  height: 4.6,
}
/** 출구를 지나는 통로(벽 두께를 포함해 대청과 정원을 잇는다). */
export const EXIT_PASSAGE: Rect = [
  EXIT_DOOR.x0,
  EXIT_DOOR.x1,
  t1.z0 - 0.05,
  INNER_1F.z0 + 0.2,
]

/** 다른 사각형(구멍)을 뺀 나머지를 직사각형 조각으로 돌려준다. 서버 AREAS의 숫자도 이 결과로 만든다. */
function carve(outer: Rect, holes: Rect[]): Rect[] {
  let pieces: Rect[] = [outer]
  for (const [hx0, hx1, hz0, hz1] of holes) {
    pieces = pieces.flatMap(([x0, x1, z0, z1]): Rect[] => {
      if (hx1 <= x0 || hx0 >= x1 || hz1 <= z0 || hz0 >= z1)
        return [[x0, x1, z0, z1]]
      const cut: Rect[] = []
      if (hz0 > z0) cut.push([x0, x1, z0, hz0])
      if (hz1 < z1) cut.push([x0, x1, hz1, z1])
      const midZ0 = Math.max(z0, hz0)
      const midZ1 = Math.min(z1, hz1)
      if (hx0 > x0) cut.push([x0, hx0, midZ0, midZ1])
      if (hx1 < x1) cut.push([hx1, x1, midZ0, midZ1])
      return cut
    })
  }
  return pieces
}

/**
 * 성 뒤편 정원: 기단 윗면과 같은 높이(CASTLE_FLOOR_Y)의 돋운 마당. 가로는 기단 윗면과 같고
 * 북쪽 끝은 GARDEN_Z0다. 연못·가레산스이·다실은 걸을 수 없고, 연못 가운데의 섬은 다리로만 닿는다.
 */
export const GARDEN_Z0 = -106
export const GARDEN: Rect = [BASE_TOP.x0, BASE_TOP.x1, GARDEN_Z0, t1.z0]
export const GARDEN_POND = {
  x: TX - 6,
  z: -95.2,
  radiusX: 7.4,
  radiusZ: 5.4,
  /** 섬 가운데. */
  island: [TX - 5.5, -94] as readonly [number, number],
  islandRadius: 2.2,
}
/** 연못 안쪽 사각형(걸을 수 없다)과 섬, 섬으로 가는 다리. */
const POND_BLOCK: Rect = [TX - 14.5, TX + 2.5, -101.5, -88.8]
export const GARDEN_ISLAND: Rect = [TX - 7.7, TX - 3.3, -96.2, -91.8]
export const GARDEN_BRIDGE: Rect = [TX - 6.5, TX - 4.5, -91.8, -88.8]
/** 서쪽 가레산스이(기단 앞마당에서 옮겨 온 Karesansui). 마루는 동쪽을 향하고, 모래·바위·마루 전체를 걸을 수 없다. */
export const GARDEN_KARESANSUI: Rect = [TX - 18.3, TX - 8.8, -88.8, t1.z0]
/**
 * 동쪽 다실 건물 터(11.2m × 9.6m). 남쪽 면 가운데가 문이고 안으로 들어갈 수 있다.
 * 걸을 수 없는 곳은 벽(TEAHOUSE_WALLS)과 다과상(TEA_TABLE)이며 안쪽 바닥은 걷는다.
 */
export const GARDEN_TEAHOUSE: Rect = [TX + 7.8, TX + 19, -105.6, -96]
const TEA_WALL = 0.4
const TEA_DOOR_WIDTH = 2.6
const TEA_CX = (GARDEN_TEAHOUSE[0] + GARDEN_TEAHOUSE[1]) / 2
const TEA_CZ = (GARDEN_TEAHOUSE[2] + GARDEN_TEAHOUSE[3]) / 2
/** 남쪽 벽의 문 틈(가운데). */
export const TEAHOUSE_DOOR = {
  x0: TEA_CX - TEA_DOOR_WIDTH / 2,
  x1: TEA_CX + TEA_DOOR_WIDTH / 2,
  width: TEA_DOOR_WIDTH,
  height: 3.6,
}
export const TEAHOUSE_WALLS: Rect[] = [
  // 북·서·동쪽 벽과 문 양쪽의 남쪽 벽.
  [
    GARDEN_TEAHOUSE[0],
    GARDEN_TEAHOUSE[1],
    GARDEN_TEAHOUSE[2],
    GARDEN_TEAHOUSE[2] + TEA_WALL,
  ],
  [
    GARDEN_TEAHOUSE[0],
    GARDEN_TEAHOUSE[0] + TEA_WALL,
    GARDEN_TEAHOUSE[2],
    GARDEN_TEAHOUSE[3],
  ],
  [
    GARDEN_TEAHOUSE[1] - TEA_WALL,
    GARDEN_TEAHOUSE[1],
    GARDEN_TEAHOUSE[2],
    GARDEN_TEAHOUSE[3],
  ],
  [
    GARDEN_TEAHOUSE[0],
    TEAHOUSE_DOOR.x0,
    GARDEN_TEAHOUSE[3] - TEA_WALL,
    GARDEN_TEAHOUSE[3],
  ],
  [
    TEAHOUSE_DOOR.x1,
    GARDEN_TEAHOUSE[1],
    GARDEN_TEAHOUSE[3] - TEA_WALL,
    GARDEN_TEAHOUSE[3],
  ],
]
/** 방 한가운데의 다과상(걸을 수 없다). */
export const TEA_TABLE: Rect = [
  TEA_CX - 1.5,
  TEA_CX + 1.5,
  TEA_CZ - 0.2,
  TEA_CZ + 1.0,
]
/** 다실 바닥(다다미 마루) 높이: 마당보다 조금 높다. */
export const TEAHOUSE_FLOOR = 0.16
/** 바닥 방석 자리 4곳: 다과상 남쪽 둘과 북쪽 둘. y는 앉는 면의 월드 높이, yaw는 상을 바라보는 방향. */
export const TEA_SEATS = [
  { x: TEA_CX - 0.8, z: TEA_TABLE[3] + 0.8, yaw: 0 },
  { x: TEA_CX + 0.8, z: TEA_TABLE[3] + 0.8, yaw: 0 },
  { x: TEA_CX - 0.8, z: TEA_TABLE[2] - 0.8, yaw: Math.PI },
  { x: TEA_CX + 0.8, z: TEA_TABLE[2] - 0.8, yaw: Math.PI },
] as const
/** 안쪽 영역(벽 안쪽 면): 다실 안에 있는지 판단한다. */
export const TEAHOUSE_INNER: Rect = [
  GARDEN_TEAHOUSE[0] + TEA_WALL,
  GARDEN_TEAHOUSE[1] - TEA_WALL,
  GARDEN_TEAHOUSE[2] + TEA_WALL,
  GARDEN_TEAHOUSE[3] - TEA_WALL,
]
/** 문 앞 툇마루(에가와). */
export const GARDEN_ENGAWA: Rect = [TX + 2, TX + 8.6, -78.8, t1.z0]

/** 징검돌 길: 에가와 앞에서 다실 문 앞까지, 그리고 서쪽 가레산스이 앞까지. */
export const DOOR_X = (TEAHOUSE_DOOR.x0 + TEAHOUSE_DOOR.x1) / 2
export const EAST_PATH: [number, number][] = [
  [TX + 5.2, -80.4],
  [TX + 8.3, -84],
  [TX + 10.6, -88.2],
  [TX + 12.2, -91.8],
  [DOOR_X, -94.9],
]
export const WEST_PATH: [number, number][] = [
  [TX + 2.2, -80.2],
  [TX - 2, -80.6],
  [TX - 6, -80.2],
  [TX - 7.5, -80.8],
]

export const GARDEN_AREAS: Rect[] = [
  ...carve(GARDEN, [
    POND_BLOCK,
    GARDEN_KARESANSUI,
    ...TEAHOUSE_WALLS,
    TEA_TABLE,
  ]),
  GARDEN_ISLAND,
  GARDEN_BRIDGE,
]

/** 1층(바닥 5.0m)을 걸을 수 있는 구역. 계단통은 벽으로 막고 남쪽 입구로 이어진다. 무대는 제외한다. */
export const AREAS_1F: Rect[] = [
  ...carve([INNER_1F.x0, HALL_X1, INNER_1F.z0, INNER_1F.z1], NOH_BLOCKS),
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
  EXIT_PASSAGE,
  ...GARDEN_AREAS,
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
