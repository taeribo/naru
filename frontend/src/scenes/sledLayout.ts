import {
  LOOP_INWARD_EXTENSION,
  LOOP_PATH,
  YOKOCHO_WIDTH,
} from './plazaGardenLayout'
import type { Point } from './plazaGardenLayout'
import { CHERRY_POSITION } from './terrain'

/**
 * 눈밭 썰매(순수 데이터): 벚나무 둘레 순환길 안쪽 눈밭에서 앉은뱅이 얼음썰매를 탄다.
 * 썰매 이동은 서버에 보통 걷기로 전해지고(속도도 걷기와 같다), 타는 중이라는 상태(`sled`)만 따로 알려
 * 같은 공간의 다른 방문자 화면에도 썰매가 보인다.
 */

/** 벚나무 마당 둘레(StoneCourtyard의 treeCourt 반지름)와 여유. */
const TREE_COURT_RADIUS = 13.2
/** 순환길 판석 안쪽 가장자리까지의 거리(길 중심선에서). 이보다 안쪽만 눈밭이다. */
const PATH_EDGE = YOKOCHO_WIDTH / 2 + LOOP_INWARD_EXTENSION + 0.4

/** 순환길 중심선까지의 거리(m). */
export function distanceToLoop(x: number, z: number) {
  let best = Infinity
  for (let i = 0; i < LOOP_PATH.length; i += 1) {
    const [ax, az] = LOOP_PATH[i]
    const [bx, bz] = LOOP_PATH[(i + 1) % LOOP_PATH.length]
    const dx = bx - ax
    const dz = bz - az
    const t = Math.max(
      0,
      Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)),
    )
    best = Math.min(best, Math.hypot(x - (ax + dx * t), z - (az + dz * t)))
  }
  return best
}

function insideLoop(x: number, z: number) {
  let inside = false
  for (
    let i = 0, j = LOOP_PATH.length - 1;
    i < LOOP_PATH.length;
    j = i, i += 1
  ) {
    const [xi, zi] = LOOP_PATH[i]
    const [xj, zj] = LOOP_PATH[j]
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi)
      inside = !inside
  }
  return inside
}

/** 썰매를 탈 수 있는 눈밭인지: 순환길 판석 안쪽이고 벚나무 마당 바깥. */
export function insideSledField(x: number, z: number) {
  if (!insideLoop(x, z)) return false
  if (distanceToLoop(x, z) < PATH_EDGE) return false
  return (
    Math.hypot(x - CHERRY_POSITION[0], z - CHERRY_POSITION[2]) >
    TREE_COURT_RADIUS + 0.6
  )
}

/** 썰매 쉼터: 도리이 쪽(남쪽) 눈밭 가장자리, 예전 데미즈야 자리. 앞(안쪽 +z)이 북쪽 눈밭을 본다. */
export const SLED_SHELTER = { x: 14.6, z: 11.6, yaw: Math.PI }
/**
 * 썰매 오두막 바닥 반폭(안쪽 좌표 m, 기둥·굽돌 여유 포함): 좌우, 앞뒤. Sled.tsx의 HUT과 맞춘다.
 * 미리 찍어 둔 걷기 지도에는 예전 작은 쉼터만 있어, 길찾기가 오두막 벽을 뚫고 가지 않게 여기서 막는다.
 */
export const SLED_HUT_HALF = { x: 4.55, z: 1.65 }

/** 썰매 오두막 자리인지(길찾기가 비켜 간다). 오두막은 yaw π라 안쪽 축이 월드 축과 나란하다. */
export function insideSledShelter(x: number, z: number) {
  return (
    Math.abs(x - SLED_SHELTER.x) < SLED_HUT_HALF.x &&
    Math.abs(z - SLED_SHELTER.z) < SLED_HUT_HALF.z
  )
}

/**
 * 썰매를 내려놓고 앉는 자리: 오두막 서쪽 옆 눈밭. 광장(남쪽)에서 걸어와 타면 카메라가 8.7m 뒤(남쪽)에
 * 오는데, 오두막 바로 앞이면 카메라가 지붕 속이나 오두막 너머에 걸린다. 옆으로 비켜 두면 카메라가
 * 오두막을 지나지 않고 눈밭을 바라본다.
 */
export const SLED_LAUNCH: Point = [6.8, 8.5]

/** 썰매에 앉았을 때 엉덩이 높이(판자 윗면, 썰매 원점에서). */
export const SLED_SEAT_HEIGHT = 0.22
/**
 * 썰매 원점(쇠날 바닥)을 땅에서 띄우는 높이. 광장 눈 바닥은 y 0.028, 판석 길은 0.046~0.068에 깔려 있어
 * 그대로 두면 쇠날이 눈에 묻힌다. 길 위에서도 묻히지 않을 만큼 띄운다.
 */
export const SLED_SNOW_CLEARANCE = 0.06

/** 썰매를 탈 때 카메라를 조금 낮춘다(PlazaScene의 VisitorCamera가 읽는다). */
export const sledView = { riding: false }
