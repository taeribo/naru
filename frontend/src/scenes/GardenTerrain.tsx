import { pineSnow, snowProgramKey } from './snow'
import { useMemo } from 'react'
import {
  BufferAttribute,
  CircleGeometry,
  Color,
  DoubleSide,
  MathUtils,
  Matrix4,
  PlaneGeometry,
  Vector3,
} from 'three'
import type { InstancedMesh } from 'three'
import { CastleRiver, bankSnow, riverbedHeight } from './CastleRiver'
import { RiverStones } from './RiverStones'
import { STREAM_TREES, isNearWater, waterDepth } from './riverLayout'
import { GardenPines } from './GardenPines'
import type { PinePlacement } from './GardenPines'
import { insidePagoda } from './pagodaLayout'
import { RIM_SEPARATORS } from './festivalLayout'
import {
  AVENUE,
  CASTLE_SITE,
  ONSEN_ACCESS,
  ONSEN_SITE,
  ONSEN_STAIRS,
  WORLD_BOUNDS,
  FRONT_WALL_Z,
  ZONES,
  distanceBeyondFlat,
  elevation,
  inRect,
} from './terrain'
import { createShrubGeometry } from './shrubGeometry'
import { IS_PHONE } from './device'
import { getGravelTexture } from './textures'

/** 눈이 덮인 곳은 자갈 무늬를 약하게 섞어 눈밭이 어둡게 죽지 않게 한다. */
function snowyGround(shader: { vertexShader: string; fragmentShader: string }) {
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      '#include <common>\nattribute float snowCover;\nvarying float vSnowCover;',
    )
    .replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvSnowCover = snowCover;',
    )
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      '#include <common>\nvarying float vSnowCover;',
    )
    .replace(
      '#include <map_fragment>',
      `#ifdef USE_MAP
        vec4 sampledDiffuseColor = texture2D(map, vMapUv);
        sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, vec3(1.0), smoothstep(0.1, 0.7, vSnowCover) * 0.95);
        diffuseColor *= sampledDiffuseColor;
      #endif`,
    )
}

function terrainGeometry() {
  const geometry = new PlaneGeometry(
    292,
    252,
    IS_PHONE ? 168 : 224,
    IS_PHONE ? 152 : 204,
  )
  geometry.rotateX(-Math.PI / 2)
  geometry.translate(0, 0, -6)
  const positions = geometry.attributes.position
  const colors = new Float32Array(positions.count * 3)
  const cover = new Float32Array(positions.count)
  const trail = new Color('#9b8574')
  const earth = new Color('#665c50')
  const moss = new Color('#58654e')
  const color = new Color()
  const frost = new Color('#aeb9c3')
  const snow = new Color('#d9dde0')
  const pebble = new Color('#8a8479')
  const wetStone = new Color('#35383a')
  for (let index = 0; index < positions.count; index++) {
    const x = positions.getX(index)
    const z = positions.getZ(index)
    const texture =
      0.5 + 0.5 * Math.sin(x * 0.32 + Math.sin(z * 0.1)) * Math.cos(z * 0.27)
    positions.setY(index, riverbedHeight(x, z, elevation(x, z)))
    color.copy(earth).lerp(moss, texture * 0.72)
    const apron =
      Math.max(0, 1 - Math.abs(x) / 11) * Math.max(0, 1 - Math.abs(z - 53) / 36)
    color.lerp(trail, apron * 0.47)
    const shoulder = Math.min(1, Math.max(0, (Math.abs(x) - 8) / 7))
    const patch = Math.max(
      0,
      0.6 * Math.sin(x * 0.27 + z * 0.14) + 0.4 * Math.cos(z * 0.43 - x * 0.28),
    )
    color.lerp(frost, shoulder * patch * 0.63)
    // 광장 바깥 땅은 멀어질수록 눈이 덮이되, 흙과 이끼가 군데군데 비친다(검은 빈 땅으로 보이지 않게).
    const away = Math.min(
      1,
      Math.max(0, (distanceBeyondFlat(x, z) - 0.5) / 5.5),
    )
    const outerPatch =
      0.62 +
      0.38 *
        (0.5 +
          0.5 *
            Math.sin(x * 0.21 + Math.cos(z * 0.17) * 2.1) *
            Math.cos(z * 0.13 - x * 0.09))
    // The flat strip between the plaza and the raised onsen also needs snow cover.
    const entranceSnow =
      MathUtils.smoothstep(x, WORLD_BOUNDS.maxX - 4, WORLD_BOUNDS.maxX - 1) *
      (1 - MathUtils.smoothstep(x, ONSEN_STAIRS.x1, ONSEN_STAIRS.x1 + 3)) *
      MathUtils.smoothstep(z, ONSEN_SITE[2] - 4, ONSEN_SITE[2] + 1) *
      (1 - MathUtils.smoothstep(z, ONSEN_SITE[3] - 1, ONSEN_SITE[3] + 4)) *
      (0.86 + 0.12 * patch)
    // Keep the ground under the faded paving edge snowy on all sides of the plaza.
    const distanceFromPlaza = Math.max(
      WORLD_BOUNDS.minX - x,
      x - WORLD_BOUNDS.maxX,
      WORLD_BOUNDS.minZ - z,
      z - WORLD_BOUNDS.maxZ,
    )
    const plazaSnow =
      (1 - MathUtils.smoothstep(distanceFromPlaza, 5, 13)) *
      (0.93 + 0.07 * patch)
    // The raised castle has its own flat site outside the courtyard snow coverage.
    const [castleWest, castleEast, castleNorth, castleSouth] = CASTLE_SITE
    const distanceFromCastle = Math.max(
      castleWest - x,
      x - castleEast,
      castleNorth - z,
      z - castleSouth,
    )
    const castleSnow =
      (1 - MathUtils.smoothstep(distanceFromCastle, 2, 9)) *
      (0.93 + 0.07 * patch)
    const snowAmount = Math.max(
      bankSnow(x, z),
      entranceSnow,
      plazaSnow,
      castleSnow,
      away * away * (3 - 2 * away) * outerPatch * 0.92,
    )
    color.lerp(snow, snowAmount * 0.9)
    cover[index] = snowAmount
    // 강바닥: 얕은 곳은 밝은 자갈, 깊어질수록 젖은 어두운 돌바닥.
    const depth = waterDepth(x, z)
    if (depth > 0) {
      color.copy(pebble).lerp(wetStone, Math.min(1, depth / 1.4))
      cover[index] = 0
    }
    colors.set([color.r, color.g, color.b], index * 3)
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3))
  geometry.setAttribute('snowCover', new BufferAttribute(cover, 1))
  geometry.computeVertexNormals()
  return geometry
}

// 연못 둘레(x -49~-11, z 31~39)와 그 뒤 대나무 담장 근처의 소나무는 뺐다.
const GARDEN_TREE_GROUPS: [number, number, number][] = [
  // (-17, 19)의 군식은 서쪽 가로 골목이, (16.8, 19)의 군식은 동쪽 가로 골목(요코초)이 지나가 뺐다.
  // 체험 건물 뒤쪽 배경 군식: 지붕과 겹치지 않게 건물 뒤로 물렸다.
  [ZONES.wish[0] - 12, ZONES.wish[1] - 9, 0.86],
]

// Keep the new groves on the outer edges, clear of the courtyard and entrance.
const BACKGROUND_GROVES: [number, number, number][] = [
  [-64.9, 16.6, 1.27],
  [-64.5, -9.9, 1.45],
  [56.4, 43.7, 1.21],
  [63.0, 36.7, 1.47],
  [62.4, 16.0, 1.32],
  [56.9, 6.6, 1.13],
  [64.6, -8.8, 1.39],
  [-58.4, -25.0, 1.21],
  [-64.4, -35.8, 1.38],
  [-54.5, -47.6, 1.13],
  [-58.5, -57.7, 1.18],
  [-52.0, -65.8, 1.56],
  [-43.8, -69.2, 1.35],
  [58.8, -24.8, 1.18],
  [65.4, -34.7, 1.31],
  [-38.5, -72.1, 1.51],
  [-29.9, -74.5, 1.28],
  [-20.6, -70.3, 1.32],
]

// 양옆 먼 숲: 정면 숲처럼 광장 바깥 시야 끝(|x| 78~130)까지 소나무 군집을 이어 심는다.
const SIDE_FAR_GROVES: [number, number, number][] = [-1, 1].flatMap((side) =>
  Array.from({ length: 30 }, (_, index): [number, number, number] => {
    const row = index % 5
    const column = Math.floor(index / 5)
    return [
      side * (78 + row * 11 + Math.sin(index * 2.3) * 4),
      -46 + column * 20 + Math.cos(index * 1.7) * 5,
      1.05 + ((index * 7) % 6) * 0.14,
    ]
  }),
)

// 스폰 뒤(남쪽) 설원: 입구 길(|x| < 14)을 비우고 소나무 군집으로 광장 밖을 채운다.
const SOUTH_GROVES: [number, number, number][] = [
  [22, 60, 1.25],
  [35, 66, 1.4],
  [47, 57, 1.15],
  [60, 70, 1.4],
  [19, 79, 1.45],
  [40, 88, 1.3],
  [64, 94, 1.5],
  [-4, 96, 1.5],
  [8, 104, 1.45],
]

// 테두리 노점 거리 군집 사이의 소나무: 가게 뒤쪽 숲과 이어진다.
const RIM_TREES = RIM_SEPARATORS.filter(({ type }) => type === 'tree').map(
  ({ x, z }): [number, number, number] => [x, z, 0.92],
)

const TREES = [
  ...GARDEN_TREE_GROUPS,
  ...BACKGROUND_GROVES,
  ...SIDE_FAR_GROVES,
  ...SOUTH_GROVES,
  ...RIM_TREES,
  // 개울 북쪽·동쪽 둑 바깥: 물이 좁아져 비는 땅을 소나무 군집으로 메운다.
  ...STREAM_TREES,
  // 양옆 숲은 테두리 노점 뒤(x 57 바깥)에서 시작한다.
  ...[-1, 1]
    .flatMap((side) =>
      Array.from({ length: 20 }, (_, index): [number, number, number] => [
        side * (46 + (index % 4) * 7.5 + Math.sin(index * 1.8) * 2.6),
        -41 + index * 5.2,
        0.82 + (index % 6) * 0.15,
      ]),
    )
    .filter(([x, z]) => Math.abs(x) >= 57 && z < FRONT_WALL_Z),
  // 성 부지와 참배길에는 나무를 심지 않는다.
].filter(
  ([x, z]) =>
    !inRect(x, z, CASTLE_SITE, 2) &&
    !insidePagoda(x, z) &&
    !inRect(
      x,
      z,
      [
        ZONES.fortune[0] - 11,
        ZONES.fortune[0] + 2,
        ZONES.fortune[1] - 11,
        ZONES.fortune[1] + 11,
      ],
      1.5,
    ) &&
    !inRect(
      x,
      z,
      [
        ZONES.wish[0] - 5.5,
        ZONES.wish[0] + 5,
        ZONES.wish[1] - 9,
        ZONES.wish[1] + 9,
      ],
      1.5,
    ) &&
    !inRect(x, z, ONSEN_SITE, 2) &&
    !ONSEN_ACCESS.some((area) => inRect(x, z, area, 3)) &&
    !AVENUE.some((area) => inRect(x, z, area, 3)) &&
    !isNearWater(x, z, 2.5),
)

const UNDERGROWTH = GARDEN_TREE_GROUPS.flatMap(([x, z, s], index) =>
  Array.from({ length: 5 }, (_, group) => {
    const angle = group * 2.4 + index
    const distance = 1.4 + (group % 3) * 0.51
    return [
      x + Math.cos(angle) * distance,
      z + Math.sin(angle) * distance,
      s * (0.72 + group * 0.1),
    ]
  }),
)

type PlantInstance = {
  position: [number, number, number]
  scale: [number, number, number]
  yaw: number
  color: Color
}

const SHRUBS = ['#eef4d7', '#fff4d9', '#d8e8cb'].map((tone) => new Color(tone))
const BEDS = ['#554e47', '#4f5b49', '#60584b'].map((tone) => new Color(tone))

const pines = TREES.map(
  ([x, z, scale]): PinePlacement => [[x, elevation(x, z), z], scale],
)

const beds = GARDEN_TREE_GROUPS.map(
  ([x, z, scale], index): PlantInstance => ({
    position: [x, 0.064, z],
    scale: [scale * 3.5, 1, scale * 2.35],
    yaw: 1.33 + index * 0.7,
    color: BEDS[index % BEDS.length],
  }),
)

const shrubs = UNDERGROWTH.map(
  ([x, z, scale], index): PlantInstance => ({
    position: [x, elevation(x, z) + 0.26, z],
    scale: [scale * 0.94, scale * 0.56, scale * 0.76],
    yaw: index * 2.4,
    color: SHRUBS[index % SHRUBS.length],
  }),
)

function setup(mesh: InstancedMesh | null, items: PlantInstance[]) {
  if (!mesh) return
  const matrix = new Matrix4()
  const scale = new Vector3()
  items.forEach((item, index) => {
    matrix
      .makeRotationY(item.yaw)
      .scale(scale.fromArray(item.scale))
      .setPosition(...item.position)
    mesh.setMatrixAt(index, matrix)
    mesh.setColorAt(index, item.color)
  })
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  mesh.computeBoundingSphere()
}

export function GardenTerrain() {
  const geometry = useMemo(terrainGeometry, [])
  const shrubGeometry = useMemo(createShrubGeometry, [])
  const bedGeometry = useMemo(() => {
    const geometry = new CircleGeometry(1, 19).rotateX(-Math.PI / 2)
    const points = geometry.attributes.position
    for (let index = 1; index < points.count; index++) {
      const wobble = 1 + 0.1 * Math.sin(((index - 1) * Math.PI * 6) / 19)
      points.setXYZ(
        index,
        points.getX(index) * wobble,
        0,
        points.getZ(index) * wobble,
      )
    }
    return geometry
  }, [])
  const soil = useMemo(() => {
    const texture = getGravelTexture().clone()
    texture.repeat.set(52, 44)
    texture.needsUpdate = true
    return texture
  }, [])

  return (
    <group name="landscape-beyond-the-courtyard">
      <mesh geometry={geometry} userData={{ movementIgnore: true }}>
        <meshStandardMaterial
          map={soil}
          vertexColors
          roughness={1}
          onBeforeCompile={snowyGround}
          customProgramCacheKey={() => 'snowy-ground'}
        />
      </mesh>
      <instancedMesh
        args={[bedGeometry, undefined, beds.length]}
        ref={(mesh) => setup(mesh, beds)}
      >
        <meshStandardMaterial roughness={1} />
      </instancedMesh>
      <CastleRiver />
      <RiverStones />
      <GardenPines placements={pines} />
      <instancedMesh
        args={[shrubGeometry, undefined, shrubs.length]}
        ref={(mesh) => setup(mesh, shrubs)}
      >
        <meshStandardMaterial
          vertexColors
          side={DoubleSide}
          roughness={0.87}
          onBeforeCompile={pineSnow}
          customProgramCacheKey={snowProgramKey}
        />
      </instancedMesh>
    </group>
  )
}
