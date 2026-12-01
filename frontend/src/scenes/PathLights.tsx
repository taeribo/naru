import { useMemo } from 'react'
import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Matrix4,
  SRGBColorSpace,
  Vector3,
} from 'three'
import type { InstancedMesh } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { propSnow, snowProgramKey } from './snow'
import { TAMAGO_POSITION } from './OnsenTamago'
import { ZONES } from './terrain'
import {
  FORTUNE_HALL,
  FORTUNE_SCALE,
  FORTUNE_YAW,
  WISH_SCALE,
  WISH_YAW,
  zoneToWorld,
} from './hallLayout'
import {
  BRANCH_PATHS,
  LOOP_PATHS,
  YOKOCHO_WIDTH,
  COURT_BENCHES,
  COURT_LANTERNS,
  DEMIZUYA,
  MAIN_PATH,
  MAIN_PATH_WIDTH,
  ROCK_GROUPS,
} from './plazaGardenLayout'

/**
 * S자 참배로와 종·운세·소원패로 가는 곁길 양옆의 낮은 볼라드 등. 신축 단지 조경처럼 같은 간격으로 마주 서고,
 * 짙은 청동 기둥 위 젖빛 유리에서 따뜻한 빛이 새어 나와 발밑 석판을 둥글게 밝힌다.
 * 실제 광원 대신 발광 재질과 바닥 빛 웅덩이(가산 합성)만 써서 모바일 비용이 거의 없다.
 */
const POST_HEIGHT = 0.42
const GLASS_HEIGHT = 0.2
const GLOW_SIZE = 2.6
/** 길 가장자리에서 등까지 띄우는 거리(m). */
const EDGE_GAP = 0.45

type Point = [number, number]

interface Route {
  points: Point[]
  width: number
  spacing: number
  /** 시작·끝에서 비워 둘 길이(m). 갈림목과 체험 구역 앞을 비운다. */
  trimStart: number
  trimEnd: number
}

const [BELL_PATH, FORTUNE_PATH, WISH_PATH] = BRANCH_PATHS
const ROUTES: Route[] = [
  // 도리이(z 26.5) 바로 뒤에서 시작해 온천 우물 앞에서 멈춘다.
  {
    points: MAIN_PATH,
    width: MAIN_PATH_WIDTH,
    spacing: 6,
    trimStart: 11,
    trimEnd: 8,
  },
  // 갈림목(본길 가장자리)을 지나서 시작하고, 구역 광장 앞에서 멈춘다.
  { ...BELL_PATH, spacing: 5, trimStart: 4.5, trimEnd: 3 },
  { ...FORTUNE_PATH, spacing: 5, trimStart: 4.5, trimEnd: 3 },
  { ...WISH_PATH, spacing: 5, trimStart: 3.5, trimEnd: 3 },
  // 순환 동선: 구간 이음매에서 등이 겹치지 않게 끝을 조금씩 비운다.
  ...LOOP_PATHS.map(
    (points): Route => ({
      points,
      width: YOKOCHO_WIDTH,
      spacing: 6,
      trimStart: 2.5,
      trimEnd: 2.5,
    }),
  ),
]
const ALL_PATHS = [
  { points: MAIN_PATH, width: MAIN_PATH_WIDTH },
  ...BRANCH_PATHS,
]

/** 벚나무 마당의 벤치·석등과 데미즈야 자리. 등이 겹치지 않게 피한다. */
const COURT_PROPS: Point[] = [
  ...COURT_BENCHES.map(({ x, z }): Point => [x, z]),
  ...COURT_LANTERNS.map(({ x, z }): Point => [x, z]),
  [DEMIZUYA.x, DEMIZUYA.z],
]

interface Spot {
  x: number
  z: number
  yaw: number
}

function distanceToLine(x: number, z: number, points: Point[]) {
  let best = Infinity
  for (let i = 0; i < points.length - 1; i += 1) {
    const [ax, az] = points[i]
    const [bx, bz] = points[i + 1]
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

/** 체험 건물(운세 수여소, 에마당, 종루, 온천 달걀 찻집)이 차지하는 둥근 자리 [x, z, 반지름]. */
const FORTUNE_CENTER = zoneToWorld(
  ZONES.fortune,
  FORTUNE_YAW,
  FORTUNE_SCALE,
  0,
  FORTUNE_HALL.z,
)
const WISH_CENTER = zoneToWorld(ZONES.wish, WISH_YAW, WISH_SCALE, 0, -0.2)
const HALL_CLEARINGS: [number, number, number][] = [
  [FORTUNE_CENTER.x, FORTUNE_CENTER.z, 8],
  [WISH_CENTER.x, WISH_CENTER.z, 6.5],
  [ZONES.bell[0], ZONES.bell[1], 6],
  [TAMAGO_POSITION[0], TAMAGO_POSITION[2], 7],
]

const near = (x: number, z: number, points: Point[], radius: number) =>
  points.some(([px, pz]) => Math.hypot(x - px, z - pz) < radius)

/** 다른 길 위, 체험 건물 자리, 정원석 군, 낮은 관목, 마당 벤치·석등과 겹치는 자리는 건너뛴다. */
function blocked(x: number, z: number, own: Point[]) {
  if (
    ALL_PATHS.some(
      ({ points, width }) =>
        points !== own && distanceToLine(x, z, points) < width / 2 + 0.9,
    )
  )
    return true
  if (HALL_CLEARINGS.some(([hx, hz, r]) => Math.hypot(x - hx, z - hz) < r))
    return true
  return near(x, z, ROCK_GROUPS, 2.6) || near(x, z, COURT_PROPS, 1.5)
}

function routeSpots(
  { points, width, spacing, trimStart, trimEnd }: Route,
  taken: Spot[],
) {
  const curve = new CatmullRomCurve3(
    points.map(([x, z]) => new Vector3(x, 0, z)),
    false,
    'centripetal',
  )
  const length = curve.getLength()
  const offset = width / 2 + EDGE_GAP
  const usable = length - trimStart - trimEnd
  const count = Math.floor(usable / spacing)
  // 남는 길이를 양끝에 나눠 등이 구간 가운데에 고르게 놓이게 한다.
  const first = trimStart + (usable - count * spacing) / 2
  for (let index = 0; index <= count; index += 1) {
    const u = Math.min(1, (first + index * spacing) / length)
    const at = curve.getPointAt(u)
    const tangent = curve.getTangentAt(u)
    for (const side of [1, -1]) {
      const x = at.x - tangent.z * side * offset
      const z = at.z + tangent.x * side * offset
      if (blocked(x, z, points)) continue
      if (taken.some((spot) => Math.hypot(spot.x - x, spot.z - z) < 2.5))
        continue
      taken.push({ x, z, yaw: Math.atan2(tangent.x, tangent.z) })
    }
  }
}

function pathLightSpots(): Spot[] {
  const spots: Spot[] = []
  ROUTES.forEach((route) => routeSpots(route, spots))
  return spots
}

function buildPost() {
  const post = new BoxGeometry(0.12, POST_HEIGHT, 0.12).translate(
    0,
    POST_HEIGHT / 2,
    0,
  )
  const base = new BoxGeometry(0.17, 0.05, 0.17).translate(0, 0.025, 0)
  // 유리 위아래의 얇은 테
  const lower = new BoxGeometry(0.15, 0.02, 0.15).translate(
    0,
    POST_HEIGHT + 0.01,
    0,
  )
  const geometry = mergeGeometries([post, base, lower])
  ;[post, base, lower].forEach((part) => part.dispose())
  return geometry
}

const capY = POST_HEIGHT + 0.02 + GLASS_HEIGHT

function buildGlowTexture() {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')!
  const gradient = context.createRadialGradient(
    size / 2,
    size / 2,
    0,
    size / 2,
    size / 2,
    size / 2,
  )
  gradient.addColorStop(0, 'rgba(255, 196, 120, 0.85)')
  gradient.addColorStop(0.35, 'rgba(255, 170, 90, 0.32)')
  gradient.addColorStop(1, 'rgba(255, 150, 70, 0)')
  context.fillStyle = gradient
  context.fillRect(0, 0, size, size)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

function place(
  mesh: InstancedMesh | null,
  spots: Spot[],
  build: (spot: Spot, matrix: Matrix4) => void,
) {
  if (!mesh) return
  const matrix = new Matrix4()
  spots.forEach((spot, index) => {
    build(spot, matrix)
    mesh.setMatrixAt(index, matrix)
  })
  mesh.instanceMatrix.needsUpdate = true
  mesh.computeBoundingSphere()
}

export function PathLights() {
  const spots = useMemo(pathLightSpots, [])
  const post = useMemo(buildPost, [])
  const glow = useMemo(buildGlowTexture, [])
  const count = spots.length
  const upright = (y: number) => (spot: Spot, matrix: Matrix4) =>
    matrix.makeRotationY(spot.yaw).setPosition(spot.x, y, spot.z)
  return (
    <group name="path-lights">
      <instancedMesh
        args={[post, undefined, count]}
        ref={(mesh) => place(mesh, spots, upright(0))}
        castShadow
      >
        <meshStandardMaterial
          color="#2e2823"
          metalness={0.55}
          roughness={0.5}
        />
      </instancedMesh>
      <instancedMesh
        args={[undefined, undefined, count]}
        ref={(mesh) =>
          place(mesh, spots, upright(POST_HEIGHT + 0.02 + GLASS_HEIGHT / 2))
        }
      >
        <boxGeometry args={[0.13, GLASS_HEIGHT, 0.13]} />
        <meshStandardMaterial
          color="#fff1d6"
          emissive="#ffb35c"
          emissiveIntensity={3.2}
          roughness={0.6}
          toneMapped={false}
        />
      </instancedMesh>
      <instancedMesh
        args={[undefined, undefined, count]}
        ref={(mesh) => place(mesh, spots, upright(capY + 0.02))}
        castShadow
      >
        <boxGeometry args={[0.19, 0.04, 0.19]} />
        <meshStandardMaterial
          color="#2e2823"
          metalness={0.55}
          roughness={0.5}
          onBeforeCompile={propSnow}
          customProgramCacheKey={snowProgramKey}
        />
      </instancedMesh>
      <instancedMesh
        args={[undefined, undefined, count]}
        ref={(mesh) =>
          place(mesh, spots, (spot, matrix) =>
            matrix
              .makeRotationX(-Math.PI / 2)
              .scale(new Vector3(GLOW_SIZE, GLOW_SIZE, 1))
              .setPosition(spot.x, 0.07, spot.z),
          )
        }
        renderOrder={2}
      >
        <planeGeometry />
        <meshBasicMaterial
          map={glow}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
          toneMapped={false}
        />
      </instancedMesh>
    </group>
  )
}
