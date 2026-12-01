import { useMemo, useRef } from 'react'
import { DoubleSide, ExtrudeGeometry, PlaneGeometry, Shape } from 'three'
import type { BufferGeometry, PointLight } from 'three'
import { useFrame } from '@react-three/fiber'
import { block, merge, panel } from './castleBlocks'
import {
  CASTLE_FLOOR_Y,
  CASTLE_TIER_BOXES,
  CASTLE_TOWER,
  CASTLE_UPPER_Y,
  DOOR_WIDTH,
  HALL_X1 as HALL_WORLD_X1,
  INNER_1F,
  INNER_STAIR,
  INNER_STAIR_STEPS,
  STAIR_ENTRY_Z,
} from './castleLayout'
import type { Segment } from './castleWalls'
import { PlainWallRun, fitSegments, useCastleMaterials } from './castleWalls'
import { castleView } from './castleView'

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
const TOKO_FROM = -4 - NORTH_SHOJI_BAY
const TOKO_TO = -0.2 + NORTH_SHOJI_BAY
const CHIGAI_TO = 2 + NORTH_SHOJI_BAY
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

function Tokonoma({ mats }: { mats: ReturnType<typeof useCastleMaterials> }) {
  const openingTop = 3.75
  const muralBottom = 0.15
  const muralHeight = openingTop - muralBottom
  const muralWidth = TOKO_TO - TOKO_FROM - 0.3
  const panelCount = 4
  const panelWidth = muralWidth / panelCount
  const muralLeft = TOKO_FROM + 0.15
  const parts = useMemo(() => {
    const frame: BufferGeometry[] = []
    const floorTop: BufferGeometry[] = []
    const sides: BufferGeometry[] = []
    const depth = 0.7
    const y0 = 0
    // 도코 바닥(옻칠)과 앞의 가로 틀, 위의 오토시가케 보
    floorTop.push(block(TOKO_FROM, LZ0, TOKO_TO, LZ0 + depth, y0, 0.12))
    frame.push(
      block(
        TOKO_FROM,
        LZ0 + depth - 0.08,
        TOKO_TO,
        LZ0 + depth + 0.04,
        y0 + 0.04,
        0.12,
      ),
      block(
        TOKO_FROM,
        LZ0 + depth - 0.1,
        TOKO_TO,
        LZ0 + depth + 0.06,
        openingTop,
        0.2,
      ),
      block(
        TOKO_FROM - 0.1,
        LZ0,
        TOKO_FROM + 0.1,
        LZ0 + depth + 0.06,
        y0,
        openingTop + 0.2,
      ),
      block(
        TOKO_TO - 0.1,
        LZ0,
        TOKO_TO + 0.1,
        LZ0 + depth + 0.06,
        y0,
        openingTop + 0.2,
      ),
    )
    // 옆면 벽
    sides.push(
      block(
        TOKO_FROM + 0.1,
        LZ0,
        TOKO_FROM + 0.16,
        LZ0 + depth,
        y0,
        openingTop,
      ),
      block(TOKO_TO - 0.16, LZ0, TOKO_TO - 0.1, LZ0 + depth, y0, openingTop),
      block(TOKO_FROM, LZ0, TOKO_TO, LZ0 + depth, openingTop, 0.05),
    )
    const mullions = Array.from({ length: panelCount - 1 }, (_, index) => {
      const x = muralLeft + (index + 1) * panelWidth
      return block(
        x - 0.026,
        LZ0 + 0.07,
        x + 0.026,
        LZ0 + 0.1,
        muralBottom,
        muralHeight,
      )
    })
    return {
      frame: merge(frame),
      floorTop: merge(floorTop),
      sides: merge(sides),
      mullions: merge(mullions),
    }
  }, [openingTop, muralLeft, panelWidth, panelCount, muralBottom, muralHeight])
  const mural = useMemo(() => {
    // 가로 틀에 맞춰 원본의 상하 여백을 줄이고 그림의 비율은 유지한다.
    const geometry = new PlaneGeometry(muralWidth, muralHeight)
    const uv = geometry.attributes.uv
    const visibleHeight = muralHeight / muralWidth
    for (let index = 0; index < uv.count; index += 1) {
      uv.setY(index, 0.5 + (uv.getY(index) - 0.5) * visibleHeight)
    }
    return geometry
  }, [muralWidth, muralHeight])
  return (
    <group>
      <mesh geometry={parts.floorTop}>
        <primitive object={mats.lacquer} attach="material" />
      </mesh>
      <mesh geometry={parts.frame}>
        <primitive object={mats.hinoki} attach="material" />
      </mesh>
      <mesh geometry={parts.sides}>
        <primitive object={mats.plaster} attach="material" />
      </mesh>
      {/* 하나의 그림이 후스마 네 짝을 가로질러 이어진다. */}
      <mesh
        position={[
          (TOKO_FROM + TOKO_TO) / 2,
          muralBottom + muralHeight / 2,
          LZ0 + 0.06,
        ]}
        material={mats.arts.sakura}
        geometry={mural}
      />
      <mesh geometry={parts.mullions} material={mats.lacquer} />
      {Array.from({ length: panelCount }, (_, index) => (
        <mesh
          key={index}
          position={[
            muralLeft +
              (index + 0.5) * panelWidth +
              (index % 2 === 0 ? 0.65 : -0.65),
            0.95,
            LZ0 + 0.105,
          ]}
          material={mats.lacquer}
        >
          <circleGeometry args={[0.06, 16]} />
        </mesh>
      ))}
      {/* 꽃병과 매화 가지 */}
      <group position={[-2.1, FLOOR_Y, LZ0 + 0.4]}>
        <mesh position-y={0.2}>
          <cylinderGeometry args={[0.1, 0.14, 0.4, 14]} />
          <meshStandardMaterial
            color="#2e5f72"
            roughness={0.3}
            metalness={0.2}
          />
        </mesh>
        {[-0.18, 0.04, 0.2].map((tilt, index) => (
          <group key={index} rotation-z={tilt} position-y={0.4}>
            <mesh position-y={0.3}>
              <cylinderGeometry args={[0.012, 0.018, 0.6, 5]} />
              <meshStandardMaterial color="#3c2f26" />
            </mesh>
            {[0.18, 0.34, 0.5].map((y) => (
              <mesh key={y} position={[tilt * y * 0.6, y, 0]}>
                <sphereGeometry args={[0.045, 8, 6]} />
                <meshStandardMaterial
                  color="#f4c2cf"
                  emissive="#d96b8d"
                  emissiveIntensity={0.15}
                />
              </mesh>
            ))}
          </group>
        ))}
      </group>
    </group>
  )
}

function Chigaidana({ mats }: { mats: ReturnType<typeof useCastleMaterials> }) {
  const geometry = useMemo(() => {
    const parts: BufferGeometry[] = []
    const x0 = TOKO_TO + 0.1
    const x1 = CHIGAI_TO - 0.1
    const depth = 0.5
    const y0 = 0
    // 어긋난 선반 두 장과 중간 기둥
    parts.push(
      block(x0, LZ0, x0 + 1.1, LZ0 + depth, y0 + 1.85, 0.05),
      block(x1 - 1.1, LZ0, x1, LZ0 + depth, y0 + 1.25, 0.05),
      block(x0 + 1.0, LZ0, x0 + 1.06, LZ0 + 0.1, y0 + 1.25, 0.65),
      block(x0, LZ0, x1, LZ0 + 0.3, y0 + 0.02, 0.06),
    )
    // 선반 아래 작은 장(지부쿠로)
    parts.push(block(x0 + 0.1, LZ0, x0 + 1.0, LZ0 + 0.42, y0 + 1.46, 0.36))
    return merge(parts)
  }, [])
  const cabinet = useMemo(
    () => block(TOKO_TO + 0.15, LZ0, CHIGAI_TO - 0.15, LZ0 + 0.46, 0, 0.9),
    [],
  )
  return (
    <group>
      <mesh geometry={geometry}>
        <primitive object={mats.hinoki} attach="material" />
      </mesh>
      <mesh geometry={cabinet}>
        <primitive object={mats.hinokiDark} attach="material" />
      </mesh>
      <mesh
        geometry={panel(
          CHIGAI_TO - TOKO_TO - 0.2,
          2.0,
          (TOKO_TO + CHIGAI_TO) / 2,
          1.15,
          LZ0 + 0.025,
        )}
      >
        <primitive object={mats.plaster} attach="material" />
      </mesh>
    </group>
  )
}

/** 안쪽 계단은 현관 오른쪽에서 북쪽으로 오른다. */
function Stairwell({ mats }: { mats: ReturnType<typeof useCastleMaterials> }) {
  const parts = useMemo(() => {
    const walls: BufferGeometry[] = []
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
      depth: STAIR_LX1 - STAIR_LX0,
    })
    treads.rotateY(Math.PI / 2)
    treads.translate(STAIR_LX0, 0, 0)
    const wallTop = RISE_TOTAL
    // 남쪽 끝(계단 아래)은 사람이 드나들도록 열어 둔다.
    walls.push(
      block(HALL_X1, LZ0, STAIR_LX0, ENTRY_LZ, 0, wallTop),
      block(STAIR_LX1, LZ0, LX1, STAIR_LZ1, 0, wallTop),
      block(STAIR_LX0, LZ0, STAIR_LX1, STAIR_LZ0, 0, wallTop),
    )
    return { treads, walls: merge(walls) }
  }, [])
  return (
    <group>
      <mesh geometry={parts.treads}>
        <primitive object={mats.hinokiDark} attach="material" />
      </mesh>
      <mesh geometry={parts.walls}>
        <primitive object={mats.plaster} attach="material" />
      </mesh>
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
    ])
  }, [])

  const west = useMemo(() => fitSegments(LZ1 - LZ0, [{ kind: 'shoji' }]), [])
  const north: Segment[] = useMemo(
    () => [
      ...fitSegments(TOKO_FROM - LX0, [{ kind: 'shoji' }], NORTH_SHOJI_BAY),
      { w: TOKO_TO - TOKO_FROM, kind: 'plaster' },
      { w: CHIGAI_TO - TOKO_TO, kind: 'plaster' },
      ...fitSegments(LX1 - CHIGAI_TO, [{ kind: 'shoji' }], NORTH_SHOJI_BAY),
    ],
    [],
  )
  const east = useMemo(
    () => fitSegments(LZ1 - LZ0, [{ kind: 'shoji' }], 1.7),
    [],
  )
  const stairWest = useMemo(
    () => [{ w: ENTRY_LZ - LZ0, kind: 'plaster' }] satisfies Segment[],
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

      {/* 북벽(도코노마 벽): 쓰케쇼인, 도코노마, 치가이다나, 후스마 */}
      <group position={[LX0, 0, LZ0]}>
        <PlainWallRun segments={north} height={CEILING_EDGE_Y} mats={mats} />
      </group>
      <Tokonoma mats={mats} />
      <Chigaidana mats={mats} />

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

      {/* 계단통의 서쪽 면(방에서 보이는 벽) */}
      <group position={[HALL_X1, 0, LZ0]} rotation-y={-Math.PI / 2}>
        <PlainWallRun
          segments={stairWest}
          height={CEILING_EDGE_Y}
          mats={mats}
        />
      </group>
      <Stairwell mats={mats} />
    </group>
  )
}

export function CastleInteriorLights() {
  const lights = useRef<(PointLight | null)[]>([])
  useFrame(() => {
    const on = castleView.mode === 1 ? 1 : 0
    lights.current.forEach((light, index) => {
      if (light)
        light.intensity +=
          (on * LIGHT_INTENSITY[index] - light.intensity) * 0.12
    })
  })
  return (
    <group position={[CASTLE_TOWER[0], CASTLE_FLOOR_Y, CASTLE_TOWER[1]]}>
      {/* 따뜻한 실내 조명(안에 있을 때만 켠다) */}
      {[
        [-4, 4.2, -5.5, '#ffcf8a', 24],
        [-4, 4.2, 4.5, '#ffd9a0', 22],
        [(HALL_X1 + LX1) / 2, 4.2, 0, '#ffd9a0', 18],
      ].map(([x, y, z, color, distance], index) => (
        <pointLight
          key={index}
          ref={(light) => {
            lights.current[index] = light
          }}
          position={[x as number, y as number, z as number]}
          color={color as string}
          intensity={0}
          distance={distance as number}
          decay={1.6}
        />
      ))}
    </group>
  )
}
