import {
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Float32BufferAttribute,
  PlaneGeometry,
  Vector2,
  Vector3,
} from 'three'
import type { MeshStandardMaterial } from 'three'
import { useSurface } from './surfaces'
import { useMemo } from 'react'
import { BRANCH_PATHS, MAIN_PATH, MAIN_PATH_WIDTH } from './plazaGardenLayout'
import type { Point } from './plazaGardenLayout'
import {
  CHERRY_POSITION,
  COURTYARD,
  STAIRS,
  WORLD_BOUNDS,
  ZONES,
} from './terrain'

const shadePaving: MeshStandardMaterial['onBeforeCompile'] = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      '#include <common>\nvarying vec2 vStonePosition;',
    )
    .replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvStonePosition = position.xy;',
    )
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      '#include <common>\nvarying vec2 vStonePosition;',
    )
    .replace(
      '#include <map_fragment>',
      `
      #include <map_fragment>
      vec2 stonePoint = vStonePosition;
      float broad = sin(dot(stonePoint, vec2(0.37, 0.19)))
        * sin(dot(stonePoint, vec2(0.15, -0.51)));
      float detail = sin(dot(stonePoint, vec2(1.11, 0.43)))
        * sin(dot(stonePoint, vec2(-0.56, 1.19)));
      diffuseColor.rgb *= 1.0 + broad * 0.105 + detail * 0.038;
      vec2 edge = vec2(${(width / 2).toFixed(2)}, ${(depth / 2).toFixed(2)}) - abs(stonePoint);
      float fade = min(edge.x, edge.y) + broad * 1.5 + detail * 0.65;
      diffuseColor.a *= smoothstep(0.0, 5.0, fade);
    `,
    )
}

// 건물 사이로 난 돌길(구상도의 회색 길). 중심 x, z와 가로·세로 길이.
const SOUTH_PATH_START = STAIRS.bottomZ
const { maxZ } = WORLD_BOUNDS
const { width, depth, centerX, centerZ } = COURTYARD
const AXIS_WIDTH = 5.6
// 온천은 광장 밖 담장 구역에 있어 광장 길과 마당 석판에서 제외한다.
const PLAZA_ZONES = [ZONES.fortune, ZONES.wish, ZONES.bell]
/** 입구 쪽 곧은 구간: 도리이 앞 가로 판석과 스폰까지의 남쪽 길. */
const PATHS: [number, number, number, number][] = [
  [0, 32, 14, 5],
  [0, (SOUTH_PATH_START + maxZ) / 2, AXIS_WIDTH, maxZ - SOUTH_PATH_START],
]

/** 중심선을 따라 폭이 일정한 석판 띠. 위쪽(+y)을 향하고, 무늬는 월드 좌표로 이어진다. */
function ribbonGeometry(points: Point[], ribbonWidth: number) {
  const curve = new CatmullRomCurve3(
    points.map(([x, z]) => new Vector3(x, 0, z)),
    false,
    'centripetal',
  )
  const count = Math.max(16, Math.round(curve.getLength() / 0.8))
  const samples = curve.getSpacedPoints(count)
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  samples.forEach((point, index) => {
    const tangent = curve.getTangentAt(index / count)
    const normal = new Vector3(-tangent.z, 0, tangent.x).normalize()
    for (const side of [1, -1]) {
      const x = point.x + normal.x * side * (ribbonWidth / 2)
      const z = point.z + normal.z * side * (ribbonWidth / 2)
      positions.push(x, 0, z)
      uvs.push(x / 3.4, z / 3.4)
    }
    if (index < count) {
      const left = index * 2
      indices.push(left, left + 2, left + 1, left + 1, left + 2, left + 3)
    }
  })
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute(
    'normal',
    new Float32BufferAttribute(
      positions.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  )
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  return geometry
}

const RIBBONS = [{ points: MAIN_PATH, width: MAIN_PATH_WIDTH }, ...BRANCH_PATHS]

/** 어두운 자갈 바닥 위에 돌길과 광장. */
export function Plaza() {
  const stone = useSurface('stone')
  const relief = useMemo(() => new Vector2(0.46, 0.46), [])
  const fullPaving = useMemo(() => {
    const surface = new PlaneGeometry(width, depth)
    const uv = surface.attributes.uv
    for (let index = 0; index < uv.count; index++) {
      uv.setXY(
        index,
        (uv.getX(index) * width) / 3.4,
        (uv.getY(index) * depth) / 3.4,
      )
    }
    return surface
  }, [])
  const walks = useMemo(
    () =>
      PATHS.map(([x, z, pathWidth, pathDepth]) => {
        const geometry = new PlaneGeometry(pathWidth, pathDepth)
        const uv = geometry.attributes.uv
        for (let index = 0; index < uv.count; index++) {
          uv.setXY(
            index,
            (x + (uv.getX(index) - 0.5) * pathWidth) / 3.4,
            (-z + (uv.getY(index) - 0.5) * pathDepth) / 3.4,
          )
        }
        return geometry
      }),
    [],
  )
  const ribbons = useMemo(
    () =>
      RIBBONS.map(({ points, width: ribbonWidth }) => ({
        edge: ribbonGeometry(points, ribbonWidth + 0.9),
        body: ribbonGeometry(points, ribbonWidth),
      })),
    [],
  )
  const courts = useMemo(
    () =>
      [8.3, 4.35].map((radius) => {
        const geometry = new CircleGeometry(radius, 48)
        const uv = geometry.attributes.uv
        for (let index = 0; index < uv.count; index++) {
          uv.setXY(
            index,
            (uv.getX(index) * radius) / 1.7,
            (uv.getY(index) * radius) / 1.7,
          )
        }
        return geometry
      }),
    [],
  )
  return (
    <>
      <mesh
        receiveShadow
        geometry={fullPaving}
        rotation-x={-Math.PI / 2}
        position={[centerX, 0.028, centerZ]}
      >
        <meshStandardMaterial
          {...stone}
          normalScale={relief}
          roughness={0.89}
          color="#b6aea7"
          onBeforeCompile={shadePaving}
          transparent
          alphaTest={0.06}
        />
      </mesh>
      {PATHS.map(([x, z], index) => (
        <mesh
          key={index}
          receiveShadow
          geometry={walks[index]}
          rotation-x={-Math.PI / 2}
          position={[x, 0.047, z]}
        >
          <meshStandardMaterial
            {...stone}
            normalScale={relief}
            roughness={0.89}
            color="#e7d6bc"
          />
        </mesh>
      ))}
      {ribbons.map(({ edge, body }, index) => (
        <group key={`ribbon-${index}`}>
          <mesh receiveShadow geometry={edge} position-y={0.041}>
            <meshStandardMaterial
              {...stone}
              normalScale={relief}
              roughness={0.92}
              color="#7d7367"
            />
          </mesh>
          <mesh receiveShadow geometry={body} position-y={0.047}>
            <meshStandardMaterial
              {...stone}
              normalScale={relief}
              roughness={0.89}
              color="#f6e8d0"
            />
          </mesh>
        </group>
      ))}
      <mesh
        geometry={courts[0]}
        rotation-x={-Math.PI / 2}
        position={[CHERRY_POSITION[0], 0.052, CHERRY_POSITION[2]]}
      >
        <meshStandardMaterial
          {...stone}
          normalScale={relief}
          roughness={0.89}
          color="#d1cbd3"
        />
      </mesh>
      {PLAZA_ZONES.map(([x, z]) => (
        <mesh
          key={`${x}:${z}`}
          geometry={courts[1]}
          rotation-x={-Math.PI / 2}
          position={[x, 0.05, z]}
        >
          <meshStandardMaterial
            {...stone}
            normalScale={relief}
            roughness={0.89}
            color="#cbcad2"
          />
        </mesh>
      ))}
    </>
  )
}
