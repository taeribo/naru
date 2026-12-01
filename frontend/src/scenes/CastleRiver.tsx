import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  DataTexture,
  DoubleSide,
  LinearFilter,
  RGBAFormat,
  Shape,
  ShapeGeometry,
  UniformsLib,
  UniformsUtils,
  UnsignedByteType,
  Vector2,
  Vector3,
} from 'three'
import type { ShaderMaterial } from 'three'
import { WATER_GLOWS, WATER_Y } from './waterGardenLayout'
import {
  END_X,
  OUTLINE,
  distanceToOutline,
  flowAt,
  waterDepth,
} from './riverLayout'

export { bankSnow, riverbedHeight } from './riverLayout'

/** 수심·흐름 지도가 덮는 범위(월드, m)와 해상도. 개울 전체가 들어간다. */
const MAP = { x0: -30, z0: -110, width: END_X + 4 + 30, depth: 76, cell: 0.4 }

/**
 * 수면 셰이더가 읽는 지도. R 수심(0~2m), G 물가까지 거리(0~3m), B·A 흐름 방향 x·z(−1~1을 0~1로).
 * 개울은 가늘고 길어 정점 색으로는 수심을 표현할 수 없어 텍스처로 한 번 구워 둔다.
 */
function buildFlowMap() {
  const columns = Math.round(MAP.width / MAP.cell)
  const rows = Math.round(MAP.depth / MAP.cell)
  const data = new Uint8Array(columns * rows * 4)
  for (let row = 0; row < rows; row += 1) {
    const z = MAP.z0 + (row + 0.5) * MAP.cell
    for (let column = 0; column < columns; column += 1) {
      const x = MAP.x0 + (column + 0.5) * MAP.cell
      const depth = waterDepth(x, z)
      const offset = (row * columns + column) * 4
      data[offset] = Math.round(Math.min(depth / 2, 1) * 255)
      if (depth > 0) {
        data[offset + 1] = Math.round(
          Math.min(distanceToOutline(x, z) / 3, 1) * 255,
        )
        const [fx, fz] = flowAt(x, z)
        data[offset + 2] = Math.round((fx * 0.5 + 0.5) * 255)
        data[offset + 3] = Math.round((fz * 0.5 + 0.5) * 255)
      } else {
        data[offset + 2] = 255
        data[offset + 3] = 128
      }
    }
  }
  const texture = new DataTexture(
    data,
    columns,
    rows,
    RGBAFormat,
    UnsignedByteType,
  )
  texture.magFilter = LinearFilter
  texture.minFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}

export function CastleRiver() {
  const material = useRef<ShaderMaterial>(null)
  const flowMap = useMemo(buildFlowMap, [])
  const uniforms = useMemo(
    () =>
      UniformsUtils.merge([
        UniformsLib.fog,
        {
          time: { value: 0 },
          flowMap: { value: flowMap },
          mapOrigin: { value: new Vector2(MAP.x0, MAP.z0) },
          mapSize: { value: new Vector2(MAP.width, MAP.depth) },
          glows: {
            value: WATER_GLOWS.map(
              ([x, z, strength]) => new Vector3(x, z, strength),
            ),
          },
        },
      ]),
    [flowMap],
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
        transparent
        depthWrite={false}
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
          uniform sampler2D flowMap;
          uniform vec2 mapOrigin;
          uniform vec2 mapSize;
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
            vec4 info = texture2D(flowMap, (p - mapOrigin) / mapSize);
            float depth = info.r * 2.0;
            float edge = info.g * 3.0;
            vec2 flow = info.ba * 2.0 - 1.0;
            flow = length(flow) > 0.05 ? normalize(flow) : vec2(1.0, 0.0);
            vec2 side = vec2(-flow.y, flow.x);

            float deep = smoothstep(0.1, 1.7, depth);
            // 얕은 여울일수록 빠르다.
            float speed = mix(1.7, 0.45, deep);
            float along = dot(p, flow) - time * speed;
            float across = dot(p, side);

            float wave = ripple(p) * 0.6;
            // 흐름 방향으로 길게 늘어난 잔물결이 하류로 밀려간다.
            float streak = sin(along * 2.1 + sin(across * 1.4 + along * 0.3) * 1.7) * 0.5
              + sin(along * 3.7 + across * 2.3) * 0.3
              + sin(along * 6.1 - across * 1.7) * 0.2;
            float slow = ripple(p * 0.31 + 11.0);

            vec3 viewDir = normalize(cameraPosition - waterPosition);
            float lift = clamp(viewDir.y + (wave + streak * (1.0 - deep)) * 0.03, 0.0, 1.0);
            float grazing = pow(1.0 - lift, 3.0);

            // 얕은 곳은 맑은 청록, 깊을수록 먹색에 가까운 남청으로 어두워진다.
            vec3 shallowColor = vec3(0.14, 0.27, 0.29);
            vec3 midColor = vec3(0.04, 0.11, 0.14);
            vec3 deepColor = mix(vec3(0.008, 0.026, 0.05), vec3(0.025, 0.06, 0.085), slow * 0.5 + 0.5);
            vec3 water = mix(shallowColor, midColor, smoothstep(0.1, 0.8, depth));
            water = mix(water, deepColor, smoothstep(0.7, 1.7, depth));

            // 깊은 청록 위에 낮은 해의 분홍빛 하늘이 비스듬히 비친다.
            vec3 horizon = vec3(0.22, 0.18, 0.28);
            vec3 zenith = vec3(0.06, 0.1, 0.19);
            vec3 sky = mix(horizon, zenith, lift);
            water = mix(water, sky, clamp(0.06 + deep * 0.06 + grazing * 0.5, 0.0, 0.6));
            water += smoothstep(0.55, 1.0, wave + streak * 0.5) * grazing * vec3(0.1, 0.08, 0.09);

            // 석등과 처마 불빛이 물에 길게 흔들리며 비친다.
            for (int i = 0; i < GLOW_COUNT; i++) {
              vec2 d = (p - glows[i].xy) * vec2(0.8, 0.45);
              float spread = exp(-dot(d, d) / 7.0);
              float shimmer = 0.55 + 0.45 * sin(p.x * 2.4 + wave * 2.2 + time * 1.4 + float(i));
              water += glows[i].z * spread * shimmer * vec3(1.0, 0.62, 0.26) * 0.55;
            }

            // 물가 거품: 가장자리를 따라 띠로 붙고, 여울에서 더 두껍고 하류로 흩어진다.
            float jitter = sin(along * 4.3 + across * 3.1) * 0.5 + sin(along * 9.0 - time) * 0.25;
            float rim = 1.0 - smoothstep(0.0, mix(0.85, 0.4, deep) + jitter * 0.18, edge);
            float patches = smoothstep(0.55, 1.0, streak) * (1.0 - deep) * 0.55;
            float foam = clamp(rim * (0.55 + 0.35 * (1.0 - deep)) + patches, 0.0, 0.9);
            water = mix(water, vec3(0.86, 0.91, 0.93), foam);

            // 얕은 곳은 투명해 바닥의 자갈과 돌이 비친다.
            float alpha = mix(0.3, 0.97, smoothstep(0.05, 1.1, depth));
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
