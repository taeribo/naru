import {
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Float32BufferAttribute,
  PlaneGeometry,
  RingGeometry,
  Vector2,
  Vector3,
} from 'three'
import type { MeshStandardMaterial } from 'three'
import { useSurface } from './surfaces'
import { useMemo } from 'react'
import {
  BRANCH_PATHS,
  LOOP_INWARD_EXTENSION,
  LOOP_PATH,
  MAIN_PATH_WIDTH,
  YOKOCHO_WIDTH,
} from './plazaGardenLayout'
import type { Point } from './plazaGardenLayout'
import { CHERRY_POSITION, COURTYARD, WORLD_BOUNDS, ZONES } from './terrain'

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

const { maxZ } = WORLD_BOUNDS
const { width, depth, centerX, centerZ } = COURTYARD
// 온천은 광장 밖 담장 구역에 있어 광장 길과 마당 석판에서 제외한다.
const PLAZA_ZONES = [ZONES.fortune, ZONES.wish]

/** 중심선을 따라 폭이 일정한 석판 띠. 위쪽(+y)을 향하고, 무늬는 월드 좌표로 이어진다. */
function ribbonGeometry(
  points: Point[],
  ribbonWidth: number,
  closed = false,
  inwardExtension = 0,
) {
  const curve = new CatmullRomCurve3(
    points.map(([x, z]) => new Vector3(x, 0, z)),
    closed,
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
    for (const offset of [
      ribbonWidth / 2,
      -ribbonWidth / 2 - inwardExtension,
    ]) {
      const x = point.x + normal.x * offset
      const z = point.z + normal.z * offset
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

const mainRibbon: Point[] = [
  [0, maxZ],
  [0, 24],
]
const RIBBONS: {
  points: Point[]
  width: number
  closed?: boolean
  inwardExtension?: number
}[] = [
  { points: mainRibbon, width: MAIN_PATH_WIDTH },
  {
    points: LOOP_PATH,
    width: YOKOCHO_WIDTH,
    closed: true,
    inwardExtension: LOOP_INWARD_EXTENSION,
  },
  ...BRANCH_PATHS,
]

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
  const ribbons = useMemo(
    () =>
      RIBBONS.map(
        ({ points, width: ribbonWidth, closed, inwardExtension }) => ({
          edge: ribbonGeometry(
            points,
            ribbonWidth + 0.9,
            closed,
            inwardExtension,
          ),
          body: ribbonGeometry(points, ribbonWidth, closed, inwardExtension),
        }),
      ),
    [],
  )
  // 벚나무 마당: 안쪽 마당(반경 8.3) 둘레에 연한 화강암 포장 띠와 가는 흰 줄, 바깥 짙은 돌 테두리를 둘러
  // 광장 바닥과 구분한다. 길(리본)보다 낮게 깔아 길이 그대로 이어져 보이게 한다.
  const courtRings = useMemo(
    () =>
      [
        { inner: 8.3, outer: 12.4, color: '#e4dccf', y: 0.033 },
        { inner: 10.1, outer: 10.65, color: '#fff3dc', y: 0.036 },
        { inner: 12.4, outer: 13.25, color: '#4a4238', y: 0.034 },
      ].map(({ inner, outer, color, y }) => {
        const geometry = new RingGeometry(inner, outer, 96, 1)
        const position = geometry.attributes.position
        const uv = geometry.attributes.uv
        for (let index = 0; index < uv.count; index++) {
          uv.setXY(
            index,
            position.getX(index) / 3.4,
            position.getY(index) / 3.4,
          )
        }
        return { geometry, color, y }
      }),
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
      {/* Keep crossing paving layers in a stable depth order without lifting the stones. */}
      {ribbons.map(({ edge, body }, index) => (
        <group key={`ribbon-${index}`}>
          <mesh receiveShadow geometry={edge} position-y={0.041}>
            <meshStandardMaterial
              {...stone}
              normalScale={relief}
              roughness={0.92}
              color="#7d7367"
              polygonOffset
              polygonOffsetUnits={-1}
            />
          </mesh>
          <mesh receiveShadow geometry={body} position-y={0.047}>
            <meshStandardMaterial
              {...stone}
              normalScale={relief}
              roughness={0.89}
              color={index === 0 ? '#f6e8d0' : '#d4c6af'}
              polygonOffset
              polygonOffsetUnits={index === 0 ? -5 : -3}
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
          polygonOffset
          polygonOffsetUnits={-4}
        />
      </mesh>
      {courtRings.map(({ geometry, color, y }, index) => (
        <mesh
          key={`court-ring-${index}`}
          receiveShadow
          geometry={geometry}
          rotation-x={-Math.PI / 2}
          position={[CHERRY_POSITION[0], y, CHERRY_POSITION[2]]}
        >
          <meshStandardMaterial
            {...stone}
            normalScale={relief}
            roughness={0.9}
            color={color}
            polygonOffset
            polygonOffsetUnits={-2 - index}
          />
        </mesh>
      ))}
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
            polygonOffset
            polygonOffsetUnits={-4}
          />
        </mesh>
      ))}
    </>
  )
}
