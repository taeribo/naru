import { useMemo } from 'react'
import { DoubleSide, ExtrudeGeometry, PlaneGeometry, Shape } from 'three'
import type { BufferGeometry } from 'three'
import { block, merge } from './castleBlocks'
import {
  CASTLE_FLOOR_Y,
  CASTLE_TIER_BOXES,
  CASTLE_TOWER,
  CASTLE_UPPER_Y,
  DOOR_WIDTH,
  EXIT_DOOR,
  HALL_X1 as HALL_WORLD_X1,
  INNER_1F,
  INNER_2F,
  INNER_STAIR,
  INNER_STAIR_STEPS,
  STAIR_ENTRY_Z,
} from './castleLayout'
import { PlainWallRun, fitSegments, useCastleMaterials } from './castleWalls'
import { NohPerformers, NohStage } from './CastleNoh'
import { castleView } from './castleView'
import { PooledLight } from './lightPool'

/** 천수각 중심을 원점으로 한 로컬 좌표. y는 1층 바닥(기단 윗면)이 0이다. */
const LX0 = INNER_1F.x0 - CASTLE_TOWER[0]
const LX1 = INNER_1F.x1 - CASTLE_TOWER[0]
const LZ0 = INNER_1F.z0 - CASTLE_TOWER[1]
const LZ1 = INNER_1F.z1 - CASTLE_TOWER[1]
const HEIGHT = CASTLE_TIER_BOXES[0].y1 - CASTLE_FLOOR_Y - 0.04
const STAIR_LX0 = INNER_STAIR[0] - CASTLE_TOWER[0]
const STAIR_LX1 = INNER_STAIR[1] - CASTLE_TOWER[0]
const STAIR_LZ0 = INNER_STAIR[2] - CASTLE_TOWER[1]
const STAIR_LZ1 = INNER_STAIR[3] - CASTLE_TOWER[1]
/** 계단통 서쪽 벽의 남쪽 끝. */
const ENTRY_LZ = STAIR_ENTRY_Z - CASTLE_TOWER[1]
/** 방(일지간·이지간·삼지간)의 동쪽 끝: 계단통 서쪽 벽의 방 쪽 면. */
const HALL_X1 = HALL_WORLD_X1 - CASTLE_TOWER[0]
const RISE_TOTAL = CASTLE_UPPER_Y - CASTLE_FLOOR_Y

const FLOOR_Y = 0.02
/** 실내 점광 세 개의 켜진 밝기. 방이 넓어 멀리까지 비춘다. */
const LIGHT_INTENSITY = [24, 20, 16]
const NORTH_SHOJI_BAY = 2.4
/** 북쪽 출구(큰 열린 문)의 성 중심 기준 x 구간. */
const EXIT_LX0 = EXIT_DOOR.x0 - CASTLE_TOWER[0]
const EXIT_LX1 = EXIT_DOOR.x1 - CASTLE_TOWER[0]
const CEILING_EDGE_Y = HEIGHT - 0.55

function floorPlane(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y: number,
  repeat: boolean,
) {
  const width = x1 - x0
  const depth = z1 - z0
  const plane = new PlaneGeometry(width, depth)
  plane.rotateX(-Math.PI / 2)
  if (repeat) {
    const uv = plane.attributes.uv
    for (let index = 0; index < uv.count; index += 1) {
      uv.setXY(
        index,
        (uv.getX(index) * width) / 0.9,
        (uv.getY(index) * depth) / 1.8,
      )
    }
  }
  plane.translate((x0 + x1) / 2, y, (z0 + z1) / 2)
  return plane
}

/** 천장: 가장자리는 낮고 가운데는 한 단 높다. 아래에서만 보인다. */
function ceilingParts(x0: number, z0: number, x1: number, z1: number) {
  const rim = 0.9
  const low = CEILING_EDGE_Y
  const high = HEIGHT - 0.35
  const surface = (
    ax0: number,
    az0: number,
    ax1: number,
    az1: number,
    y: number,
  ) => {
    const width = ax1 - ax0
    const depth = az1 - az0
    const plane = new PlaneGeometry(width, depth)
    plane.rotateX(Math.PI / 2)
    plane.translate((ax0 + ax1) / 2, y, (az0 + az1) / 2)
    return plane
  }
  const rims: BufferGeometry[] = [
    surface(x0, z0, x1, z0 + rim, low),
    surface(x0, z1 - rim, x1, z1, low),
    surface(x0, z0 + rim, x0 + rim, z1 - rim, low),
    surface(x1 - rim, z0 + rim, x1, z1 - rim, low),
  ]
  const center = surface(x0 + rim, z0 + rim, x1 - rim, z1 - rim, high)
  // 가운데 올린 부분 둘레의 세로 면
  const cove: BufferGeometry[] = []
  const wallOf = (a: [number, number], b: [number, number]) => {
    const geometry = new PlaneGeometry(1, 1)
    const p = geometry.attributes.position
    p.setXYZ(0, a[0], high, a[1])
    p.setXYZ(1, b[0], high, b[1])
    p.setXYZ(2, a[0], low, a[1])
    p.setXYZ(3, b[0], low, b[1])
    geometry.computeVertexNormals()
    return geometry
  }
  const xa = x0 + rim
  const xb = x1 - rim
  const za = z0 + rim
  const zb = z1 - rim
  cove.push(
    wallOf([xa, za], [xb, za]),
    wallOf([xb, zb], [xa, zb]),
    wallOf([xa, zb], [xa, za]),
    wallOf([xb, za], [xb, zb]),
  )
  return { rims: merge(rims), center, cove: merge(cove) }
}

/** 북쪽 출구(정원으로 나가는 큰 열린 문)의 기둥, 상인방, 문 위 회벽. */
function ExitFrame({ mats }: { mats: ReturnType<typeof useCastleMaterials> }) {
  const parts = useMemo(() => {
    const wood = [
      block(
        EXIT_LX0 - 0.17,
        LZ0,
        EXIT_LX0 + 0.17,
        LZ0 + 0.34,
        0,
        CEILING_EDGE_Y,
      ),
      block(
        EXIT_LX1 - 0.17,
        LZ0,
        EXIT_LX1 + 0.17,
        LZ0 + 0.34,
        0,
        CEILING_EDGE_Y,
      ),
      block(EXIT_LX0, LZ0, EXIT_LX1, LZ0 + 0.3, EXIT_DOOR.height - 0.22, 0.22),
      block(EXIT_LX0, LZ0, EXIT_LX1, LZ0 + 0.24, 0, 0.04),
    ]
    const plaster = [
      block(
        EXIT_LX0,
        LZ0,
        EXIT_LX1,
        LZ0 + 0.1,
        EXIT_DOOR.height,
        CEILING_EDGE_Y - EXIT_DOOR.height,
      ),
    ]
    return { wood: merge(wood), plaster: merge(plaster) }
  }, [])
  return (
    <group>
      <mesh geometry={parts.wood} material={mats.hinokiDark} />
      <mesh geometry={parts.plaster} material={mats.plaster} />
    </group>
  )
}

/** 안쪽 계단은 현관 오른쪽에서 북쪽으로 오른다. */
function Stairwell({ mats }: { mats: ReturnType<typeof useCastleMaterials> }) {
  const parts = useMemo(() => {
    // 계단 높이는 terrain.ts의 stairHeight와 같은 직선(아래 착지 중심 → 위 착지 중심)을 따른다.
    const fromZ = STAIR_LZ1 - 0.3
    const toZ = STAIR_LZ0 + 0.3
    const run = (fromZ - toZ) / INNER_STAIR_STEPS
    const profile = new Shape()
    profile.moveTo(-fromZ, 0)
    for (let index = 0; index < INNER_STAIR_STEPS; index += 1) {
      const zNear = fromZ - index * run
      const zFar = fromZ - (index + 1) * run
      const top = (RISE_TOTAL * (index + 0.5)) / INNER_STAIR_STEPS + 0.07
      profile.lineTo(-zNear, top)
      profile.lineTo(-zFar, top)
    }
    profile.lineTo(-toZ, 0)
    profile.closePath()
    const treads = new ExtrudeGeometry(profile, {
      bevelEnabled: false,
      // 서쪽 벽이 있던 띠(HALL_X1~)까지 같은 나무 덩어리로 이어, 돌 기단이 보이지 않게 한다.
      depth: STAIR_LX1 - HALL_X1,
    })
    treads.rotateY(Math.PI / 2)
    treads.translate(HALL_X1, 0, 0)
    // 방에서 가까운 서쪽 벽은 없애 계단이 그대로 보이게 하고, 동·북쪽 벽은 그대로 둔다.
    // 2층 바닥 슬래브(두께 0.3)가 계단 구멍 둘레 옆면을 덮으므로, 벽은 슬래브 밑면까지만 올린다.
    const wallTop = RISE_TOTAL - 0.3
    const walls: BufferGeometry[] = [
      block(STAIR_LX1, LZ0, LX1, STAIR_LZ1, 0, wallTop),
      // 서쪽 벽을 없애도 천장 위 처마 틈으로 하늘이 보이지 않게, 천장선 위쪽 면만 막는다.
      block(
        HALL_X1,
        LZ0,
        STAIR_LX0,
        ENTRY_LZ,
        CEILING_EDGE_Y,
        wallTop - CEILING_EDGE_Y,
      ),
      block(STAIR_LX0, LZ0, STAIR_LX1, STAIR_LZ0, 0, wallTop),
    ]
    // 밝은 디딤판을 얹어 옆에서도 계단 단이 또렷이 읽히게 한다.
    const caps = Array.from({ length: INNER_STAIR_STEPS }, (_, index) => ({
      z: -(fromZ - (index + 0.5) * run),
      y: (RISE_TOTAL * (index + 0.5)) / INNER_STAIR_STEPS + 0.07,
    }))
    return { treads, caps, run, walls: merge(walls) }
  }, [])
  return (
    <group>
      <mesh geometry={parts.treads}>
        <primitive object={mats.hinoki} attach="material" />
      </mesh>
      <mesh geometry={parts.walls}>
        <primitive object={mats.plaster} attach="material" />
      </mesh>
      {parts.caps.map((cap, index) => (
        <mesh
          key={index}
          material={mats.hinokiDark}
          position={[(STAIR_LX0 + STAIR_LX1) / 2, cap.y + 0.02, -cap.z]}
        >
          <boxGeometry
            args={[STAIR_LX1 - STAIR_LX0 + 0.1, 0.05, parts.run - 0.04]}
          />
        </mesh>
      ))}
    </group>
  )
}

/** 성 1층: 3실 연결 대청(일지간 상단, 이지간, 삼지간), 쇼지, 도코노마, 계단통. */
export function CastleInterior() {
  const mats = useCastleMaterials()

  const geometry = useMemo(
    () => ({
      tatami: floorPlane(LX0, LZ0, HALL_X1, LZ1, FLOOR_Y, true),
      board: floorPlane(HALL_X1, ENTRY_LZ, LX1, LZ1, FLOOR_Y, false),
    }),
    [],
  )

  const ceiling = useMemo(() => ceilingParts(LX0, LZ0, HALL_X1, LZ1), [])
  const plankCeiling = useMemo(() => {
    const plank = (x0: number, z0: number, x1: number, z1: number) => {
      const plane = new PlaneGeometry(x1 - x0, z1 - z0)
      plane.rotateX(Math.PI / 2)
      plane.translate((x0 + x1) / 2, CEILING_EDGE_Y, (z0 + z1) / 2)
      return plane
    }
    return merge([
      plank(HALL_X1, STAIR_LZ1, LX1, LZ1),
      plank(HALL_X1, ENTRY_LZ, STAIR_LX0, STAIR_LZ1),
      // 서쪽 계단통 벽을 없앤 자리의 천장: 하늘이 보이지 않게 막는다.
      plank(HALL_X1, LZ0, STAIR_LX0, ENTRY_LZ),
    ])
  }, [])

  // 1층 천장 위에 덮개를 하나 더 얹는다(계단통 자리만 비운다). 1층에서 지붕을 숨겨도 하늘이 비치지 않게 한다.
  const ceilingCap = useMemo(() => {
    const cap = (x0: number, z0: number, x1: number, z1: number) => {
      const plane = new PlaneGeometry(x1 - x0, z1 - z0)
      plane.rotateX(Math.PI / 2)
      plane.translate((x0 + x1) / 2, HEIGHT - 0.01, (z0 + z1) / 2)
      return plane
    }
    return merge([
      cap(LX0, LZ0, STAIR_LX0, LZ1),
      cap(STAIR_LX1, LZ0, LX1, LZ1),
      cap(STAIR_LX0, STAIR_LZ1, STAIR_LX1, LZ1),
    ])
  }, [])
  // 1층 안에서는 지붕을 숨기므로, 계단통 위로 보이는 2층 천장이 비면 하늘이 보인다: 2층 천장 높이에 판을 덮는다.
  const upperCeiling = useMemo(() => {
    const plane = new PlaneGeometry(
      INNER_2F.x1 - INNER_2F.x0,
      INNER_2F.z1 - INNER_2F.z0,
    )
    plane.rotateX(Math.PI / 2)
    plane.translate(
      (INNER_2F.x0 + INNER_2F.x1) / 2 - CASTLE_TOWER[0],
      CASTLE_TIER_BOXES[1].y1 - CASTLE_FLOOR_Y - 0.06,
      (INNER_2F.z0 + INNER_2F.z1) / 2 - CASTLE_TOWER[1],
    )
    return plane
  }, [])

  const west = useMemo(() => fitSegments(LZ1 - LZ0, [{ kind: 'shoji' }]), [])
  // 북벽: 노 무대 뒤는 회벽, 큰 출구 양옆은 쇼지.
  const northWest = useMemo(
    () => fitSegments(EXIT_LX0 - LX0, [{ kind: 'plaster' }], 3),
    [],
  )
  const northEast = useMemo(
    () => fitSegments(LX1 - EXIT_LX1, [{ kind: 'shoji' }], NORTH_SHOJI_BAY),
    [],
  )
  const east = useMemo(
    () => fitSegments(LZ1 - LZ0, [{ kind: 'shoji' }], 1.7),
    [],
  )
  // 현관 양쪽은 같은 간격의 창호로 마감한다.
  const south = useMemo(
    () => fitSegments(LX1 - DOOR_WIDTH / 2, [{ kind: 'shoji' }]),
    [],
  )

  return (
    <group position={[CASTLE_TOWER[0], CASTLE_FLOOR_Y, CASTLE_TOWER[1]]}>
      {/* 바닥 */}
      <mesh geometry={geometry.tatami}>
        <primitive object={mats.tatami} attach="material" />
      </mesh>
      <mesh geometry={geometry.board}>
        <primitive object={mats.board} attach="material" />
      </mesh>

      {/* 천장 */}
      {[ceiling.rims, ceiling.center, ceiling.cove, plankCeiling].map(
        (surface) => (
          <mesh key={surface.id} geometry={surface}>
            <meshStandardMaterial
              color="#b99570"
              roughness={0.9}
              side={surface === ceiling.cove ? DoubleSide : undefined}
            />
          </mesh>
        ),
      )}

      {/* 북벽: 노 무대 뒷벽과 정원으로 나가는 큰 출구 */}
      <group position={[LX0, 0, LZ0]}>
        <PlainWallRun
          segments={northWest}
          height={CEILING_EDGE_Y}
          mats={mats}
        />
      </group>
      <group position={[EXIT_LX1, 0, LZ0]}>
        <PlainWallRun
          segments={northEast}
          height={CEILING_EDGE_Y}
          mats={mats}
        />
      </group>
      <ExitFrame mats={mats} />
      <NohStage mats={mats} />
      <NohPerformers />

      <group position={[LX0, 0, LZ1]} rotation-y={Math.PI / 2}>
        <PlainWallRun segments={west} height={CEILING_EDGE_Y} mats={mats} />
      </group>

      {/* 남벽: 현관 양쪽 */}
      <group position={[-DOOR_WIDTH / 2, 0, LZ1]} rotation-y={Math.PI}>
        <PlainWallRun segments={south} height={CEILING_EDGE_Y} mats={mats} />
      </group>
      <group position={[LX1, 0, LZ1]} rotation-y={Math.PI}>
        <PlainWallRun segments={south} height={CEILING_EDGE_Y} mats={mats} />
      </group>

      {/* 동벽: 쇼지 창 */}
      <group position={[LX1, 0, LZ0]} rotation-y={-Math.PI / 2}>
        <PlainWallRun segments={east} height={CEILING_EDGE_Y} mats={mats} />
      </group>

      <mesh geometry={ceilingCap} material={mats.hinokiDark} />
      <mesh geometry={upperCeiling} material={mats.hinokiDark} />
      <Stairwell mats={mats} />
    </group>
  )
}

const insideHall = () => (castleView.mode === 1 ? 1 : 0)

export function CastleInteriorLights() {
  return (
    <group position={[CASTLE_TOWER[0], CASTLE_FLOOR_Y, CASTLE_TOWER[1]]}>
      {/* 따뜻한 실내 조명(안에 있을 때만 켠다) */}
      {[
        [-4, 4.2, -5.5, '#ffcf8a', 24],
        [-4, 4.2, 4.5, '#ffd9a0', 22],
        [(HALL_X1 + LX1) / 2, 4.2, 0, '#ffd9a0', 18],
      ].map(([x, y, z, color, distance], index) => (
        <PooledLight
          key={index}
          position={[x as number, y as number, z as number]}
          color={color as string}
          intensity={LIGHT_INTENSITY[index]}
          distance={distance as number}
          decay={1.6}
          gate={insideHall}
        />
      ))}
    </group>
  )
}
