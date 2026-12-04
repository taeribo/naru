import { inRect } from './terrain'
import type { Rect } from './terrain'

/**
 * 광장 북쪽 물가 작은 돌 사당(NorthShrine)의 돌계단·기단·울타리 자리.
 * 서버(WorldRooms.java)의 NORTH_SHRINE과 같아야 한다. 강가 산책로는 사당 앞(광장 끝)으로 돌아간다.
 */
export const NORTH_SHRINE_RECT: Rect = [26.4, 30.8, -42.2, -37.7]

export function insideNorthShrine(x: number, z: number) {
  return inRect(x, z, NORTH_SHRINE_RECT)
}
