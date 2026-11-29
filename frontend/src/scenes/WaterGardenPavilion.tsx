import { useMemo } from 'react'
import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Shape,
  SphereGeometry,
} from 'three'
import type { BufferGeometry } from 'three'
import { SnowCap } from './SnowCap'
import { roofGeometry } from './shapes'
import { barkSnow, propSnow, roofSnow, snowProgramKey } from './snow'
import { projectSurfaceUvs, useSurface } from './surfaces'
import { getGlowTexture } from './textures'
import {
  BRIDGE,
  ISLAND_TOP,
  PAVILION,
  PAVILION_STEPS,
  bridgeHeight,
} from './waterGardenLayout'
import { mergeParts, placeInstances } from './waterGardenKit'
import type { Placement } from './waterGardenKit'

const VERMILION = new Color('#a8372b')
const DARK_RED = new Color('#6d2b22')
const TIMBER = new Color('#3b2923')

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

// ── 정자: 섬 가운데, 석재 기단 위의 네 기둥 기와지붕 ──
const HALF = PAVILION.halfSize
const COLUMN = HALF - 0.85
const FLOOR_Y = ISLAND_TOP + PAVILION.podium

/** 정자 그룹 기준 좌표의 난간. 서·동·북 세 면은 기둥 사이를 막고, 남쪽은 계단 자리를 연다. */
function pavilionRails() {
  const reds: Placement[] = []
  const bar = (
    x: number,
    z: number,
    sizeX: number,
    sizeZ: number,
    lift: number,
    thick: number,
  ) =>
    reds.push({
      position: [x, FLOOR_Y + lift, z],
      scale: [sizeX, thick, sizeZ],
      yaw: 0,
      color: VERMILION,
    })
  const post = (x: number, z: number) =>
    reds.push({
      position: [x, FLOOR_Y + 0.5, z],
      scale: [0.1, 1, 0.1],
      yaw: 0,
      color: VERMILION,
    })
  for (const side of [-1, 1]) {
    bar(side * COLUMN, 0, 0.14, COLUMN * 2, 0.95, 0.1)
    bar(side * COLUMN, 0, 0.08, COLUMN * 2, 0.5, 0.07)
    for (let step = 1; step < 8; step += 1)
      post(side * COLUMN, -COLUMN + (COLUMN * 2 * step) / 8)
  }
  bar(0, -COLUMN, COLUMN * 2, 0.14, 0.95, 0.1)
  bar(0, -COLUMN, COLUMN * 2, 0.08, 0.5, 0.07)
  for (let step = 1; step < 8; step += 1)
    post(-COLUMN + (COLUMN * 2 * step) / 8, -COLUMN)
  return reds
}

/** 정자 그룹 기준 좌표. 같은 재질끼리 한 지오메트리로 합쳐 그리기 횟수를 줄인다. */
function pavilionParts() {
  const base = (width: number, height: number, depth: number) =>
    projectSurfaceUvs(new BoxGeometry(width, height, depth))
  const corners = [-1, 1].flatMap((x) =>
    [-1, 1].map((z): [number, number] => [x * COLUMN, z * COLUMN]),
  )
  const { depth, count } = PAVILION_STEPS
  const stone = mergeParts([
    {
      geometry: base(HALF * 2 + 0.7, 0.12, HALF * 2 + 0.7),
      position: [0, ISLAND_TOP + 0.06, 0],
    },
    {
      geometry: base(HALF * 2 + 0.2, PAVILION.podium, HALF * 2 + 0.2),
      position: [0, ISLAND_TOP + PAVILION.podium / 2, 0],
    },
    ...Array.from({ length: count }, (_, step) => {
      const height = (PAVILION.podium / count) * (step + 1)
      return {
        geometry: base(PAVILION_STEPS.halfWidth * 2, height, depth / count),
        position: [
          0,
          ISLAND_TOP + height / 2,
          HALF + depth - ((step + 0.5) * depth) / count,
        ] as [number, number, number],
      }
    }),
    ...corners.map(([x, z]) => ({
      geometry: new CylinderGeometry(0.24, 0.27, 0.14, 12),
      position: [x, FLOOR_Y + 0.07, z] as [number, number, number],
    })),
  ])
  const columns = mergeParts(
    corners.map(([x, z]) => ({
      geometry: new CylinderGeometry(0.15, 0.17, 2.8, 14),
      position: [x, FLOOR_Y + 1.45, z] as [number, number, number],
    })),
  )
  // 기둥 위를 두르는 도리와 보, 천장, 등롱을 매단 줄.
  const timber = mergeParts([
    ...[-1, 1].flatMap((side) => [
      {
        geometry: new BoxGeometry(COLUMN * 2 + 0.7, 0.24, 0.26),
        position: [0, FLOOR_Y + 2.84, side * COLUMN] as [
          number,
          number,
          number,
        ],
      },
      {
        geometry: new BoxGeometry(0.26, 0.24, COLUMN * 2 + 0.7),
        position: [side * COLUMN, FLOOR_Y + 2.84, 0] as [
          number,
          number,
          number,
        ],
      },
      {
        geometry: new BoxGeometry(COLUMN * 2, 0.1, 0.12),
        position: [0, FLOOR_Y + 2.38, side * COLUMN] as [
          number,
          number,
          number,
        ],
      },
    ]),
    {
      geometry: new BoxGeometry(HALF * 2 + 1.8, 0.12, HALF * 2 + 1.8),
      position: [0, FLOOR_Y + 3.02, 0],
    },
    ...corners.map(([x, z]) => ({
      geometry: new CylinderGeometry(0.008, 0.008, 0.5, 4),
      position: [
        x - Math.sign(x) * 0.4,
        FLOOR_Y + 2.75,
        z - Math.sign(z) * 0.4,
      ] as [number, number, number],
    })),
  ])
  const lanterns = mergeParts(
    corners.map(([x, z]) => ({
      geometry: new SphereGeometry(0.18, 12, 8),
      position: [
        x - Math.sign(x) * 0.4,
        FLOOR_Y + 2.4,
        z - Math.sign(z) * 0.4,
      ] as [number, number, number],
      scale: [0.8, 1, 0.8] as [number, number, number],
    })),
  )
  // 마루와 난간 안쪽 걸상(서쪽·북쪽).
  const floor = mergeParts([
    {
      geometry: base(HALF * 2 - 0.3, 0.04, HALF * 2 - 0.3),
      position: [0, FLOOR_Y + 0.02, 0],
    },
    {
      geometry: base(0.42, 0.07, COLUMN * 2 - 0.5),
      position: [-COLUMN + 0.42, FLOOR_Y + 0.42, 0],
    },
    {
      geometry: base(COLUMN * 2 - 1.1, 0.07, 0.42),
      position: [0, FLOOR_Y + 0.42, -COLUMN + 0.42],
    },
  ])
  const gold = mergeParts([
    {
      geometry: new SphereGeometry(0.13, 10, 8),
      position: [0, FLOOR_Y + 3.08 + 1.9 + 0.12, 0],
    },
    {
      geometry: new ConeGeometry(0.05, 0.4, 6),
      position: [0, FLOOR_Y + 3.08 + 1.9 + 0.38, 0],
    },
  ])
  return { stone, columns, timber, lanterns, floor, gold }
}

export function Pavilion() {
  const wood = useSurface('wood')
  const stone = useSurface('stone')
  const roofSurface = useSurface('roof')
  const roof = useMemo(
    () => roofGeometry(HALF + 0.95, HALF + 0.95, 1.9, 0.85),
    [],
  )
  const parts = useMemo(pavilionParts, [])
  const rails = useMemo(pavilionRails, [])
  const unit = useMemo(() => new BoxGeometry(1, 1, 1), [])
  const glowTexture = useMemo(getGlowTexture, [])

  return (
    <group name="water-garden-pavilion" position={[PAVILION.x, 0, PAVILION.z]}>
      <mesh geometry={parts.stone}>
        <meshStandardMaterial
          {...stone}
          color="#ddd7cf"
          roughness={0.95}
          onBeforeCompile={propSnow}
          customProgramCacheKey={snowProgramKey}
        />
      </mesh>
      <mesh geometry={parts.columns}>
        <meshStandardMaterial color="#b23a2d" roughness={0.7} />
      </mesh>
      <mesh geometry={parts.timber}>
        <meshStandardMaterial color={TIMBER} roughness={0.9} />
      </mesh>
      <mesh geometry={parts.floor}>
        <meshStandardMaterial {...wood} color="#f0dcc0" roughness={0.85} />
      </mesh>
      <mesh geometry={parts.lanterns}>
        <meshStandardMaterial
          color="#ffd299"
          emissive="#ff922f"
          emissiveIntensity={1.5}
          roughness={1}
        />
      </mesh>
      <instancedMesh
        args={[unit, undefined, rails.length]}
        ref={(mesh) => placeInstances(mesh, rails)}
      >
        <meshStandardMaterial
          roughness={0.75}
          onBeforeCompile={propSnow}
          customProgramCacheKey={snowProgramKey}
        />
      </instancedMesh>
      <mesh geometry={roof} position-y={FLOOR_Y + 3.08}>
        <meshStandardMaterial
          {...roofSurface}
          color="#b6bac2"
          roughness={0.8}
          side={DoubleSide}
          onBeforeCompile={roofSnow}
          customProgramCacheKey={snowProgramKey}
        />
        <SnowCap source={roof} thickness={0.17} />
      </mesh>
      <mesh geometry={parts.gold}>
        <meshStandardMaterial
          color="#c9a24a"
          roughness={0.5}
          metalness={0.35}
        />
      </mesh>
      {/* 처마 밑 등롱 불빛이 마루에 번지는 금빛. 조명을 더하지 않고 겹쳐 그린다. */}
      <mesh
        position={[0, FLOOR_Y + 0.07, 0]}
        rotation-x={-Math.PI / 2}
        renderOrder={3}
      >
        <planeGeometry args={[HALF * 2.2, HALF * 2.2]} />
        <meshBasicMaterial
          map={glowTexture}
          color="#ffb56a"
          transparent
          opacity={0.32}
          depthWrite={false}
          blending={AdditiveBlending}
          toneMapped={false}
        />
      </mesh>
    </group>
  )
}
