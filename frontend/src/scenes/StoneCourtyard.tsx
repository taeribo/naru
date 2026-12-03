import {
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  Float32BufferAttribute,
  Path,
  Shape,
  ShapeGeometry,
  RingGeometry,
  Vector2,
  Vector3,
} from 'three'
import type { MeshStandardMaterial } from 'three'
import { useSurface } from './surfaces'
import { useMemo } from 'react'
import {
  LOOP_INWARD_EXTENSION,
  LOOP_PATH,
  MAIN_PATH_WIDTH,
  YOKOCHO_WIDTH,
} from './plazaGardenLayout'
import type { Point } from './plazaGardenLayout'
import {
  CHERRY_POSITION,
  COURTYARD,
  TORII_Z,
  WORLD_BOUNDS,
  ZONES,
} from './terrain'

const shadeOuterSnow: MeshStandardMaterial['onBeforeCompile'] = (shader) => {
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
      diffuseColor.rgb *= 1.0 + broad * 0.065 + detail * 0.029;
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
  color = '#d4c6af',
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
  const colors: number[] = []
  const edgeColor = new Color('#7d7367')
  const bodyColor = new Color(color)
  const left = ribbonWidth / 2
  const right = -left - inwardExtension
  const offsets = [left + 0.45, left, left, right, right, right - 0.45]
  samples.forEach((point, index) => {
    const tangent = curve.getTangentAt(index / count)
    const normal = new Vector3(-tangent.z, 0, tangent.x).normalize()
    // Leave an opening in the loop's outer border where the entrance path meets it.
    const openShoulder =
      closed &&
      point.z > LOOP_PATH[0][1] - 1 &&
      Math.abs(point.x) <= MAIN_PATH_WIDTH / 2 + 0.15
    const outer = openShoulder ? bodyColor : edgeColor
    const rowColors = [outer, outer, bodyColor, bodyColor, edgeColor, edgeColor]
    offsets.forEach((offset, column) => {
      const x = point.x + normal.x * offset
      const z = point.z + normal.z * offset
      positions.push(x, 0, z)
      uvs.push(x / 3.4, z / 3.4)
      rowColors[column].toArray(colors, colors.length)
    })
    if (index < count) {
      const nextRow = offsets.length
      for (const start of [0, 2, 4]) {
        const vertex = index * nextRow + start
        indices.push(
          vertex,
          vertex + nextRow,
          vertex + 1,
          vertex + 1,
          vertex + nextRow,
          vertex + nextRow + 1,
        )
      }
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
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  return geometry
}

// The entrance meets the outside shoulder, rather than running across the loop surface.
const ENTRY_LOOP_JOIN_Z = LOOP_PATH[0][1] + YOKOCHO_WIDTH / 2 + 0.3
const GATE_SHADOW_END = TORII_Z + 2.6
const RIBBONS: {
  points: Point[]
  width: number
  closed?: boolean
  inwardExtension?: number
  entrance?: boolean
  unshadowed?: boolean
}[] = [
  {
    points: [
      [0, maxZ],
      [0, GATE_SHADOW_END],
    ],
    width: MAIN_PATH_WIDTH,
    entrance: true,
  },
  {
    points: [
      [0, GATE_SHADOW_END],
      [0, ENTRY_LOOP_JOIN_Z],
    ],
    width: MAIN_PATH_WIDTH,
    entrance: true,
    unshadowed: true,
  },
  {
    points: LOOP_PATH,
    width: YOKOCHO_WIDTH,
    closed: true,
    inwardExtension: LOOP_INWARD_EXTENSION,
  },
]

function courtyardSurfaces() {
  const loop = new CatmullRomCurve3(
    LOOP_PATH.map(([x, z]) => new Vector3(x, 0, z)),
    true,
    'centripetal',
  )
  // 포장 이음매를 순환길 중앙 아래에 숨긴다.
  const boundary = loop
    .getSpacedPoints(Math.ceil(loop.getLength() / 0.8))
    .slice(0, -1)
    .map(({ x, z }) => new Vector2(x - centerX, centerZ - z))
  const outside = new Shape([
    new Vector2(-width / 2, -depth / 2),
    new Vector2(width / 2, -depth / 2),
    new Vector2(width / 2, depth / 2),
    new Vector2(-width / 2, depth / 2),
  ])
  outside.holes.push(new Path(boundary))
  const inside = new Shape(boundary)
  const treeCourt = new Path()
  treeCourt.absarc(
    CHERRY_POSITION[0] - centerX,
    centerZ - CHERRY_POSITION[2],
    13.2,
    0,
    Math.PI * 2,
    true,
  )
  inside.holes.push(treeCourt)

  return {
    outerSnow: new ShapeGeometry(outside),
    snow: new ShapeGeometry(inside, 48),
  }
}

const shadeSnow: MeshStandardMaterial['onBeforeCompile'] = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec2 vSnowPoint;')
    .replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvSnowPoint = position.xy;',
    )
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec2 vSnowPoint;')
    .replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      float drift = sin(dot(vSnowPoint, vec2(0.57, 0.39)))
        * sin(dot(vSnowPoint, vec2(-0.26, 0.62)));
      float grain = sin(dot(vSnowPoint, vec2(22.7, 14.3)))
        * sin(dot(vSnowPoint, vec2(-13.1, 29.6)));
      float pixelSize = max(length(dFdx(vSnowPoint)), length(dFdy(vSnowPoint)));
      float grainVisibility = 1.0 - smoothstep(0.035, 0.14, pixelSize);
      diffuseColor.rgb *= 1.0 + drift * 0.055 + grain * 0.018 * grainVisibility;
      `,
    )
}

/** 어두운 자갈 바닥 위에 돌길과 광장. */
export function Plaza() {
  const stone = useSurface('stone')
  const relief = useMemo(() => new Vector2(0.46, 0.46), [])
  const { outerSnow, snow } = useMemo(courtyardSurfaces, [])
  const ribbons = useMemo(
    () =>
      RIBBONS.map(
        ({ points, width: ribbonWidth, closed, inwardExtension, entrance }) =>
          ribbonGeometry(
            points,
            ribbonWidth,
            closed,
            inwardExtension,
            entrance ? '#f6e8d0' : '#d4c6af',
          ),
      ),
    [],
  )
  // 벚나무 마당: 안쪽 마당(반경 8.3) 둘레에 연한 화강암 포장 띠와 가는 흰 줄, 바깥 짙은 돌 테두리를 둘러
  // 광장 바닥과 구분한다. 길(리본)보다 낮게 깔아 길이 그대로 이어져 보이게 한다.
  const courtRings = useMemo(
    () =>
      [
        { inner: 8.3, outer: 10.1, color: '#e4dccf' },
        { inner: 10.1, outer: 10.65, color: '#fff3dc' },
        { inner: 10.65, outer: 12.4, color: '#e4dccf' },
        { inner: 12.4, outer: 13.25, color: '#4a4238' },
      ].map(({ inner, outer, color }) => {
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
        return { geometry, color }
      }),
    [],
  )
  const courts = useMemo(
    () =>
      [8.3, 4.35].map((radius) => {
        const geometry = new CircleGeometry(radius, 96)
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
        geometry={outerSnow}
        rotation-x={-Math.PI / 2}
        position={[centerX, 0.028, centerZ]}
      >
        <meshStandardMaterial
          roughness={0.98}
          color="#e3e4e5"
          onBeforeCompile={shadeOuterSnow}
          transparent
          alphaTest={0.06}
        />
      </mesh>
      <mesh
        receiveShadow
        geometry={snow}
        rotation-x={-Math.PI / 2}
        position={[centerX, 0.028, centerZ]}
      >
        <meshStandardMaterial
          color="#e3e4e5"
          roughness={0.98}
          onBeforeCompile={shadeSnow}
        />
      </mesh>
      {/* Give every intersecting strip a distinct depth bias, with the entrance path on top. */}
      {ribbons.map((geometry, index) => (
        <mesh
          key={`ribbon-${index}`}
          receiveShadow={!RIBBONS[index].unshadowed}
          geometry={geometry}
          position-y={RIBBONS[index].entrance ? 0.068 : 0.046}
        >
          <meshStandardMaterial
            map={stone.map}
            vertexColors
            roughness={1}
            polygonOffset
            polygonOffsetUnits={-40 + index}
          />
        </mesh>
      ))}
      <mesh
        geometry={courts[0]}
        rotation-x={-Math.PI / 2}
        position={[CHERRY_POSITION[0], 0.04, CHERRY_POSITION[2]]}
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
      {courtRings.map(({ geometry, color }, index) => (
        <mesh
          key={`court-ring-${index}`}
          receiveShadow
          geometry={geometry}
          rotation-x={-Math.PI / 2}
          position={[CHERRY_POSITION[0], 0.04, CHERRY_POSITION[2]]}
        >
          <meshStandardMaterial
            {...stone}
            normalScale={relief}
            roughness={0.9}
            color={color}
            polygonOffset
            polygonOffsetUnits={-4}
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
