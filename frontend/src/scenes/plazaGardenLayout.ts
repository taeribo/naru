import { CHERRY_POSITION, WEST_EXPERIENCE_APPROACH } from './terrain'

/**
 * 광장 안쪽 회유 정원의 배치(순수 데이터). 도리이에서 벚나무 마당까지 이어지는 참배로와 외곽 순환 산책길.
 * 걷는 구역은 광장 전체라 서버와 맞출 값은 없다. 길은 보이는 석판이고 막힘은 걷기 지도(walkable.png)가 정한다.
 */
export type Point = [number, number]

export const MAIN_PATH_WIDTH = 5.4

export const YOKOCHO_WIDTH = 3.25
export const LOOP_INWARD_EXTENSION = 1.1

/** 중앙 마당에서 좌우 체험 구역과 후방을 한 바퀴 잇는 산책길. */
export const LOOP_PATH: Point[] = [
  [0, 24],
  [10, 22.8],
  [20, 21.2],
  [29, 20],
  [34, 16.5],
  [37, 9],
  [42.5, 1.5],
  [50, -8],
  [50, -14],
  [44, -23],
  [39, -24],
  [30, -25],
  [22, -30],
  [7, -33],
  [-19, -31],
  [-36, -23],
  [-36, WEST_EXPERIENCE_APPROACH.wish.z],
  [-36, -3],
  [-36, WEST_EXPERIENCE_APPROACH.fortune.z],
  [-30, 17],
  [-27.5, 20.7],
  [-17, 22],
  [-8, 23.5],
]

/** 순환길에서 각 장소의 입구까지 연결하는 짧은 돌길. */
export const BRANCH_PATHS: { points: Point[]; width: number }[] = [
  {
    points: [
      [7, -33],
      [2, -35],
      [0, -38],
    ],
    width: 3.25,
  },
  {
    points: [
      [-36, WEST_EXPERIENCE_APPROACH.fortune.z],
      [WEST_EXPERIENCE_APPROACH.fortune.x, WEST_EXPERIENCE_APPROACH.fortune.z],
    ],
    width: 3.25,
  },
  {
    points: [
      [-36, WEST_EXPERIENCE_APPROACH.wish.z],
      [WEST_EXPERIENCE_APPROACH.wish.x, WEST_EXPERIENCE_APPROACH.wish.z],
    ],
    width: 3.25,
  },
  {
    points: [
      [-36, -23],
      [-43, -23.5],
      [-48, -24.1],
    ],
    width: 3.25,
  },
  {
    points: [
      [50, -14],
      [54, -14],
    ],
    width: 3.25,
  },
  {
    points: [
      [39, -24],
      [39, -25.6],
    ],
    width: 3.25,
  },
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

/** 벚나무 마당 가장자리의 벤치와 석등(벚나무 중심에서 각도·반지름). 동쪽 통과부는 비운다. */
const COURT_CENTER: Point = [CHERRY_POSITION[0], CHERRY_POSITION[2]]
const polar = (angle: number, radius: number): Point => [
  COURT_CENTER[0] + Math.cos(angle) * radius,
  COURT_CENTER[1] + Math.sin(angle) * radius,
]
/** 벤치 앞면(+z)이 벚나무를 향하도록 yaw를 맞춘다. */
export const COURT_BENCH_SCALE = [2.36, 2.16, 2.24] as const
export const COURT_BENCHES = [0.95, 1.32, 1.65].map((turns) => {
  const angle = Math.PI * turns
  const [x, z] = polar(angle, 9.4)
  return { x, z, yaw: Math.atan2(-Math.cos(angle), -Math.sin(angle)) }
})
export const COURT_LANTERNS = [
  polar(Math.PI * 0.22, 10.6),
  polar(Math.PI * 1.87, 10.6),
  polar(Math.PI * 0.85, 10.6),
  polar(Math.PI * 1.15, 10.6),
  polar(Math.PI * 1.5, 10.6),
].map(([x, z]) => ({ x, z }))

/**
 * 입구 서쪽 잉어 연못(예전 마른 정원 자리). 동서로 긴 타원에 가장자리를 조금 일렁이게 한 닫힌 곡선이다.
 * 둘레를 돌이 두르고 안쪽은 걸을 수 없다(navigation.ts가 걷기 지도에 더한다).
 */
export const POND_CENTER: Point = [-30, 35]
/** 서쪽 끝은 광장 담(x -54)과 3m쯤 떼어 사람이 지나갈 길만 남긴다. */
export const POND_HALF = { x: 19, z: 3.9 }
export const POND_CONTROLS: Point[] = Array.from({ length: 12 }, (_, index) => {
  const angle = (index / 12) * Math.PI * 2
  const wobble = 1 + 0.07 * Math.sin(angle * 3 + 1)
  return [
    POND_CENTER[0] + Math.cos(angle) * POND_HALF.x * wobble,
    POND_CENTER[1] + Math.sin(angle) * POND_HALF.z * wobble,
  ] as Point
})

/**
 * 연못을 촘촘히 두르는 조경: 둘레 바깥으로 소나무를 겹겹이 심고(안쪽 줄은 낮은 크기) 사이사이 관목을 채운다.
 * 먹이 주는 자리가 있는 남쪽 한가운데는 비워 둔다.
 */
function pondRing(
  count: number,
  grow: number,
  scaleBase: number,
  phase: number,
  /** 이 둘레 위치(코사인, 사인)에 심을지. */
  keep: (cos: number, sin: number) => boolean,
): PineSpot[] {
  const spots: PineSpot[] = []
  for (let index = 0; index < count; index += 1) {
    const angle = ((index + phase) / count) * Math.PI * 2
    if (!keep(Math.cos(angle), Math.sin(angle))) continue
    const wobble = 1 + 0.35 * Math.sin(index * 2.3 + phase)
    spots.push([
      POND_CENTER[0] + Math.cos(angle) * (POND_HALF.x + grow * wobble),
      POND_CENTER[1] + Math.sin(angle) * (POND_HALF.z + grow * wobble * 0.9),
      scaleBase * (0.85 + 0.3 * Math.abs(Math.sin(index * 1.7 + phase))),
    ])
  }
  return spots
}
/** 소나무는 양쪽 끝에만: 앞쪽(길 쪽)은 열어 두어 먹이 주는 모습이 다른 사람에게 보이게 한다. */
const atEnds = (cos: number, sin: number) => Math.abs(cos) > 0.8 && sin < 0.25
const northAndEnds = (cos: number, sin: number) =>
  sin < -0.2 || Math.abs(cos) > 0.9
export const POND_PINES: PineSpot[] = [
  ...pondRing(70, 4.6, 1.05, 0, atEnds),
  ...pondRing(80, 2.7, 0.62, 0.5, atEnds),
]
/** 소나무 사이를 메우는 낮은 관목 무리(소나무 없이 관목과 돌만 둔다). */
export const POND_FILL: PineSpot[] = pondRing(110, 1.5, 0.75, 0.25, northAndEnds)

/** 먹이 주는 자리: 연못 남쪽 가장자리 바깥에서 북쪽(연못)을 본다. 이 앞은 돌을 비워 둔다. */
export const KOI_SPOT = { x: POND_CENTER[0], z: 40.9, yaw: 0 } as const
/** 먹이가 떨어져 잉어가 모이는 물 위 자리(연못 안쪽 남쪽 가장자리 근처). */
export const KOI_TARGET: Point = [POND_CENTER[0], 37.9]

/** 예전 연못 자리(광장 동쪽). 찍어 둔 걷기 지도에 막힌 칸이 남아 있어 길찾기에서 연다. */
export const OLD_POND = { x: 26, z: -18, radiusX: 9.8, radiusZ: 7.4 }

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
