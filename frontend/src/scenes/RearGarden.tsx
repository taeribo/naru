import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import {
  BoxGeometry,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  IcosahedronGeometry,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Vector3,
} from 'three'
import type { BufferGeometry, Group } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { block, merge } from './castleBlocks'
import {
  BASE_TOP,
  CASTLE_FLOOR_Y,
  CASTLE_TOWER,
  EXIT_DOOR,
  GARDEN,
  GARDEN_BRIDGE,
  GARDEN_ENGAWA,
  GARDEN_ISLAND,
  GARDEN_KARESANSUI,
  GARDEN_POND,
  GARDEN_TEAHOUSE,
  GARDEN_Z0,
  TEAHOUSE_DOOR,
} from './castleLayout'
import { GardenPines } from './GardenPines'
import type { PinePlacement } from './GardenPines'
import {
  GARDEN_WATER_Y,
  PondBed,
  PondWaterSurface,
  SLAB_DEPTH,
  groundSlab,
  pondPoint,
} from './GardenWater'
import { PooledLight } from './lightPool'
import type { Snack } from './OnsenTamago'
import { PlumTree } from './PlumTree'
import { propSnow, snowProgramKey } from './snow'
import { projectSurfaceUvs, useSurface } from './surfaces'
import { TeaHouse } from './TeaHouse'
import { VisitorModel } from './VisitorModel'
import type { VisitorLook } from './VisitorModel'
import { createRandom } from './waterGardenLayout'
import { jaggedRock, placeInstances } from './waterGardenKit'
import type { Placement } from './waterGardenKit'
import type { WorldPlayer } from '../services/world'

/**
 * 성 뒤편 겨울 정원. 기단 윗면과 같은 높이(CASTLE_FLOOR_Y)로 돋운 마당이다.
 * 북쪽 출구(EXIT_DOOR)에서 나오면 파낸 연못과 섬, 서쪽의 가레산스이, 동쪽 안쪽의 다실이 보이고 곳곳에 매화가 핀다.
 * 걷는 구역은 castleLayout.ts의 GARDEN_AREAS다(연못·가레산스이·다실 벽은 막혀 있고 다실 안은 걸을 수 있다).
 */

const Y = CASTLE_FLOOR_Y
const TX = CASTLE_TOWER[0]
const WALL_Z0 = GARDEN_Z0

/* ------------------------------ 재질 ------------------------------ */

const SNOW = new MeshStandardMaterial({ color: '#f3f6fb', roughness: 1 })
const SNOW_BLUE = new MeshStandardMaterial({ color: '#dfe8f2', roughness: 1 })
const ROCK = new MeshStandardMaterial({
  color: '#6d7078',
  roughness: 1,
  flatShading: true,
})
const WOOD = new MeshStandardMaterial({ color: '#7a5a3c', roughness: 0.8 })
const WOOD_DARK = new MeshStandardMaterial({ color: '#3a2a21', roughness: 0.7 })
const PLASTER = new MeshStandardMaterial({ color: '#d9ccb2', roughness: 1 })
const TILE = new MeshStandardMaterial({ color: '#30333a', roughness: 0.55 })
const BAMBOO = new MeshStandardMaterial({ color: '#b6b178', roughness: 0.85 })
const GLOW = new MeshBasicMaterial({ color: '#ffc46a' })
const WATER = new MeshStandardMaterial({
  color: '#24414a',
  roughness: 0.12,
  metalness: 0.2,
})

function Terrace() {
  const stone = useSurface('stone')
  const geometry = useMemo(() => {
    const [x0, x1] = [GARDEN[0], GARDEN[1]]
    const z1 = BASE_TOP.z0 + 0.02
    const body = Y - SLAB_DEPTH + 0.1
    const wall = new BoxGeometry(x1 - x0, body, z1 - WALL_Z0)
    wall.translate((x0 + x1) / 2, body / 2, (WALL_Z0 + z1) / 2)
    projectSurfaceUvs(wall)
    return wall
  }, [])
  const ground = useMemo(
    () => groundSlab([GARDEN[0], GARDEN[1], WALL_Z0, GARDEN[3]]),
    [],
  )
  const edge = useMemo(() => {
    // 둘레의 낮은 회벽(기와 얹음, 눈): 서·동·북. 멀리 산이 보이도록 낮게 세운다.
    const h = 1.15
    const t = 0.35
    const walls = [
      block(GARDEN[0], WALL_Z0, GARDEN[0] + t, BASE_TOP.z0, Y, h),
      block(GARDEN[1] - t, WALL_Z0, GARDEN[1], BASE_TOP.z0, Y, h),
      block(GARDEN[0], WALL_Z0, GARDEN[1], WALL_Z0 + t, Y, h),
    ]
    const caps = [
      block(
        GARDEN[0] - 0.12,
        WALL_Z0 - 0.12,
        GARDEN[0] + t + 0.12,
        BASE_TOP.z0,
        Y + h,
        0.13,
      ),
      block(
        GARDEN[1] - t - 0.12,
        WALL_Z0 - 0.12,
        GARDEN[1] + 0.12,
        BASE_TOP.z0,
        Y + h,
        0.13,
      ),
      block(
        GARDEN[0] - 0.12,
        WALL_Z0 - 0.12,
        GARDEN[1] + 0.12,
        WALL_Z0 + t + 0.12,
        Y + h,
        0.13,
      ),
    ]
    const snow = [
      block(
        GARDEN[0] - 0.08,
        WALL_Z0 - 0.08,
        GARDEN[0] + t + 0.08,
        BASE_TOP.z0,
        Y + h + 0.13,
        0.12,
      ),
      block(
        GARDEN[1] - t - 0.08,
        WALL_Z0 - 0.08,
        GARDEN[1] + 0.08,
        BASE_TOP.z0,
        Y + h + 0.13,
        0.12,
      ),
      block(
        GARDEN[0] - 0.08,
        WALL_Z0 - 0.08,
        GARDEN[1] + 0.08,
        WALL_Z0 + t + 0.08,
        Y + h + 0.13,
        0.12,
      ),
    ]
    return { walls: merge(walls), caps: merge(caps), snow: merge(snow) }
  }, [])
  return (
    <group>
      <mesh geometry={geometry}>
        <meshStandardMaterial
          map={stone.map}
          normalMap={stone.normalMap}
          roughnessMap={stone.roughnessMap}
          color="#8a8c90"
        />
      </mesh>
      <mesh geometry={ground} material={[SNOW, BANK]} receiveShadow />
      <mesh geometry={edge.walls} material={PLASTER} castShadow />
      <mesh geometry={edge.caps} material={TILE} castShadow />
      <mesh geometry={edge.snow} material={SNOW} />
    </group>
  )
}

/** 문 앞 툇마루: 판자 마루와 작은 디딤돌. */
function Engawa() {
  const [x0, x1, z0, z1] = GARDEN_ENGAWA
  return (
    <group>
      <mesh
        position={[(x0 + x1) / 2, Y + 0.06, (z0 + z1) / 2]}
        material={WOOD}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[x1 - x0, 0.12, z1 - z0]} />
      </mesh>
      {[x0 + 0.1, x1 - 0.1].map((x) => (
        <mesh key={x} position={[x, Y + 0.6, z0 + 0.1]} material={WOOD_DARK}>
          <boxGeometry args={[0.2, 1.2, 0.2]} />
        </mesh>
      ))}
    </group>
  )
}

/* ------------------------------ 연못과 조경석 ------------------------------ */

const POND = GARDEN_POND
/** 연못 비탈 옆면(마당 흙판의 옆). */
const BANK = new MeshStandardMaterial({ color: '#4d5056', roughness: 1 })
/** 바깥 계곡·광장의 조경석과 같은 팔레트. */
const ROCK_TONES = ['#7d7b79', '#8b8883', '#6e6c6c', '#938d84', '#777470'].map(
  (tone) => new Color(tone),
)

/**
 * 정원의 조경석: 계곡의 바위벽·돌(RiverStones)과 같은 모양(jaggedRock)·색·눈 표현을 인스턴스로 한 번에 그린다.
 * 연못 둘레는 두 겹으로 쌓고, 섬 둘레와 다실·길 곁에 무리 지어 놓는다.
 */
function gardenRocks() {
  const random = createRandom(6101)
  const items: Placement[] = []
  const add = (x: number, z: number, size: number, sink = 0) =>
    items.push({
      position: [x, Y + size * 0.22 - sink, z],
      scale: [
        size * (1.1 + random() * 0.5),
        size * (0.7 + random() * 0.4),
        size,
      ],
      yaw: random() * Math.PI,
      tilt: [(random() - 0.5) * 0.35, (random() - 0.5) * 0.35],
      color: ROCK_TONES[Math.floor(random() * ROCK_TONES.length)],
    })
  const [bridgeX0, bridgeX1, bridgeZ0] = GARDEN_BRIDGE
  const pondCount = 58
  for (let index = 0; index < pondCount; index += 1) {
    const t = (index / pondCount) * Math.PI * 2 + (random() - 0.5) * 0.08
    const [x, z] = pondPoint(t, 1.04 + random() * 0.06)
    // 다리가 닿는 물가는 비워 둔다.
    if (x > bridgeX0 - 0.9 && x < bridgeX1 + 0.9 && z > bridgeZ0 - 0.5) continue
    const size = 0.45 + random() * 0.5
    add(x, z, size, 0.08)
    if (random() < 0.55) {
      const [bx, bz] = pondPoint(t + 0.02, 1.2 + random() * 0.12)
      add(bx, bz, size * (0.55 + random() * 0.25))
    }
  }
  const [ix, iz] = POND.island
  for (let index = 0; index < 12; index += 1) {
    const angle = (index / 12) * Math.PI * 2 + random() * 0.2
    // 다리 쪽(남쪽)은 비운다.
    if (Math.sin(angle) > 0.75) continue
    const reach = POND.islandRadius + 0.1
    add(
      ix + Math.cos(angle) * reach,
      iz + Math.sin(angle) * reach,
      0.5 + random() * 0.35,
      0.1,
    )
  }
  const clusters: [number, number, number][] = [
    [GARDEN_TEAHOUSE[0] - 0.9, GARDEN_TEAHOUSE[3] + 0.5, 4],
    [GARDEN_TEAHOUSE[1] + 0.7, GARDEN_TEAHOUSE[3] + 0.6, 4],
    [GARDEN_TEAHOUSE[0] - 0.8, GARDEN_TEAHOUSE[2] + 1.2, 3],
    [GARDEN_TEAHOUSE[1] + 0.7, GARDEN_TEAHOUSE[2] + 2.5, 3],
    [EXIT_DOOR.x1 + 1.1, -79.4, 3],
    [GARDEN_KARESANSUI[1] + 0.9, GARDEN_KARESANSUI[2] + 0.8, 3],
    [GARDEN[0] + 1.5, GARDEN_Z0 + 2, 4],
    [GARDEN[1] - 1.5, GARDEN_Z0 + 2.5, 4],
  ]
  for (const [cx, cz, count] of clusters) {
    for (let n = 0; n < count; n += 1) {
      const angle = random() * Math.PI * 2
      const radius = 0.15 + random() * 0.85
      add(
        cx + Math.cos(angle) * radius,
        cz + Math.sin(angle) * radius,
        n === 0 ? 0.85 + random() * 0.35 : 0.35 + random() * 0.45,
      )
    }
  }
  return items
}

function GardenRocks() {
  const geometry = useMemo(jaggedRock, [])
  const items = useMemo(gardenRocks, [])
  return (
    <instancedMesh
      args={[geometry, undefined, items.length]}
      ref={(mesh) => placeInstances(mesh, items)}
      castShadow
      receiveShadow
    >
      <meshStandardMaterial
        roughness={0.96}
        onBeforeCompile={propSnow}
        customProgramCacheKey={snowProgramKey}
      />
    </instancedMesh>
  )
}

/**
 * 판 땅을 파낸 연못: 바닥은 물가에서 가파르게 파이고 안쪽이 서서히 깊어지며(PondBed),
 * 수면은 계곡·광장 연못과 같은 셰이더로 물가에서 멀수록 짙은 먹색 남청이 된다(PondWaterSurface).
 */
function Pond() {
  const stone = useSurface('stone')
  const [ix, iz] = POND.island
  const base = GARDEN_WATER_Y - 1.7
  const top = Y + 0.18
  const column = useMemo(() => {
    const geometry = new CylinderGeometry(
      POND.islandRadius,
      POND.islandRadius + 0.3,
      top - base,
      22,
      1,
    )
    geometry.translate(0, (top + base) / 2, 0)
    return projectSurfaceUvs(geometry)
  }, [base, top])
  return (
    <group>
      <PondBed />
      <PondWaterSurface />
      {/* 섬: 돌을 쌓은 둔덕 위에 눈이 얹힌다 */}
      <mesh geometry={column} position={[ix, 0, iz]} receiveShadow castShadow>
        <meshStandardMaterial {...stone} color="#8d8a86" />
      </mesh>
      <mesh material={SNOW} position={[ix, top + 0.02, iz]} receiveShadow>
        <cylinderGeometry
          args={[POND.islandRadius - 0.05, POND.islandRadius - 0.05, 0.08, 22]}
        />
      </mesh>
      <GardenRocks />
    </group>
  )
}

/** 섬으로 가는 판자다리: 길이 3m, 폭 2m. 걷는 구역(GARDEN_BRIDGE)과 같다. 받침 기둥은 연못 바닥까지 닿는다. */
function Bridge() {
  const [x0, x1, z0, z1] = GARDEN_BRIDGE
  void GARDEN_ISLAND
  const length = Y + 0.1 - (GARDEN_WATER_Y - 1.0)
  return (
    <group>
      <mesh
        position={[(x0 + x1) / 2, Y + 0.08, (z0 + z1) / 2]}
        material={WOOD}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[x1 - x0, 0.1, z1 - z0 + 0.2]} />
      </mesh>
      <mesh
        position={[(x0 + x1) / 2, Y + 0.15, (z0 + z1) / 2]}
        material={SNOW_BLUE}
      >
        <boxGeometry args={[(x1 - x0) * 0.5, 0.03, z1 - z0 - 0.3]} />
      </mesh>
      {[x0 + 0.1, x1 - 0.1].flatMap((x) =>
        [z0 + 0.3, z1 - 0.3].map((z) => (
          <mesh
            key={`${x},${z}`}
            position={[x, Y + 0.1 - length / 2, z]}
            material={WOOD_DARK}
          >
            <cylinderGeometry args={[0.08, 0.08, length, 6]} />
          </mesh>
        )),
      )}
      {/* 난간 */}
      {[x0 + 0.08, x1 - 0.08].map((x) => (
        <group key={x}>
          <mesh material={WOOD_DARK} position={[x, Y + 0.7, (z0 + z1) / 2]}>
            <boxGeometry args={[0.07, 0.07, z1 - z0]} />
          </mesh>
          {[z0 + 0.1, z1 - 0.1].map((z) => (
            <mesh key={z} material={WOOD_DARK} position={[x, Y + 0.4, z]}>
              <boxGeometry args={[0.08, 0.7, 0.08]} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

/* ------------------------------ 징검돌 ------------------------------ */

/** 징검돌 길: 에가와 앞에서 다실 문 앞까지, 그리고 서쪽 가레산스이 앞까지. */
const DOOR_X = (TEAHOUSE_DOOR.x0 + TEAHOUSE_DOOR.x1) / 2
const EAST_PATH: [number, number][] = [
  [TX + 5.2, -80.4],
  [TX + 8.3, -84],
  [TX + 10.6, -88.2],
  [TX + 12.2, -91.8],
  [DOOR_X, -94.9],
]
const WEST_PATH: [number, number][] = [
  [TX + 2.2, -80.2],
  [TX - 2, -80.6],
  [TX - 6, -80.2],
  [TX - 7.5, -80.8],
]

/**
 * 납작한 자연석 징검돌: 가장자리가 둥글고 불규칙한 돌판 하나하나를 합친 한 덩어리 메시.
 * 광장 석재(stone) 질감을 돌 윗면 기준으로 투영하고 눈이 윗면에 살짝 얹힌다.
 */
function steppingStoneGeometry(points: [number, number][]) {
  const curve = new CatmullRomCurve3(
    points.map(([x, z]) => new Vector3(x, 0, z)),
  )
  const count = Math.round(curve.getLength() / 1.05)
  const random = createRandom(points.length * 13 + 5)
  const pieces: BufferGeometry[] = []
  for (let index = 0; index <= count; index += 1) {
    const point = curve.getPointAt(index / count)
    const piece = new IcosahedronGeometry(1, 2)
    const radius = 0.4 + random() * 0.14
    const stretch = 0.8 + random() * 0.35
    const position = piece.attributes.position
    for (let vertex = 0; vertex < position.count; vertex += 1) {
      const x = position.getX(vertex)
      const y = position.getY(vertex)
      const z = position.getZ(vertex)
      // 가장자리 요철: 각도에 따라 반지름이 조금씩 달라진다.
      const bump = 1 + 0.1 * Math.sin(Math.atan2(z, x) * 3 + index)
      position.setXYZ(
        vertex,
        x * radius * bump,
        Math.max(y, -0.2) * 0.13,
        z * radius * stretch * bump,
      )
    }
    piece.rotateY(index * 1.7)
    piece.translate(
      point.x + (random() - 0.5) * 0.16,
      Y + 0.03,
      point.z + (random() - 0.5) * 0.16,
    )
    piece.computeVertexNormals()
    pieces.push(piece)
  }
  return projectSurfaceUvs(mergeGeometries(pieces))
}

function Stones({ points }: { points: [number, number][] }) {
  const stone = useSurface('stone')
  const geometry = useMemo(() => steppingStoneGeometry(points), [points])
  return (
    <mesh geometry={geometry} receiveShadow castShadow>
      <meshStandardMaterial
        {...stone}
        color="#d6d0c6"
        onBeforeCompile={propSnow}
        customProgramCacheKey={snowProgramKey}
      />
    </mesh>
  )
}

/* ------------------------------ 석등 ------------------------------ */

function Lantern({
  x,
  z,
  scale = 1,
  y = Y,
}: {
  x: number
  z: number
  scale?: number
  y?: number
}) {
  return (
    <group position={[x, y, z]} scale={scale}>
      <mesh material={ROCK} position-y={0.1}>
        <boxGeometry args={[0.6, 0.2, 0.6]} />
      </mesh>
      <mesh material={ROCK} position-y={0.62}>
        <cylinderGeometry args={[0.1, 0.12, 0.85, 7]} />
      </mesh>
      <mesh material={ROCK} position-y={1.1}>
        <boxGeometry args={[0.55, 0.12, 0.55]} />
      </mesh>
      <mesh material={GLOW} position-y={1.34}>
        <boxGeometry args={[0.36, 0.34, 0.36]} />
      </mesh>
      <mesh material={ROCK} position-y={1.68} rotation-y={Math.PI / 4}>
        <coneGeometry args={[0.62, 0.34, 4]} />
      </mesh>
      <mesh material={SNOW} position-y={1.8} rotation-y={Math.PI / 4}>
        <coneGeometry args={[0.54, 0.28, 4]} />
      </mesh>
      <mesh material={ROCK} position-y={1.95}>
        <sphereGeometry args={[0.07, 8, 6]} />
      </mesh>
    </group>
  )
}

/** 쓰쿠바이(손 씻는 돌 그릇)와 대나무 홈통. */
function Tsukubai({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, Y, z]}>
      <mesh material={ROCK} position-y={0.22}>
        <cylinderGeometry args={[0.42, 0.5, 0.45, 9]} />
      </mesh>
      <mesh material={WATER} position-y={0.46}>
        <cylinderGeometry args={[0.3, 0.3, 0.03, 9]} />
      </mesh>
      <mesh material={SNOW} position={[0.2, 0.5, 0]} scale={[0.32, 0.06, 0.32]}>
        <sphereGeometry args={[1, 8, 6]} />
      </mesh>
      <mesh material={BAMBOO} position={[0.5, 0.75, 0.05]} rotation-z={1.0}>
        <cylinderGeometry args={[0.03, 0.03, 0.9, 6]} />
      </mesh>
    </group>
  )
}

/** 대나무 울타리(다실 마당 둘레). */
function BambooFenceLine({
  from,
  to,
}: {
  from: [number, number]
  to: [number, number]
}) {
  const { posts, rails, snow } = useMemo(() => {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1])
    const angle = Math.atan2(to[1] - from[1], to[0] - from[0])
    const count = Math.round(length / 0.13)
    const post = new CylinderGeometry(0.035, 0.04, 1.7, 5)
    const geometries: BufferGeometry[] = []
    for (let index = 0; index < count; index += 1) {
      const t = index / count
      const g = post.clone()
      g.translate(
        from[0] + (to[0] - from[0]) * t,
        Y + 0.85,
        from[1] + (to[1] - from[1]) * t,
      )
      geometries.push(g)
    }
    const rail = (height: number, radius: number) => {
      const g = new CylinderGeometry(radius, radius, length, 5)
      g.rotateZ(Math.PI / 2)
      g.rotateY(-angle)
      g.translate((from[0] + to[0]) / 2, Y + height, (from[1] + to[1]) / 2)
      return g
    }
    const top = new BoxGeometry(length, 0.07, 0.1)
    top.rotateY(-angle)
    top.translate((from[0] + to[0]) / 2, Y + 1.74, (from[1] + to[1]) / 2)
    return {
      posts: mergeGeometries(geometries),
      rails: mergeGeometries([rail(0.5, 0.04), rail(1.2, 0.04)]),
      snow: top,
    }
  }, [from, to])
  return (
    <group>
      <mesh geometry={posts} material={BAMBOO} castShadow />
      <mesh geometry={rails} material={WOOD_DARK} />
      <mesh geometry={snow} material={SNOW} />
    </group>
  )
}

/* --------------------------- 우산 든 게이샤 --------------------------- */

const UMBRELLA_GEISHA: VisitorLook = {
  outfit: 'kimono',
  robe: '#5a7a9a',
  pattern: '#e6f0fa',
  obi: '#c9a24a',
  cord: '#c93a5a',
  hair: '#15131a',
  flower: '#e64d68',
  makeup: 'geisha',
}

/** 붉은 와가사(종이우산)를 쓰고 징검돌 길을 천천히 오가는 게이샤. */
function UmbrellaGeisha() {
  const group = useRef<Group>(null)
  const motion = useRef(0)
  const curve = useMemo(
    () => new CatmullRomCurve3(EAST_PATH.map(([x, z]) => new Vector3(x, Y, z))),
    [],
  )
  const clock = useRef(0)
  const umbrella = useMemo(() => new ConeGeometry(0.7, 0.3, 18, 1, true), [])
  useFrame((_state, delta) => {
    const body = group.current
    if (!body) return
    clock.current += Math.min(delta, 0.1)
    const wave = (Math.sin(clock.current * 0.06) + 1) / 2
    const point = curve.getPointAt(wave)
    const ahead = curve.getPointAt(Math.min(1, wave + 0.01))
    const direction = Math.cos(clock.current * 0.06) >= 0 ? 1 : -1
    body.position.set(point.x, Y + 0.12, point.z)
    const target = Math.atan2(
      -(ahead.x - point.x) * direction,
      -(ahead.z - point.z) * direction,
    )
    body.rotation.y +=
      Math.atan2(
        Math.sin(target - body.rotation.y),
        Math.cos(target - body.rotation.y),
      ) * 0.1
    motion.current = 0.45
  })
  return (
    <group ref={group} userData={{ keepOpaque: true }}>
      <VisitorModel look={UMBRELLA_GEISHA} motion={motion} />
      <group position={[0.15, 2.45, 0.1]} rotation-z={0.12}>
        <mesh geometry={umbrella}>
          <meshStandardMaterial
            color="#c23b2a"
            roughness={0.8}
            side={DoubleSide}
          />
        </mesh>
        <mesh position-y={-0.45}>
          <cylinderGeometry args={[0.02, 0.02, 0.9, 6]} />
          <primitive object={BAMBOO} attach="material" />
        </mesh>
      </group>
    </group>
  )
}

/* ------------------------------ 나무 ------------------------------ */

const PINES: PinePlacement[] = [
  [[GARDEN[0] + 2.5, Y, -88], 1.5],
  [[GARDEN[0] + 3, Y, -98], 1.6],
  [[GARDEN[0] + 6, Y, -103], 1.4],
  [[TX - 14, Y, -104], 1.5],
  [[TX - 3, Y, -104], 1.3],
  [[GARDEN[1] - 2.5, Y, -88], 1.6],
  [[GARDEN[1] - 2, Y, -81.5], 1.3],
]

/** 매화나무: 홍매와 백매를 섞어 길과 연못·다실 둘레에 풍성하게 심는다. */
const PLUMS: {
  x: number
  z: number
  seed: number
  scale: number
  yaw: number
  variety: 'red' | 'white'
}[] = [
  { x: TX + 11.8, z: -82.5, seed: 3, scale: 1.3, yaw: 0.4, variety: 'red' },
  { x: TX + 17.4, z: -86, seed: 5, scale: 1.4, yaw: 2.1, variety: 'white' },
  { x: TX - 17.2, z: -101.5, seed: 13, scale: 1.35, yaw: 1.1, variety: 'red' },
  {
    x: TX - 11.5,
    z: -104.5,
    seed: 21,
    scale: 1.15,
    yaw: 3.3,
    variety: 'white',
  },
  { x: TX + 17.6, z: -91.5, seed: 34, scale: 1.25, yaw: 5.2, variety: 'red' },
  { x: TX - 17.3, z: -91.5, seed: 40, scale: 1.3, yaw: 0.9, variety: 'white' },
]

/* ------------------------------ 전체 ------------------------------ */

/** 정원 중심과 그리는 범위(m). 2층 회랑에서 내려다보는 거리까지 포함한다. */
const GARDEN_CENTER = [(GARDEN[0] + GARDEN[1]) / 2, (GARDEN[2] + GARDEN[3]) / 2]
const GARDEN_DRAW_RANGE = 85

export function RearGarden({
  visitor,
  snack,
  onSnack,
  onMove,
}: {
  visitor?: WorldPlayer
  snack: Snack | null
  onSnack: (snack: Snack | null) => void
  onMove: (x: number, z: number) => void
}) {
  const root = useRef<Group>(null)
  // 정원은 성 뒤라 광장 쪽에서는 보이지 않는다: 멀리 있으면 그리지 않는다(첫 프레임은 그려 셰이더를 준비한다).
  useFrame(() => {
    if (!root.current || !visitor) return
    const near =
      Math.hypot(visitor.x - GARDEN_CENTER[0], visitor.z - GARDEN_CENTER[1]) <
      GARDEN_DRAW_RANGE
    if (root.current.visible !== near) root.current.visible = near
  })
  return (
    <group ref={root} name="rear-garden">
      <Terrace />
      <Engawa />
      <Pond />
      <Bridge />
      <Stones points={EAST_PATH} />
      <Stones points={WEST_PATH} />
      <TeaHouse
        visitor={visitor}
        snack={snack}
        onSnack={onSnack}
        onMove={onMove}
      />
      <Tsukubai x={DOOR_X - 3.2} z={GARDEN_TEAHOUSE[3] + 1.6} />
      <BambooFenceLine
        from={[GARDEN[1] - 0.6, GARDEN_TEAHOUSE[3] + 1.2]}
        to={[GARDEN[1] - 0.6, -79]}
      />
      <Lantern x={EXIT_DOOR.x1 + 1.2} z={-80.2} scale={1.1} />
      <Lantern
        x={POND.island[0] + 0.9}
        z={POND.island[1] + 0.8}
        scale={0.9}
        y={Y + 0.4}
      />
      <Lantern x={DOOR_X + 2.6} z={GARDEN_TEAHOUSE[3] + 1.3} />
      <Lantern x={DOOR_X - 2.6} z={GARDEN_TEAHOUSE[3] + 1.3} scale={0.9} />
      <Lantern
        x={GARDEN_KARESANSUI[1] + 1.2}
        z={GARDEN_KARESANSUI[2] + 1}
        scale={0.95}
      />
      <Lantern x={POND.x - POND.radiusX - 1.2} z={POND.z} scale={0.95} />
      {PLUMS.map((plum) => (
        <PlumTree key={plum.seed} y={Y + 0.02} {...plum} />
      ))}
      <GardenPines placements={PINES} />
      <UmbrellaGeisha />
      <PooledLight
        position={[POND.island[0], Y + 2.2, POND.island[1]]}
        color="#ffbf70"
        intensity={9}
        distance={16}
        decay={1.6}
      />
      <PooledLight
        position={[DOOR_X, Y + 2.2, GARDEN_TEAHOUSE[3] + 1.2]}
        color="#ffbf70"
        intensity={8}
        distance={14}
        decay={1.6}
      />
      <PooledLight
        position={[EXIT_DOOR.x1 + 1.2, Y + 2.2, -80]}
        color="#ffcf8a"
        intensity={7}
        distance={12}
        decay={1.6}
      />
    </group>
  )
}
