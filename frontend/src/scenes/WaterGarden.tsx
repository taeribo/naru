import { useMemo } from 'react'
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  IcosahedronGeometry,
  SphereGeometry,
  Vector3,
} from 'three'
import { ArchBridge, Pavilion } from './WaterGardenPavilion'
import { WaterGardenPlants } from './WaterGardenPlants'
import { propSnow, snowProgramKey } from './snow'
import { projectSurfaceUvs, useSurface } from './surfaces'
import {
  BRIDGE,
  ISLAND,
  ISLAND_TOP,
  SHORE,
  STEPPING,
  STEPPING_TOP,
  STONE_LANTERNS,
  WATER_Y,
  createRandom,
  islandOutline,
  resample,
  shoreGap,
  smoothstep,
} from './waterGardenLayout'
import type { Point, Sample } from './waterGardenLayout'
import { landY, mergeParts, placeInstances, standY } from './waterGardenKit'
import type { Part, Placement } from './waterGardenKit'

const STONES = ['#7d7b79', '#8b8883', '#6e6c6c', '#938d84', '#777470'].map(
  (tone) => new Color(tone),
)

// ── 호안 석축: 물가선과 섬 둘레에 불규칙하게 쌓은 자연석 ──
const SOUTH_BANK = SHORE.filter(([x, z]) => z > -72 && x < 47.5)
const ISLAND_RING: Point[] = [
  ...islandOutline(0.985, 96),
  islandOutline(0.985, 96)[0],
]

function bankRocks() {
  const random = createRandom(7)
  const items: Placement[] = []
  const lines: { samples: Sample[]; inward: (s: Sample) => Point }[] = [
    {
      samples: resample(SOUTH_BANK, 0.85),
      // 물은 진행 방향의 왼쪽(북쪽)에 있다.
      inward: ({ tx, tz }) => [tz, -tx],
    },
    {
      samples: resample(ISLAND_RING, 0.85),
      inward: ({ x, z }) => {
        const length = Math.hypot(x - ISLAND.x, z - ISLAND.z)
        return [(x - ISLAND.x) / length, (z - ISLAND.z) / length]
      },
    },
  ]
  for (const [lineIndex, { samples, inward }] of lines.entries()) {
    for (const sample of samples) {
      const { x, z } = sample
      // 갈대가 서는 터는 석축을 비우고, 다리·징검다리 길목도 비운다.
      if (shoreGap(x, z) < -1) continue
      if (lineIndex === 0 && z > -46 && Math.abs(x - BRIDGE.x) < 2.8) continue
      if (lineIndex === 0 && z > -46 && Math.abs(x - STEPPING.x) < 1.5) continue
      if (
        lineIndex === 1 &&
        (Math.hypot(x - BRIDGE.x, z - BRIDGE.z1) < 2.8 ||
          Math.hypot(x - STEPPING.x, z - STEPPING.islandZ) < 2)
      )
        continue
      const [nx, nz] = inward(sample)
      const size = 0.38 + random() * 0.5
      const scale: [number, number, number] = [
        size * (1.1 + random() * 0.4),
        size * (0.55 + random() * 0.3),
        size * (0.9 + random() * 0.3),
      ]
      const reach = (random() - 0.3) * 0.5
      const px = x + nx * reach
      const pz = z + nz * reach
      items.push({
        position: [px, Math.max(landY(px, pz), WATER_Y) + scale[1] * 0.25, pz],
        scale,
        yaw: random() * Math.PI,
        tilt: [(random() - 0.5) * 0.3, (random() - 0.5) * 0.3],
        color: STONES[Math.floor(random() * STONES.length)],
      })
      if (random() < 0.45) {
        const upper = size * (0.55 + random() * 0.25)
        const back = 0.55 + random() * 0.35
        const ux = x - nx * back
        const uz = z - nz * back
        items.push({
          position: [ux, Math.max(landY(ux, uz), WATER_Y) + upper * 0.2, uz],
          scale: [upper * 1.1, upper * 0.6, upper],
          yaw: random() * Math.PI,
          tilt: [(random() - 0.5) * 0.3, (random() - 0.5) * 0.3],
          color: STONES[Math.floor(random() * STONES.length)],
        })
      }
    }
  }
  return items
}

function jaggedRock() {
  const geometry = new IcosahedronGeometry(1, 1)
  const random = createRandom(31)
  const position = geometry.attributes.position
  const seen = new Map<string, number>()
  for (let index = 0; index < position.count; index += 1) {
    const key = [
      position.getX(index),
      position.getY(index),
      position.getZ(index),
    ]
      .map((value) => value.toFixed(3))
      .join()
    if (!seen.has(key)) seen.set(key, 0.84 + random() * 0.32)
    const factor = seen.get(key) ?? 1
    position.setXYZ(
      index,
      position.getX(index) * factor,
      position.getY(index) * factor,
      position.getZ(index) * factor,
    )
  }
  geometry.computeVertexNormals()
  return geometry
}

// ── 살얼음: 물가를 따라 군데군데 얇게 언 가장자리 ──
function iceRibbon(
  line: Point[],
  inward: (s: Sample) => Point,
  maxWidth: number,
  seed: number,
) {
  const samples = resample(line, 0.6)
  const positions: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  samples.forEach((sample, index) => {
    const { x, z } = sample
    const cover = smoothstep(
      -0.1,
      0.55,
      Math.sin(index * 0.16 + seed) * 0.6 +
        Math.sin(index * 0.047 + seed * 3) * 0.55,
    )
    const width =
      cover * maxWidth * (0.7 + 0.3 * Math.sin(index * 2.3 + seed)) + 0.001
    const [nx, nz] = inward(sample)
    positions.push(
      x,
      WATER_Y + 0.008,
      z,
      x + nx * width,
      WATER_Y + 0.008,
      z + nz * width,
    )
    colors.push(0.86, 0.92, 0.95, width > 0.05 ? 0.78 : 0, 0.86, 0.92, 0.95, 0)
    if (index > 0) {
      const base = (index - 1) * 2
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2)
    }
  })
  const geometry = new BufferGeometry()
  geometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array(positions), 3),
  )
  geometry.setAttribute(
    'color',
    new BufferAttribute(new Float32Array(colors), 4),
  )
  geometry.setAttribute(
    'normal',
    new BufferAttribute(
      new Float32Array(positions.map((_, i) => (i % 3 === 1 ? 1 : 0))),
      3,
    ),
  )
  geometry.setIndex(indices)
  return geometry
}

function ShoreIce() {
  const geometries = useMemo(
    () => [
      iceRibbon(
        SOUTH_BANK.filter(([x]) => x > -24),
        ({ tx, tz }) => [tz, -tx],
        2.6,
        1.3,
      ),
      iceRibbon(
        islandOutline(1.0, 96).concat([islandOutline(1.0, 96)[0]]),
        ({ x, z }) => {
          const length = Math.hypot(x - ISLAND.x, z - ISLAND.z)
          return [(x - ISLAND.x) / length, (z - ISLAND.z) / length]
        },
        2.2,
        4.1,
      ),
    ],
    [],
  )
  return geometries.map((geometry, index) => (
    <mesh key={index} geometry={geometry} renderOrder={2}>
      <meshStandardMaterial
        vertexColors
        transparent
        depthWrite={false}
        roughness={0.35}
        side={DoubleSide}
      />
    </mesh>
  ))
}

// ── 눈: 섬과 물가 땅을 덮은 눈, 가장자리에 소복이 쌓인 눈더미 ──
const SNOW = new Color('#e3e7ea')
const SNOW_EDGE = new Color('#b9c4cd')

function snowSurface(
  rows: number,
  columns: number,
  vertex: (row: number, column: number) => [number, number],
  closed: boolean,
) {
  const positions: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const tone = new Color()
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const [x, z] = vertex(row, column)
      const lump =
        0.03 * Math.sin(x * 2.3 + z * 1.7) * Math.cos(z * 2.9 - x * 1.1) + 0.03
      const height = Math.max(landY(x, z) + 0.016 + lump, WATER_Y + 0.014)
      // 광장 포장(높이 0.028) 아래로 깔려 포장 가장자리 틈으로 눈이 비친다.
      positions.push(x, z > -38.1 ? Math.min(height, 0.02) : height, z)
      tone.copy(SNOW).lerp(SNOW_EDGE, 0.55 * smoothstep(0.6, 1, row / rows))
      colors.push(tone.r, tone.g, tone.b)
    }
  }
  const stride = columns
  for (let row = 0; row < rows; row += 1) {
    const last = closed ? columns : columns - 1
    for (let column = 0; column < last; column += 1) {
      const a = row * stride + column
      const b = row * stride + ((column + 1) % columns)
      indices.push(a, b, a + stride, b, b + stride, a + stride)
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
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

/** 섬 땅 전체를 물가까지 덮는 눈. */
function islandSnow() {
  // 바깥 한 겹은 물가선을 살짝 넘어 눈이 물 위로 내민 가장자리가 된다.
  const rings = Array.from({ length: 13 }, (_, row) =>
    islandOutline((row / 12) * 1.035, 72),
  )
  return snowSurface(12, 72, (row, column) => rings[row][column], true)
}

/** 광장 가장자리 포장 밑에서 물가선까지 땅을 덮는 눈. */
function bankSnow() {
  const shore = resample(
    SHORE.filter(([x]) => x > -21.6),
    0.7,
  ).filter(({ x }) => x < 47)
  return snowSurface(
    6,
    shore.length,
    (row, column) => {
      const { x, z } = shore[column]
      const t = row / 6
      return [x, z - 0.12 + (-35.2 - (z - 0.12)) * t]
    },
    false,
  )
}

function snowPatches() {
  const random = createRandom(53)
  const items: Placement[] = []
  // 호안 석축 뒤에 불룩하게 쌓인 눈더미.
  for (let index = 0; index < 24; index += 1) {
    const x = -22 + index * 3 + random() * 2
    const z = -40.6 - random() * 0.6
    if (Math.abs(x - BRIDGE.x) < 3 || Math.abs(x - STEPPING.x) < 1.8) continue
    const size = 0.6 + random() * 0.7
    items.push({
      position: [x, landY(x, z) + 0.02, z],
      scale: [size * 1.5, size * 0.3, size],
      yaw: random() * Math.PI,
    })
  }
  return items
}

function snowLump() {
  return new SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2)
}

// ── 디딤돌: 눈 위에도 드러난 석재 길 ──
function pathSlabs() {
  const random = createRandom(97)
  const paths: Point[][] = [
    // 다리 끝에서 정자 계단으로
    smoothPath([
      [0, -53.7],
      [1.9, -55.6],
      [3.7, -57.1],
      [4.5, -58.2],
    ]),
    // 징검다리가 닿는 곳에서 정자 앞으로
    smoothPath([
      [9.2, -53.2],
      [8.7, -55.2],
      [6.9, -56.9],
      [5.5, -57.5],
    ]),
    // 물가 산책로
    smoothPath([
      [-16.4, -39.7],
      [-12.5, -39.3],
      [-8.5, -39.7],
      [-5.2, -38.9],
    ]),
    // 징검다리로 들어서는 물가 길
    [
      [9.2, -38],
      [9.2, -41.6],
    ],
  ]
  const items: Placement[] = []
  for (const path of paths) {
    for (const sample of resample(path, 0.78)) {
      const { x, z, tx, tz } = sample
      const y = standY(x, z)
      items.push({
        position: [
          x + (random() - 0.5) * 0.14,
          y + 0.035,
          z + (random() - 0.5) * 0.14,
        ],
        scale: [0.78 + random() * 0.2, 0.07, 0.56 + random() * 0.16],
        yaw: Math.atan2(-tz, tx) + (random() - 0.5) * 0.5,
        color: STONES[Math.floor(random() * STONES.length)],
      })
    }
  }
  return items
}

function smoothPath(points: Point[]): Point[] {
  const curve = new CatmullRomCurve3(
    points.map(([x, z]) => new Vector3(x, 0, z)),
  )
  return curve.getSpacedPoints(24).map((point): Point => [point.x, point.z])
}

// ── 징검다리: 섬 동쪽에서 물가까지 ──
function steppingStones() {
  const random = createRandom(113)
  const items: Placement[] = []
  const count = 8
  for (let index = 0; index < count; index += 1) {
    const z =
      STEPPING.shoreZ -
      0.9 -
      ((STEPPING.shoreZ - STEPPING.islandZ - 1.4) * index) / (count - 1)
    const radius = 0.52 + random() * 0.14
    items.push({
      position: [STEPPING.x + (random() - 0.5) * 0.4, STEPPING_TOP - 0.15, z],
      scale: [radius * (1 + random() * 0.2), 1, radius],
      yaw: random() * Math.PI,
      color: STONES[Math.floor(random() * STONES.length)],
    })
  }
  return items
}

// ── 석등: 세 곳이 같은 모양이라 돌 몸체와 불빛 상자를 한 번씩만 그린다 ──
function lanternParts() {
  const stone = mergeParts([
    {
      geometry: new CylinderGeometry(0.3, 0.34, 0.14, 6),
      position: [0, 0.07, 0],
    },
    {
      geometry: new CylinderGeometry(0.085, 0.1, 0.54, 8),
      position: [0, 0.4, 0],
    },
    {
      geometry: new CylinderGeometry(0.3, 0.16, 0.1, 6),
      position: [0, 0.72, 0],
    },
    ...[-1, 1].flatMap((x) =>
      [-1, 1].map((z) => ({
        geometry: new BoxGeometry(0.05, 0.36, 0.05),
        position: [x * 0.16, 0.97, z * 0.16] as [number, number, number],
      })),
    ),
    {
      geometry: new CylinderGeometry(0.1, 0.46, 0.3, 6),
      position: [0, 1.32, 0],
      rotation: [0, Math.PI / 6, 0],
    },
    { geometry: new SphereGeometry(0.07, 8, 6), position: [0, 1.52, 0] },
  ])
  const glow = new BoxGeometry(0.3, 0.34, 0.3).translate(0, 0.97, 0)
  return { stone, glow }
}

function StoneLanterns() {
  const stone = useSurface('stone')
  const { stone: body, glow } = useMemo(lanternParts, [])
  const items = useMemo(
    () =>
      STONE_LANTERNS.map(
        ([x, z]): Placement => ({
          position: [x, standY(x, z), z],
          scale: [1.12, 1.12, 1.12],
          yaw: 0,
        }),
      ),
    [],
  )
  return (
    <>
      <instancedMesh
        args={[body, undefined, items.length]}
        ref={(mesh) => placeInstances(mesh, items)}
      >
        <meshStandardMaterial
          {...stone}
          color="#ddd7cf"
          roughness={0.95}
          onBeforeCompile={propSnow}
          customProgramCacheKey={snowProgramKey}
        />
      </instancedMesh>
      <instancedMesh
        args={[glow, undefined, items.length]}
        ref={(mesh) => placeInstances(mesh, items)}
      >
        <meshStandardMaterial
          color="#ffe2a0"
          emissive="#ff9f48"
          emissiveIntensity={1.5}
          roughness={1}
        />
      </instancedMesh>
    </>
  )
}

// ── 작은 석탑: 징검다리가 닿는 섬 동쪽 ──
function pagodaGeometry() {
  const parts: Part[] = [
    { geometry: new BoxGeometry(1.5, 0.2, 1.5), position: [0, 0.1, 0] },
    { geometry: new BoxGeometry(1, 0.24, 1), position: [0, 0.32, 0] },
  ]
  let height = 0
  for (const [index, half] of [0.62, 0.52, 0.43, 0.35, 0.28].entries()) {
    const base = 0.44 + height
    const body = 0.3 - index * 0.025
    height += body + 0.09
    parts.push(
      {
        geometry: new BoxGeometry(half * 1.15, body, half * 1.15),
        position: [0, base + body / 2, 0],
      },
      {
        geometry: new BoxGeometry(half * 2.15, 0.09, half * 2.15),
        position: [0, base + body + 0.04, 0],
      },
    )
  }
  parts.push({
    geometry: new ConeGeometry(0.13, 0.34, 8),
    position: [0, 0.44 + height + 0.17, 0],
  })
  return mergeParts(parts)
}

function Pagoda({ position }: { position: [number, number, number] }) {
  const stone = useSurface('stone')
  const geometry = useMemo(pagodaGeometry, [])
  return (
    <mesh geometry={geometry} position={position}>
      <meshStandardMaterial
        {...stone}
        color="#d6d0c8"
        roughness={0.95}
        onBeforeCompile={propSnow}
        customProgramCacheKey={snowProgramKey}
      />
    </mesh>
  )
}

export function WaterGarden() {
  const stone = useSurface('stone')
  const rockGeometry = useMemo(jaggedRock, [])
  const rocks = useMemo(bankRocks, [])
  const islandSnowGeometry = useMemo(islandSnow, [])
  const bankSnowGeometry = useMemo(bankSnow, [])
  const lump = useMemo(snowLump, [])
  const patches = useMemo(snowPatches, [])
  const slabs = useMemo(pathSlabs, [])
  const stepping = useMemo(steppingStones, [])
  const stoneGeometry = useMemo(() => new CylinderGeometry(1, 1.12, 0.3, 9), [])
  const slabGeometry = useMemo(
    () => projectSurfaceUvs(new BoxGeometry(1, 1, 1)),
    [],
  )
  const pagodaAt: [number, number, number] = [8.4, ISLAND_TOP, -59.1]

  return (
    <group name="castle-water-garden">
      <instancedMesh
        args={[rockGeometry, undefined, rocks.length]}
        ref={(mesh) => placeInstances(mesh, rocks)}
      >
        <meshStandardMaterial
          roughness={0.96}
          onBeforeCompile={propSnow}
          customProgramCacheKey={snowProgramKey}
        />
      </instancedMesh>
      <ShoreIce />
      {[islandSnowGeometry, bankSnowGeometry].map((geometry, index) => (
        <mesh key={index} geometry={geometry} receiveShadow>
          <meshStandardMaterial vertexColors roughness={1} side={DoubleSide} />
        </mesh>
      ))}
      <instancedMesh
        args={[lump, undefined, patches.length]}
        ref={(mesh) => placeInstances(mesh, patches)}
        receiveShadow
      >
        <meshStandardMaterial color="#dfe3e6" roughness={1} />
      </instancedMesh>
      <instancedMesh
        args={[slabGeometry, undefined, slabs.length]}
        ref={(mesh) => placeInstances(mesh, slabs)}
      >
        <meshStandardMaterial {...stone} color="#cfc8bf" roughness={0.95} />
      </instancedMesh>
      <instancedMesh
        args={[stoneGeometry, undefined, stepping.length]}
        ref={(mesh) => placeInstances(mesh, stepping)}
      >
        <meshStandardMaterial
          roughness={0.95}
          onBeforeCompile={propSnow}
          customProgramCacheKey={snowProgramKey}
        />
      </instancedMesh>
      <ArchBridge />
      <Pavilion />
      <StoneLanterns />
      <Pagoda position={pagodaAt} />
      <WaterGardenPlants />
    </group>
  )
}
