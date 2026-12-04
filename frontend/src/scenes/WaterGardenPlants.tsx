import { useMemo } from 'react'
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { GardenPines } from './GardenPines'
import type { PinePlacement } from './GardenPines'
import { taperedTube } from './shapes'
import { barkSnow, pineSnow, snowProgramKey } from './snow'
import {
  ISLAND,
  SHORE,
  WATER_Y,
  createRandom,
  islandOutline,
  resample,
  shoreGap,
} from './waterGardenLayout'
import type { Point, Sample } from './waterGardenLayout'
import { insideOutline } from './riverLayout'
import { landY, placeInstances, wetIslandPoints } from './waterGardenKit'
import type { Placement } from './waterGardenKit'

// ── 갈대: 물가 얕은 곳에 선 마른 갈대 무더기 ──
function reedClump() {
  const random = createRandom(211)
  const positions: number[] = []
  const colors: number[] = []
  const root = new Color('#6d6248')
  const middle = new Color('#b39b68')
  const tip = new Color('#d3c397')
  const tone = new Color()
  for (let blade = 0; blade < 12; blade += 1) {
    const angle = random() * Math.PI * 2
    const radius = random() * 0.3
    const baseX = Math.cos(angle) * radius
    const baseZ = Math.sin(angle) * radius
    const lean = 0.2 + random() * 0.5
    const bearing = random() * Math.PI * 2
    const height = 1 + random() * 0.8
    const side = [-Math.sin(bearing), Math.cos(bearing)]
    const rows = [0, 0.4, 0.75, 1]
    const points = rows.map((t) => ({
      x: baseX + Math.cos(bearing) * lean * t * t,
      y: height * t,
      z: baseZ + Math.sin(bearing) * lean * t * t,
      half: 0.026 * (1 - t * 0.85),
      t,
    }))
    for (let row = 0; row < points.length - 1; row += 1) {
      const a = points[row]
      const b = points[row + 1]
      const quad = [
        [a.x - side[0] * a.half, a.y, a.z - side[1] * a.half, a.t],
        [a.x + side[0] * a.half, a.y, a.z + side[1] * a.half, a.t],
        [b.x - side[0] * b.half, b.y, b.z - side[1] * b.half, b.t],
        [b.x + side[0] * b.half, b.y, b.z + side[1] * b.half, b.t],
      ]
      for (const index of [0, 1, 2, 1, 3, 2]) {
        const [x, y, z, t] = quad[index]
        positions.push(x, y, z)
        tone
          .copy(root)
          .lerp(t < 0.6 ? middle : tip, t < 0.6 ? t / 0.6 : (t - 0.6) / 0.4)
        colors.push(tone.r, tone.g, tone.b)
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array(positions), 3),
  )
  geometry.setAttribute(
    'color',
    new BufferAttribute(new Float32Array(colors), 3),
  )
  geometry.computeVertexNormals()
  return geometry
}

function reedPlacements() {
  const random = createRandom(401)
  const items: Placement[] = []
  const lines: { samples: Sample[]; inward: (s: Sample) => Point }[] = [
    {
      samples: resample(
        SHORE.filter(([x, z]) => z > -72 && x < 47.5),
        1.1,
      ),
      inward: ({ tx, tz }) => [tz, -tx],
    },
    {
      samples: resample(wetIslandPoints(islandOutline(0.99, 96)), 1.1),
      inward: ({ x, z }) => {
        const length = Math.hypot(x - ISLAND.x, z - ISLAND.z)
        return [(x - ISLAND.x) / length, (z - ISLAND.z) / length]
      },
    },
  ]
  for (const [lineIndex, { samples, inward }] of lines.entries()) {
    for (const sample of samples) {
      const { x, z } = sample
      // 석축이 비어 있는 자리에 갈대가 선다.
      if (shoreGap(x, z) > -0.4 || random() < 0.35) continue
      if (lineIndex === 0 && z > -46 && Math.abs(x) < 3.5) continue
      if (lineIndex === 0 && z > -46 && Math.abs(x - 9.2) < 2) continue
      const [nx, nz] = inward(sample)
      const reach = 0.25 + random() * 1.1
      const scale = 0.8 + random() * 0.7
      items.push({
        position: [x + nx * reach, WATER_Y - 0.28, z + nz * reach],
        scale: [scale, scale, scale],
        yaw: random() * Math.PI * 2,
      })
    }
  }
  return items
}

// ── 마른 연잎: 만 안쪽에 시든 연잎이 떠 있고 몇 장은 줄기째 꺾여 서 있다 ──
function lotusPlacements() {
  const random = createRandom(577)
  const clusters: [number, number, number][] = [
    [30, -47.5, 2.3],
    [35.4, -46.2, 1.8],
    [26.4, -46.6, 1.6],
    [-14.5, -50, 1.8],
    [-18.5, -53, 1.5],
  ]
  const stems: Placement[] = []
  const leaves: Placement[] = []
  const tones = ['#6b5b48', '#7a6a52', '#5f5243'].map((tone) => new Color(tone))
  for (const [cx, cz, spread] of clusters) {
    for (let index = 0; index < 4; index += 1) {
      const angle = random() * Math.PI * 2
      const distance = Math.sqrt(random()) * spread
      const x = cx + Math.cos(angle) * distance
      const z = cz + Math.sin(angle) * distance
      // 물이 좁아져 둑이 된 곳에는 연잎을 띄우지 않는다.
      if (!insideOutline(x, z)) continue
      const rise = random() < 0.4 ? 0.35 + random() * 0.65 : 0
      const size = 0.38 + random() * 0.26
      const tilt: [number, number] = [
        (random() - 0.5) * 0.7,
        (random() - 0.5) * 0.7,
      ]
      if (rise > 0) {
        stems.push({
          position: [x, WATER_Y - 0.3, z],
          scale: [1, rise + 0.3, 1],
          yaw: 0,
          color: tones[2],
        })
      }
      leaves.push({
        position: [x, WATER_Y + 0.02 + rise, z],
        scale: [size, 1, size],
        yaw: random() * Math.PI,
        tilt: rise > 0 ? tilt : [0, 0],
        color: tones[Math.floor(random() * tones.length)],
      })
    }
  }
  return { stems, leaves }
}

// ── 잎 떨군 단풍나무: 가는 가지가 갈라지는 맨가지 ──
function bareMaple(seed: number) {
  const random = createRandom(seed)
  const parts: BufferGeometry[] = []
  function branch(
    origin: Vector3,
    direction: Vector3,
    length: number,
    radius: number,
    depth: number,
  ) {
    const end = origin.clone().addScaledVector(direction, length)
    const middle = origin
      .clone()
      .lerp(end, 0.5)
      .add(
        new Vector3(
          (random() - 0.5) * 0.18 * length,
          0.04 * length,
          (random() - 0.5) * 0.18 * length,
        ),
      )
    parts.push(
      taperedTube(
        new CatmullRomCurve3([origin, middle, end]),
        radius,
        radius * 0.62,
        depth > 1 ? 5 : 4,
        0,
        3,
      ),
    )
    if (depth === 0) return
    const children = depth >= 4 ? 3 : random() < 0.45 ? 3 : 2
    for (let child = 0; child < children; child += 1) {
      const azimuth = (child / children) * Math.PI * 2 + random() * 1.4
      const spread = 0.5 + random() * 0.45
      const side = new Vector3(Math.cos(azimuth), 0, Math.sin(azimuth))
      const next = direction
        .clone()
        .multiplyScalar(Math.cos(spread))
        .addScaledVector(
          side
            .sub(direction.clone().multiplyScalar(side.dot(direction)))
            .normalize(),
          Math.sin(spread),
        )
        .normalize()
      // 가지는 위로 휘어 올라가며 갈라진다.
      next.y = Math.max(next.y, 0.25) + 0.12
      branch(
        end.clone(),
        next.normalize(),
        length * (0.7 + random() * 0.08),
        radius * 0.6,
        depth - 1,
      )
    }
  }
  branch(new Vector3(), new Vector3(0.08, 1, 0.04).normalize(), 1.35, 0.1, 5)
  const merged = mergeGeometries(parts)
  for (const part of parts) part.dispose()
  return merged
}

// ── 대나무숲: 곧게 솟아 끝이 휘고 꼭대기에 잎이 달린 무리 ──
function bambooGrove(seed: number) {
  const random = createRandom(seed)
  const culms: BufferGeometry[] = []
  const leaves: number[] = []
  const colors: number[] = []
  const greens = ['#46614a', '#587356', '#3f5a43'].map(
    (tone) => new Color(tone),
  )
  for (let culm = 0; culm < 9; culm += 1) {
    const angle = random() * Math.PI * 2
    const radius = Math.sqrt(random()) * 0.95
    const height = 5.2 + random() * 2.4
    const bend = new Vector3(
      Math.cos(angle),
      0,
      Math.sin(angle),
    ).multiplyScalar(0.25 + random() * 0.55)
    const base = new Vector3(
      Math.cos(angle) * radius,
      0,
      Math.sin(angle) * radius,
    )
    const curve = new CatmullRomCurve3([
      base,
      base
        .clone()
        .add(new Vector3(0, height * 0.45, 0))
        .addScaledVector(bend, 0.15),
      base
        .clone()
        .add(new Vector3(0, height * 0.8, 0))
        .addScaledVector(bend, 0.5),
      base
        .clone()
        .add(new Vector3(0, height, 0))
        .addScaledVector(bend, 1),
    ])
    culms.push(taperedTube(curve, 0.05, 0.022, 5, 0, 6))
    for (let tuft = 0; tuft < 7; tuft += 1) {
      const at = 0.6 + (tuft / 6) * 0.4
      const origin = curve.getPointAt(at)
      for (let blade = 0; blade < 8; blade += 1) {
        const bearing = random() * Math.PI * 2
        const reach = 0.7 + random() * 0.55
        const dx = Math.cos(bearing) * reach
        const dz = Math.sin(bearing) * reach
        const drop = -0.08 - random() * 0.25
        const sx = -Math.sin(bearing) * 0.07
        const sz = Math.cos(bearing) * 0.07
        leaves.push(
          origin.x,
          origin.y,
          origin.z,
          origin.x + dx + sx,
          origin.y + drop,
          origin.z + dz + sz,
          origin.x + dx - sx,
          origin.y + drop,
          origin.z + dz - sz,
        )
        const green = greens[Math.floor(random() * greens.length)]
        for (let vertex = 0; vertex < 3; vertex += 1)
          colors.push(green.r, green.g, green.b)
      }
    }
  }
  const stalks = mergeGeometries(culms)
  for (const culm of culms) culm.dispose()
  const foliage = new BufferGeometry()
  foliage.setAttribute(
    'position',
    new BufferAttribute(new Float32Array(leaves), 3),
  )
  foliage.setAttribute(
    'color',
    new BufferAttribute(new Float32Array(colors), 3),
  )
  foliage.computeVertexNormals()
  return { stalks, foliage }
}

const PINES: [number, number, number][] = [
  // 섬 남쪽: 종루 뒤쪽에 둔다.
  [-12, -80, 1.1],
  [-7, -82, 1.25],
  [-2, -81, 1.05],
  [4, -82, 1.2],
  [9, -81, 1],
  [14, -79.5, 0.9],
  [-9, -79.5, 0.85],
  [-15, -78, 0.95],
  // 물가 땅
  [-19.8, -39.8, 0.85],
  [24.6, -39.3, 0.95],
  [33, -39.6, 1],
]
const MAPLES: [number, number, number][] = [
  [-5, -80, 1.1],
  [1, -80.5, 0.95],
  [12, -80.5, 1.05],
  [-18.8, -40.2, 1.1],
  [27.6, -39.7, 1.15],
]
const GROVES: [number, number, number][] = [
  [-4, -83, 1],
  [7, -83, 1.1],
  [15, -78.5, 0.9],
  [-11, -81, 1.05],
]

function onGround([x, z, scale]: [number, number, number], index = 0) {
  return {
    position: [x, landY(x, z), z] as [number, number, number],
    scale: [scale, scale, scale] as [number, number, number],
    yaw: index * 2.4,
  } satisfies Placement
}

export function WaterGardenPlants() {
  const reedGeometry = useMemo(reedClump, [])
  const reeds = useMemo(reedPlacements, [])
  const lotus = useMemo(lotusPlacements, [])
  const stemGeometry = useMemo(
    () => new CylinderGeometry(0.012, 0.018, 1, 4).translate(0, 0.5, 0),
    [],
  )
  const leafGeometry = useMemo(
    () => new ConeGeometry(1, 0.2, 10, 1, true).rotateX(Math.PI),
    [],
  )
  const maples = useMemo(() => [bareMaple(5), bareMaple(17)], [])
  const groves = useMemo(() => [bambooGrove(3), bambooGrove(9)], [])
  const pines = useMemo(
    () =>
      PINES.map(([x, z, scale]): PinePlacement => [[x, landY(x, z), z], scale]),
    [],
  )
  const mapleItems = useMemo(
    () => MAPLES.map((item, index) => onGround(item, index)),
    [],
  )
  const groveItems = useMemo(
    () => GROVES.map((item, index) => onGround(item, index)),
    [],
  )

  return (
    <group name="water-garden-plants">
      <GardenPines placements={pines} />
      <instancedMesh
        args={[reedGeometry, undefined, reeds.length]}
        ref={(mesh) => placeInstances(mesh, reeds)}
      >
        <meshStandardMaterial vertexColors side={DoubleSide} roughness={1} />
      </instancedMesh>
      <instancedMesh
        args={[stemGeometry, undefined, lotus.stems.length]}
        ref={(mesh) => placeInstances(mesh, lotus.stems)}
      >
        <meshStandardMaterial color="#6f6048" roughness={1} />
      </instancedMesh>
      <instancedMesh
        args={[leafGeometry, undefined, lotus.leaves.length]}
        ref={(mesh) => placeInstances(mesh, lotus.leaves)}
      >
        <meshStandardMaterial side={DoubleSide} roughness={1} />
      </instancedMesh>
      {maples.map((geometry, variant) => {
        const items = mapleItems.filter((_, index) => index % 2 === variant)
        return (
          <instancedMesh
            key={variant}
            args={[geometry, undefined, items.length]}
            ref={(mesh) => placeInstances(mesh, items)}
          >
            <meshStandardMaterial
              color="#5b453f"
              roughness={1}
              onBeforeCompile={barkSnow}
              customProgramCacheKey={snowProgramKey}
            />
          </instancedMesh>
        )
      })}
      {groves.map(({ stalks, foliage }, variant) => {
        const items = groveItems.filter((_, index) => index % 2 === variant)
        return (
          <group key={variant}>
            <instancedMesh
              args={[stalks, undefined, items.length]}
              ref={(mesh) => placeInstances(mesh, items)}
            >
              <meshStandardMaterial
                color="#8c9c72"
                roughness={0.7}
                onBeforeCompile={barkSnow}
                customProgramCacheKey={snowProgramKey}
              />
            </instancedMesh>
            <instancedMesh
              args={[foliage, undefined, items.length]}
              ref={(mesh) => placeInstances(mesh, items)}
            >
              <meshStandardMaterial
                vertexColors
                side={DoubleSide}
                roughness={1}
                onBeforeCompile={pineSnow}
                customProgramCacheKey={snowProgramKey}
              />
            </instancedMesh>
          </group>
        )
      })}
    </group>
  )
}
