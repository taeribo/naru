import { RIM_SHOPS } from './festivalLayout'
import { LANE_SHOPS } from './laneLayout'
import type { ShopKind } from './shopStyles'
import { SHOP_SCALE_XYZ } from './shopStyles'
import { ENTRY_STALL_WALL_SHIFT, STAIRS } from './terrain'

/** 노점 한 곳(월드 좌표). yaw는 노점 정면(손님 쪽)이 향하는 방향이다. */
export interface Stall {
  x: number
  z: number
  yaw: number
  kind: ShopKind
}

/** 입구 계단 앞 길 양쪽에 마주 선 가게(side −1은 왼쪽). 정면이 가운데 길을 본다. */
const ENTRY: { side: -1 | 1; z: number; kind: ShopKind }[] = [
  { side: -1, z: STAIRS.bottomZ + 7.6, kind: 'izakaya' },
  { side: -1, z: STAIRS.bottomZ + 1.9, kind: 'dango' },
  { side: -1, z: STAIRS.bottomZ - 3.8, kind: 'takoyaki' },
  { side: 1, z: STAIRS.bottomZ + 7.2, kind: 'fruit' },
  { side: 1, z: STAIRS.bottomZ + 1.5, kind: 'izakaya' },
  { side: 1, z: STAIRS.bottomZ - 4.2, kind: 'okonomiyaki' },
]
const ENTRY_X = 9.4

export const ENTRY_STALLS: Stall[] = ENTRY.map(({ side, z, kind }) => ({
  x: side * ENTRY_X,
  z: z + ENTRY_STALL_WALL_SHIFT,
  yaw: (-side * Math.PI) / 2,
  kind,
}))

/** 음식을 건네받을 수 있는 모든 노점: 입구 길, 남쪽 노점 줄, 동쪽 노점 줄. */
export const ALL_STALLS: Stall[] = [
  ...ENTRY_STALLS,
  ...LANE_SHOPS.map(({ x, z, yaw, kind }) => ({ x, z, yaw, kind })),
  ...RIM_SHOPS.map(({ x, z, yaw, kind }) => ({ x, z, yaw, kind })),
]

/** 노점 몸통 깊이(안쪽 3.2, 배율 포함)의 절반 + 카운터 앞 걸상을 지나 서는 거리(m). */
const STAND_DISTANCE = (3.2 * SHOP_SCALE_XYZ[2]) / 2 + 2.6

/** 음식을 건네받으려고 노점 앞에 서는 자리와 그때 바라보는 방향(노점 쪽). */
export function standSpot(stall: Stall) {
  const frontX = Math.sin(stall.yaw)
  const frontZ = Math.cos(stall.yaw)
  return {
    x: stall.x + frontX * STAND_DISTANCE,
    z: stall.z + frontZ * STAND_DISTANCE,
    // 캐릭터는 yaw 0일 때 −z를 본다. 노점 정면의 반대쪽(노점 안)을 보게 돌린다.
    yaw: stall.yaw,
  }
}
