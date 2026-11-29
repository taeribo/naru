import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  DoubleSide,
  Shape,
  ShapeGeometry,
  UniformsLib,
  UniformsUtils,
  Vector2,
  Vector3,
} from 'three'
import type { ShaderMaterial } from 'three'
import { ONSEN_STAIRS, ONSEN_TERRACE, WORLD_BOUNDS, inRect } from './terrain'
import {
  SHORE,
  WATER_GLOWS,
  WATER_Y,
  distanceToPolyline,
  islandHeight,
  islandRadius,
  shoreBerm,
  smoothstep,
} from './waterGardenLayout'
import type { Point } from './waterGardenLayout'

const END_X = 146
const FOREST_EDGE_Z = -100
const [ONSEN_WEST, ONSEN_EAST, ONSEN_NORTH, ONSEN_SOUTH] = ONSEN_TERRACE

// 정원 구간 동쪽에서 온천 테라스의 서쪽·북쪽 변을 돌아 계단 진입로 바깥으로 이어지는 물가.
const EAST_BANK: Point[] = [
  [WORLD_BOUNDS.maxX + 0.25, WORLD_BOUNDS.minZ - 0.25],
  [WORLD_BOUNDS.maxX + 1.8, ONSEN_STAIRS.z0 - 0.35],
  [ONSEN_WEST - 0.45, ONSEN_STAIRS.z0 - 0.35],
  [ONSEN_WEST - 0.25, ONSEN_NORTH - 0.25],
  [ONSEN_EAST + 0.25, ONSEN_NORTH - 0.25],
  [ONSEN_EAST + 2.2, ONSEN_SOUTH - 0.35],
  [END_X, ONSEN_SOUTH - 0.35],
]

/** 물의 윤곽: 서쪽·남쪽 곡선 호안, 온천 테라스를 돌아가는 동쪽 호안, 북쪽 숲 가장자리. */
const OUTLINE: Point[] = [...SHORE, ...EAST_BANK, [END_X, FOREST_EDGE_Z]]

function insideOutline(x: number, z: number) {
  let inside = false
  for (let a = 0, b = OUTLINE.length - 1; a < OUTLINE.length; b = a, a += 1) {
    const [ax, az] = OUTLINE[a]
    const [bx, bz] = OUTLINE[b]
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax)
      inside = !inside
  }
  return inside
}

function distanceToOutline(x: number, z: number) {
  let best = Infinity
  for (let a = 0, b = OUTLINE.length - 1; a < OUTLINE.length; b = a, a += 1) {
    const [ax, az] = OUTLINE[a]
    const [bx, bz] = OUTLINE[b]
    const dx = bx - ax
    const dz = bz - az
    const length2 = dx * dx + dz * dz
    const t = length2
      ? Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / length2))
      : 0
    best = Math.min(best, Math.hypot(x - (ax + dx * t), z - (az + dz * t)))
  }
  return best
}

/** 물길이 지면에 묻히지 않게 강바닥과 둔덕을 연결한다. 물가는 얕게 시작해 안쪽으로 깊어진다. */
export function riverbedHeight(x: number, z: number, terrainY: number) {
  if (x < -32 || x > END_X + 4 || z < -106 || z > -30) return terrainY
  if (inRect(x, z, ONSEN_TERRACE)) return terrainY
  if (!insideOutline(x, z)) return terrainY + shoreBerm(x, z)
  const bed = WATER_Y - 0.12 - 0.5 * smoothstep(0, 4, distanceToOutline(x, z))
  const island = islandHeight(x, z)
  return island === undefined ? bed : Math.max(bed, island)
}

/** 물가 땅과 섬 비탈에 눈이 덮인 정도(0~1). 지형 색에 쓴다. */
export function bankSnow(x: number, z: number) {
  const island = islandRadius(x, z)
  if (island < 1.2) return 0.92 * (1 - smoothstep(1.02, 1.2, island))
  if (z > -38.2 || x < -34 || x > 52 || z < -76) return 0
  if (insideOutline(x, z)) return 0
  const patchy =
    0.82 + 0.18 * Math.sin(x * 0.9 + z * 0.4) * Math.cos(z * 1.3 - x * 0.2)
  return (
    (1 - smoothstep(0, 9, distanceToPolyline(x, z, SHORE))) *
    smoothstep(-38.1, -38.9, z) *
    patchy
  )
}

export function CastleRiver() {
  const material = useRef<ShaderMaterial>(null)
  const uniforms = useMemo(
    () =>
      UniformsUtils.merge([
        UniformsLib.fog,
        {
          time: { value: 0 },
          glows: {
            value: WATER_GLOWS.map(
              ([x, z, strength]) => new Vector3(x, z, strength),
            ),
          },
        },
      ]),
    [],
  )
  const geometry = useMemo(() => {
    const shape = new ShapeGeometry(
      new Shape(OUTLINE.map(([x, z]) => new Vector2(x, z))),
    )
    const position = shape.attributes.position
    for (let i = 0; i < position.count; i += 1) {
      position.setXYZ(i, position.getX(i), WATER_Y, position.getY(i))
    }
    shape.computeBoundingSphere()
    return shape
  }, [])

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
        fog
        defines={{ GLOW_COUNT: WATER_GLOWS.length }}
        vertexShader={`
          varying vec3 waterPosition;
          #include <fog_pars_vertex>
          void main() {
            vec4 world = modelMatrix * vec4(position, 1.0);
            waterPosition = world.xyz;
            vec4 mvPosition = viewMatrix * world;
            gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }
        `}
        fragmentShader={`
          uniform float time;
          uniform vec3 glows[GLOW_COUNT];
          varying vec3 waterPosition;
          #include <fog_pars_fragment>

          // 방향이 다른 사인 물결을 더하고 좌표를 느리게 일그러뜨려 격자 무늬 없이 잔잔하게 일렁인다.
          float ripple(vec2 p) {
            p += vec2(sin(p.y * 0.23 + time * 0.2), cos(p.x * 0.19 - time * 0.15)) * 1.6;
            return sin(dot(p, vec2(0.9, 0.4)) * 0.8 + time * 0.55) * 0.5
              + sin(dot(p, vec2(-0.5, 0.85)) * 1.35 - time * 0.8) * 0.3
              + sin(dot(p, vec2(0.3, -0.95)) * 2.7 + time * 1.25) * 0.2;
          }

          void main() {
            vec2 p = waterPosition.xz;
            float wave = ripple(p);
            float slow = ripple(p * 0.31 + 11.0);
            vec3 viewDir = normalize(cameraPosition - waterPosition);
            float lift = clamp(viewDir.y + wave * 0.03, 0.0, 1.0);
            float grazing = pow(1.0 - lift, 3.0);

            // 깊은 청록 위에 낮은 해의 분홍빛 하늘이 비스듬히 비친다.
            vec3 water = mix(vec3(0.012, 0.035, 0.06), vec3(0.04, 0.085, 0.115), slow * 0.5 + 0.5);
            vec3 horizon = vec3(0.22, 0.18, 0.28);
            vec3 zenith = vec3(0.06, 0.1, 0.19);
            vec3 sky = mix(horizon, zenith, lift);
            water = mix(water, sky, clamp(0.1 + grazing * 0.5, 0.0, 0.6));
            water += smoothstep(0.55, 1.0, wave) * grazing * vec3(0.1, 0.08, 0.09);

            // 석등과 처마 불빛이 물에 길게 흔들리며 비친다.
            for (int i = 0; i < GLOW_COUNT; i++) {
              vec2 d = (p - glows[i].xy) * vec2(0.8, 0.45);
              float spread = exp(-dot(d, d) / 7.0);
              float shimmer = 0.55 + 0.45 * sin(p.x * 2.4 + wave * 2.2 + time * 1.4 + float(i));
              water += glows[i].z * spread * shimmer * vec3(1.0, 0.62, 0.26) * 0.55;
            }

            gl_FragColor = vec4(water, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            #include <fog_fragment>
          }
        `}
      />
    </mesh>
  )
}
