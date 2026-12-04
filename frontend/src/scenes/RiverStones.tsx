import { useMemo } from 'react'
import { Color } from 'three'
import { propSnow, snowProgramKey } from './snow'
import { ROCK_BANKS, insideOutline, waterDepth } from './riverLayout'
import {
  ISLAND_WALK_RADIUS,
  createRandom,
  islandRadius,
  resample,
} from './waterGardenLayout'
import { IS_PHONE } from './device'
import { jaggedRock, landY, placeInstances, seatOnBed } from './waterGardenKit'
import type { Placement } from './waterGardenKit'

const WALL = ['#7d7b79', '#8b8883', '#6e6c6c', '#938d84', '#777470'].map(
  (tone) => new Color(tone),
)
const PEBBLES = ['#a39c90', '#8b8478', '#b3aca0', '#7a766d', '#968d7e'].map(
  (tone) => new Color(tone),
)

/** 서버가 걷게 해 주는 섬 바닥인지(waterGardenLayout의 onIslandFloor와 같은 범위). */
function onWalkableIsland(x: number, z: number) {
  return islandRadius(x, z) < ISLAND_WALK_RADIUS
}

/** 둑에 쌓인 바위벽: 가파른 물가 비탈에 큰 돌이 두 겹으로 드러난다. */
function wallRocks() {
  const random = createRandom(881)
  const items: Placement[] = []
  for (const line of ROCK_BANKS) {
    for (const { x, z, tx, tz } of resample(line, 1.05)) {
      if (x > 112 || random() < 0.2) continue
      // 땅 쪽 법선: 진행 방향에서 (-tz, tx).
      const nx = -tz
      const nz = tx
      const size = 0.5 + random() * 0.75
      const reach = -0.15 + random() * 0.8
      const px = x + nx * reach
      const pz = z + nz * reach
      const rockScale: [number, number, number] = [
        size * (1.1 + random() * 0.5),
        size * (0.7 + random() * 0.4),
        size,
      ]
      const [rockY, rockSy] = seatOnBed(
        px,
        pz,
        landY(px, pz) + size * 0.22,
        rockScale,
      )
      const rock: Placement = {
        position: [px, rockY, pz],
        scale: [rockScale[0], rockSy, rockScale[2]],
        yaw: random() * Math.PI,
        tilt: [(random() - 0.5) * 0.35, (random() - 0.5) * 0.35],
        color: WALL[Math.floor(random() * WALL.length)],
      }
      // 걸을 수 있는 섬 바닥 위에는 놓지 않는다(눈밭 한가운데 바위벽이 길을 막았다).
      if (!onWalkableIsland(px, pz)) items.push(rock)
      if (random() < 0.5) {
        const upper = size * (0.6 + random() * 0.3)
        const back = 0.7 + random() * 0.9
        const ux = x + nx * back
        const uz = z + nz * back
        const stackedScale: [number, number, number] = [
          upper * 1.2,
          upper * 0.75,
          upper,
        ]
        const [stackedY, stackedSy] = seatOnBed(
          ux,
          uz,
          landY(ux, uz) + upper * 0.25,
          stackedScale,
        )
        const stacked: Placement = {
          position: [ux, stackedY, uz],
          scale: [stackedScale[0], stackedSy, stackedScale[2]],
          yaw: random() * Math.PI,
          tilt: [(random() - 0.5) * 0.35, (random() - 0.5) * 0.35],
          color: WALL[Math.floor(random() * WALL.length)],
        }
        if (!onWalkableIsland(ux, uz)) items.push(stacked)
      }
    }
  }
  return items
}

/** 흐름 속 큰 돌: 얕은 가장자리에서 수면 위로 머리를 내민다. */
function streamBoulders() {
  const random = createRandom(1213)
  const items: Placement[] = []
  for (let tries = 0; tries < 9000 && items.length < 80; tries += 1) {
    const x = -26 + random() * 138
    const z = -104 + random() * 62
    const depth = waterDepth(x, z)
    const size = 0.42 + random() * 0.55
    if (depth < 0.22 || depth > size * 0.8) continue
    items.push({
      position: [x, landY(x, z) + size * 0.3, z],
      scale: [size * 1.15, size * 0.8, size],
      yaw: random() * Math.PI,
      tilt: [(random() - 0.5) * 0.4, (random() - 0.5) * 0.4],
      color: WALL[Math.floor(random() * WALL.length)],
    })
  }
  return items
}

/** 바닥 자갈: 얕은 물 아래에 깔려 투명한 수면 너머로 비친다. */
function bedPebbles() {
  const random = createRandom(2503)
  const items: Placement[] = []
  for (
    let tries = 0;
    tries < 40000 && items.length < (IS_PHONE ? 300 : 900);
    tries += 1
  ) {
    const x = -26 + random() * 138
    const z = -104 + random() * 62
    if (!insideOutline(x, z)) continue
    const depth = waterDepth(x, z)
    if (depth < 0.12 || depth > 1.05) continue
    const size = 0.07 + random() * 0.17
    items.push({
      position: [x, landY(x, z) + size * 0.22, z],
      scale: [size * (1 + random() * 0.6), size * 0.5, size],
      yaw: random() * Math.PI,
      color: PEBBLES[Math.floor(random() * PEBBLES.length)],
    })
  }
  return items
}

/** 개울의 돌: 물가 바위벽, 흐름 속 돌, 바닥 자갈. 같은 모양을 인스턴스로 한 번에 그린다. */
export function RiverStones() {
  const geometry = useMemo(jaggedRock, [])
  const wall = useMemo(wallRocks, [])
  const boulders = useMemo(streamBoulders, [])
  const pebbles = useMemo(bedPebbles, [])
  return (
    <group name="river-stones">
      {[wall, boulders].map((items, index) => (
        <instancedMesh
          key={index}
          args={[geometry, undefined, items.length]}
          ref={(mesh) => placeInstances(mesh, items)}
        >
          <meshStandardMaterial
            roughness={0.96}
            onBeforeCompile={propSnow}
            customProgramCacheKey={snowProgramKey}
          />
        </instancedMesh>
      ))}
      <instancedMesh
        args={[geometry, undefined, pebbles.length]}
        ref={(mesh) => placeInstances(mesh, pebbles)}
      >
        <meshStandardMaterial roughness={0.9} />
      </instancedMesh>
    </group>
  )
}
