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
    // 운세 수여소를 바라볼 때 왼쪽(북쪽) 옆, 지붕 끝 바로 바깥. 앞마당은 비워 둔다.
    pines: [[-49, 22.8, 1.15]],
  },
]

/** 데미즈야(손 씻고 샘물 마시는 돌 수반): 온천 담장 앞, 동쪽 노점 줄이 시작되기 전 북쪽 여유 공간. */
// 크기를 키우면서 남쪽 노점 줄·동쪽 온천 담장과 띄우려고 북서쪽으로 조금 옮겼다(예전 55.5, 18).
export const DEMIZUYA = { x: 54, z: 15.5, yaw: 0 }
/**
 * 가로·깊이는 넉넉히 키우고 세로는 그대로 둔다(지붕 높이를 옆 노점과 맞췄고, 물 마시는 동작이 수반
 * 높이에 맞춰져 있다).
 */
export const DEMIZUYA_SCALE = [2.6, 1.45, 2.6] as const

/** 벚나무 마당 가장자리의 벤치와 석등(벚나무 중심에서 각도·반지름). 동쪽 통과부는 비운다. */
const COURT_CENTER: Point = [CHERRY_POSITION[0], CHERRY_POSITION[2]]
const polar = (angle: number, radius: number): Point => [
  COURT_CENTER[0] + Math.cos(angle) * radius,
  COURT_CENTER[1] + Math.sin(angle) * radius,
]
/** 벤치 앞면(+z)이 벚나무를 향하도록 yaw를 맞춘다. */
export const COURT_BENCH_SCALE = [2.36, 2.16, 2.24] as const
// 서쪽(0.95π) 벤치는 벚나무 앞 시야를 위해 뺐다.
export const COURT_BENCHES = [1.32, 1.65].map((turns) => {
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
  // 남쪽(입구 쪽) 마당 가장자리
  polar(Math.PI * 0.5, 10.6),
].map(([x, z]) => ({ x, z }))

/**
 * 입구 서쪽 잉어 연못(예전 마른 정원 자리). 동서로 긴 타원에 가장자리를 조금 일렁이게 한 닫힌 곡선이다.
 * 둘레를 돌이 두르고 안쪽은 걸을 수 없다(navigation.ts가 걷기 지도에 더한다).
 */
export const POND_CENTER: Point = [-33.2, 35]
/** 입구 노점 뒤까지 동쪽 끝을 줄이고 서쪽 담 옆 통로를 남긴다. */
export const POND_HALF = { x: 16.2, z: 5.85 }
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
/** 낮은 관목은 연못 뒤(남쪽) 가장자리에만: 광장 쪽 앞면과 서쪽 통로는 열어 두어 먹이 주는 모습이 보이게 한다. */
const southOnly = (_cos: number, sin: number) => sin > 0.35
/** 대나무 담장 앞을 메우는 낮은 관목 무리(소나무 없이 관목과 돌만 둔다). */
export const POND_FILL: PineSpot[] = pondRing(110, 1.5, 0.75, 0.25, southOnly)

/** 연못 안 작은 돌 분수(대나무 물받이)와 연못을 바라볼 때 오른쪽(서쪽)에 선 물레방아의 자리. */
export const POND_FOUNTAIN: Point = [-19, 35.2]
export const POND_WHEEL: Point = [-41.5, 39.1]

/** 먹이 주는 자리: 연못 남쪽 가장자리 바깥에서 북쪽(연못)을 본다. 이 앞은 돌을 비워 둔다. */
export const KOI_SPOT = { x: POND_CENTER[0], z: 40.9, yaw: 0 } as const
/** 먹이가 떨어져 잉어가 모이는 물 위 자리(연못 안쪽 남쪽 가장자리 근처). */
export const KOI_TARGET: Point = [POND_CENTER[0], 37.9]

/** 예전 연못 자리(광장 동쪽). 찍어 둔 걷기 지도에 막힌 칸이 남아 있어 길찾기에서 연다. */
export const OLD_POND = { x: 26, z: -18, radiusX: 9.8, radiusZ: 7.4 }

/** 대나무 담장의 동쪽 끝. 이 동쪽은 입구 왼쪽 가게가 서 있어, 대나무가 가게를 뚫지 않게 여기서 끝낸다. */
export const BAMBOO_EAST = -13

/** 연못 뒤 대나무 담장(낮은 울타리와 두 줄 숲)이 차지하는 띠. 걷기 지도에서 막는다. */
export function insideBambooWall(x: number, z: number) {
  return (
    x >= POND_CENTER[0] - POND_HALF.x - 1 &&
    x <= BAMBOO_EAST &&
    z >= POND_CENTER[1] + POND_HALF.z + 1.1 &&
    z <= POND_CENTER[1] + POND_HALF.z + 5.2
  )
}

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
