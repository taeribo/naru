import { useMemo } from 'react'
import { DoubleSide, PlaneGeometry, Vector2 } from 'three'
import type { BufferGeometry } from 'three'
import { block, gableRoof, merge } from './castleBlocks'
import {
  APRON,
  BASE_TOP,
  CASTLE_FLOOR_Y,
  GATE,
  OUTER_STAIRS,
} from './castleLayout'
import { Architecture } from './EntranceArchitecture'
import { projectSurfaceUvs, useSurface } from './surfaces'

const STONE = '#8c8790'
const TILE = 3.4
/** 기단 윗면(월드). Castle.tsx의 돌담 치수에서 나온 값. */
const { x0: TOP_X0, x1: TOP_X1, z0: TOP_Z0, z1: TOP_Z1 } = BASE_TOP

/** 기단 둘레 석재 난간: 낮은 벽과 기둥. 계단 폭(8m)만 열려 있다. */
function parapet() {
  const wall: BufferGeometry[] = []
  const post: BufferGeometry[] = []
  const snow: BufferGeometry[] = []
  const thick = 0.4
  const high = 0.95
  const inset = 0.2
  const run = (a: number, b: number, fixed: number, horizontal: boolean) => {
    const half = thick / 2
    const at = (from: number, to: number, y: number, h: number, grow = 0) =>
      horizontal
        ? block(from, fixed - half - grow, to, fixed + half + grow, y, h)
        : block(fixed - half - grow, from, fixed + half + grow, to, y, h)
    wall.push(at(a, b, CASTLE_FLOOR_Y, high))
    snow.push(at(a + 0.1, b - 0.1, CASTLE_FLOOR_Y + high, 0.07, 0.04))
    const count = Math.max(1, Math.round((b - a) / 4))
    for (let index = 0; index <= count; index += 1) {
      const along = a + ((b - a) * index) / count
      const s = 0.3
      post.push(
        horizontal
          ? block(
              along - s,
              fixed - s,
              along + s,
              fixed + s,
              CASTLE_FLOOR_Y,
              high + 0.25,
            )
          : block(
              fixed - s,
              along - s,
              fixed + s,
              along + s,
              CASTLE_FLOOR_Y,
              high + 0.25,
            ),
      )
    }
  }
  const [sx0, sx1] = OUTER_STAIRS.rect
  const [ax0, ax1, , az1] = APRON
  // 기단 윗면 앞쪽 가장자리는 앞마당 단 양옆만 난간이 서고, 단 둘레는 앞면과 옆면에 선다.
  const frontZ = TOP_Z1 - inset - thick / 2
  run(TOP_X0 + inset, ax0, frontZ, true)
  run(ax1, TOP_X1 - inset, frontZ, true)
  const apronFrontZ = az1 - inset - thick / 2
  run(ax0 + inset, sx0 - 0.3, apronFrontZ, true)
  run(sx1 + 0.3, ax1 - inset, apronFrontZ, true)
  run(TOP_Z1, az1 - inset, ax0 + inset + thick / 2, false)
  run(TOP_Z1, az1 - inset, ax1 - inset - thick / 2, false)
  run(TOP_X0 + inset, TOP_X1 - inset, TOP_Z0 + inset + thick / 2, true)
  run(TOP_Z0 + inset, TOP_Z1 - inset, TOP_X0 + inset + thick / 2, false)
  run(TOP_Z0 + inset, TOP_Z1 - inset, TOP_X1 - inset - thick / 2, false)
  return {
    wall: projectSurfaceUvs(merge([...wall, ...post])),
    snow: merge(snow),
  }
}

/** 참배길 돌계단 25단과 양옆 날개벽. */
function stairs() {
  const [x0, x1, top, bottom] = OUTER_STAIRS.rect
  const run = (bottom - top) / OUTER_STAIRS.steps
  const treads: BufferGeometry[] = []
  const cheeks: BufferGeometry[] = []
  for (let index = 0; index < OUTER_STAIRS.steps; index += 1) {
    const zNear = bottom - index * run
    const zFar = bottom - (index + 1) * run
    const h = OUTER_STAIRS.rise * (index + 1)
    treads.push(block(x0, zFar, x1, zNear, 0, h))
    cheeks.push(block(x0 - 0.7, zFar, x0, zNear, 0, h + 0.55))
    cheeks.push(block(x1, zFar, x1 + 0.7, zNear, 0, h + 0.55))
  }
  // 기단 앞면에서 내민 앞마당 단: 바닥에서 기단 윗면 높이까지 통으로 쌓은 석단.
  const apron = block(APRON[0], APRON[2], APRON[1], APRON[3], 0, CASTLE_FLOOR_Y)
  return {
    treads: projectSurfaceUvs(merge(treads)),
    cheeks: projectSurfaceUvs(merge([...cheeks, apron])),
  }
}

/** 약수문: 네 기둥, 두 겹의 가로 보, 박공 기와지붕. 가운데가 열려 참배길이 그대로 지난다. */
function Gate() {
  const roofSurface = useSurface('roof')
  const parts = useMemo(() => {
    const posts: BufferGeometry[] = []
    const beams: BufferGeometry[] = []
    const y0 = CASTLE_FLOOR_Y
    const xs = [GATE.x - GATE.halfWidth, GATE.x + GATE.halfWidth]
    const zs = [GATE.z0, GATE.z1]
    xs.forEach((x) =>
      zs.forEach((z) => {
        posts.push(block(x - 0.25, z - 0.25, x + 0.25, z + 0.25, y0, 4.2))
        // 주춧돌
        beams.push(block(x - 0.4, z - 0.4, x + 0.4, z + 0.4, y0, 0.3))
      }),
    )
    // 앞뒤 기둥을 잇는 가로 보 두 겹(위가 굵다)
    zs.forEach((z) => {
      beams.push(
        block(xs[0] - 0.4, z - 0.18, xs[1] + 0.4, z + 0.18, y0 + 3.55, 0.3),
        block(xs[0] - 0.55, z - 0.22, xs[1] + 0.55, z + 0.22, y0 + 4.0, 0.34),
      )
    })
    // 기둥머리를 앞뒤로 잇는 보
    xs.forEach((x) =>
      beams.push(
        block(x - 0.2, zs[0] - 0.2, x + 0.2, zs[1] + 0.2, y0 + 3.7, 0.25),
      ),
    )
    return { posts: merge(posts), beams: merge(beams) }
  }, [])
  const roof = useMemo(
    () =>
      gableRoof(GATE.halfWidth * 2 + 2.4, (GATE.z1 - GATE.z0) / 2 + 1.5, 1.7),
    [],
  )
  const cz = (GATE.z0 + GATE.z1) / 2
  return (
    <group>
      <mesh geometry={parts.posts} castShadow>
        <meshStandardMaterial
          color="#8a4a30"
          roughness={1}
          envMapIntensity={0.2}
        />
      </mesh>
      <mesh geometry={parts.beams} castShadow>
        <meshStandardMaterial
          color="#5c3a28"
          roughness={1}
          envMapIntensity={0.2}
        />
      </mesh>
      <mesh
        geometry={roof}
        position={[GATE.x, CASTLE_FLOOR_Y + 4.35, cz]}
        castShadow
      >
        <meshStandardMaterial
          {...roofSurface}
          color="#6a6d78"
          roughness={0.7}
          side={DoubleSide}
        />
      </mesh>
      {/* 지붕 위의 눈 */}
      <mesh
        geometry={roof}
        position={[GATE.x, CASTLE_FLOOR_Y + 4.46, cz]}
        scale={[1, 0.97, 0.94]}
      >
        <meshStandardMaterial color="#f1f4f9" roughness={1} />
      </mesh>
    </group>
  )
}

function pavingPlane(width: number, depth: number) {
  const geometry = new PlaneGeometry(width, depth)
  const uv = geometry.attributes.uv
  for (let index = 0; index < uv.count; index += 1) {
    uv.setXY(
      index,
      (uv.getX(index) * width) / TILE,
      (uv.getY(index) * depth) / TILE,
    )
  }
  return geometry
}

/** 기단 위 앞마당: 판석 바닥, 둘레 난간, 약수문, 문 앞 석등, 참배길 계단. */
export function CastleApproach() {
  const stone = useSurface('stone')
  const relief = useMemo(() => new Vector2(0.46, 0.46), [])
  const steps = useMemo(stairs, [])
  const rail = useMemo(parapet, [])
  const paving = useMemo(
    () => pavingPlane(TOP_X1 - TOP_X0, TOP_Z1 - TOP_Z0),
    [],
  )
  const apronPaving = useMemo(
    () => pavingPlane(APRON[1] - APRON[0], APRON[3] - APRON[2]),
    [],
  )
  return (
    <group>
      <mesh geometry={steps.treads} receiveShadow>
        <meshStandardMaterial {...stone} color="#a9a199" roughness={0.95} />
      </mesh>
      <mesh geometry={steps.cheeks} castShadow receiveShadow>
        <meshStandardMaterial {...stone} color={STONE} roughness={1} />
      </mesh>
      <mesh
        geometry={paving}
        rotation-x={-Math.PI / 2}
        position={[
          (TOP_X0 + TOP_X1) / 2,
          CASTLE_FLOOR_Y + 0.012,
          (TOP_Z0 + TOP_Z1) / 2,
        ]}
        receiveShadow
      >
        <meshStandardMaterial
          {...stone}
          normalScale={relief}
          roughness={0.9}
          color="#a39b93"
        />
      </mesh>
      <mesh
        geometry={apronPaving}
        rotation-x={-Math.PI / 2}
        position={[
          (APRON[0] + APRON[1]) / 2,
          CASTLE_FLOOR_Y + 0.012,
          (APRON[2] + APRON[3]) / 2,
        ]}
        receiveShadow
      >
        <meshStandardMaterial
          {...stone}
          normalScale={relief}
          roughness={0.9}
          color="#a39b93"
        />
      </mesh>
      <mesh geometry={rail.wall} castShadow receiveShadow>
        <meshStandardMaterial {...stone} color="#9a949c" roughness={1} />
      </mesh>
      <mesh geometry={rail.snow}>
        <meshStandardMaterial color="#eef2f8" roughness={1} />
      </mesh>
      <Gate />
      {[-1, 1].map((side) => (
        <Architecture
          key={side}
          model="stone-lantern"
          position={[
            GATE.x + side * 6.6,
            CASTLE_FLOOR_Y,
            (GATE.z0 + GATE.z1) / 2 - 1.6,
          ]}
          scale={0.9}
          yaw={side > 0 ? Math.PI : 0}
        />
      ))}
    </group>
  )
}
