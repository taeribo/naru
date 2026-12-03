import { CHERRY_POSITION } from './terrain'

/**
 * 삼층탑 배치(순수 데이터). 광장 서쪽 담 바깥, 연못 서편 대나무 줄 뒤에 둔다(후지산 시야 밖).
 * half는 기단 반 폭(월드 m)으로, 길찾기가 이 둘레를 막는다.
 */
const x = -65
const z = 41
const scale = 1.6
export const PAGODA = {
  x,
  z,
  scale,
  half: 4.5 * scale,
  yaw:
    Math.atan2(CHERRY_POSITION[0] - x, CHERRY_POSITION[2] - z) -
    (12 * Math.PI) / 180,
}

/** 기단 둘레(여유 포함)인지. */
export function insidePagoda(x: number, z: number) {
  const reach = PAGODA.half + 0.3
  const dx = x - PAGODA.x
  const dz = z - PAGODA.z
  const cos = Math.cos(PAGODA.yaw)
  const sin = Math.sin(PAGODA.yaw)
  return (
    Math.abs(dx * cos - dz * sin) <= reach &&
    Math.abs(dx * sin + dz * cos) <= reach
  )
}
