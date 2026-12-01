/**
 * 가레산스이(마른 정원) 배치(순수 데이터). 광장 서쪽, 스폰 구역 옆(입구 서쪽 나무 군 바로 바깥)의 열린 자리에 놓인다.
 * 북쪽은 토벽, 남쪽은 낮은 엔가와(마루)로, 모래는 걷지 않고 바라보는 정원이다.
 * 장면 요소라 길찾기(navigation.ts)가 전체 영역을 막힌 칸으로 본다.
 */
export const KARESANSUI = {
  x0: -30.5,
  x1: -18.5,
  /** 토벽 바깥 면. */
  z0: 30,
  /** 엔가와 바깥 면. */
  z1: 39.4,
} as const

/** 모래 면(토벽 앞부터 엔가와 앞까지). */
export const SAND = {
  x0: KARESANSUI.x0,
  x1: KARESANSUI.x1,
  z0: KARESANSUI.z0 + 0.7,
  z1: KARESANSUI.z0 + 7.1,
} as const

/** 바위 군: 중심 [x, z], 모래 위 반지름(m, 동심원의 시작), 크기. 크기·거리를 달리해 홀수로 둔다. */
export interface RockCluster {
  x: number
  z: number
  radius: number
  scale: number
}
export const ROCK_CLUSTERS: RockCluster[] = [
  { x: -26.7, z: 33.6, radius: 0.85, scale: 0.95 },
  { x: -22.1, z: 35.3, radius: 0.55, scale: 0.62 },
  { x: -20.0, z: 32.5, radius: 0.4, scale: 0.45 },
]

export function insideKaresansui(x: number, z: number) {
  return (
    x > KARESANSUI.x0 - 0.3 &&
    x < KARESANSUI.x1 + 0.3 &&
    z > KARESANSUI.z0 - 0.3 &&
    z < KARESANSUI.z1 + 0.2
  )
}
