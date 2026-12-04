/**
 * 동남쪽 노점 쉼터(순수 데이터): 나무 피크닉 테이블(양쪽 긴 의자) 둘.
 * 순환길과 남쪽·동쪽 노점 줄 사이 눈밭에 흩어 두고, 테이블은 세로로(긴 쪽이 남북) 놓는다.
 */

/** 사람 크기로 만든 모델을 광장 소품 배율(벤치·노점과 같은 2배 남짓)로 키운다. */
export const SEATING_SCALE = 2.2

export interface SeatingSet {
  x: number
  z: number
  yaw: number
}

/** 모델의 긴 쪽(안쪽 x)을 남북(z)으로 돌린다. */
const LENGTHWISE = Math.PI / 2

export const SEATING_SETS: SeatingSet[] = [
  // 순환길 남쪽 가까이, 동쪽 노점 쪽으로 치우친 자리.
  { x: 41, z: 23, yaw: LENGTHWISE },
  // 남쪽 노점 줄의 오코노미야키 노점 앞 눈밭.
  { x: 30, z: 28, yaw: LENGTHWISE },
]

/** 테이블·의자 자리(여유 포함)인지. 길찾기가 비켜 가게 한다. */
export function insideSeating(x: number, z: number) {
  return SEATING_SETS.some((set) => {
    const dx = x - set.x
    const dz = z - set.z
    const cos = Math.cos(set.yaw)
    const sin = Math.sin(set.yaw)
    const localX = dx * cos - dz * sin
    const localZ = dx * sin + dz * cos
    return (
      Math.abs(localX) < 0.85 * SEATING_SCALE &&
      Math.abs(localZ) < 0.78 * SEATING_SCALE
    )
  })
}
