import { useMemo, useRef } from 'react'
import { DoubleSide, MeshStandardMaterial, PlaneGeometry } from 'three'
import type { BufferGeometry, PointLight } from 'three'
import { useFrame } from '@react-three/fiber'
import { block, merge } from './castleBlocks'
import {
  BALCONY_X,
  CASTLE_TIER_BOXES,
  CASTLE_TOWER,
  CASTLE_UPPER_Y,
  DECK_OUT,
  INNER_2F,
  INNER_STAIR,
} from './castleLayout'
import type { Segment } from './castleWalls'
import { WallRun, fitSegments, useCastleMaterials } from './castleWalls'
import { castleView } from './castleView'

const tier = CASTLE_TIER_BOXES[1]
const LX0 = INNER_2F.x0 - CASTLE_TOWER[0]
const LX1 = INNER_2F.x1 - CASTLE_TOWER[0]
const LZ0 = INNER_2F.z0 - CASTLE_TOWER[1]
const LZ1 = INNER_2F.z1 - CASTLE_TOWER[1]
const HEIGHT = tier.y1 - tier.y0 - 0.04
const FLOOR_SURFACE_Y = 0.02
/** 계단통 벽과 같은 면에 놓이지 않도록 2층 마감 턱만 1cm 내민다. */
const STAIR_SLAB_LIP = 0.01
/** 계단이 2층 바닥을 뚫는 자리(안쪽 계단 평면 기준). */
const HOLE = {
  x0: INNER_STAIR[0] - CASTLE_TOWER[0],
  x1: INNER_STAIR[1] - CASTLE_TOWER[0],
  z0: INNER_STAIR[2] - CASTLE_TOWER[1],
  z1: INNER_STAIR[3] - CASTLE_TOWER[1],
}
/** 낮은 탁자와 2층 점광 두 개의 위치. */
const LAMPS: [number, number][] = [
  [-6, 0],
  [2, 0],
]

function floorPlane(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y: number,
  tatami: boolean,
) {
  const width = x1 - x0
  const depth = z1 - z0
  const plane = new PlaneGeometry(width, depth)
  plane.rotateX(-Math.PI / 2)
  if (tatami) {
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

/** 성 2층 전망층과 남·동쪽의 붉은 난간 회랑. */
export function CastleUpper() {
  const base = useCastleMaterials()
  // 바깥에서도 보이는 쇼지·소벽은 양면으로 그린다.
  const mats = useMemo(
    () => ({
      ...base,
      shoji: Object.assign(base.shoji.clone(), {
        side: DoubleSide,
      }) as MeshStandardMaterial,
      plaster: Object.assign(base.plaster.clone(), {
        side: DoubleSide,
      }) as MeshStandardMaterial,
      goldDark: Object.assign(base.goldDark.clone(), {
        side: DoubleSide,
      }) as MeshStandardMaterial,
      hinoki: Object.assign(base.hinoki.clone(), {
        side: DoubleSide,
      }) as MeshStandardMaterial,
    }),
    [base],
  )
  const rail = useMemo(
    () =>
      new MeshStandardMaterial({
        color: '#b3281f',
        emissive: '#4a0f08',
        roughness: 0.6,
      }),
    [],
  )

  const floor = useMemo(() => {
    const openingLeft = HOLE.x0 + STAIR_SLAB_LIP
    const openingRight = HOLE.x1 - STAIR_SLAB_LIP
    const slab: BufferGeometry[] = [
      block(LX0 - 0.3, LZ0 - 0.3, LX1 + 0.3, HOLE.z0, -0.3, 0.3),
      block(LX0 - 0.3, HOLE.z0, openingLeft, HOLE.z1, -0.3, 0.3),
      block(openingRight, HOLE.z0, LX1 + 0.3, HOLE.z1, -0.3, 0.3),
      block(LX0 - 0.3, HOLE.z1, LX1 + 0.3, LZ1 + 0.3, -0.3, 0.3),
    ]
    // 계단 위 끝의 북쪽 띠는 다다미, 남쪽은 난간 너머의 마루
    const tatami: BufferGeometry[] = [
      floorPlane(LX0, LZ0, HOLE.x0, LZ1, FLOOR_SURFACE_Y, true),
      floorPlane(HOLE.x0, LZ0, LX1, HOLE.z0, FLOOR_SURFACE_Y, true),
    ]
    const board: BufferGeometry[] = [
      floorPlane(HOLE.x0, HOLE.z1, LX1, LZ1, FLOOR_SURFACE_Y, false),
      floorPlane(HOLE.x1, HOLE.z0, LX1, HOLE.z1, FLOOR_SURFACE_Y, false),
    ]
    // 남·동쪽 회랑 바닥과 받침 보
    const deck: BufferGeometry[] = [
      block(-BALCONY_X, LZ1, BALCONY_X, LZ1 + DECK_OUT, -0.25, 0.25),
      block(LX1, LZ0, BALCONY_X, LZ1, -0.25, 0.25),
    ]
    const deckTop = [
      floorPlane(
        -BALCONY_X,
        LZ1,
        BALCONY_X,
        LZ1 + DECK_OUT,
        FLOOR_SURFACE_Y,
        false,
      ),
      floorPlane(LX1, LZ0, BALCONY_X, LZ1, FLOOR_SURFACE_Y, false),
    ]
    const corbels: BufferGeometry[] = []
    for (let x = -BALCONY_X + 0.6; x < BALCONY_X; x += 1.4) {
      corbels.push(
        block(x - 0.09, LZ1, x + 0.09, LZ1 + DECK_OUT - 0.1, -0.85, 0.6),
      )
    }
    for (let z = LZ0 + 0.6; z < LZ1; z += 1.4) {
      corbels.push(block(LX1, z - 0.09, BALCONY_X - 0.1, z + 0.09, -0.85, 0.6))
    }
    return {
      slab: merge(slab),
      tatami: merge(tatami),
      board: merge(board),
      deck: merge(deck),
      deckTop: merge(deckTop),
      corbels: merge(corbels),
    }
  }, [])

  const rails = useMemo(() => {
    const posts: BufferGeometry[] = []
    const bars: BufferGeometry[] = []
    const run = (from: [number, number], to: [number, number]) => {
      const length = Math.hypot(to[0] - from[0], to[1] - from[1])
      const count = Math.max(1, Math.round(length / 1.2))
      const horizontal = Math.abs(to[1] - from[1]) < 1e-6
      for (let index = 0; index <= count; index += 1) {
        const t = index / count
        const x = from[0] + (to[0] - from[0]) * t
        const z = from[1] + (to[1] - from[1]) * t
        posts.push(block(x - 0.07, z - 0.07, x + 0.07, z + 0.07, 0, 1.05))
      }
      const lo = Math.min(from[horizontal ? 0 : 1], to[horizontal ? 0 : 1])
      const hi = Math.max(from[horizontal ? 0 : 1], to[horizontal ? 0 : 1])
      const fixed = horizontal ? from[1] : from[0]
      ;[0.45, 0.92].forEach((y) => {
        bars.push(
          horizontal
            ? block(lo, fixed - 0.04, hi, fixed + 0.04, y, 0.08)
            : block(fixed - 0.04, lo, fixed + 0.04, hi, y, 0.08),
        )
      })
    }
    const south = LZ1 + DECK_OUT - 0.08
    const east = BALCONY_X - 0.08
    run([-BALCONY_X + 0.08, south], [east, south])
    run([east, south], [east, LZ0])
    // 착지 공간 양옆은 열고 계단 개구부 둘레에는 난간을 둔다.
    const stairRailStart = HOLE.z0 + 0.6
    run([HOLE.x0, stairRailStart], [HOLE.x0, HOLE.z1])
    run([HOLE.x1, stairRailStart], [HOLE.x1, HOLE.z1])
    run([HOLE.x0, HOLE.z1], [HOLE.x1, HOLE.z1])
    return { posts: merge(posts), bars: merge(bars) }
  }, [])

  const ceiling = useMemo(() => {
    const plane = new PlaneGeometry(LX1 - LX0, LZ1 - LZ0)
    plane.rotateX(Math.PI / 2)
    const uv = plane.attributes.uv
    for (let index = 0; index < uv.count; index += 1) {
      uv.setXY(
        index,
        (uv.getX(index) * (LX1 - LX0)) / 0.6,
        (uv.getY(index) * (LZ1 - LZ0)) / 0.6,
      )
    }
    plane.translate((LX0 + LX1) / 2, HEIGHT, (LZ0 + LZ1) / 2)
    return plane
  }, [])

  const north: Segment[] = useMemo(
    () =>
      fitSegments(LX1 - LX0, [
        { kind: 'art', art: 'plum' },
        { kind: 'art', art: 'sakura' },
        { kind: 'art', art: 'pine' },
        { kind: 'art', art: 'gold' },
      ]),
    [],
  )
  const west: Segment[] = useMemo(
    () =>
      fitSegments(LZ1 - LZ0, [
        { kind: 'art', art: 'sakura' },
        { kind: 'art', art: 'pine' },
        { kind: 'art', art: 'bamboo' },
      ]),
    [],
  )
  return (
    <group position={[CASTLE_TOWER[0], CASTLE_UPPER_Y, CASTLE_TOWER[1]]}>
      <mesh geometry={floor.slab}>
        <primitive object={mats.hinokiDark} attach="material" />
      </mesh>
      <mesh geometry={floor.tatami}>
        <primitive object={mats.tatami} attach="material" />
      </mesh>
      <mesh geometry={floor.board}>
        <primitive object={mats.board} attach="material" />
      </mesh>
      <mesh geometry={floor.deck}>
        <primitive object={mats.hinokiDark} attach="material" />
      </mesh>
      <mesh geometry={floor.deckTop}>
        <primitive object={mats.board} attach="material" />
      </mesh>
      <mesh geometry={floor.corbels}>
        <primitive object={mats.hinokiDark} attach="material" />
      </mesh>
      <mesh geometry={rails.posts}>
        <primitive object={rail} attach="material" />
      </mesh>
      <mesh geometry={rails.bars}>
        <primitive object={rail} attach="material" />
      </mesh>
      <mesh geometry={ceiling}>
        <primitive object={mats.coffer} attach="material" />
      </mesh>

      <group position={[LX0, 0, LZ0]}>
        <WallRun segments={north} height={HEIGHT} mats={mats} />
      </group>
      <group position={[LX0, 0, LZ1]} rotation-y={Math.PI / 2}>
        <WallRun segments={west} height={HEIGHT} mats={mats} />
      </group>
      {/* 낮은 탁자와 방석 */}
      <group position={[-2.2, 0, 0.6]}>
        <mesh position-y={0.2}>
          <boxGeometry args={[1.5, 0.08, 0.8]} />
          <primitive object={mats.lacquer} attach="material" />
        </mesh>
        {[-0.62, 0.62].flatMap((x) =>
          [-0.3, 0.3].map((z) => (
            <mesh key={`${x}${z}`} position={[x, 0.1, z]}>
              <boxGeometry args={[0.08, 0.2, 0.08]} />
              <primitive object={mats.lacquer} attach="material" />
            </mesh>
          )),
        )}
        {[-0.9, 0.9].map((x) => (
          <mesh key={x} position={[x, 0.05, 0.05]}>
            <boxGeometry args={[0.55, 0.08, 0.55]} />
            <meshStandardMaterial color="#8a2f2a" roughness={0.9} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

export function CastleUpperLights() {
  const lamps = useRef<(PointLight | null)[]>([])
  useFrame(() => {
    const target = castleView.mode === 2 || castleView.onStair ? 14 : 0
    lamps.current.forEach((light) => {
      if (light) light.intensity += (target - light.intensity) * 0.12
    })
  })
  return (
    <group position={[CASTLE_TOWER[0], CASTLE_UPPER_Y, CASTLE_TOWER[1]]}>
      {LAMPS.map(([x, z], index) => (
        <pointLight
          key={index}
          ref={(light) => {
            lamps.current[index] = light
          }}
          position={[x, HEIGHT - 1.4, z]}
          color="#ffd9a0"
          intensity={0}
          distance={16}
          decay={1.6}
        />
      ))}
    </group>
  )
}
