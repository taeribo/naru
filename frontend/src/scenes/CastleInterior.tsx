import { useMemo, useRef } from 'react'
import { DoubleSide, PlaneGeometry } from 'three'
import type { BufferGeometry, PointLight } from 'three'
import { useFrame } from '@react-three/fiber'
import { block, merge, panel } from './castleBlocks'
import {
  CASTLE_FLOOR_Y,
  CASTLE_TIER_BOXES,
  CASTLE_TOWER,
  CASTLE_UPPER_Y,
  DAIS_RISE,
  DOOR_WIDTH,
  HALL_X1 as HALL_WORLD_X1,
  INNER_1F,
  INNER_STAIR,
  INNER_STAIR_STEPS,
  ROOM_Z,
  STAIR_CAP_Z,
  STAIR_ENTRY_Z,
  STAIR_WALL,
} from './castleLayout'
import type { Segment } from './castleWalls'
import { WallRun, fitSegments, useCastleMaterials } from './castleWalls'
import { castleView } from './castleView'

/** 천수각 중심을 원점으로 한 로컬 좌표. y는 1층 바닥(기단 윗면)이 0이다. */
const LX0 = INNER_1F.x0 - CASTLE_TOWER[0]
const LX1 = INNER_1F.x1 - CASTLE_TOWER[0]
const LZ0 = INNER_1F.z0 - CASTLE_TOWER[1]
const LZ1 = INNER_1F.z1 - CASTLE_TOWER[1]
const HEIGHT = CASTLE_TIER_BOXES[0].y1 - CASTLE_FLOOR_Y - 0.04
const DAIS_Z = ROOM_Z.dais[1] - CASTLE_TOWER[1]
const MIDDLE_Z = ROOM_Z.middle[1] - CASTLE_TOWER[1]
const STAIR_LX0 = INNER_STAIR[0] - CASTLE_TOWER[0]
const STAIR_LX1 = INNER_STAIR[1] - CASTLE_TOWER[0]
const STAIR_LZ0 = INNER_STAIR[2] - CASTLE_TOWER[1]
const STAIR_LZ1 = INNER_STAIR[3] - CASTLE_TOWER[1]
/** 계단통 서쪽 벽이 시작하는 z(이 북쪽은 입구로 열려 있다)와 위 끝벽의 남쪽 면. */
const ENTRY_LZ = STAIR_ENTRY_Z - CASTLE_TOWER[1]
const CAP_LZ = STAIR_CAP_Z - CASTLE_TOWER[1]
/** 계단통 동쪽 벽의 바깥 면. */
const STAIR_EAST = STAIR_LX1 + STAIR_WALL
/** 방(일지간·이지간·삼지간)의 동쪽 끝: 계단통 서쪽 벽의 방 쪽 면. */
const HALL_X1 = HALL_WORLD_X1 - CASTLE_TOWER[0]
const RISE_TOTAL = CASTLE_UPPER_Y - CASTLE_FLOOR_Y

const FLOOR_Y = 0.02
/** 실내 점광 세 개의 켜진 밝기. 방이 넓어 멀리까지 비춘다. */
const LIGHT_INTENSITY = [40, 34, 26]
const TOKO_FROM = -4.0
const TOKO_TO = -0.2
const CHIGAI_TO = 2.0
const RANMA_TOP = 3.4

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

/** 천장: 가장자리는 낮은 격천장, 가운데는 한 단 올린 절상 격천장. 아래에서만 보인다. */
function ceilingParts(x0: number, z0: number, x1: number, z1: number) {
  const rim = 0.9
  const low = RANMA_TOP
  const high = HEIGHT - 0.35
  const coffer = (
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
    const uv = plane.attributes.uv
    for (let index = 0; index < uv.count; index += 1) {
      uv.setXY(
        index,
        (uv.getX(index) * width) / 0.6,
        (uv.getY(index) * depth) / 0.6,
      )
    }
    plane.translate((ax0 + ax1) / 2, y, (az0 + az1) / 2)
    return plane
  }
  const rims: BufferGeometry[] = [
    coffer(x0, z0, x1, z0 + rim, low),
    coffer(x0, z1 - rim, x1, z1, low),
    coffer(x0, z0 + rim, x0 + rim, z1 - rim, low),
    coffer(x1 - rim, z0 + rim, x1, z1 - rim, low),
  ]
  const center = coffer(x0 + rim, z0 + rim, x1 - rim, z1 - rim, high)
  // 가운데 올린 부분 둘레의 옻칠 세로 면(절상)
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
  const parts = useMemo(() => {
    const frame: BufferGeometry[] = []
    const floorTop: BufferGeometry[] = []
    const sides: BufferGeometry[] = []
    const depth = 0.7
    const y0 = DAIS_RISE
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
        y0 + 2.18,
        0.2,
      ),
      block(TOKO_FROM - 0.1, LZ0, TOKO_FROM + 0.1, LZ0 + depth + 0.06, y0, 2.4),
      block(TOKO_TO - 0.1, LZ0, TOKO_TO + 0.1, LZ0 + depth + 0.06, y0, 2.4),
    )
    // 옆면 벽
    sides.push(
      block(TOKO_FROM + 0.1, LZ0, TOKO_FROM + 0.16, LZ0 + depth, y0, 2.2),
      block(TOKO_TO - 0.16, LZ0, TOKO_TO - 0.1, LZ0 + depth, y0, 2.2),
      block(TOKO_FROM, LZ0, TOKO_TO, LZ0 + depth, y0 + 2.2, 0.05),
    )
    return {
      frame: merge(frame),
      floorTop: merge(floorTop),
      sides: merge(sides),
    }
  }, [])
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
      {/* 설중매 주벽: 벽 면에 붙은 큰 그림 */}
      <mesh
        geometry={panel(
          TOKO_TO - TOKO_FROM - 0.3,
          2.1,
          (TOKO_FROM + TOKO_TO) / 2,
          DAIS_RISE + 1.15,
          LZ0 + 0.02,
        )}
      >
        <primitive object={mats.arts.plum} attach="material" />
      </mesh>
      {/* 꽃병과 매화 가지 */}
      <group position={[-2.1, DAIS_RISE + 0.12, LZ0 + 0.4]}>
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
    const y0 = DAIS_RISE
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
    () =>
      block(TOKO_TO + 0.15, LZ0, CHIGAI_TO - 0.15, LZ0 + 0.46, DAIS_RISE, 0.9),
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
          0.8,
          0.7,
          (TOKO_TO + CHIGAI_TO) / 2,
          DAIS_RISE + 0.45,
          LZ0 + 0.47,
        )}
      >
        <primitive object={mats.arts.gold} attach="material" />
      </mesh>
      <mesh
        geometry={panel(
          CHIGAI_TO - TOKO_TO - 0.2,
          2.0,
          (TOKO_TO + CHIGAI_TO) / 2,
          DAIS_RISE + 1.15,
          LZ0 + 0.025,
        )}
      >
        <primitive object={mats.plaster} attach="material" />
      </mesh>
    </group>
  )
}

/** 안쪽 계단: 30단과 양옆 벽. 아래(입구)는 북쪽, 위는 남쪽이다. */
function Stairwell({ mats }: { mats: ReturnType<typeof useCastleMaterials> }) {
  const parts = useMemo(() => {
    const treads: BufferGeometry[] = []
    const walls: BufferGeometry[] = []
    // 계단 높이는 terrain.ts의 stairHeight와 같은 직선(아래 착지 중심 → 위 착지 중심)을 따른다.
    const fromZ = STAIR_LZ0 + 0.3
    const toZ = STAIR_LZ1 - 0.3
    const run = (toZ - fromZ) / INNER_STAIR_STEPS
    for (let index = 0; index < INNER_STAIR_STEPS; index += 1) {
      const zNear = fromZ + index * run
      const zFar = fromZ + (index + 1) * run
      const top = (RISE_TOTAL * (index + 0.5)) / INNER_STAIR_STEPS + 0.07
      treads.push(block(STAIR_LX0, zNear, STAIR_LX1, zFar, 0, top))
    }
    const wallTop = RISE_TOTAL
    // 북쪽 끝(계단 아래)은 사람이 드나들도록 열어 둔다.
    walls.push(
      block(STAIR_LX0 - 0.6, ENTRY_LZ, STAIR_LX0, CAP_LZ, 0, wallTop),
      block(STAIR_LX1, ENTRY_LZ, STAIR_EAST, CAP_LZ, 0, wallTop),
      block(STAIR_LX0 - 0.6, STAIR_LZ1, STAIR_EAST, CAP_LZ, 0, wallTop),
    )
    return { treads: merge(treads), walls: merge(walls) }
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

/** 성 1층: 3실 연결 대청(일지간 상단, 이지간, 삼지간), 장벽화, 도코노마, 계단통. */
export function CastleInterior() {
  const mats = useCastleMaterials()
  const lights = useRef<(PointLight | null)[]>([])

  const geometry = useMemo(() => {
    const dais: BufferGeometry[] = []
    const tatami: BufferGeometry[] = []
    const board: BufferGeometry[] = []
    const lacquerTrim: BufferGeometry[] = []
    // 일지간 상단(한 단 높은 마루 위 다다미)
    dais.push(block(LX0, LZ0, HALL_X1, DAIS_Z, 0, DAIS_RISE))
    tatami.push(
      floorPlane(LX0, LZ0, HALL_X1, DAIS_Z, DAIS_RISE + 0.12 + 0.002, true),
      floorPlane(LX0, DAIS_Z, HALL_X1, LZ1, FLOOR_Y, true),
    )
    // 계단통과 동쪽 복도는 마루 한 장
    board.push(floorPlane(HALL_X1, LZ0, LX1, LZ1, FLOOR_Y, false))
    lacquerTrim.push(
      block(LX0, DAIS_Z - 0.05, HALL_X1, DAIS_Z + 0.04, 0, DAIS_RISE + 0.02),
    )
    return {
      dais: merge(dais),
      tatami: merge(tatami),
      board: merge(board),
      trim: merge(lacquerTrim),
    }
  }, [])

  const ceiling = useMemo(() => ceilingParts(LX0, LZ0, HALL_X1, LZ1), [])
  const plankCeiling = useMemo(() => {
    const parts: BufferGeometry[] = []
    const plank = (x0: number, z0: number, x1: number, z1: number) => {
      const plane = new PlaneGeometry(x1 - x0, z1 - z0)
      plane.rotateX(Math.PI / 2)
      plane.translate((x0 + x1) / 2, RANMA_TOP, (z0 + z1) / 2)
      return plane
    }
    parts.push(
      plank(HALL_X1, LZ0, LX1, ENTRY_LZ),
      plank(STAIR_EAST, ENTRY_LZ, LX1, LZ1),
      plank(HALL_X1, CAP_LZ, STAIR_EAST, LZ1),
    )
    return merge(parts)
  }, [])

  useFrame(() => {
    const on = castleView.mode === 1 ? 1 : 0
    lights.current.forEach((light, index) => {
      if (light)
        light.intensity +=
          (on * LIGHT_INTENSITY[index] - light.intensity) * 0.12
    })
  })

  const dividerBeam = useMemo(() => {
    const parts: BufferGeometry[] = []
    ;[DAIS_Z, MIDDLE_Z].forEach((z) => {
      // 후스마 사이 문틀: 가로 보와 란마 띠
      parts.push(block(LX0, z - 0.1, HALL_X1, z + 0.1, 2.4, 0.16))
      parts.push(
        block(LX0, z - 0.08, HALL_X1, z + 0.08, RANMA_TOP - 0.12, 0.12),
      )
    })
    return merge(parts)
  }, [])
  const dividerRanma = useMemo(() => {
    const parts: BufferGeometry[] = []
    ;[DAIS_Z, MIDDLE_Z].forEach((z) => {
      const width = HALL_X1 - LX0
      const plane = panel(
        width,
        RANMA_TOP - 2.56,
        (LX0 + HALL_X1) / 2,
        (2.56 + RANMA_TOP) / 2,
        z,
        width / 2.56,
        1,
      )
      parts.push(plane)
    })
    return merge(parts)
  }, [])

  const westSouth: Segment[] = useMemo(
    () =>
      fitSegments(
        LZ1 - DAIS_Z,
        [
          { kind: 'art', art: 'tiger' },
          { kind: 'art', art: 'bamboo' },
          { kind: 'art', art: 'bamboo' },
        ],
        2.3,
      ),
    [],
  )
  const westNorth: Segment[] = useMemo(
    () => fitSegments(DAIS_Z - LZ0, [{ kind: 'art', art: 'sakura' }], 2.3),
    [],
  )
  const north: Segment[] = useMemo(
    () => [
      ...fitSegments(TOKO_FROM - LX0, [{ kind: 'shoji' }], 2.4),
      { w: TOKO_TO - TOKO_FROM, kind: 'plaster' },
      { w: CHIGAI_TO - TOKO_TO, kind: 'plaster' },
      ...fitSegments(
        LX1 - CHIGAI_TO,
        [
          { kind: 'art', art: 'pine' },
          { kind: 'art', art: 'gold' },
          { kind: 'art', art: 'sakura' },
        ],
        2.3,
      ),
    ],
    [],
  )
  const east: Segment[] = useMemo(
    () => fitSegments(LZ1 - LZ0, [{ kind: 'shoji' }], 1.7),
    [],
  )
  const stairWest: Segment[] = useMemo(
    () =>
      fitSegments(
        CAP_LZ - ENTRY_LZ,
        [
          { kind: 'art', art: 'pine' },
          { kind: 'art', art: 'gold' },
          { kind: 'art', art: 'sakura' },
        ],
        2.3,
      ),
    [],
  )
  // 남쪽 벽은 문(폭 DOOR_WIDTH)을 가운데 틈으로 두고 두 줄로 나눈다.
  const southLeft: Segment[] = useMemo(
    () =>
      fitSegments(
        LX1 - DOOR_WIDTH / 2,
        [
          { kind: 'art', art: 'bamboo' },
          { kind: 'art', art: 'bamboo' },
          { kind: 'art', art: 'tiger' },
        ],
        2.3,
      ),
    [],
  )
  const southEast: Segment[] = useMemo(
    () =>
      fitSegments(
        LX1 - DOOR_WIDTH / 2,
        [
          { kind: 'art', art: 'bamboo' },
          { kind: 'art', art: 'gold' },
          { kind: 'art', art: 'bamboo' },
        ],
        2.3,
      ),
    [],
  )

  return (
    <group position={[CASTLE_TOWER[0], CASTLE_FLOOR_Y, CASTLE_TOWER[1]]}>
      {/* 바닥 */}
      <mesh geometry={geometry.dais} receiveShadow>
        <primitive object={mats.hinokiDark} attach="material" />
      </mesh>
      <mesh geometry={geometry.tatami}>
        <primitive object={mats.tatami} attach="material" />
      </mesh>
      <mesh geometry={geometry.board}>
        <primitive object={mats.board} attach="material" />
      </mesh>
      <mesh geometry={geometry.trim}>
        <primitive object={mats.lacquer} attach="material" />
      </mesh>

      {/* 천장: 아래에서만 보인다 */}
      <mesh geometry={ceiling.rims}>
        <primitive object={mats.coffer} attach="material" />
      </mesh>
      <mesh geometry={ceiling.center}>
        <primitive object={mats.coffer} attach="material" />
      </mesh>
      <mesh geometry={ceiling.cove}>
        <meshStandardMaterial
          color="#7a2f1f"
          roughness={0.45}
          metalness={0.2}
          side={DoubleSide}
        />
      </mesh>
      <mesh geometry={plankCeiling}>
        <primitive object={mats.hinoki} attach="material" />
      </mesh>
      <mesh geometry={dividerBeam}>
        <primitive object={mats.hinoki} attach="material" />
      </mesh>
      <mesh geometry={dividerRanma}>
        <primitive object={mats.ranma} attach="material" />
      </mesh>

      {/* 북벽(도코노마 벽): 쓰케쇼인, 도코노마, 치가이다나, 후스마 */}
      <group position={[LX0, DAIS_RISE, LZ0]}>
        <WallRun segments={north} height={HEIGHT - DAIS_RISE} mats={mats} />
      </group>
      <Tokonoma mats={mats} />
      <Chigaidana mats={mats} />

      {/* 서벽: 삼지간·이지간은 호랑이와 대나무, 상단은 벚꽃과 새 */}
      <group position={[LX0, 0, LZ1]} rotation-y={Math.PI / 2}>
        <WallRun segments={westSouth} height={HEIGHT} mats={mats} />
      </group>
      <group position={[LX0, DAIS_RISE, DAIS_Z]} rotation-y={Math.PI / 2}>
        <WallRun segments={westNorth} height={HEIGHT - DAIS_RISE} mats={mats} />
      </group>

      {/* 남벽: 문(가운데 2.6m)을 사이에 두고 */}
      <group position={[-DOOR_WIDTH / 2, 0, LZ1]} rotation-y={Math.PI}>
        <WallRun segments={southLeft} height={HEIGHT} mats={mats} />
      </group>
      <group position={[LX1, 0, LZ1]} rotation-y={Math.PI}>
        <WallRun segments={southEast} height={HEIGHT} mats={mats} />
      </group>

      {/* 동벽: 쇼지 창 */}
      <group position={[LX1, 0, LZ0]} rotation-y={-Math.PI / 2}>
        <WallRun segments={east} height={HEIGHT} mats={mats} />
      </group>

      {/* 계단통의 서쪽 면(방에서 보이는 벽) */}
      <group
        position={[STAIR_LX0 - 0.6, 0, ENTRY_LZ]}
        rotation-y={-Math.PI / 2}
      >
        <WallRun segments={stairWest} height={HEIGHT} mats={mats} />
      </group>
      <Stairwell mats={mats} />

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
