import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import {
  Color,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  BufferGeometry,
  Path,
  Shape,
  UniformsLib,
  UniformsUtils,
} from 'three'
import type { ShaderMaterial } from 'three'
import { CASTLE_FLOOR_Y, GARDEN_POND } from './castleLayout'
import type { Rect } from './castleLayout'
import { IS_PHONE } from './device'
import { createRandom } from './waterGardenLayout'
import { jaggedRock, placeInstances } from './waterGardenKit'
import type { Placement } from './waterGardenKit'

/**
 * 뒤뜰 정원 연못: 마당 바닥을 파서 만든 물. 광장 연못·계곡과 같은 수면 셰이더(물가에서 먼 곳일수록 먹색 남청,
 * 물가 거품, 노을빛 하늘 반사)를 쓰고, 바닥은 물가에서 가파르게 파이다 안쪽으로 서서히 깊어지게 실제로 팠다.
 */
const Y = CASTLE_FLOOR_Y
const POND = GARDEN_POND
/** 수면은 마당 바닥보다 조금 낮다. */
export const GARDEN_WATER_Y = Y - 0.32
/** 연못 바닥의 가장 깊은 곳(수면 아래 m). 마당 몸체 윗면(Y−1.9) 위에 머문다. */
const MAX_DEPTH = 1.5
/** 마당 몸체 위에 얹는 흙판의 두께. */
export const SLAB_DEPTH = 1.95

const RING_COUNT = 18
const SEGMENTS = 72

function pondR(t: number) {
  return 1 + 0.07 * Math.sin(2 * t + 0.6) + 0.05 * Math.sin(3 * t + 1.7)
}

/** 연못 둘레(k=1)의 각도 t 지점. k를 줄이면 안쪽 고리. */
export function pondPoint(t: number, k = 1): [number, number] {
  const r = pondR(t) * k
  return [
    POND.x + Math.cos(t) * POND.radiusX * r,
    POND.z + Math.sin(t) * POND.radiusZ * r,
  ]
}

const OUTLINE = Array.from({ length: 96 }, (_, index) =>
  pondPoint((index / 96) * Math.PI * 2),
)

/** 점에서 연못 둘레 선까지의 거리(m). */
function distanceToShore(x: number, z: number) {
  let best = Infinity
  for (let index = 0; index < OUTLINE.length; index += 1) {
    const [ax, az] = OUTLINE[index]
    const [bx, bz] = OUTLINE[(index + 1) % OUTLINE.length]
    const dx = bx - ax
    const dz = bz - az
    const t = Math.max(
      0,
      Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)),
    )
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t))
  }
  return best
}

const smooth = (edge0: number, edge1: number, value: number) => {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

/** 물가에서 d(m) 안쪽의 바닥 깊이(수면 아래 m). 계곡 바닥과 같은 단면이며 가장 깊어도 MAX_DEPTH. */
function bedDepth(d: number) {
  return 0.15 + 0.6 * smooth(0, 1.4, d) + (MAX_DEPTH - 0.75) * smooth(1.4, 5, d)
}

/** 연못 안쪽 점이 물인지(섬 안쪽 포함). */
function insidePond(x: number, z: number) {
  const dx = (x - POND.x) / POND.radiusX
  const dz = (z - POND.z) / POND.radiusZ
  const t = Math.atan2(dz, dx)
  return Math.hypot(dx, dz) < pondR(t)
}

/** 중심에서 둘레까지 고리(ring)와 각(segment)으로 이은 격자. 수면과 바닥이 같은 점을 공유한다. */
function polarGrid() {
  const points: [number, number][] = []
  for (let ring = 0; ring <= RING_COUNT; ring += 1) {
    // 가장자리 쪽에 점을 더 모은다(가파른 비탈).
    const k = ring === 0 ? 0.001 : Math.pow(ring / RING_COUNT, 0.75)
    for (let segment = 0; segment < SEGMENTS; segment += 1)
      points.push(pondPoint((segment / SEGMENTS) * Math.PI * 2, k))
  }
  const indices: number[] = []
  for (let ring = 0; ring < RING_COUNT; ring += 1) {
    for (let segment = 0; segment < SEGMENTS; segment += 1) {
      const next = (segment + 1) % SEGMENTS
      const a = ring * SEGMENTS + segment
      const b = ring * SEGMENTS + next
      const c = (ring + 1) * SEGMENTS + segment
      const d = (ring + 1) * SEGMENTS + next
      indices.push(a, c, b, b, c, d)
    }
  }
  return { points, indices }
}

/**
 * 마당 바닥 흙판: 사각 마당에서 연못 모양을 뚫은 두께 SLAB_DEPTH의 판. 윗면이 Y+0.02,
 * 뚫린 둘레의 옆면이 연못 비탈이 된다. 그룹 0이 위·아래 면, 1이 옆면.
 */
export function groundSlab(rect: Rect) {
  const [x0, x1, z0, z1] = rect
  const shape = new Shape()
  shape.moveTo(x0, -z0)
  shape.lineTo(x1, -z0)
  shape.lineTo(x1, -z1)
  shape.lineTo(x0, -z1)
  shape.closePath()
  const hole = new Path()
  OUTLINE.forEach(([x, z], index) => {
    if (index === 0) hole.moveTo(x, -z)
    else hole.lineTo(x, -z)
  })
  hole.closePath()
  shape.holes.push(hole)
  const geometry = new ExtrudeGeometry(shape, {
    depth: SLAB_DEPTH,
    bevelEnabled: false,
    curveSegments: 1,
  })
  geometry.rotateX(-Math.PI / 2)
  geometry.translate(0, Y + 0.02 - SLAB_DEPTH, 0)
  return geometry
}

const BED_SHALLOW = new Color('#8b8374')
const BED_DEEP = new Color('#1d2829')
const PEBBLE_TONES = [
  '#a39c90',
  '#8b8478',
  '#b3aca0',
  '#7a766d',
  '#968d7e',
].map((tone) => new Color(tone))

function bedGeometry() {
  const { points, indices } = polarGrid()
  const positions: number[] = []
  const colors: number[] = []
  const color = new Color()
  for (const [x, z] of points) {
    const d = distanceToShore(x, z)
    const depth = bedDepth(d)
    positions.push(x, GARDEN_WATER_Y - depth, z)
    color.copy(BED_SHALLOW).lerp(BED_DEEP, smooth(0.15, 1.3, depth))
    colors.push(color.r, color.g, color.b)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function waterGeometry() {
  const { points, indices } = polarGrid()
  const positions: number[] = []
  const edges: number[] = []
  for (const [x, z] of points) {
    positions.push(x, GARDEN_WATER_Y, z)
    edges.push(distanceToShore(x, z))
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('aEdge', new Float32BufferAttribute(edges, 1))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

/** 얕은 바닥에 깔린 자갈(투명한 수면 너머로 비친다). */
function pebblePlacements() {
  const random = createRandom(4177)
  const items: Placement[] = []
  const limit = IS_PHONE ? 160 : 420
  for (let tries = 0; tries < 20000 && items.length < limit; tries += 1) {
    const x = POND.x + (random() * 2 - 1) * POND.radiusX * 1.1
    const z = POND.z + (random() * 2 - 1) * POND.radiusZ * 1.1
    if (!insidePond(x, z)) continue
    const d = distanceToShore(x, z)
    if (d > 3.2) continue
    const size = 0.07 + random() * 0.16
    items.push({
      position: [x, GARDEN_WATER_Y - bedDepth(d) + size * 0.2, z],
      scale: [size * (1 + random() * 0.6), size * 0.5, size],
      yaw: random() * Math.PI,
      color: PEBBLE_TONES[Math.floor(random() * PEBBLE_TONES.length)],
    })
  }
  return items
}

/** 연못 바닥과 자갈. 섬(원기둥)은 RearGarden이 따로 올린다. */
export function PondBed() {
  const bed = useMemo(bedGeometry, [])
  const rock = useMemo(jaggedRock, [])
  const pebbles = useMemo(pebblePlacements, [])
  return (
    <group>
      <mesh geometry={bed} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.95} side={DoubleSide} />
      </mesh>
      <instancedMesh
        args={[rock, undefined, pebbles.length]}
        ref={(mesh) => placeInstances(mesh, pebbles)}
      >
        <meshStandardMaterial roughness={0.9} />
      </instancedMesh>
    </group>
  )
}

/** 계곡·광장 연못과 같은 수면. 물가까지 거리(aEdge)로 깊이감을 낸다. */
export function PondWaterSurface() {
  const material = useRef<ShaderMaterial>(null)
  const geometry = useMemo(waterGeometry, [])
  const uniforms = useMemo(
    () => UniformsUtils.merge([UniformsLib.fog, { time: { value: 0 } }]),
    [],
  )
  useFrame(({ clock }) => {
    if (material.current)
      material.current.uniforms.time.value = clock.elapsedTime
  })
  return (
    <mesh geometry={geometry} renderOrder={1}>
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        side={DoubleSide}
        transparent
        depthWrite={false}
        fog
        vertexShader={`
          attribute float aEdge;
          varying vec3 waterPosition;
          varying float vEdge;
          #include <fog_pars_vertex>
          void main() {
            vec4 world = modelMatrix * vec4(position, 1.0);
            waterPosition = world.xyz;
            vEdge = aEdge * 1.5;
            vec4 mvPosition = viewMatrix * world;
            gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }
        `}
        fragmentShader={`
          uniform float time;
          varying vec3 waterPosition;
          varying float vEdge;
          #include <fog_pars_fragment>

          float ripple(vec2 p) {
            p += vec2(sin(p.y * 0.23 + time * 0.2), cos(p.x * 0.19 - time * 0.15)) * 1.6;
            return sin(dot(p, vec2(0.9, 0.4)) * 0.8 + time * 0.55) * 0.5
              + sin(dot(p, vec2(-0.5, 0.85)) * 1.35 - time * 0.8) * 0.3
              + sin(dot(p, vec2(0.3, -0.95)) * 2.7 + time * 1.25) * 0.2;
          }

          void main() {
            vec2 p = waterPosition.xz;
            float edge = max(vEdge, 0.0);
            // 계곡 강바닥과 같은 단면: 물가에서 가파르게 파이고 안쪽이 서서히 깊어진다.
            float depth = 0.15 + 0.75 * smoothstep(0.0, 1.5, edge) + 1.0 * smoothstep(1.5, 6.0, edge);

            float deep = smoothstep(0.1, 1.7, depth);
            vec2 flow = normalize(vec2(1.0, 0.28));
            vec2 side = vec2(-flow.y, flow.x);
            float speed = mix(1.1, 0.4, deep);
            float along = dot(p, flow) - time * speed;
            float across = dot(p, side);

            float wave = ripple(p) * 0.6;
            float streak = sin(along * 2.1 + sin(across * 1.4 + along * 0.3) * 1.7) * 0.5
              + sin(along * 3.7 + across * 2.3) * 0.3
              + sin(along * 6.1 - across * 1.7) * 0.2;
            float slow = ripple(p * 0.31 + 11.0);

            vec3 viewDir = normalize(cameraPosition - waterPosition);
            float lift = clamp(viewDir.y + (wave + streak * (1.0 - deep)) * 0.03, 0.0, 1.0);
            float grazing = pow(1.0 - lift, 3.0);

            vec3 shallowColor = vec3(0.14, 0.27, 0.29);
            vec3 midColor = vec3(0.04, 0.11, 0.14);
            vec3 deepColor = mix(vec3(0.008, 0.026, 0.05), vec3(0.025, 0.06, 0.085), slow * 0.5 + 0.5);
            vec3 water = mix(shallowColor, midColor, smoothstep(0.1, 0.8, depth));
            water = mix(water, deepColor, smoothstep(0.7, 1.7, depth));

            vec3 horizon = vec3(0.22, 0.18, 0.28);
            vec3 zenith = vec3(0.06, 0.1, 0.19);
            vec3 sky = mix(horizon, zenith, lift);
            water = mix(water, sky, clamp(0.06 + deep * 0.06 + grazing * 0.5, 0.0, 0.6));
            water += smoothstep(0.55, 1.0, wave + streak * 0.5) * grazing * vec3(0.1, 0.08, 0.09);

            float jitter = sin(along * 4.3 + across * 3.1) * 0.5 + sin(along * 9.0 - time) * 0.25;
            float rim = 1.0 - smoothstep(0.0, mix(0.85, 0.4, deep) + jitter * 0.18, edge);
            float patches = smoothstep(0.55, 1.0, streak) * (1.0 - deep) * 0.55;
            float foam = clamp(rim * (0.55 + 0.35 * (1.0 - deep)) + patches, 0.0, 0.9);
            water = mix(water, vec3(0.86, 0.91, 0.93), foam);

            float alpha = mix(0.3, 0.56, smoothstep(0.05, 1.1, depth));
            alpha = max(alpha, foam * 0.92);

            gl_FragColor = vec4(water, alpha);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            #include <fog_fragment>
          }
        `}
      />
    </mesh>
  )
}
