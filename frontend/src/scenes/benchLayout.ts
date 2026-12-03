import type { Seat } from './OnsenTamago'

import { COURT_BENCHES, COURT_BENCH_SCALE } from './plazaGardenLayout'
import { ONSEN_HEIGHT } from './terrain'

/** 광장에서 작아 보여 이전 크기의 두 배로 키웠다. */
export const BENCH_SCALE = [2.64, 2.28, 2.36] as const
export const SEAT_HEIGHT = 0.47

/** 온천 테라스 북쪽, 달걀 삶기 시설 앞의 벤치 둘. 후지산 쪽(북)을 보고 앉아 삶은 달걀을 먹는다. */
export const ONSEN_BENCHES: Seat[] = [65, 72.2].map((x) => ({
  x,
  z: -30.6,
  y: ONSEN_HEIGHT + SEAT_HEIGHT * BENCH_SCALE[1],
  yaw: 0,
}))

// 참배로와 순환길에서 한 걸음 비켜난 곳에 놓고, 좌석은 광장 안쪽을 향한다.
export const BENCHES: Seat[] = [
  { x: -13, z: 26.5, y: SEAT_HEIGHT * BENCH_SCALE[1], yaw: 0 },
  { x: 19, z: 25.5, y: SEAT_HEIGHT * BENCH_SCALE[1], yaw: -0.15 },
  { x: 43, z: -12, y: SEAT_HEIGHT * BENCH_SCALE[1], yaw: Math.PI / 2 },
  { x: 14, z: -27, y: SEAT_HEIGHT * BENCH_SCALE[1], yaw: Math.PI },
  ...ONSEN_BENCHES,
]

const COURT_SEATS: Seat[] = COURT_BENCHES.map(({ x, z, yaw }) => ({
  x,
  z,
  y: 0.05 + 0.55 * COURT_BENCH_SCALE[1],
  yaw: yaw + Math.PI,
}))

export const PLAZA_SEATS = [...BENCHES, ...COURT_SEATS]

export function insideBench(x: number, z: number) {
  return PLAZA_SEATS.some((seat, index) => {
    const court = index >= BENCHES.length
    const halfWidth = court
      ? 1.05 * COURT_BENCH_SCALE[0]
      : 0.98 * BENCH_SCALE[0]
    const halfDepth = court
      ? 0.28 * COURT_BENCH_SCALE[2]
      : 0.31 * BENCH_SCALE[2]
    const dx = x - seat.x
    const dz = z - seat.z
    const cos = Math.cos(seat.yaw)
    const sin = Math.sin(seat.yaw)
    return (
      Math.abs(dx * cos - dz * sin) <= halfWidth &&
      Math.abs(dx * sin + dz * cos) <= halfDepth
    )
  })
}
