import { useMemo } from 'react'
import {
  BufferGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Matrix4,
  Quaternion,
  Vector3,
} from 'three'
import type { InstancedMesh } from 'three'

/**
 * 참배로를 가로지르는 초친(제등) 줄. 양끝은 EntranceArchitecture의 축제 석등 기둥 꼭대기에 묶인다
 * (기둥 좌표를 바꾸면 이 값도 맞춘다). 줄은 선 하나, 등은 색별 인스턴스 메시 둘과 꼭지 하나로 그리고
 * 실제 광원은 쓰지 않는다(주변은 기존 석등 불빛이 밝힌다).
 */
export interface Span {
  from: [number, number]
  to: [number, number]
  /** 줄 한가운데가 양끝보다 처지는 깊이(m). */
  sag: number
}

const TIE_Y = 3.02
const SPACING = 1.15
const SEGMENTS = 14

const SPANS: Span[] = [
  { from: [-6.4, 34.4], to: [6.6, 33.8], sag: 0.8 },
  { from: [-5.55, 29.35], to: [5.45, 28.8], sag: 0.7 },
  { from: [-11.2, 17.2], to: [12.4, 16.1], sag: 1.25 },
]

const LANTERN_SCALE = new Vector3(0.27, 0.33, 0.27)
const CAP_SCALE = new Vector3(1, 1, 1)
const NO_TURN = new Quaternion()

function pointOn({ from, to, sag }: Span, u: number): Vector3 {
  return new Vector3(
    from[0] + (to[0] - from[0]) * u,
    TIE_Y - 4 * sag * u * (1 - u),
    from[1] + (to[1] - from[1]) * u,
  )
}

function build(spans: Span[]) {
  const rope: number[] = []
  const red: Vector3[] = []
  const cream: Vector3[] = []
  const caps: Vector3[] = []
  spans.forEach((span, spanIndex) => {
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
    for (let index = 1; index <= count; index++) {
      const tie = pointOn(span, index / (count + 1))
      const center = new Vector3(tie.x, tie.y - LANTERN_SCALE.y - 0.06, tie.z)
      // 붉은 등 사이에 흰 등을 세 개에 하나꼴로 섞고, 줄마다 시작 위치를 어긋낸다.
      ;((index + spanIndex) % 3 === 0 ? cream : red).push(center)
      caps.push(
        new Vector3(center.x, center.y + LANTERN_SCALE.y * 0.93, center.z),
        new Vector3(center.x, center.y - LANTERN_SCALE.y * 0.93, center.z),
      )
    }
  })
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(rope, 3))
  return { geometry, red, cream, caps }
}

function place(points: Vector3[], scale: Vector3) {
  return (mesh: InstancedMesh) => {
    const matrix = new Matrix4()
    points.forEach((point, index) => {
      matrix.compose(point, NO_TURN, scale)
      mesh.setMatrixAt(index, matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  }
}

export function ChochinStrings() {
  return <LanternSpans spans={SPANS} />
}

/** 두 기둥 사이에 건 초롱 줄들. */
export function LanternSpans({ spans }: { spans: Span[] }) {
  const { geometry, red, cream, caps } = useMemo(() => build(spans), [spans])
  const capGeometry = useMemo(
    () => new CylinderGeometry(0.15, 0.15, 0.06, 8),
    [],
  )
  return (
    <group>
      <lineSegments geometry={geometry}>
        <lineBasicMaterial color="#2a1c14" />
      </lineSegments>
      <instancedMesh
        args={[undefined, undefined, red.length]}
        frustumCulled={false}
        onUpdate={place(red, LANTERN_SCALE)}
      >
        <sphereGeometry args={[1, 12, 9]} />
        <meshStandardMaterial
          color="#b32818"
          emissive="#e03a1e"
          emissiveIntensity={0.95}
          roughness={0.85}
        />
      </instancedMesh>
      <instancedMesh
        args={[undefined, undefined, cream.length]}
        frustumCulled={false}
        onUpdate={place(cream, LANTERN_SCALE)}
      >
        <sphereGeometry args={[1, 12, 9]} />
        <meshStandardMaterial
          color="#f1e3c4"
          emissive="#ffb85a"
          emissiveIntensity={1.5}
          roughness={0.85}
        />
      </instancedMesh>
      <instancedMesh
        args={[capGeometry, undefined, caps.length]}
        frustumCulled={false}
        onUpdate={place(caps, CAP_SCALE)}
      >
        <meshStandardMaterial color="#241913" roughness={0.9} />
      </instancedMesh>
    </group>
  )
}
