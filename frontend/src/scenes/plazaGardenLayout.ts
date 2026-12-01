import { CHERRY_POSITION, ZONES } from './terrain'

/**
 * 광장 안쪽 회유 정원의 배치(순수 데이터). 도리이(z 26.5)에서 북쪽 온천 달걀 우물(-1.5, -31)까지
 * 완만한 S자로 이어지는 참배로, 데미즈야와 호코라 배치.
 * 걷는 구역은 광장 전체라 서버와 맞출 값은 없다. 길은 보이는 석판이고 막힘은 걷기 지도(walkable.png)가 정한다.
 */
export type Point = [number, number]

/** 참배로 중심선. 남쪽 도리이 앞은 곧게 이어지고 이후 동쪽으로 한 번, 서쪽으로 한 번 휜다. */
export const MAIN_PATH: Point[] = [
  [0, 33],
  [0, 26],
  [0, 21],
  [3.2, 15],
  [5.6, 9],
  [5.2, 2],
  [2.4, -5],
  [-1.6, -12],
  [-4.6, -19],
  [-3.4, -25],
  [-1.5, -29.5],
  [-0.8, -34],
  [0, -38],
]
export const MAIN_PATH_WIDTH = 5.4

/**
 * 동쪽 가로 골목(요코초): 도리이 안쪽 참배로 동쪽에서 갈라져 동쪽 광장 끝으로 뻗는다.
 * 양옆의 노점·초롱·장식은 laneLayout.ts가 이 선을 따라 놓는다.
 */
export const YOKOCHO_PATH: Point[] = [
  [6.5, 23],
  [12, 23.6],
  [19, 22.4],
  [27, 20.8],
  [35, 20.4],
  [42, 21],
]
/** 서쪽 가로 골목: 같은 자리에서 서쪽으로 뻗어 서쪽 호코라 앞에서 끝난다. */
export const YOKOCHO_WEST_PATH: Point[] = [
  [-6.5, 23],
  [-12, 23.4],
  [-19, 22.2],
  [-27, 21.2],
  [-34, 21.6],
]
export const YOKOCHO_WIDTH = 3.25

/**
 * 순환 동선: 동쪽 골목 끝에서 온천 계단, 오층탑 앞, 북쪽 가장자리를 지나 성 참배길 앞으로 이어지고,
 * 성 앞에서 운세 곁길로 내려와 에마당·운세 수여소로 이어진다.
 * 광장은 열린 바닥이라 이 길은 막힘 없이 걷는 길이 아니라 눈길을 이끄는 돌길이다.
 */
export const LOOP_PATHS: Point[][] = [
  // 동쪽 골목 끝 → 온천 계단 앞
  [
    [42, 21],
    [43, 12],
    [44, 4],
    [48, -4],
    [52, -12],
    [53.5, -14],
  ],
  // 온천 계단 → 오층탑 앞
  [
    [52, -12],
    [50, -20],
    [45, -24.5],
    [41, -24.5],
  ],
  // 오층탑 → 북쪽 가장자리 → 성 참배길 앞
  [
    [41, -24.5],
    [35, -24.8],
    [30, -28],
    [22, -30.5],
    [10, -33.5],
    [0, -36],
    [-12, -35],
    [-30, -33],
    [-35, -27],
    [-40, -22],
    [-46, -22.5],
  ],
  // 성 참배길 앞 → 운세 곁길(-25, -1.5)
  [
    [-46, -22.5],
    [-38, -17],
    [-31, -10],
    [-25, -1.5],
  ],
]

/** 곁길: 종 구역, 운세 구역(벚나무 북쪽을 돌아감), 운세에서 갈라지는 소원패 구역. */
export const BRANCH_PATHS: { points: Point[]; width: number }[] = [
  {
    points: [
      [5.4, 6],
      [13, 6.6],
      [ZONES.bell[0] - 4, ZONES.bell[1]],
    ],
    width: 3.25,
  },
  {
    points: [
      [-1.6, -12],
      [-9, -11],
      [-17, -8],
      [-25, -1.5],
      [ZONES.fortune[0] + 0.4, ZONES.fortune[1] - 4],
    ],
    width: 3.25,
  },
  {
    points: [
      [-17, -8],
      [-20.2, -4.5],
      // 에마당 앞(ZONES.wish에서 WISH_YAW 방향 앞쪽 약 5.8m).
      [-20.6, 0.4],
    ],
    width: 3.25,
  },
  { points: YOKOCHO_PATH, width: YOKOCHO_WIDTH },
  { points: YOKOCHO_WEST_PATH, width: YOKOCHO_WIDTH },
  ...LOOP_PATHS.map((points) => ({ points, width: YOKOCHO_WIDTH })),
]

/** 소나무 [x, z, 크기]. GardenPines와 같은 배치 단위다. */
export type PineSpot = [x: number, z: number, scale: number]

/** 호코라 자리(서쪽 끝)와 둘러싼 소나무. 동쪽 자리는 온천 달걀 찻집이 쓴다. yaw는 광장 안쪽을 바라보게 한다. */
export interface Hokora {
  x: number
  z: number
  yaw: number
  pines: PineSpot[]
}
export const HOKORA: Hokora[] = [
  {
    x: -41,
    z: 22,
    yaw: Math.PI / 2 + 0.25,
    pines: [
      [-45.4, 15.4, 1.15],
      [-45.6, 28.6, 1.25],
      [-37.4, 29.8, 0.95],
    ],
  },
]

export const DEMIZUYA = { x: 14.6, z: 11.6, yaw: 0.35 }

/** 벚나무 마당 가장자리의 벤치와 석등(벚나무 중심에서 각도·반지름). 길 쪽(동쪽)은 비운다. */
const COURT_CENTER: Point = [CHERRY_POSITION[0], CHERRY_POSITION[2]]
const polar = (angle: number, radius: number): Point => [
  COURT_CENTER[0] + Math.cos(angle) * radius,
  COURT_CENTER[1] + Math.sin(angle) * radius,
]
/** 벤치 앞면(+z)이 벚나무를 향하도록 yaw를 맞춘다. */
export const COURT_BENCHES = [0.95, 1.32, 1.65].map((turns) => {
  const angle = Math.PI * turns
  const [x, z] = polar(angle, 9.4)
  return { x, z, yaw: Math.atan2(-Math.cos(angle), -Math.sin(angle)) }
})
export const COURT_LANTERNS = [
  polar(Math.PI * 0.85, 10.6),
  polar(Math.PI * 1.15, 10.6),
  polar(Math.PI * 1.5, 10.6),
].map(([x, z]) => ({ x, z }))

/** 정원석 군: 길 안쪽 굽이마다 크고 작은 돌 세 개와 관목을 모아 둔다(참배로·곁길과 겹치지 않는 자리). */
export const ROCK_GROUPS: Point[] = [
  [-3.6, -4],
  [4.6, -12],
  [3.8, -22],
  [-10.8, -24.6],
]

/**
 * 광장 동쪽 정원 연못(얼어 가는 못). 제어점은 시계 방향의 닫힌 곡선이다.
 * 둘레를 돌이 두르고 안쪽은 걸을 수 없다(navigation.ts가 걷기 지도에 더한다).
 */
export const POND_CENTER: Point = [26, -18]
export const POND_CONTROLS: Point[] = [
  [33.4, -18],
  [31.6, -14.4],
  [27, -13],
  [21.6, -14.2],
  [18.6, -18],
  [20.6, -22],
  [26, -23.2],
  [31.4, -21.6],
]
/** 연못 가의 석등(남쪽 물가, 광장 쪽). */
export const POND_LANTERN: Point = [24.4, -11.4]

/** 점이 연못 안쪽(둘레 돌보다 margin만큼 안)인지. 제어점 다각형으로 대략 판정한다. */
export function insidePond(x: number, z: number, margin = 0) {
  let inside = false
  const count = POND_CONTROLS.length
  for (let i = 0, j = count - 1; i < count; j = i, i += 1) {
    const [xi, zi] = POND_CONTROLS[i]
    const [xj, zj] = POND_CONTROLS[j]
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi)
      inside = !inside
  }
  if (!inside) return false
  if (margin <= 0) return true
  return !POND_CONTROLS.some((_, i) => {
    const [ax, az] = POND_CONTROLS[i]
    const [bx, bz] = POND_CONTROLS[(i + 1) % count]
    const dx = bx - ax
    const dz = bz - az
    const t = Math.max(
      0,
      Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)),
    )
    return Math.hypot(x - (ax + dx * t), z - (az + dz * t)) < margin
  })
}

/** 도리이 바로 안쪽에서 길을 지키는 코마이누 한 쌍. 정면(+z)이 스폰 쪽을 보고 길 안쪽으로 살짝 튼다. */
export interface KomainuSpot {
  x: number
  z: number
  yaw: number
  /** 입을 벌린 쪽(아). false면 입을 다문 쪽(훔). */
  open: boolean
}
export const KOMAINU: KomainuSpot[] = [
  { x: -3.9, z: 23.6, yaw: 0.35, open: true },
  { x: 3.9, z: 23.6, yaw: -0.35, open: false },
]
/** 코마이누 받침 둘레에서 걷지 않는 반경(m). */
const KOMAINU_BLOCK_RADIUS = 1.1

/** 참배로 길이를 따라 s(m)만큼 간 곳의 위치와 진행 방향 단위벡터. */
function alongMainPath(s: number) {
  let rest = s
  for (let index = 1; index < MAIN_PATH.length; index += 1) {
    const [ax, az] = MAIN_PATH[index - 1]
    const [bx, bz] = MAIN_PATH[index]
    const length = Math.hypot(bx - ax, bz - az)
    if (rest <= length || index === MAIN_PATH.length - 1) {
      const t = rest / length
      return {
        x: ax + (bx - ax) * t,
        z: az + (bz - az) * t,
        tx: (bx - ax) / length,
        tz: (bz - az) / length,
      }
    }
    rest -= length
  }
  throw new Error('MAIN_PATH needs at least two points')
}

/** 참배로 양옆에 마주 서는 석등 [x, z, yaw]. 소나무·정원석과 겹치는 자리는 뺀다. */
const LANTERN_ROW_OFFSET = MAIN_PATH_WIDTH / 2 + 1.0
const LANTERN_CLEARANCE = 2.2
export const SANDO_LANTERNS: { x: number; z: number; yaw: number }[] = [
  14, 20, 25,
]
  .flatMap((s) => {
    const { x, z, tx, tz } = alongMainPath(s)
    return [-1, 1].map((side) => ({
      x: x + -tz * side * LANTERN_ROW_OFFSET,
      z: z + tx * side * LANTERN_ROW_OFFSET,
      yaw: Math.atan2(tx, tz),
    }))
  })
  .filter(
    ({ x, z }) =>
      !ROCK_GROUPS.some(
        ([ox, oz]) => Math.hypot(x - ox, z - oz) < LANTERN_CLEARANCE,
      ),
  )
const SANDO_LANTERN_BLOCK_RADIUS = 0.7

/** 코마이누·참배로 석등처럼 길찾기에서 비켜 가는 작은 소품 둘레인지. */
export function insideSandoProp(x: number, z: number) {
  return (
    KOMAINU.some(
      (spot) => Math.hypot(x - spot.x, z - spot.z) < KOMAINU_BLOCK_RADIUS,
    ) ||
    SANDO_LANTERNS.some(
      (spot) => Math.hypot(x - spot.x, z - spot.z) < SANDO_LANTERN_BLOCK_RADIUS,
    )
  )
}
