/**
 * 오층탑 배치(순수 데이터). 스폰에서 보면 벚나무 수관 오른쪽, 입구 노점 지붕 위로 윗층이 솟는 자리다.
 * half는 기단 반 폭(월드 m)으로, 길찾기가 이 둘레를 막는다.
 */
export const PAGODA = { x: 37, z: -32, scale: 1.25, half: 4.5 * 1.25 }

/** 기단 둘레(여유 포함)인지. */
export function insidePagoda(x: number, z: number) {
  const reach = PAGODA.half + 0.3
  return Math.abs(x - PAGODA.x) <= reach && Math.abs(z - PAGODA.z) <= reach
}
