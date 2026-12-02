import { DEMIZUYA } from './plazaGardenLayout'
import { ZONES } from './terrain'

/**
 * 체험 건물의 놓임새(순수 데이터)와 그 위를 걸을 때의 바닥 높이.
 * 건물 모양은 ExperienceHalls.tsx, 체험 동작은 BellRing·WishHang·FortuneDraw·DrinkWater가 같은 값을 쓴다.
 * 서버와 맞출 값은 없다(광장 전체가 걷는 구역).
 */

/** 기단 윗면 높이(구역 안쪽 좌표). 건물 기단과 서는 자리가 이 높이를 함께 쓴다. */
export const PODIUM_TOP = 0.205

/** 종루: 앞(당목 줄 쪽)이 곁길에서 오는 남서쪽을 본다. */
export const BELL_YAW = -0.8
export const BELL_SCALE = 1.4
/** 에마당: 벚나무 마당 서쪽에 서서 앞이 운세 곁길에서 오는 북동쪽을 본다. */
export const WISH_YAW = 2.4
export const WISH_SCALE = 1.35
/** 운세 수여소: 참배로 곁길과 벚나무 마당을 바라본다. */
export const FORTUNE_YAW = 2.4
export const FORTUNE_SCALE = 1.25

/** 운세 수여소(구역 안쪽 좌표): 앞이 트인 세 칸 건물. 마루 위로 걸어 들어가 운세통을 흔든다. */
export const FORTUNE_HALL = {
  z: -2.5,
  halfW: 4.6,
  halfD: 2.3,
  floor: 0.3,
  wall: 2.9,
}
/** 운세통이 놓인 자리와 그 앞에 서는 자리(구역 안쪽 z). */
export const FORTUNE_BOX_Z = FORTUNE_HALL.z - FORTUNE_HALL.halfD + 1.3
export const FORTUNE_STAND_Z = FORTUNE_BOX_Z + 1.25

/** 데미즈야(손 씻고 물 마시는 돌 수반) 돌 바닥. 자리는 plazaGardenLayout의 DEMIZUYA. */
export const DEMIZUYA_PAD = { halfX: 1.7, halfZ: 1.3, top: 0.16 }

/**
 * 온천 달걀 찻집 서쪽, 개울을 등진 팔각정. 계단은 안쪽 좌표 +x 변에 나고,
 * yaw로 돌려 정면(남쪽, 광장에서 오는 쪽)을 보게 한다.
 */
export const PAVILION = {
  x: 40,
  z: -31,
  yaw: -Math.PI / 2,
  radius: 2.5,
  floor: 0.46,
}

/** 구역 안쪽 좌표 → 월드 좌표(구역 회전·배율 포함). */
export function zoneToWorld(
  [cx, cz]: readonly [number, number],
  yaw: number,
  scale: number,
  localX: number,
  localZ: number,
) {
  const x = localX * scale
  const z = localZ * scale
  return {
    x: cx + x * Math.cos(yaw) + z * Math.sin(yaw),
    z: cz - x * Math.sin(yaw) + z * Math.cos(yaw),
  }
}

interface FloorRect {
  x: number
  z: number
  yaw: number
  halfX: number
  halfZ: number
  top: number
}

function rect(
  center: readonly [number, number],
  yaw: number,
  scale: number,
  localZ: number,
  halfX: number,
  halfZ: number,
  top: number,
): FloorRect {
  const at = zoneToWorld(center, yaw, scale, 0, localZ)
  return {
    ...at,
    yaw,
    halfX: halfX * scale,
    halfZ: halfZ * scale,
    top: top * scale,
  }
}

const FLOORS: FloorRect[] = [
  // 종루 기단과 그 아래 한 단 낮은 돌단
  rect(ZONES.bell, BELL_YAW, BELL_SCALE, 0, 3.95, 3.95, PODIUM_TOP * 0.55),
  rect(ZONES.bell, BELL_YAW, BELL_SCALE, 0, 3.6, 3.6, PODIUM_TOP),
  // 에마당 기단
  rect(ZONES.wish, WISH_YAW, WISH_SCALE, -0.2, 4.0, 2.4, PODIUM_TOP),
  // 운세 수여소 앞 디딤돌과 마루
  rect(
    ZONES.fortune,
    FORTUNE_YAW,
    FORTUNE_SCALE,
    FORTUNE_HALL.z + FORTUNE_HALL.halfD + 0.75,
    1.9,
    0.35,
    0.15,
  ),
  rect(
    ZONES.fortune,
    FORTUNE_YAW,
    FORTUNE_SCALE,
    FORTUNE_HALL.z,
    FORTUNE_HALL.halfW + 0.5,
    FORTUNE_HALL.halfD + 0.4,
    FORTUNE_HALL.floor,
  ),
  // 데미즈야 돌 바닥
  {
    ...DEMIZUYA,
    halfX: DEMIZUYA_PAD.halfX,
    halfZ: DEMIZUYA_PAD.halfZ,
    top: DEMIZUYA_PAD.top,
  },
]

/**
 * 체험 건물 기단·마루 위의 바닥 높이. 건물 밖이면 0.
 * 정해진 자리(종, 소원패)에서 체험이 끝난 뒤에도 발이 기단 속에 묻히지 않게 한다.
 */
export function hallFloor(x: number, z: number) {
  let top = 0
  for (const floor of FLOORS) {
    const dx = x - floor.x
    const dz = z - floor.z
    const localX = dx * Math.cos(floor.yaw) - dz * Math.sin(floor.yaw)
    const localZ = dx * Math.sin(floor.yaw) + dz * Math.cos(floor.yaw)
    if (Math.abs(localX) <= floor.halfX && Math.abs(localZ) <= floor.halfZ)
      top = Math.max(top, floor.top)
  }
  // 팔각정: 마루와 계단(세 단). 팔각정 안쪽 좌표로 바꿔 잰다.
  const dx = x - PAVILION.x
  const dz = z - PAVILION.z
  const px = dx * Math.cos(PAVILION.yaw) - dz * Math.sin(PAVILION.yaw)
  const pz = dx * Math.sin(PAVILION.yaw) + dz * Math.cos(PAVILION.yaw)
  if (Math.hypot(px, pz) <= PAVILION.radius + 0.15)
    top = Math.max(top, PAVILION.floor)
  else if (
    Math.abs(pz) <= 0.8 &&
    px > PAVILION.radius &&
    px <= PAVILION.radius + 0.9
  ) {
    const step = Math.ceil(((PAVILION.radius + 0.9 - px) / 0.9) * 3)
    top = Math.max(top, (PAVILION.floor / 3) * Math.min(3, step))
  }
  return top
}
