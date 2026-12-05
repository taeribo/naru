import { DEMIZUYA, DEMIZUYA_SCALE } from './plazaGardenLayout'
import { ZONES } from './terrain'
import { ISLAND_BELL } from './waterGardenLayout'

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
/** 범종 몸통 높이와 고리 길이, 당목이 닿는 높이 비율(밑단에서 위로). */
const BELL_HEIGHT = 7.2
const BELL_HOOK = 1.4
const BELL_STRIKE_Y = 0.2
/** 범종 밑단 높이: 마루 바로 위에서 조금만 띄운다. */
const BELL_BOTTOM = 1.3
const PIVOT_Y = BELL_BOTTOM + BELL_HEIGHT + BELL_HOOK
const LOG_DROP = BELL_HOOK + BELL_HEIGHT * (1 - BELL_STRIKE_Y)
const LOG_LENGTH = 3.8

/**
 * 종루 기준(구역 안쪽 좌표, BELL_SCALE 배 전). 2층 높이의 개방 누각으로 마루는 없다.
 * 기둥은 좌우(x)에만 서고 정면(+z)은 비워 제야의 종만 보이게 한다.
 * 당목은 종 오른쪽(+x)에서 x축으로 매달려 옆에서 치고, 당줄은 당목 뒤끝에 묶여 방문자 손까지 내려온다.
 */
export const BELL_TOWER = {
  /** 범종·당목을 매다는 높이(보 아래 매듭). */
  pivotY: PIVOT_Y,
  /** 범종 몸통 높이와, 보에서 몸통 윗면까지 내려오는 고리 길이. */
  bellHeight: BELL_HEIGHT,
  bellHook: BELL_HOOK,
  bellBottom: BELL_BOTTOM,
  /** 당목이 닿는 당좌의 높이 비율(몸통 밑단 0, 윗면 1). */
  strikeY: BELL_STRIKE_Y,
  /** 당목 매듭(pivotY)에서 통나무 중심까지 드리운 길이, 통나무 길이와 반지름, 매단 옆자리(x). */
  logDrop: LOG_DROP,
  strikerLength: LOG_LENGTH,
  strikerRadius: 0.55,
  strikerX: 5.6,
  /** 당줄이 손에 닿는 아랫끝 높이. */
  cordBottom: 1.3,
  /** 방문자가 당줄 곁에 서는 자리(x). */
  standX: 8.6,
}

/**
 * 당줄: 당목 뒤끝(윗끝)에서 방문자 손(아랫끝)까지. theta는 당목이 젖혀진 각도, pulled는 당긴 정도(0~1).
 * 구역 안쪽 x, y를 돌려준다. 당목이 움직이면 윗끝이 따라가므로 줄이 통나무에서 떨어지지 않는다.
 */
export function bellCord(theta: number, pulled: number) {
  const { pivotY, logDrop, strikerLength, strikerX, cordBottom } = BELL_TOWER
  const reach = strikerLength / 2
  const ax = strikerX + (-logDrop * Math.sin(theta) + reach * Math.cos(theta))
  const ay = pivotY + (-logDrop * Math.cos(theta) - reach * Math.sin(theta))
  const length = (ay - cordBottom) * (1 + 0.18 * pulled)
  const kx = ax + 0.55 * pulled
  const ky = Math.max(0.55, ay - length)
  return { ax, ay, kx, ky }
}
/** 종루 기둥 줄(구역 안쪽 좌표): 좌우(x)와 앞뒤(z) 위치. 기둥은 양옆에만 선다. */
export const BELL_COL_X = 11.5
export const BELL_COL_Z = 5.2
/** 옆줄 가운데 기둥은 뒤로 물려, 당목과 방문자가 드나드는 z 0 근처를 비운다. */
export const BELL_COL_MID_Z = -BELL_COL_Z / 2
/** 기둥을 받치는 둥근 주춧돌 반지름(구역 안쪽 좌표). */
const BELL_FOOT_R = 1.12

/** 종루 기둥 주춧돌(여유 포함) 안인지. 길찾기에서 막는다. */
export function insideBellTower(x: number, z: number) {
  const reach = BELL_FOOT_R * BELL_SCALE + 0.05
  return [-BELL_COL_X, BELL_COL_X].some((cx) =>
    [-BELL_COL_Z, BELL_COL_MID_Z, BELL_COL_Z].some(
      (cz) =>
        Math.hypot(
          x - (ISLAND_BELL.x + cx * BELL_SCALE),
          z - (ISLAND_BELL.z + cz * BELL_SCALE),
        ) < reach,
    ),
  )
}

/** 에마당: 벚나무 마당 서쪽에 서서 앞이 운세 곁길에서 오는 북동쪽을 본다. */
export const WISH_YAW = Math.PI / 2
export const WISH_SCALE = 1.9
export const WISH_HALL_FRONT = 1.6
export const WISH_HALL_FOOTPRINT = { z: -0.2, halfW: 4, halfD: 2.4 }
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

const ENTRANCE_SETBACK = 0.5
export const HALL_ACTION_OFFSET = {
  fortune:
    (FORTUNE_HALL.z + FORTUNE_HALL.halfD) * FORTUNE_SCALE + ENTRANCE_SETBACK,
  wish: WISH_HALL_FRONT * WISH_SCALE + ENTRANCE_SETBACK,
}

export const HALL_ACTION_APPROACH = {
  fortune: zoneToWorld(
    ZONES.fortune,
    FORTUNE_YAW,
    1,
    0,
    HALL_ACTION_OFFSET.fortune,
  ),
  wish: zoneToWorld(ZONES.wish, WISH_YAW, 1, 0, HALL_ACTION_OFFSET.wish),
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
  rect(
    ZONES.wish,
    WISH_YAW,
    WISH_SCALE,
    WISH_HALL_FOOTPRINT.z,
    WISH_HALL_FOOTPRINT.halfW,
    WISH_HALL_FOOTPRINT.halfD,
    PODIUM_TOP,
  ),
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
