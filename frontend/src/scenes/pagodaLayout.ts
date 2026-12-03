/**
 * 오층탑 배치(순수 데이터). 온천 왼쪽의 개울 건너 북쪽 둑에 둔다.
 * half는 기단 반 폭(월드 m)으로, 길찾기가 이 둘레를 막는다.
 */
export const PAGODA = { x: 27, z: -63, scale: 1.6, half: 4.5 * 1.6 }

/** 기단 둘레(여유 포함)인지. */
export function insidePagoda(x: number, z: number) {
  const reach = PAGODA.half + 0.3
  return Math.abs(x - PAGODA.x) <= reach && Math.abs(z - PAGODA.z) <= reach
}
