import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  CatmullRomCurve3,
  DoubleSide,
  Shape,
  ShapeGeometry,
  UniformsLib,
  UniformsUtils,
  Vector2,
  Vector3,
} from 'three'
import type { ShaderMaterial } from 'three'
import {
  POND_CENTER,
  POND_CONTROLS,
  POND_FOUNTAIN,
  POND_HALF,
  POND_WHEEL,
} from './plazaGardenLayout'

/** 연못 수면 높이. 잉어는 이 아래에서 헤엄친다. */
export const POND_WATER_Y = 0.14

/**
 * 계곡 물과 같은 수면 셰이더(깊을수록 먹색 남청, 가장자리 흰 거품, 비스듬히 비치는 노을빛 하늘)를 쓰되 흐름은 없다.
 * 바닥이 평평해 수심은 물가까지 거리로 가늠한다. 물가 거리는 연못 타원(plazaGardenLayout의 일렁임 포함)에서
 * 셰이더가 바로 계산한다.
 */
export function PondWater() {
  const material = useRef<ShaderMaterial>(null)
  const { geometry, uniforms } = useMemo(() => {
    const curve = new CatmullRomCurve3(
      POND_CONTROLS.map(([x, z]) => new Vector3(x, 0, z)),
      true,
      'centripetal',
    )
    const outline = curve.getSpacedPoints(160)
    const shape = new ShapeGeometry(
      new Shape(outline.map((point) => new Vector2(point.x, point.z))),
      36,
    )
    const position = shape.attributes.position
    for (let i = 0; i < position.count; i += 1) {
      position.setXYZ(i, position.getX(i), POND_WATER_Y, position.getY(i))
    }
    shape.computeBoundingSphere()
    const merged = UniformsUtils.merge([
      UniformsLib.fog,
      {
        time: { value: 0 },
        pondCenter: { value: new Vector2(POND_CENTER[0], POND_CENTER[1]) },
        pondHalf: { value: new Vector2(POND_HALF.x, POND_HALF.z) },
        fountain: { value: new Vector2(POND_FOUNTAIN[0], POND_FOUNTAIN[1]) },
        wheel: { value: new Vector2(POND_WHEEL[0], POND_WHEEL[1]) },
      },
    ])
    return { geometry: shape, uniforms: merged }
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
          uniform vec2 pondCenter;
          uniform vec2 pondHalf;
          uniform vec2 fountain;
          uniform vec2 wheel;
          varying vec3 waterPosition;
          #include <fog_pars_fragment>

          float ripple(vec2 p) {
            p += vec2(sin(p.y * 0.23 + time * 0.2), cos(p.x * 0.19 - time * 0.15)) * 1.6;
            return sin(dot(p, vec2(0.9, 0.4)) * 0.8 + time * 0.55) * 0.5
              + sin(dot(p, vec2(-0.5, 0.85)) * 1.35 - time * 0.8) * 0.3
              + sin(dot(p, vec2(0.3, -0.95)) * 2.7 + time * 1.25) * 0.2;
          }

          void main() {
            vec2 p = waterPosition.xz;
            // 타원 좌표로 물가까지 거리를 구한다(일렁이는 둘레는 layout의 wobble과 같은 식).
            vec2 d = p - pondCenter;
            float theta = atan(d.y / pondHalf.y, d.x / pondHalf.x);
            float wobble = 1.0 + 0.07 * sin(theta * 3.0 + 1.0);
            vec2 q = d / (pondHalf * wobble);
            float r = max(length(q), 0.0001);
            vec2 grad = vec2(d.x / (pondHalf.x * pondHalf.x), d.y / (pondHalf.y * pondHalf.y)) / (wobble * wobble) / r;
            float edge = max((1.0 - r) / max(length(grad), 0.0001), 0.0);
            // 계곡 강바닥(riverLayout.bedDepth)과 같은 단면: 물가에서 가파르게 파이고 안쪽이 서서히 깊어진다.
            float depth = 0.15 + 0.75 * smoothstep(0.0, 1.5, edge) + 1.0 * smoothstep(1.5, 6.0, edge);

            float deep = smoothstep(0.1, 1.7, depth);
            // 바람이 수면을 스치는 방향. 계곡의 흐름처럼 얕을수록 빠르다.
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

            // 얕은 곳은 맑은 청록, 깊을수록 먹색에 가까운 남청(계곡과 같은 색).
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

            // 물가 거품: 가장자리를 따라 띠로 붙어 일렁이고, 얕은 곳에서는 바람결 따라 흰 줄이 흩어진다(계곡과 같은 식).
            float jitter = sin(along * 4.3 + across * 3.1) * 0.5 + sin(along * 9.0 - time) * 0.25;
            float rim = 1.0 - smoothstep(0.0, mix(0.85, 0.4, deep) + jitter * 0.18, edge);
            float patches = smoothstep(0.55, 1.0, streak) * (1.0 - deep) * 0.55;
            // 분수와 물레방아 둘레에는 가는 동심 물결 줄이 인다.
            float fd = length(p - fountain);
            float rings = smoothstep(0.93, 1.0, sin(fd * 6.0 - time * 2.4)) * exp(-fd * 0.7) * 0.7;
            float wd = length((p - wheel) * vec2(0.55, 1.0));
            float splash = smoothstep(0.9, 1.0, sin(wd * 5.0 - time * 3.0)) * exp(-wd * 0.55) * 0.6;
            float foam = clamp(rim * (0.55 + 0.35 * (1.0 - deep)) + patches + rings + splash, 0.0, 0.9);
            water = mix(water, vec3(0.86, 0.91, 0.93), foam);

            // 얕은 곳은 바닥이 비치고, 깊은 곳도 잉어가 비쳐 보일 만큼만 덮는다.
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
