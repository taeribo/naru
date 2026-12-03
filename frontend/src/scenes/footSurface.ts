import { castleView } from './castleView'
import { hallFloor, insideFortuneFloor } from './hallLayout'
import { insideBath } from './onsenEntry'
import {
  LOOP_INWARD_EXTENSION,
  LOOP_PATH,
  MAIN_PATH_WIDTH,
  YOKOCHO_WIDTH,
} from './plazaGardenLayout'
import { distanceToLoop } from './sledLayout'
import { teaView } from './teaView'
import { CHERRY_POSITION, ONSEN_SITE, WORLD_BOUNDS, inRect } from './terrain'
import type { FootSurface } from '../features/sfx'

/** 벚나무 마당 포장(StoneCourtyard의 바깥 돌 테두리 반지름). */
const TREE_COURT_RADIUS = 13.25

/**
 * 내 캐릭터 발밑이 무엇인지(발소리를 고를 때 쓴다).
 * - water: 온천 탕 안
 * - wood: 성 안·다실·운세 수여소처럼 마루를 까는 실내와 체험 건물 기단
 * - stone: 광장 참배로·순환길·벚나무 마당 포장, 온천 테라스, 광장 밖 돌길(성 앞·참배길)
 * - snow: 광장 안의 나머지 눈밭
 */
export function footSurface(x: number, z: number): FootSurface | 'water' {
  if (castleView.mode !== 0 || teaView.inside) return 'wood'
  if (insideFortuneFloor(x, z) || hallFloor(x, z) > 0) return 'wood'
  if (inRect(x, z, ONSEN_SITE)) return insideBath(x, z) ? 'water' : 'stone'
  const inPlaza =
    x >= WORLD_BOUNDS.minX &&
    x <= WORLD_BOUNDS.maxX &&
    z >= WORLD_BOUNDS.minZ &&
    z <= WORLD_BOUNDS.maxZ
  if (!inPlaza) return 'stone'
  // 도리이에서 순환길까지 곧게 오는 참배로.
  if (Math.abs(x) <= MAIN_PATH_WIDTH / 2 && z >= LOOP_PATH[0][1]) return 'stone'
  if (distanceToLoop(x, z) <= YOKOCHO_WIDTH / 2 + LOOP_INWARD_EXTENSION)
    return 'stone'
  if (
    Math.hypot(x - CHERRY_POSITION[0], z - CHERRY_POSITION[2]) <=
    TREE_COURT_RADIUS
  )
    return 'stone'
  return 'snow'
}
