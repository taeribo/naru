import { DEMIZUYA, DEMIZUYA_SCALE } from './plazaGardenLayout'
import { ZONES } from './terrain'

/**
 * 체험 건물의 놓임새(순수 데이터)와 그 위를 걸을 때의 바닥 높이.
 * 건물 모양은 ExperienceHalls.tsx, 체험 동작은 BellRing·WishHang·FortuneDraw·DrinkWater가 같은 값을 쓴다.
 * 서버와 맞출 값은 없다(광장 전체가 걷는 구역).
 */

/** 기단 윗면 높이(구역 안쪽 좌표). 건물 기단과 서는 자리가 이 높이를 함께 쓴다. */
export const PODIUM_TOP = 0.205

/** 종루 정면은 섬 남쪽 다리를 향한다. */
export const BELL_YAW = 0
export const BELL_SCALE = 1.4
/**
 * 종루(2층형) 높이 기준(구역 안쪽 좌표, BELL_SCALE 배 전). 1층은 기둥만 선 개방 통로이고
 * 범종·당목은 2층 마루 위 보에 걸린다. 방문자는 올라가지 않고 앞쪽 당줄을 당긴다.
 */
export const BELL_TOWER = {
  /** 2층 마루 윗면. */
  deckTop: 6.2,
  /** 범종·당목을 거는 높이(보 아래 매듭). */
  pivotY: 9,
  /** 2층 마루 반폭(x)과 반깊이(z). */
  deckHalfW: 4.7,
  deckHalfD: 2.8,
  /** 당줄이 늘어진 자리(앞쪽 z), 윗끝 높이, 손이 닿는 아랫끝 높이. */
  cordZ: 3,
  cordTop: 7,
  cordBottom: 1.15,
  /** 방문자가 당줄 앞에 서는 자리(z). */
  standZ: 2.9,
}
/** 에마당: 벚나무 마당 서쪽에 서서 앞이 운세 곁길에서 오는 북동쪽을 본다. */
export const WISH_YAW = Math.PI / 2
export const WISH_SCALE = 1.9
/** 운세 수여소: 참배로 곁길과 벚나무 마당을 바라본다. */
export const FORTUNE_YAW = Math.PI / 2
export const FORTUNE_SCALE = 1.8

/** 운세 수여소(구역 안쪽 좌표): 앞이 트인 세 칸 건물. 마루 위로 걸어 들어가 운세통을 흔든다. */
export const FORTUNE_HALL = {
  z: -2.5,
  halfW: 4.6,
  halfD: 2.3,
  floor: 0.3,
  wall: 3.24,
}
/** 운세통이 놓인 자리와 그 앞에 서는 자리(구역 안쪽 z). */
export const FORTUNE_BOX_Z = FORTUNE_HALL.z - FORTUNE_HALL.halfD + 1.3
export const FORTUNE_STAND_Z = FORTUNE_BOX_Z + 1.25

/**
 * 운세 수여소 마루 위 걸을 수 있는 곳(운세통 앞부터 앞 디딤돌까지, 옆벽·앞기둥 제외).
 * 수여소를 키우면(구역 배율 1.8) 마루가 0.5m를 넘어 걷기 지도 촬영에서 통째로 막힌 칸이 되므로
 * 길찾기에서 이 자리만 다시 연다.
 */
export function insideFortuneFloor(x: number, z: number) {
  const [cx, cz] = ZONES.fortune
  const dx = (x - cx) / FORTUNE_SCALE
  const dz = (z - cz) / FORTUNE_SCALE
  const localX = dx * Math.cos(FORTUNE_YAW) - dz * Math.sin(FORTUNE_YAW)
  const localZ = dx * Math.sin(FORTUNE_YAW) + dz * Math.cos(FORTUNE_YAW)
  const front = FORTUNE_HALL.z + FORTUNE_HALL.halfD
  if (Math.abs(localX) > FORTUNE_HALL.halfW - 0.6) return false
  if (localZ < FORTUNE_BOX_Z + 0.9 || localZ > front + 1.1) return false
  // 앞 기둥 둘레는 막아 둔다.
  return ![-1.5, 1.5].some(
    (columnX) => Math.hypot(localX - columnX, localZ - front) < 0.5,
  )
}

/** 데미즈야(손 씻고 물 마시는 돌 수반) 돌 바닥. 자리는 plazaGardenLayout의 DEMIZUYA. */
export const DEMIZUYA_PAD = { halfX: 1.7, halfZ: 1.3, top: 0.16 }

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
    halfX: DEMIZUYA_PAD.halfX * DEMIZUYA_SCALE[0],
    halfZ: DEMIZUYA_PAD.halfZ * DEMIZUYA_SCALE[2],
    top: DEMIZUYA_PAD.top * DEMIZUYA_SCALE[1],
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
  return top
}
