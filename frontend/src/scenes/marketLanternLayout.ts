/**
 * 동남쪽 노점 마당 연등 줄의 장대 배치(순수 데이터). 장대는 마당에 세우지 않고
 * 남쪽 노점 줄(z 43) 뒤와 동쪽 노점 줄(x 57.4) 뒤에 세워 손님 동선과 시야에서 뺀다.
 * 줄은 남쪽 뒤 장대에서 동쪽 뒤 장대로 비스듬히 나란하게 건너 마당 위를 덮는다.
 * 앞쪽(순환길 쪽) 두 줄은 입구 길 동쪽 노점 뒤에서 온천 담장 앞까지 건너
 * 피크닉 테이블 위까지 덮는다.
 */
export type MarketPole = [x: number, z: number]

/** 남쪽 노점 뒷벽(z 45.56) 바로 뒤, 노점 사이 틈에 맞춘 x. */
const NORTH_Z = 46.2
const NORTH_X = [21.7, 28.6, 35.7, 42.6, 49.5]
/** 동쪽 노점 뒷벽(x 59.96) 바로 뒤. */
const EAST_X = 60.4
/** 동쪽 끝의 z가 남쪽 장대에서 멀어질수록 남쪽으로 내려가 줄이 나란해진다. */
const SLOPE = 0.6

/** 입구 길 동쪽 노점(x 9.4, 정면이 참배로) 뒷벽(x 11.96) 바로 뒤, 노점 사이에 맞춘 z. */
const ENTRY_BACK_X = 12.4
const ENTRY_BACK_Z = [40.2, 34.5]
/** 온천 담장(x 60) 바로 앞. 앞쪽 줄은 뒤쪽 줄과 엇갈리지 않게 거의 나란히 둔다. */
const WALL_X = 59.3
const WALL_Z = [18, 12]

export const MARKET_LINES: [from: MarketPole, to: MarketPole][] = [
  ...NORTH_X.map((x): [MarketPole, MarketPole] => [
    [x, NORTH_Z],
    [EAST_X, NORTH_Z - (EAST_X - x) * SLOPE],
  ]),
  ...ENTRY_BACK_Z.map((z, index): [MarketPole, MarketPole] => [
    [ENTRY_BACK_X, z],
    [WALL_X, WALL_Z[index]],
  ]),
]

export const MARKET_POLES: MarketPole[] = MARKET_LINES.flat()

/** 받침돌 반지름(0.28)에 여유를 둔 막힘 반지름(m). */
const POLE_CLEARANCE = 0.4

/** 장대 받침돌 자리인지. 가는 장대는 걷기 지도 촬영에 잡히지 않아 길찾기에서 따로 막는다. */
export function insideMarketPole(x: number, z: number) {
  return MARKET_POLES.some(
    ([px, pz]) => Math.hypot(x - px, z - pz) < POLE_CLEARANCE,
  )
}
