/**
 * 화톳불 자리(순수 데이터). 도리이를 지난 참배로 양옆, 초친 줄 앞의 열린 자리다(노점 줄과 겹치지 않는다).
 * 불은 통행 길 밖에 두고, 길찾기(navigation.ts)는 둘레 반경을 막힌 칸으로 본다.
 */
export interface BonfireSpot {
  x: number
  z: number
}

export const BONFIRES: BonfireSpot[] = [
  { x: -7.2, z: 20.5 },
  { x: 7.4, z: 19.8 },
]

/** 돌 테두리 바깥까지 포함해 걷지 않는 반경(m). */
export const BONFIRE_BLOCK_RADIUS = 1.7

export function insideBonfire(x: number, z: number) {
  return BONFIRES.some(
    (spot) => Math.hypot(x - spot.x, z - spot.z) < BONFIRE_BLOCK_RADIUS,
  )
}
