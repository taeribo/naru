import { useMemo } from 'react'
import { BoxGeometry, PlaneGeometry, Vector2 } from 'three'
import type { BufferGeometry } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { projectSurfaceUvs, useSurface } from './surfaces'
import { ONSEN_HEIGHT, ONSEN_STAIRS, ONSEN_TERRACE, ZONES } from './terrain'

const [X0, X1, Z0, Z1] = ONSEN_TERRACE
const TILE = 3.4
/** 석재 난간: 낮은 벽과 돌 기둥. 광장 쪽(서쪽) 계단 구간만 열려 있다. */
const RAIL_HEIGHT = 0.95
const RAIL_THICKNESS = 0.42
const POST_SPACING = 4
const INSET = 0.34

/** 축 정렬 상자. (x0, z0)~(x1, z1)을 채우고 y0 위로 height만큼 올린다. */
function block(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y0: number,
  height: number,
) {
  const box = new BoxGeometry(
    Math.max(Math.abs(x1 - x0), 0.01),
    height,
    Math.max(Math.abs(z1 - z0), 0.01),
  )
  box.translate((x0 + x1) / 2, y0 + height / 2, (z0 + z1) / 2)
  return box
}

/** 한 변을 따라 난간 벽과 기둥을 만든다. horizontal이면 x 방향 변이다. */
function railRun(
  from: number,
  to: number,
  fixed: number,
  horizontal: boolean,
  wall: BufferGeometry[],
  post: BufferGeometry[],
  snow: BufferGeometry[],
) {
  const at = (a: number, b: number, y: number, height: number, grow = 0) => {
    const half = RAIL_THICKNESS / 2 + grow
    return horizontal
      ? block(a, fixed - half, b, fixed + half, y, height)
      : block(fixed - half, a, fixed + half, b, y, height)
  }
  wall.push(at(from, to, ONSEN_HEIGHT, RAIL_HEIGHT))
  // 난간 윗면에 얹힌 눈.
  snow.push(at(from + 0.1, to - 0.1, ONSEN_HEIGHT + RAIL_HEIGHT, 0.08, 0.04))
  const count = Math.max(1, Math.round((to - from) / POST_SPACING))
  for (let index = 0; index <= count; index += 1) {
    const along = from + ((to - from) * index) / count
    const size = 0.34
    post.push(
      horizontal
        ? block(
            along - size,
            fixed - size,
            along + size,
            fixed + size,
            ONSEN_HEIGHT,
            RAIL_HEIGHT + 0.3,
          )
        : block(
            fixed - size,
            along - size,
            fixed + size,
            along + size,
            ONSEN_HEIGHT,
            RAIL_HEIGHT + 0.3,
          ),
    )
    snow.push(
      horizontal
        ? block(
            along - size - 0.04,
            fixed - size - 0.04,
            along + size + 0.04,
            fixed + size + 0.04,
            ONSEN_HEIGHT + RAIL_HEIGHT + 0.3,
            0.09,
          )
        : block(
            fixed - size - 0.04,
            along - size - 0.04,
            fixed + size + 0.04,
            along + size + 0.04,
            ONSEN_HEIGHT + RAIL_HEIGHT + 0.3,
            0.09,
          ),
    )
  }
}

/**
 * 온천 테라스: 돌 축대 위의 판석 바닥, 둘레의 석재 난간, 광장 쪽 돌계단.
 * 난간은 광장 쪽 계단 폭만 열어 두어 사방이 닫히지 않게 한다.
 */
export function OnsenCompound() {
  const stone = useSurface('stone')
  const relief = useMemo(() => new Vector2(0.46, 0.46), [])
  const parts = useMemo(() => {
    const wall: BufferGeometry[] = []
    const post: BufferGeometry[] = []
    const snow: BufferGeometry[] = []
    const { z0, z1 } = ONSEN_STAIRS
    railRun(Z0 + INSET, z0 - 0.4, X0 + INSET, false, wall, post, snow)
    railRun(z1 + 0.4, Z1 - INSET, X0 + INSET, false, wall, post, snow)
    railRun(X0 + INSET, X1 - INSET, Z0 + INSET, true, wall, post, snow)
    railRun(X0 + INSET, X1 - INSET, Z1 - INSET, true, wall, post, snow)
    railRun(Z0 + INSET, Z1 - INSET, X1 - INSET, false, wall, post, snow)

    const { x0, x1, steps } = ONSEN_STAIRS
    const treads = Array.from({ length: steps }, (_, index) => {
      const left = x0 + ((x1 - x0) * index) / steps
      return block(left, z0, x1, z1, 0, (ONSEN_HEIGHT * (index + 1)) / steps)
    })
    // 계단 양옆을 막는 낮은 날개벽(계단 윗면 높이를 따라 올라간다).
    const cheeks = Array.from({ length: steps }, (_, index) => {
      const left = x0 + ((x1 - x0) * index) / steps
      const top = (ONSEN_HEIGHT * (index + 1)) / steps
      return [
        block(left, z0 - 0.4, x1, z0, 0, top + 0.5),
        block(left, z1, x1, z1 + 0.4, 0, top + 0.5),
      ]
    }).flat()

    return {
      wall: projectSurfaceUvs(mergeGeometries([...wall, ...post, ...cheeks])),
      terrace: projectSurfaceUvs(
        block(X0, Z0, X1, Z1, 0, ONSEN_HEIGHT - 0.02),
      ),
      treads: projectSurfaceUvs(mergeGeometries(treads)),
      snow: mergeGeometries(snow),
    }
  }, [])
  // 테라스 윗면 판석과 계단 위에서 탕 앞까지 이어지는 밝은 길.
  const paving = useMemo(
    () =>
      (
        [
          [X0, X1, Z0, Z1, '#a39b93'],
          [
            ONSEN_STAIRS.x1,
            ZONES.rest[0] - 8.4,
            ZONES.rest[1] - 3,
            ZONES.rest[1] + 3,
            '#c0b8ad',
          ],
        ] as const
      ).map(([x0, x1, z0, z1, color]) => {
        const width = x1 - x0
        const depth = z1 - z0
        const geometry = new PlaneGeometry(width, depth)
        const uv = geometry.attributes.uv
        for (let index = 0; index < uv.count; index++) {
          uv.setXY(
            index,
            (x0 + uv.getX(index) * width) / TILE,
            (-z1 + uv.getY(index) * depth) / TILE,
          )
        }
        return { geometry, color, x: (x0 + x1) / 2, z: (z0 + z1) / 2 }
      }),
    [],
  )
  return (
    <>
      <mesh geometry={parts.terrace} receiveShadow>
        <meshStandardMaterial {...stone} color="#8c8790" roughness={1} />
      </mesh>
      <mesh geometry={parts.treads} receiveShadow>
        <meshStandardMaterial {...stone} color="#a9a199" roughness={0.95} />
      </mesh>
      <mesh geometry={parts.wall} castShadow receiveShadow>
        <meshStandardMaterial {...stone} color="#9a949c" roughness={1} />
      </mesh>
      <mesh geometry={parts.snow}>
        <meshStandardMaterial color="#eef2f8" roughness={1} />
      </mesh>
      {paving.map(({ geometry, color, x, z }, index) => (
        <mesh
          key={index}
          receiveShadow
          geometry={geometry}
          rotation-x={-Math.PI / 2}
          position={[x, ONSEN_HEIGHT + 0.01 + index * 0.008, z]}
        >
          <meshStandardMaterial
            {...stone}
            normalScale={relief}
            roughness={0.89}
            color={color}
          />
        </mesh>
      ))}
    </>
  )
}
