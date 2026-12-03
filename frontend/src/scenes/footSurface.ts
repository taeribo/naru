import {
  EAST_PATH,
  GARDEN_AREAS,
  GARDEN_BRIDGE,
  GARDEN_ENGAWA,
  WEST_PATH,
} from './castleLayout'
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
import { WATER_GARDEN_AREAS, gardenStone } from './waterGardenLayout'
import { CHERRY_POSITION, ONSEN_SITE, WORLD_BOUNDS, inRect } from './terrain'
import type { FootSurface } from '../features/sfx'

/** 벚나무 마당 포장(StoneCourtyard의 바깥 돌 테두리 반지름). */
const TREE_COURT_RADIUS = 13.25

/** 성 뒤편 정원 징검돌(반지름 0.4~0.54m)을 밟는 거리. */
const STEPPING_STONE_REACH = 0.7

function nearPath(x: number, z: number, path: [number, number][]) {
  for (let index = 0; index < path.length - 1; index += 1) {
    const [ax, az] = path[index]
    const [bx, bz] = path[index + 1]
    const length2 = (bx - ax) ** 2 + (bz - az) ** 2
    const t = Math.max(
      0,
      Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / length2),
    )
    if (
      Math.hypot(x - (ax + t * (bx - ax)), z - (az + t * (bz - az))) <=
      STEPPING_STONE_REACH
    )
      return true
  }
  return false
}

/**
 * 내 캐릭터 발밑이 무엇인지(발소리를 고를 때 쓴다).
 * - water: 온천 탕 안
 * - wood: 성 안·다실·운세 수여소처럼 마루를 까는 실내와 체험 건물 기단
 * - stone: 수변 정원의 다리·징검돌·종각 기단, 광장 참배로·순환길·벚나무 마당 포장, 온천 테라스, 광장 밖 돌길(성 앞·참배길)
 * - snow: 성 뒤편 정원 마당, 광장 안과 수변 정원의 나머지 눈밭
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
  // 성 뒤편 정원: 눈 덮인 마당에 판자다리·툇마루·징검돌만 다르다.
  if (GARDEN_AREAS.some((area) => inRect(x, z, area))) {
    if (inRect(x, z, GARDEN_BRIDGE) || inRect(x, z, GARDEN_ENGAWA))
      return 'wood'
    return nearPath(x, z, EAST_PATH) || nearPath(x, z, WEST_PATH)
      ? 'stone'
      : 'snow'
  }
  if (!inPlaza) {
    // 수변 정원: 다리·징검돌·종각 기단만 돌이고 물가 땅과 섬 마당은 눈이다.
    if (WATER_GARDEN_AREAS.some((area) => inRect(x, z, area)))
      return gardenStone(x, z) ? 'stone' : 'snow'
    return 'stone'
  }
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
