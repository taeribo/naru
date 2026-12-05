import { useMemo } from 'react'
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Matrix4,
  Quaternion,
  SRGBColorSpace,
  SphereGeometry,
  Vector3,
} from 'three'
import type { InstancedMesh } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { MARKET_LINES, MARKET_POLES } from './marketLanternLayout'

/**
 * 동남쪽 노점 마당(남쪽·동쪽 노점 줄과 순환길 사이) 위를 덮는 연등 줄.
 * 장대는 노점 뒤에 숨기고, 노점 지붕 위로 줄을 높이 건너 큼직한 등을 듬성듬성 단다.
 * 등은 살대가 가로로 지나는 둥근 한지 연등으로, 가운데가 가장 밝고 아래에 같은 색 꼬리 셋을 늘어뜨린다.
 * 실제 광원은 쓰지 않는다.
 */

/** 두 장대 사이에 늘어진 줄 하나. */
interface Span {
  from: [number, number]
  to: [number, number]
  /** 줄 한가운데가 양끝보다 처지는 깊이(m). */
  sag: number
}

/**
 * 줄을 묶는 높이(m). 걷는 눈높이에서 먼 쪽 등이 노점 지붕과 겹쳐 보이지 않게 지붕보다 한참 위에 묶는다.
 * 가장 처진 곳의 등 아래도 8.5m 남짓이다.
 */
const TIE_Y = 11.5
/** 줄 길이에 비례해 처지되(긴 줄도 팽팽하게) 1.8m를 넘지 않는다. */
const SAG_PER_METER = 0.04
const MAX_SAG = 1.8
const POLE_HEIGHT = TIE_Y + 0.3
const SEGMENTS = 14

const SPANS: Span[] = MARKET_LINES.map(([from, to]) => ({
  from,
  to,
  sag: Math.min(
    MAX_SAG,
    Math.hypot(to[0] - from[0], to[1] - from[1]) * SAG_PER_METER,
  ),
}))

/** 줄 위 u(0~1) 지점: 양끝은 TIE_Y, 가운데가 sag만큼 처지는 포물선. */
function pointOn({ from, to, sag }: Span, u: number): Vector3 {
  return new Vector3(
    from[0] + (to[0] - from[0]) * u,
    TIE_Y - 4 * sag * u * (1 - u),
    from[1] + (to[1] - from[1]) * u,
  )
}

interface Tone {
  /** 한지 바탕색(살대 무늬 텍스처에 곱한다). */
  paper: string
  /** 속불이 비친 색. */
  glow: string
  intensity: number
  /** 꼬리 띠 색. */
  tail: string
}

/** 붉은색·미색·금색 세 가지로 차분하게 둔다. 붉은 등을 조금 더 많이 섞는다. */
const TONES: Tone[] = [
  { paper: '#e0452a', glow: '#ff5a2c', intensity: 1.0, tail: '#b8301c' },
  { paper: '#e0452a', glow: '#ff5a2c', intensity: 1.0, tail: '#b8301c' },
  { paper: '#f6ead2', glow: '#ffc27a', intensity: 1.1, tail: '#e8c9a0' },
  { paper: '#f0b84a', glow: '#ffb340', intensity: 1.0, tail: '#c98a2a' },
]
/** 등 반지름(m). 위아래를 조금 눌러 둥근 연등 비례로 둔다. */
const RADIUS = 0.45
const SQUASH = 0.9
const SPACING = 1.6
/** 묶은 점에서 등 윗면까지 늘어뜨린 길이(m). */
const DROP = 0.08

/**
 * 살대 무늬: 세로(v) 방향으로 가운데가 밝고 위아래가 어두운 바탕에 가는 가로 살대를 긋는다.
 * 같은 텍스처를 색과 발광에 함께 써서 살대 자리는 덜 빛나게 한다.
 */
function ribTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 8
  canvas.height = 256
  const context = canvas.getContext('2d')!
  const gradient = context.createLinearGradient(0, 0, 0, canvas.height)
  gradient.addColorStop(0, '#5a5a5a')
  gradient.addColorStop(0.22, '#c8c8c8')
  gradient.addColorStop(0.5, '#ffffff')
  gradient.addColorStop(0.78, '#c8c8c8')
  gradient.addColorStop(1, '#5a5a5a')
  context.fillStyle = gradient
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = 'rgba(40, 20, 10, 0.32)'
  const ribs = 16
  for (let rib = 1; rib < ribs; rib++) {
    const y = (rib / ribs) * canvas.height
    context.fillRect(0, y - 1.5, canvas.width, 3)
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

/** 등 아랫단 둘레에서 늘어진 꼬리 띠 셋(반지름 1 기준, 밖을 향해 조금씩 돌린다). */
function tailGeometry() {
  const parts = [0, 1, 2].map((index) => {
    const angle = (index / 3) * Math.PI * 2 + 0.4
    const strip = new BoxGeometry(0.16, 1.15, 0.015)
    strip.translate(0, -0.575, 0)
    strip.rotateY(angle)
    strip.translate(Math.sin(angle) * 0.2, 0, Math.cos(angle) * 0.2)
    return strip
  })
  const merged = mergeGeometries(parts)!
  parts.forEach((part) => part.dispose())
  return merged
}

interface Lantern {
  center: Vector3
  tone: number
}

function build() {
  const rope: number[] = []
  const lanterns: Lantern[] = []
  let seed = 9173
  const random = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
  SPANS.forEach((span) => {
    for (let step = 0; step < SEGMENTS; step++) {
      rope.push(
        ...pointOn(span, step / SEGMENTS).toArray(),
        ...pointOn(span, (step + 1) / SEGMENTS).toArray(),
      )
    }
    const length = Math.hypot(
      span.to[0] - span.from[0],
      span.to[1] - span.from[1],
    )
    const count = Math.floor(length / SPACING)
    let previous = -1
    for (let index = 1; index <= count; index++) {
      const tie = pointOn(span, index / (count + 1))
      // 이웃한 등이 같은 색이 되지 않게 섞어 고른다(seed 고정이라 매번 같다).
      let tone = Math.floor(random() * TONES.length)
      if (TONES[tone].paper === TONES[previous]?.paper)
        tone = (tone + 2) % TONES.length
      previous = tone
      lanterns.push({
        center: new Vector3(tie.x, tie.y - DROP - RADIUS * SQUASH, tie.z),
        tone,
      })
    }
  })
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(rope, 3))
  return { rope: geometry, lanterns }
}

const NO_TURN = new Quaternion()
const ONE = new Vector3(1, 1, 1)
const BODY_SCALE = new Vector3(RADIUS, RADIUS * SQUASH, RADIUS)
const TAIL_SCALE = new Vector3(RADIUS, RADIUS, RADIUS)
const RING_OFFSET = RADIUS * SQUASH * 0.94

function placePoles(y: number) {
  return (mesh: InstancedMesh) => {
    const matrix = new Matrix4()
    MARKET_POLES.forEach(([x, z], index) => {
      matrix.compose(new Vector3(x, y, z), NO_TURN, ONE)
      mesh.setMatrixAt(index, matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  }
}

function placeBodies(lanterns: Lantern[]) {
  return (mesh: InstancedMesh) => {
    const matrix = new Matrix4()
    lanterns.forEach(({ center }, index) => {
      matrix.compose(center, NO_TURN, BODY_SCALE)
      mesh.setMatrixAt(index, matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  }
}

/** 등마다 윗단·아랫단 테 둘. */
function placeRings(lanterns: Lantern[]) {
  return (mesh: InstancedMesh) => {
    const matrix = new Matrix4()
    const point = new Vector3()
    lanterns.forEach(({ center }, index) => {
      ;[1, -1].forEach((side, ring) => {
        point.set(center.x, center.y + side * RING_OFFSET, center.z)
        matrix.compose(point, NO_TURN, ONE)
        mesh.setMatrixAt(index * 2 + ring, matrix)
      })
    })
    mesh.instanceMatrix.needsUpdate = true
  }
}

function placeTails(lanterns: Lantern[]) {
  return (mesh: InstancedMesh) => {
    const matrix = new Matrix4()
    const point = new Vector3()
    const turn = new Quaternion()
    const up = new Vector3(0, 1, 0)
    const color = new Color()
    lanterns.forEach(({ center, tone }, index) => {
      point.set(center.x, center.y - RING_OFFSET, center.z)
      turn.setFromAxisAngle(up, index * 1.7)
      matrix.compose(point, turn, TAIL_SCALE)
      mesh.setMatrixAt(index, matrix)
      mesh.setColorAt(index, color.set(TONES[tone].tail))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }
}

export function MarketLanterns() {
  const built = useMemo(() => {
    const { rope, lanterns } = build()
    const byTone = TONES.map((_, tone) =>
      lanterns.filter((lantern) => lantern.tone === tone),
    )
    return {
      rope,
      lanterns,
      byTone,
      ribs: ribTexture(),
      body: new SphereGeometry(1, 20, 14),
      ring: new CylinderGeometry(
        RADIUS * 0.36,
        RADIUS * 0.36,
        0.035,
        14,
        1,
        true,
      ),
      tail: tailGeometry(),
    }
  }, [])
  const poles = useMemo(
    () => ({
      shaft: placePoles(POLE_HEIGHT / 2),
      top: placePoles(POLE_HEIGHT + 0.05),
      base: placePoles(0.12),
    }),
    [],
  )
  return (
    <group>
      <instancedMesh
        args={[undefined, undefined, MARKET_POLES.length]}
        castShadow
        frustumCulled={false}
        onUpdate={poles.shaft}
      >
        <cylinderGeometry args={[0.08, 0.1, POLE_HEIGHT, 10]} />
        <meshStandardMaterial color="#4a3324" roughness={0.85} />
      </instancedMesh>
      <instancedMesh
        args={[undefined, undefined, MARKET_POLES.length]}
        frustumCulled={false}
        onUpdate={poles.top}
      >
        <sphereGeometry args={[0.12, 12, 9]} />
        <meshStandardMaterial
          color="#c9a24a"
          metalness={0.4}
          roughness={0.45}
        />
      </instancedMesh>
      <instancedMesh
        args={[undefined, undefined, MARKET_POLES.length]}
        frustumCulled={false}
        onUpdate={poles.base}
      >
        <cylinderGeometry args={[0.24, 0.28, 0.24, 10]} />
        <meshStandardMaterial color="#8d867f" roughness={1} />
      </instancedMesh>

      <lineSegments geometry={built.rope}>
        <lineBasicMaterial color="#2a1c14" />
      </lineSegments>
      {TONES.map((tone, index) =>
        built.byTone[index].length ? (
          <instancedMesh
            key={index}
            args={[built.body, undefined, built.byTone[index].length]}
            frustumCulled={false}
            onUpdate={placeBodies(built.byTone[index])}
          >
            <meshStandardMaterial
              color={tone.paper}
              map={built.ribs}
              emissive={tone.glow}
              emissiveMap={built.ribs}
              emissiveIntensity={tone.intensity}
              roughness={0.9}
            />
          </instancedMesh>
        ) : null,
      )}
      <instancedMesh
        args={[built.ring, undefined, built.lanterns.length * 2]}
        frustumCulled={false}
        onUpdate={placeRings(built.lanterns)}
      >
        <meshStandardMaterial color="#3a2618" roughness={0.8} />
      </instancedMesh>
      <instancedMesh
        args={[built.tail, undefined, built.lanterns.length]}
        frustumCulled={false}
        onUpdate={placeTails(built.lanterns)}
      >
        <meshStandardMaterial
          roughness={0.95}
          emissive="#ff8a4a"
          emissiveIntensity={0.12}
        />
      </instancedMesh>
    </group>
  )
}
