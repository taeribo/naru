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
    pines: [
      [-45.4, 15.4, 1.15],
      [-45.6, 28.6, 1.25],
      [-37.4, 29.8, 0.95],
    ],
  },
]

/** 데미즈야(손 씻고 샘물 마시는 돌 수반): 순환길 남동쪽 바깥 눈밭. 물 뜨는 쪽(안쪽 -x)이 순환길을 본다. */
export const DEMIZUYA = { x: 33.5, z: 23.9, yaw: -0.36 }

/** 벚나무 마당 가장자리의 벤치와 석등(벚나무 중심에서 각도·반지름). 동쪽 통과부는 비운다. */
const COURT_CENTER: Point = [CHERRY_POSITION[0], CHERRY_POSITION[2]]
const polar = (angle: number, radius: number): Point => [
  COURT_CENTER[0] + Math.cos(angle) * radius,
  COURT_CENTER[1] + Math.sin(angle) * radius,
]
/** 벤치 앞면(+z)이 벚나무를 향하도록 yaw를 맞춘다. */
export const COURT_BENCH_SCALE = [1.18, 1.08, 1.12] as const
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
