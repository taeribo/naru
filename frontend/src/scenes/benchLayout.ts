import type { Seat } from './OnsenTamago'

import { COURT_BENCHES, COURT_BENCH_SCALE } from './plazaGardenLayout'
import { ONSEN_BATH_YAW, ONSEN_HEIGHT, ZONES } from './terrain'

/** 광장에서 작아 보여 이전 크기의 두 배로 키웠다. */
export const BENCH_SCALE = [2.64, 2.28, 2.36] as const
export const SEAT_HEIGHT = 0.47

// 순환길 안쪽 모서리에 등받이를 나란히 둔다.
export const CHERRY_VIEW_BENCH: Seat = {
  x: 16.9,
  z: -27.05,
  y: SEAT_HEIGHT * BENCH_SCALE[1],
  yaw: 2.88,
}

// 참배로와 순환길에서 한 걸음 비켜난 곳에 놓고, 좌석은 광장 안쪽을 향한다.
export const BENCHES: Seat[] = [
  { x: 19, z: 25.5, y: SEAT_HEIGHT * BENCH_SCALE[1], yaw: 0 },
  { x: 43, z: -12, y: SEAT_HEIGHT * BENCH_SCALE[1], yaw: Math.PI / 2 },
  CHERRY_VIEW_BENCH,
]

const COURT_SEATS: Seat[] = COURT_BENCHES.map(({ x, z, yaw }) => ({
  x,
  z,
  y: 0.05 + 0.55 * COURT_BENCH_SCALE[1],
  yaw,
}))

export const ONSEN_BENCH_POSITION: [number, number, number] = [-12.2, 0, 1.4]
const onsenBenchYaw = ONSEN_BATH_YAW + Math.PI / 2
const [bathX, , bathZ] = ONSEN_BENCH_POSITION
const onsenBench = {
  x:
    ZONES.rest[0] +
    bathX * Math.cos(ONSEN_BATH_YAW) +
    bathZ * Math.sin(ONSEN_BATH_YAW),
  z:
    ZONES.rest[1] -
    bathX * Math.sin(ONSEN_BATH_YAW) +
    bathZ * Math.cos(ONSEN_BATH_YAW),
  yaw: onsenBenchYaw,
}
const ONSEN_SEAT: Seat = {
  x: onsenBench.x + Math.cos(onsenBenchYaw) * 0.99,
  z: onsenBench.z - Math.sin(onsenBenchYaw) * 0.99,
  y: ONSEN_HEIGHT + 0.47,
  yaw: onsenBenchYaw,
}

export const PLAZA_SEATS = [...BENCHES, ...COURT_SEATS, ONSEN_SEAT]
export const BENCH_INTERACTION_RANGE = 2.5

export function distanceToSeatFootprint(
  x: number,
  z: number,
  center: Pick<Seat, 'x' | 'z' | 'yaw'>,
  halfWidth: number,
  halfDepth: number,
) {
  const dx = x - center.x
  const dz = z - center.z
  const cos = Math.cos(center.yaw)
  const sin = Math.sin(center.yaw)
  return Math.hypot(
    Math.max(0, Math.abs(dx * cos - dz * sin) - halfWidth),
    Math.max(0, Math.abs(dx * sin + dz * cos) - halfDepth),
  )
}

export function benchDistance(x: number, z: number, index: number) {
  const seat = PLAZA_SEATS[index]
  if (seat === ONSEN_SEAT)
    return distanceToSeatFootprint(x, z, onsenBench, 1.3, 0.4)
  const court = index >= BENCHES.length
  return distanceToSeatFootprint(
    x,
    z,
    seat,
    court ? 1.05 * COURT_BENCH_SCALE[0] : 0.98 * BENCH_SCALE[0],
    court ? 0.28 * COURT_BENCH_SCALE[2] : 0.31 * BENCH_SCALE[2],
  )
}

export function insideBench(x: number, z: number) {
  return PLAZA_SEATS.some((_, index) => benchDistance(x, z, index) === 0)
}
