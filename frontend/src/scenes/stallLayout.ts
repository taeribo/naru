import { RIM_SHOPS } from './festivalLayout'
import { ENTRY_SHOPS, LANE_SHOPS } from './laneLayout'
import type { ShopKind } from './shopStyles'
import { SHOP_SCALE_XYZ } from './shopStyles'

/** 노점 한 곳(월드 좌표). yaw는 노점 정면(손님 쪽)이 향하는 방향이다. */
export interface Stall {
  x: number
  z: number
  yaw: number
  kind: ShopKind
}

/** 음식을 건네받을 수 있는 모든 노점: 입구 길, 남쪽 노점 줄, 동쪽 노점 줄. */
export const ALL_STALLS: Stall[] = [
  ...ENTRY_SHOPS.map(({ x, z, yaw, kind }) => ({ x, z, yaw, kind })),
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
