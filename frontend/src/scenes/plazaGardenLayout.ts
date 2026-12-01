import { CHERRY_POSITION, ZONES } from './terrain'

/**
 * 광장 안쪽 회유 정원의 배치(순수 데이터). 도리이(z 26.5)에서 북쪽 온천 달걀 우물(-1.5, -31)까지
 * 완만한 S자로 이어지는 참배로, 벚나무를 입구에서 가리는 소나무 차폐 식재, 데미즈야와 호코라 배치.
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
      [-22.4, -1.5],
      [ZONES.fortune[0] + 0.4, ZONES.fortune[1] - 4],
    ],
    width: 3.25,
  },
  {
    points: [
      [-17, -8],
      [-22, -12.4],
      [ZONES.wish[0] + 4, ZONES.wish[1] + 0.8],
    ],
    width: 3.25,
  },
]

/** 소나무 [x, z, 크기]. GardenPines와 같은 배치 단위다. */
export type PineSpot = [x: number, z: number, scale: number]

/** 도리이에서 벚나무가 한눈에 보이지 않게 가리는 군식. 수관 윗부분만 소나무 너머로 보인다. */
export const SCREEN_PINES: PineSpot[] = [
  [-4.6, 13.6, 1.15],
  [-9.8, 11.6, 1.3],
  [-14.4, 14.4, 1.0],
  [-2.2, 8.4, 0.95],
  [-13.2, 9.2, 0.85],
]

/** 호코라(작은 사당) 두 곳과 둘러싼 소나무. yaw는 광장 안쪽을 바라보게 한다. */
export interface Hokora {
  x: number
  z: number
  yaw: number
  pines: PineSpot[]
}
export const HOKORA: Hokora[] = [
  {
    x: 40,
    z: -14,
    yaw: -Math.PI / 2 - 0.2,
    pines: [
      [35.6, -6.8, 1.2],
      [45.4, -8.6, 1.1],
      [46.6, -19.8, 1.3],
      [36.2, -21.4, 1.0],
    ],
  },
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
  [8.8, 16],
  [-3.6, -4],
  [4.6, -12],
  [3.8, -22],
  [-8.6, -27],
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

/** 가장자리 벚나무(가벼운 수관). 큰 벚나무 신목보다 작고 꽃이 적다. */
export const EDGE_CHERRIES: { x: number; z: number; scale: number }[] = [
  { x: -30, z: -4, scale: 0.7 },
  { x: 36, z: -2, scale: 0.75 },
  { x: 12, z: -24, scale: 0.7 },
]
export const EDGE_CHERRY_FLOWERS = 5000
