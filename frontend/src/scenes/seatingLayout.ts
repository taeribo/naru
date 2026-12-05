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

/** 테이블·긴 의자 길이(안쪽 좌표). 한쪽 의자에 셋씩 넉넉히 앉도록 길게 둔다. */
export const PICNIC_LENGTH = 2.4
/** 길찾기와 앉기 버튼이 쓰는 테이블 둘레 반폭(안쪽 좌표, 여유 포함): 긴 쪽, 짧은 쪽. */
export const PICNIC_HALF = { along: PICNIC_LENGTH / 2 + 0.1, across: 0.78 }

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
      Math.abs(localX) < PICNIC_HALF.along * SEATING_SCALE &&
      Math.abs(localZ) < PICNIC_HALF.across * SEATING_SCALE
    )
  })
}

/** 피크닉 테이블 모델(안쪽 좌표)의 의자 윗면 높이·의자 줄 위치·한 의자에 앉는 두 자리. */
const SEAT_TOP = 0.45
const BENCH_OFFSET = 0.62
/**
 * 앉는 자리는 의자 판 한가운데보다 조금 뒤(테이블 반대쪽)·조금 위로 잡는다.
 * 앉은 다리가 앞으로 살짝 처져서, 가운데에 앉히면 다리가 의자 앞쪽 판자를 뚫는다.
 */
const SIT_BACK = 0.07
const SIT_LIFT = 0.05
const SEAT_ALONG = [-0.75, 0, 0.75]
/** 앉으러 다가갈 때 서는 자리: 의자 바깥쪽(테이블 가운데에서 이만큼, 안쪽 좌표). */
const APPROACH_OFFSET = 1.1

export interface PicnicSeat {
  /** 앉는 자리(높이·바라보는 방향 포함). 캐릭터는 yaw 0일 때 −z를 본다. */
  seat: { x: number; y: number; z: number; yaw: number }
  /** 의자 바깥쪽 걸어서 닿는 자리. 테이블 둘레는 길찾기가 막으므로 여기까지 걸어온 뒤 앉는다. */
  approach: { x: number; z: number }
  table: number
}

/** 안쪽 좌표 → 월드(테이블 회전·배율 포함). */
function toWorld(set: SeatingSet, localX: number, localZ: number) {
  const cos = Math.cos(set.yaw)
  const sin = Math.sin(set.yaw)
  return {
    x: set.x + (localX * cos + localZ * sin) * SEATING_SCALE,
    z: set.z + (-localX * sin + localZ * cos) * SEATING_SCALE,
  }
}

/** 테이블마다 여섯 자리(양쪽 의자에 셋씩), 모두 테이블 쪽을 바라본다. */
export const PICNIC_SEATS: PicnicSeat[] = SEATING_SETS.flatMap((set, table) =>
  [-1, 1].flatMap((side) =>
    SEAT_ALONG.map((along) => {
      const at = toWorld(set, along, side * (BENCH_OFFSET + SIT_BACK))
      const approach = toWorld(set, along, side * APPROACH_OFFSET)
      return {
        seat: {
          ...at,
          y: (SEAT_TOP + 0.02 + SIT_LIFT) * SEATING_SCALE,
          yaw: set.yaw + (side > 0 ? 0 : Math.PI),
        },
        approach,
        table,
      }
    }),
  ),
)

/**
 * 자리와 바깥쪽 서는 자리 사이(약 0.9m)보다 조금 넉넉히. 의자·테이블이 길을 막아 서버 위치는
 * 바깥쪽 서는 자리에 머무르므로, 그 거리 안에서는 앉은 자세를 유지한다.
 */
export const PICNIC_SEAT_RANGE = 1.3

/** 가장 가까운 자리. */
export function nearestPicnicSeat(x: number, z: number) {
  return PICNIC_SEATS.reduce((best, candidate) =>
    Math.hypot(candidate.approach.x - x, candidate.approach.z - z) <
    Math.hypot(best.approach.x - x, best.approach.z - z)
      ? candidate
      : best,
  )
}
