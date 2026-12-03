/**
 * 가레산스이(마른 정원) 배치(순수 데이터). 성 뒤뜰 정원(바닥 높이 CASTLE_FLOOR_Y)의 서쪽, 북문 툇마루 왼쪽에 놓인다(castleLayout.ts의 GARDEN_KARESANSUI와 같은 자리).
 * 북쪽은 토벽, 남쪽은 낮은 엔가와(마루)로, 모래는 걷지 않고 바라보는 정원이다.
 * 장면 요소라 길찾기(navigation.ts)가 전체 영역을 막힌 칸으로 본다.
 */
export const KARESANSUI = {
  x0: -65.6,
  x1: -53.6,
  /** 토벽 바깥 면. */
  z0: -54.6,
  /** 엔가와 바깥 면. */
  z1: -45.2,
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
  { x: -61.8, z: -51, radius: 0.85, scale: 0.95 },
  { x: -57.2, z: -49.3, radius: 0.55, scale: 0.62 },
  { x: -55.1, z: -52.1, radius: 0.4, scale: 0.45 },
]

/**
 * 정원은 위 수치(회전하지 않은 틀)로 짠 뒤, 틀 중심(LOCAL_CENTER)을 월드의 PLACEMENT 자리로 옮기고 yaw만큼 돌린다.
 * yaw +90°: 마루(틀의 +z)가 동쪽을 향해, 정원 길을 걷는 방문자가 정면으로 본다.
 */
export const LOCAL_CENTER = [-59.6, -48.8] as const
export const PLACEMENT = { x: -60.4, z: -82.5, yaw: Math.PI / 2 } as const

export function insideKaresansui(x: number, z: number) {
  const dx = x - PLACEMENT.x
  const dz = z - PLACEMENT.z
  const cos = Math.cos(PLACEMENT.yaw)
  const sin = Math.sin(PLACEMENT.yaw)
  const lx = dx * cos - dz * sin + LOCAL_CENTER[0]
  const lz = dx * sin + dz * cos + LOCAL_CENTER[1]
  return (
    lx > KARESANSUI.x0 - 0.3 &&
    lx < KARESANSUI.x1 + 0.3 &&
    lz > KARESANSUI.z0 - 0.3 &&
    lz < KARESANSUI.z1 + 0.2
  )
}
