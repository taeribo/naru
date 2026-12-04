import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { MathUtils } from 'three'
import type { WorldPlayer } from '../services/world'
import { setZoneLoop } from '../features/sounds'
import { GARDEN, GARDEN_POND } from './castleLayout'
import { BATH } from './OnsenBath'
import { POND_CENTER, POND_HALF } from './plazaGardenLayout'
import { ROCK_BATH } from './rockBathLayout'
import { distanceToOutline, insideOutline, isNearWater } from './riverLayout'
import { ZONES } from './terrain'

/** 구역 소리를 다시 계산하는 간격(초). */
const CHECK_INTERVAL = 0.15
/** 구역 가장자리에서 이만큼(m) 떨어지면 소리가 사라진다. */
const KOI_FADE = 16
const GARDEN_FADE = 14
const RIVER_FADE = 16
const ONSEN_FADE = 12

/** 사각형 [x0, x1, z0, z1]까지의 거리(m). 안이면 0. */
function rectDistance(
  x: number,
  z: number,
  [x0, x1, z0, z1]: readonly [number, number, number, number],
) {
  return Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1))
}

const fade = (distance: number, range: number, level: number) =>
  (1 - MathUtils.smoothstep(distance, 0, range)) * level

/**
 * 장소마다 깔리는 소리: 잉어 연못, 성 뒤 정원, 강(종루 계곡), 온천탕 두 곳.
 * 구역 가까이 가면 서서히 들리고 멀어지면 사라진다. 성 2층 이상에서는 정원 소리만 이어지고 연못·강·온천 소리는 끈다.
 */
export function AmbientZones({
  visitor,
}: {
  visitor: WorldPlayer | undefined
}) {
  const latest = useRef(visitor)
  latest.current = visitor
  const wait = useRef(0)

  useFrame((_state, delta) => {
    wait.current -= delta
    if (wait.current > 0) return
    wait.current = CHECK_INTERVAL
    const at = latest.current
    if (!at) return
    const { x, z } = at
    const outdoors = !at.floor

    // 잉어 연못 소리: 광장 연못과 성 뒤 정원 연못 모두에서 들린다.
    const plazaPond = rectDistance(x, z, [
      POND_CENTER[0] - POND_HALF.x,
      POND_CENTER[0] + POND_HALF.x,
      POND_CENTER[1] - POND_HALF.z,
      POND_CENTER[1] + POND_HALF.z,
    ])
    const gardenPond = rectDistance(x, z, [
      GARDEN_POND.x - GARDEN_POND.radiusX,
      GARDEN_POND.x + GARDEN_POND.radiusX,
      GARDEN_POND.z - GARDEN_POND.radiusZ,
      GARDEN_POND.z + GARDEN_POND.radiusZ,
    ])
    setZoneLoop(
      'koiPond',
      outdoors ? fade(Math.min(plazaPond, gardenPond), KOI_FADE, 0.5) : 0,
    )
    // 성 2층(floor > 0)에 올라가도 같은 정원 소리가 이어진다.
    setZoneLoop(
      'castleGarden',
      fade(rectDistance(x, z, GARDEN), GARDEN_FADE, 0.65),
    )
    // 탕은 x축이 짧은 변(ONSEN_BATH_YAW = 90°로 돌려 놓았다). 둘째 탕(캐노피 바위 탕)도 같은 소리를 쓴다.
    const bath = rectDistance(x, z, [
      ZONES.rest[0] - BATH.b,
      ZONES.rest[0] + BATH.b,
      ZONES.rest[1] - BATH.a,
      ZONES.rest[1] + BATH.a,
    ])
    const rockBath = rectDistance(x, z, [
      ROCK_BATH.x - ROCK_BATH.b,
      ROCK_BATH.x + ROCK_BATH.b,
      ROCK_BATH.z - ROCK_BATH.a,
      ROCK_BATH.z + ROCK_BATH.a,
    ])
    setZoneLoop(
      'onsen',
      outdoors ? fade(Math.min(bath, rockBath), ONSEN_FADE, 0.5) : 0,
    )
    setZoneLoop(
      'riverValley',
      outdoors && isNearWater(x, z, RIVER_FADE)
        ? fade(
            insideOutline(x, z) ? 0 : distanceToOutline(x, z),
            RIVER_FADE,
            0.385,
          )
        : 0,
    )
  })

  return null
}
