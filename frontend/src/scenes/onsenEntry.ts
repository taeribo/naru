import { BATH, ENTRY, wobble } from './OnsenBath'
import type { BathEntry } from './OnsenBath'
import { ROCK_BATH, ROCK_BATH_ENTRY } from './rockBathLayout'
import {
  ONSEN_BATH_YAW,
  ONSEN_HEIGHT,
  ONSEN_TERRACE,
  ZONES,
  inRect,
} from './terrain'

/**
 * 노천탕 안팎의 걸음 높이와 목욕 차림 판정.
 * 탕과 같이 돌아가는 좌표계에서 물과 계단의 높이를 판정한다. 탕은 둘이다(첫 탕, 바위 탕).
 */
interface BathSpec {
  x: number
  z: number
  yaw: number
  a: number
  b: number
  entry: BathEntry
}
const BATHS: BathSpec[] = [
  {
    x: ZONES.rest[0],
    z: ZONES.rest[1],
    yaw: ONSEN_BATH_YAW,
    a: BATH.a,
    b: BATH.b,
    entry: ENTRY,
  },
  { ...ROCK_BATH, entry: ROCK_BATH_ENTRY },
]
/** 탕 바닥 윗면 높이. 물(0.82)보다 낮아 가슴께까지 물에 잠긴다. */
const BATH_FLOOR = 0.06

function bathLocal(bath: BathSpec, x: number, z: number) {
  const dx = x - bath.x
  const dz = z - bath.z
  const cos = Math.cos(bath.yaw)
  const sin = Math.sin(bath.yaw)
  return { x: dx * cos - dz * sin, z: dx * sin + dz * cos }
}

/** 탕 안쪽 윤곽 대비 얼마나 안에 있는지(1보다 작으면 안쪽). */
function bathRatio(bath: BathSpec, x: number, z: number) {
  const local = bathLocal(bath, x, z)
  const localX = local.x
  // 탕 도형은 x-y 평면에서 그린 뒤 눕혔으므로 로컬 z는 -y다.
  const localY = -local.z
  const angle = Math.atan2(localY / bath.b, localX / bath.a)
  return Math.hypot(localX / bath.a, localY / bath.b) / wobble(angle)
}

/** 탕 물속인지. margin이 작을수록 테두리에서 더 안쪽만 센다. */
export function insideBath(x: number, z: number, margin = 1) {
  return BATHS.some((bath) => bathRatio(bath, x, z) < margin)
}

function entryStep(bath: BathSpec, x: number, z: number) {
  const { x: localX, z: localZ } = bathLocal(bath, x, z)
  if (Math.abs(localZ - bath.entry.z) > bath.entry.halfWidth) return null
  return (
    bath.entry.steps.find(({ from, to }) => localX >= from && localX < to) ??
    null
  )
}

/** 돌계단 위라면 디딤돌 윗면 높이, 아니면 null. */
export function entryStepHeight(x: number, z: number) {
  for (const bath of BATHS) {
    const step = entryStep(bath, x, z)
    if (step) return step.top
  }
  return null
}

/** 걸을 때 발밑 높이: 돌계단 > 탕 바닥 > 테라스 바닥. 테라스 밖은 0이다. */
export function onsenGround(x: number, z: number) {
  if (!inRect(x, z, ONSEN_TERRACE)) return 0
  const step = entryStepHeight(x, z)
  if (step !== null) return ONSEN_HEIGHT + step
  return ONSEN_HEIGHT + (insideBath(x, z) ? BATH_FLOOR : 0)
}

/** 목욕 차림으로 갈아입는 곳: 탕 안, 또는 테두리를 넘는 디딤판부터. */
export function isBathing(x: number, z: number) {
  return BATHS.some((bath) => {
    if (bathRatio(bath, x, z) < 1) return true
    const step = entryStep(bath, x, z)
    return !!step && bathLocal(bath, x, z).x >= bath.entry.steps[3].from
  })
}

/** 길찾기에서 늘 걸을 수 있게 열어 둘 곳: 돌계단과 탕 안(테두리에서 조금 떨어진 곳까지). */
export function onsenOpen(x: number, z: number) {
  return entryStepHeight(x, z) !== null || insideBath(x, z, 0.9)
}
