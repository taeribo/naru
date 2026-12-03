import { useMemo } from 'react'
import { BoxGeometry, Color, DoubleSide, ExtrudeGeometry, Shape } from 'three'
import type { BufferGeometry } from 'three'
import { barkSnow, propSnow, snowProgramKey } from './snow'
import { projectSurfaceUvs, useSurface } from './surfaces'
import { BRIDGE, bridgeHeight } from './waterGardenLayout'
import { placeInstances } from './waterGardenKit'
import type { Placement } from './waterGardenKit'

const VERMILION = new Color('#a8372b')
const DARK_RED = new Color('#6d2b22')

// ── 다리: 광장 중앙축에서 물을 건너는 완만한 나무 아치 다리 ──
const SEGMENTS = 16
const DECK_WIDTH = BRIDGE.halfWidth * 2

function bridgeParts() {
  const planks: Placement[] = []
  const reds: Placement[] = []
  const caps: Placement[] = []
  for (let index = 0; index < SEGMENTS; index += 1) {
    const zA = BRIDGE.z0 + ((BRIDGE.z1 - BRIDGE.z0) * index) / SEGMENTS
    const zB = BRIDGE.z0 + ((BRIDGE.z1 - BRIDGE.z0) * (index + 1)) / SEGMENTS
    const yA = bridgeHeight(zA)
    const yB = bridgeHeight(zB)
    const length = Math.hypot(zB - zA, yB - yA)
    const pitch = Math.atan2(yB - yA, zA - zB)
    const z = (zA + zB) / 2
    const y = (yA + yB) / 2
    const stretch = length / 1.0
    planks.push({
      position: [0, y - 0.06, z],
      scale: [1, 1, stretch],
      yaw: 0,
      tilt: [pitch, 0],
    })
    for (const side of [-1, 1]) {
      const x = side * (BRIDGE.halfWidth - 0.12)
      reds.push(
        // 상판 밑을 받치는 굵은 들보
        {
          position: [side * 1.3, y - 0.26, z],
          scale: [0.22, 0.3, length],
          yaw: 0,
          tilt: [pitch, 0],
          color: DARK_RED,
        },
        // 윗난간과 중간난간
        {
          position: [x, y + 0.98, z],
          scale: [0.12, 0.1, length],
          yaw: 0,
          tilt: [pitch, 0],
          color: VERMILION,
        },
        {
          position: [x, y + 0.52, z],
          scale: [0.07, 0.06, length],
          yaw: 0,
          tilt: [pitch, 0],
          color: VERMILION,
        },
      )
    }
  }
  for (let index = 0; index <= SEGMENTS; index += 2) {
    const z = BRIDGE.z0 + ((BRIDGE.z1 - BRIDGE.z0) * index) / SEGMENTS
    const y = bridgeHeight(z)
    for (const side of [-1, 1]) {
      const x = side * (BRIDGE.halfWidth - 0.12)
      reds.push({
        position: [x, y + 0.55, z],
        scale: [0.15, 1.1, 0.15],
        yaw: 0,
        color: VERMILION,
      })
      caps.push({
        position: [x, y + 1.15, z],
        scale: [0.11, 0.13, 0.11],
        yaw: 0,
      })
    }
  }
  return { planks, reds, caps }
}

/** 다리 양끝을 받치는 돌 기초. 상판 밑을 따라 오르며 물가에서 땅으로 이어진다. */
function abutment(zFrom: number, zTo: number) {
  const shape = new Shape()
  shape.moveTo(zFrom, -0.5)
  shape.lineTo(zFrom, bridgeHeight(zFrom) - 0.14)
  shape.lineTo(zTo, bridgeHeight(zTo) - 0.14)
  shape.lineTo(zTo, -0.5)
  shape.closePath()
  const depth = DECK_WIDTH + 0.5
  const geometry: BufferGeometry = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
  })
  const position = geometry.attributes.position
  for (let index = 0; index < position.count; index += 1) {
    position.setXYZ(
      index,
      position.getZ(index) - depth / 2,
      position.getY(index),
      position.getX(index),
    )
  }
  geometry.computeVertexNormals()
  return projectSurfaceUvs(geometry)
}

export function ArchBridge() {
  const wood = useSurface('wood')
  const stone = useSurface('stone')
  const { planks, reds, caps } = useMemo(bridgeParts, [])
  const plankGeometry = useMemo(
    () => projectSurfaceUvs(new BoxGeometry(DECK_WIDTH, 0.12, 1)),
    [],
  )
  const abutments = useMemo(
    () => [abutment(-38.1, -43.4), abutment(-51.6, BRIDGE.z1 - 0.05)],
    [],
  )
  const unit = useMemo(() => new BoxGeometry(1, 1, 1), [])

  return (
    <group name="water-garden-bridge">
      <instancedMesh
        args={[plankGeometry, undefined, planks.length]}
        ref={(mesh) => placeInstances(mesh, planks)}
      >
        <meshStandardMaterial
          {...wood}
          color="#e6cfa8"
          roughness={0.9}
          onBeforeCompile={barkSnow}
          customProgramCacheKey={snowProgramKey}
        />
      </instancedMesh>
      <instancedMesh
        args={[unit, undefined, reds.length]}
        ref={(mesh) => placeInstances(mesh, reds)}
      >
        <meshStandardMaterial
          roughness={0.75}
          onBeforeCompile={propSnow}
          customProgramCacheKey={snowProgramKey}
        />
      </instancedMesh>
      <instancedMesh
        args={[undefined, undefined, caps.length]}
        ref={(mesh) => placeInstances(mesh, caps)}
      >
        <sphereGeometry args={[1, 10, 8]} />
        <meshStandardMaterial
          color="#c9a24a"
          roughness={0.55}
          metalness={0.3}
        />
      </instancedMesh>
      {abutments.map((geometry, index) => (
        <mesh key={index} geometry={geometry}>
          <meshStandardMaterial
            {...stone}
            color="#ddd7cf"
            roughness={0.95}
            side={DoubleSide}
            onBeforeCompile={propSnow}
            customProgramCacheKey={snowProgramKey}
          />
        </mesh>
      ))}
    </group>
  )
}
