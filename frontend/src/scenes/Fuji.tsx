import { useMemo } from 'react'
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  ShaderMaterial,
  Vector3,
} from 'three'
import { IS_PHONE } from './device'

/**
 * 멀리 보이는 후지산(안쪽 좌표: 원점이 산 밑 중심, +y가 위).
 *
 * 실제 후지산 사진(가와구치코·오시노 쪽에서 본 겨울 산)을 참고했다.
 * - 단면: 정상은 평평하게 잘려 분화구 테두리가 살짝 들쭉날쭉하고, 위는 가파르다가
 *   아래로 갈수록 완만하게 퍼지는 오목한 곡선. 한쪽 중턱에 어깨(호에이 분화구 쪽)가 불룩하다.
 * - 산비탈: 정상에서 방사형으로 뻗는 골짜기와 능선, 크게 파인 골짜기(오사와 붕괴지) 하나.
 * - 눈: 위쪽은 온통 하얗고, 설선 아래로는 골짜기를 따라 손가락처럼 길게 내려온다. 능선은 바위가 드러난다.
 * - 아래: 짙은 숲 자락이 대기 안개 속으로 흐려진다.
 *
 * 멀리 있는 배경이라 장면 조명·안개를 쓰지 않는다. 굵은 모양은 꼭짓점에, 잔 디테일(눈 줄기·바위 결·숲 질감)과
 * 빛은 셰이더가 픽셀마다 계산한다.
 * 해 방향은 하늘(Sky.tsx)과 같아서, 해가 산 뒤 오른쪽에 낮게 걸려 앞면은 푸른 그늘,
 * 해를 향한 능선은 노을빛으로 물든다.
 */

const HEIGHT = 52
const BASE_RADIUS = 105
/** 정상 분화구 테두리 반지름. */
const CRATER_RADIUS = BASE_RADIUS * 0.05
const CRATER_DEPTH = 1.1
/** 위가 가파르고 아래가 완만한 정도(클수록 오목). */
const PROFILE_POWER = 1.85
// 휴대폰은 멀리 있는 산 한 덩어리에 17만 삼각형을 쓰지 않도록 격자를 줄인다(약 3만).
const SEGMENTS = IS_PHONE ? 200 : 448
const RINGS = IS_PHONE ? 80 : 190

/** 산이 놓이는 자리와 크기. 광장에서 북동쪽 멀리. */
const POSITION: [number, number, number] = [173, -2, -430]
const SCALE: [number, number, number] = [2.6, 2.1, 2.6]

/** 하늘(Sky.tsx)의 해 방향. */
const SUN = new Vector3(0.52, 0.077, -0.85).normalize()
/**
 * 보조광: 광장에서 보아 왼쪽 앞 위쪽의 넓은 하늘빛. 해가 산 뒤에 있어 앞면이 평평하게 그늘지므로
 * 이 빛으로 능선과 골짜기의 굴곡을 드러낸다(사진의 겨울 오후 빛처럼).
 */
const FILL = new Vector3(-0.84, 0.6, 0.21).normalize()
/** 광장(대략 원점)에서 산을 바라보는 쪽의 반대, 즉 산에서 광장을 향하는 각도(안쪽 좌표 atan2(z, x)). */
const FACING = Math.atan2(-POSITION[2], -POSITION[0])

/** 결정적인 난수(시드 고정): 새로고침해도 산 모양이 같다. */
function random(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * 둘레를 한 바퀴 돌면 이어지는 잡음(이음매 없음): 정수 주파수 사인파를 무작위 위상으로 겹친다.
 * drift는 아래로 내려갈수록 무늬가 조금씩 비틀어지게 한다(골짜기가 완전히 곧지 않게).
 */
function ringNoise(seed: number, frequencies: number[], falloff: number) {
  const next = random(seed)
  const waves = frequencies.map((frequency, index) => ({
    frequency,
    phase: next() * Math.PI * 2,
    drift: (next() - 0.5) * 2.2,
    amplitude: Math.pow(falloff, index),
  }))
  const total = waves.reduce((sum, wave) => sum + wave.amplitude, 0)
  return (angle: number, u: number) =>
    waves.reduce(
      (sum, wave) =>
        sum +
        wave.amplitude *
          Math.sin(wave.frequency * angle + wave.phase + wave.drift * u),
      0,
    ) / total
}

/** 각도 차이를 -π~π로. */
function angleGap(a: number, b: number) {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b))
}

const smoothstep = (edge0: number, edge1: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

/** 굵은 골짜기·능선(산 전체 결), 잔 골짜기, 분화구 테두리의 들쭉날쭉함. */
const coarseGullies = ringNoise(11, [11, 17, 26, 37], 0.7)
const fineGullies = ringNoise(23, [53, 67, 83, 101, 127, 149, 181], 0.85)
/** 골짜기 폭과 깊이가 자리마다 달라지게 하는 느린 변화. */
const gullyStrength = ringNoise(31, [4, 7, 11], 0.6)
const rimNoise = ringNoise(5, [3, 5, 8, 13], 0.7)
const snowNoise = ringNoise(41, [6, 9, 15, 22, 34], 0.75)
const forestNoise = ringNoise(57, [19, 31, 53, 83], 0.7)

/** 한쪽 중턱의 어깨(광장에서 보아 오른쪽 아래)와 크게 파인 골짜기(정면에서 조금 왼쪽). */
const SHOULDER_ANGLE = FACING - 0.85
const OSAWA_ANGLE = FACING + 0.22

/**
 * (반지름 비율 s = r / 밑 반지름, 각도) → 높이와, 그 자리가 골짜기 속인지(+) 능선인지(−).
 */
function surface(s: number, angle: number) {
  const r = s * BASE_RADIUS
  if (r <= CRATER_RADIUS) {
    // 분화구: 테두리에서 안쪽으로 오목하게 꺼진다.
    const inner = r / CRATER_RADIUS
    const rim = rimNoise(angle, 0) * 0.45
    return {
      height: HEIGHT + rim - CRATER_DEPTH * (1 - inner * inner),
      gully: 0,
      osawa: 0,
      u: 0,
    }
  }
  // u: 정상 테두리 0 → 산 밑 1
  const u = (r - CRATER_RADIUS) / (BASE_RADIUS - CRATER_RADIUS)
  let height = HEIGHT * Math.pow(1 - u, PROFILE_POWER)
  // 테두리의 작은 봉우리들(정상이 완전히 평평하지 않게), 아래로 가며 사라진다.
  height += rimNoise(angle, 0) * 0.45 * Math.max(0, 1 - u * 6)

  // 어깨: 중턱(u≈0.5)에 비스듬히 불룩한 덩어리.
  const shoulderSide = Math.exp(
    -((angleGap(angle, SHOULDER_ANGLE) / 0.32) ** 2),
  )
  height += shoulderSide * Math.exp(-(((u - 0.52) / 0.13) ** 2)) * 3.2

  // 골짜기 깊이: 정상 바로 아래부터 생겨 중턱에서 가장 깊고, 산자락에서 잦아든다.
  const depthByHeight =
    smoothstep(0.02, 0.16, u) * (1 - smoothstep(0.38, 0.75, u))
  const coarse = coarseGullies(angle, u)
  const fine = fineGullies(angle, u * 1.6)
  // 날카로운 능선과 둥근 골짜기: 절댓값을 써서 능선을 뾰족하게.
  const ridged = 1 - 2 * Math.abs(coarse)
  const fineRidged = 1 - 2 * Math.abs(fine)
  const strength = 0.65 + 0.45 * gullyStrength(angle, u)
  const gullyRaw = (-ridged * 0.6 - fineRidged * 0.45 * strength) * strength
  // 크게 파인 골짜기: 정상 가까이에서 시작해 깊게 내려간다.
  const osawa =
    Math.exp(-((angleGap(angle, OSAWA_ANGLE) / 0.045) ** 2)) *
    smoothstep(0.03, 0.12, u) *
    (1 - smoothstep(0.45, 0.75, u))
  const gully = gullyRaw * depthByHeight
  height -= gully * 3 + osawa * 4.5
  return { height, gully, osawa, u }
}

function createFujiGeometry() {
  const columns = SEGMENTS + 1
  const rows = RINGS + 1
  const positions = new Float32Array(columns * rows * 3)
  const extra: { gully: number; osawa: number; u: number }[] = []
  for (let row = 0; row < rows; row += 1) {
    // 정상 쪽에 꼭짓점을 촘촘히(골짜기 결이 정상 근처에서 가장 잘 보인다).
    const s = Math.pow(row / RINGS, 1.35)
    for (let column = 0; column < columns; column += 1) {
      const angle = (column / SEGMENTS) * Math.PI * 2
      const { height, gully, osawa, u } = surface(s, angle)
      const r = s * BASE_RADIUS
      const index = (row * columns + column) * 3
      positions[index] = Math.cos(angle) * r
      positions[index + 1] = height
      positions[index + 2] = Math.sin(angle) * r
      extra.push({ gully, osawa, u })
    }
  }
  const indices: number[] = []
  for (let row = 0; row < RINGS; row += 1) {
    for (let column = 0; column < SEGMENTS; column += 1) {
      const a = row * columns + column
      const b = a + columns
      indices.push(a, a + 1, b, a + 1, b + 1, b)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  // 한 바퀴 끝 열은 처음 열과 같은 자리라 법선을 맞춰 이음매를 없앤다.
  const normals = geometry.getAttribute('normal')
  for (let row = 0; row < rows; row += 1) {
    const first = row * columns
    const last = first + SEGMENTS
    const nx = (normals.getX(first) + normals.getX(last)) / 2
    const ny = (normals.getY(first) + normals.getY(last)) / 2
    const nz = (normals.getZ(first) + normals.getZ(last)) / 2
    normals.setXYZ(first, nx, ny, nz)
    normals.setXYZ(last, nx, ny, nz)
  }

  // 꼭짓점마다 굵은 정보(눈 경계까지의 거리, 숲·바위 지대, 안개, 골짜기)를 담고,
  // 잔 디테일(눈 줄기·바위 결·숲 질감)과 빛은 셰이더가 픽셀마다 계산한다.
  const count = columns * rows
  const worldNormals = new Float32Array(count * 3)
  const masks = new Float32Array(count * 4)
  const shapes = new Float32Array(count * 4)
  const normal = new Vector3()
  // 비등방 배율(옆으로 넓게) 때문에 법선을 바깥 좌표로 바꿔 해 방향과 맞춘다.
  const toWorld = new Vector3(1 / SCALE[0], 1 / SCALE[1], 1 / SCALE[2])

  for (let vertex = 0; vertex < count; vertex += 1) {
    const y = positions[vertex * 3 + 1]
    const x = positions[vertex * 3]
    const z = positions[vertex * 3 + 2]
    const angle = Math.atan2(z, x)
    const { gully, osawa, u } = extra[vertex]
    normal
      .set(normals.getX(vertex), normals.getY(vertex), normals.getZ(vertex))
      .multiply(toWorld)
      .normalize()
    worldNormals.set([normal.x, normal.y, normal.z], vertex * 3)
    const t = y / HEIGHT

    // 눈: 설선(높이 비율 약 0.5)이 각도에 따라 오르내리고, 골짜기 속은 더 아래까지 눈이 남는다.
    const snowLine =
      0.5 +
      snowNoise(angle, u * 2) * 0.07 +
      0.04 * Math.cos(angleGap(angle, FACING + Math.PI)) // 해를 등진 북쪽은 더 낮게
    // 골짜기 속은 눈이 길게 남고, 능선은 눈이 일찍 걷혀 바위가 드러난다.
    const snowBase =
      t + gully * 0.2 + fineGullies(angle, u * 5) * 0.03 - snowLine
    // 크게 파인 골짜기(오사와)는 가파른 바위벽이라 눈이 붙지 않는다.
    const rockWall = smoothstep(0.25, 0.7, osawa) * smoothstep(0.62, 0.9, 1 - t)
    // 설선 아래 바위 지대(갈색)와 그 아래 숲.
    const forest = smoothstep(0.46, 0.32, t + forestNoise(angle, u) * 0.06)
    const scree = smoothstep(0.36, 0.46, t) * (1 - smoothstep(0.46, 0.55, t))
    // 대기 안개: 아래로 갈수록 멀리 깔린 안개에 묻힌다.
    const haze = smoothstep(0.42, 0.0, t) * 0.5 + 0.07
    masks.set([snowBase - rockWall * 0.4, forest, scree, haze], vertex * 4)
    shapes.set([gully, osawa, t, u], vertex * 4)
  }
  geometry.setAttribute('aNormalW', new BufferAttribute(worldNormals, 3))
  geometry.setAttribute('aMask', new BufferAttribute(masks, 4))
  geometry.setAttribute('aShape', new BufferAttribute(shapes, 4))
  geometry.deleteAttribute('normal')
  return geometry
}

const VERTEX = /* glsl */ `
  attribute vec3 aNormalW;
  attribute vec4 aMask;
  attribute vec4 aShape;
  varying vec3 vNormal;
  varying vec4 vMask;
  varying vec4 vShape;
  varying vec2 vDir;
  void main() {
    vNormal = aNormalW;
    vMask = aMask;
    vShape = aShape;
    float r = length(position.xz);
    vDir = r > 0.0001 ? position.xz / r : vec2(1.0, 0.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const FRAGMENT = /* glsl */ `
  uniform vec3 uSun;
  uniform vec3 uFill;
  uniform vec3 uSnowLit;
  uniform vec3 uSnowShade;
  uniform vec3 uRockLit;
  uniform vec3 uRockShade;
  uniform vec3 uScree;
  uniform vec3 uForestLit;
  uniform vec3 uForestShade;
  uniform vec3 uHaze;
  uniform vec3 uSunGlow;
  uniform vec3 uSkyLight;
  varying vec3 vNormal;
  varying vec4 vMask;
  varying vec4 vShape;
  varying vec2 vDir;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  vec2 rotate(vec2 v, float a) {
    float c = cos(a);
    float s = sin(a);
    return vec2(v.x * c - v.y * s, v.x * s + v.y * c);
  }
  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x),
          mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x),
          mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }
  // 비탈을 따라 길게 늘어진 결: 둘레 방향은 촘촘하고 위아래 방향은 느슨하다.
  float streaks(vec2 dir, float u) {
    vec3 p = vec3(dir * 150.0, u * 7.0);
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * vec3(2.03, 2.03, 1.7) + 7.1;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    float gully = vShape.x;
    float osawa = vShape.y;
    float t = vShape.z;
    float u = vShape.w;

    // 골이 자로 그은 듯 곧지 않게, 내려가며 좌우로 조금씩 구불거리게 한다.
    float wiggle = (noise(vec3(vDir * 14.0, u * 5.0)) - 0.5) * 0.035 * u;
    vec2 dir = rotate(vDir, wiggle);
    // 결의 둘레 방향 기울기로 법선을 기울여, 가는 골·능선마다 빛과 그늘이 갈리게 한다.
    float e = 0.0016;
    float s0 = streaks(dir, u);
    float slope = (streaks(rotate(dir, e), u) - streaks(rotate(dir, -e), u)) / (2.0 * e);
    // 정상 가까이와 숲이 덮인 산자락은 결이 약하다.
    float strength = smoothstep(0.02, 0.12, u) * (1.0 - smoothstep(0.42, 0.78, u));
    vec3 tangent = normalize(vec3(-dir.y, 0.0, dir.x));
    vec3 n = normalize(normalize(vNormal) + tangent * slope * 0.0016 * strength);

    // 눈: 굵은 경계(꼭짓점) + 가는 결과 얼룩(픽셀).
    float patchy = noise(vec3(vDir * 420.0, u * 30.0));
    float snowValue = vMask.x + (s0 - 0.5) * 0.09 * strength + (patchy - 0.5) * 0.035;
    float snow = smoothstep(-0.01, 0.012, snowValue);

    // 빛: 하늘빛(위를 향할수록) + 왼쪽 앞 하늘의 보조광 + 뒤 오른쪽의 낮은 해.
    float sky = 0.3 + 0.3 * max(n.y, 0.0);
    float sun = max(dot(n, uSun), 0.0);
    float fill = max(dot(n, uFill), 0.0);
    float occlusion = 1.0 - max(gully, 0.0) * 0.45 - osawa * 0.35 - (0.5 - s0) * 0.3 * strength;
    float light = pow(clamp((sky * occlusion + fill * 0.85 * occlusion + sun * 0.7) * 0.95, 0.0, 1.0), 1.6);

    // 바위: 결을 따라 밝기와 색이 조금씩 다르다(붉은 갈색 화산재와 검푸른 바위).
    float rockTone = noise(vec3(vDir * 260.0, u * 14.0));
    vec3 rock = mix(uRockShade, uRockLit, light * 0.85);
    rock = mix(rock, uScree * (0.6 + 0.6 * light), vMask.z * 0.25 + rockTone * 0.12);
    rock *= 0.85 + 0.3 * mix(0.5, s0, strength);
    // 숲: 나무 끝이 만드는 거친 알갱이.
    float canopy = noise(vec3(vDir * 900.0, u * 120.0)) * 0.6 + noise(vec3(vDir * 300.0, u * 40.0)) * 0.4;
    vec3 forest = mix(uForestShade, uForestLit, light) * (0.7 + 0.6 * canopy);
    vec3 ground = mix(rock, forest, vMask.y * (1.0 - snow));

    vec3 snowColor = mix(uSnowShade, uSnowLit, light);
    vec3 color = mix(ground, snowColor, snow);
    // 해를 마주한 면은 노을빛으로 물든다(눈에서 더 또렷하게).
    color = mix(color, color * uSunGlow * 1.6, sun * (0.25 + 0.45 * snow));
    // 하늘빛이 그늘진 눈을 푸르게.
    color = mix(color, color * uSkyLight, (1.0 - sun) * 0.35 * snow);
    // 멀리 있는 산이라 전체가 조금 푸르고 흐리다. 아래로 갈수록 더.
    color = mix(color, uHaze, vMask.w);

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

function createFujiMaterial() {
  const color = (hex: string) => new Color(hex)
  return new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: {
      uSun: { value: SUN },
      uFill: { value: FILL },
      uSnowLit: { value: color('#fff4ee') },
      uSnowShade: { value: color('#8f9dc6') },
      uRockLit: { value: color('#7a6670') },
      uRockShade: { value: color('#3a3550') },
      uScree: { value: color('#8a6a5c') },
      uForestLit: { value: color('#343a4a') },
      uForestShade: { value: color('#1f2536') },
      uHaze: { value: color('#8d8fb4') },
      uSunGlow: { value: color('#ffb48e') },
      uSkyLight: { value: color('#c9d6ff') },
    },
  })
}

export function Fuji() {
  const geometry = useMemo(createFujiGeometry, [])
  const material = useMemo(createFujiMaterial, [])
  return (
    <group position={POSITION} scale={SCALE}>
      <mesh geometry={geometry} material={material} />
    </group>
  )
}
