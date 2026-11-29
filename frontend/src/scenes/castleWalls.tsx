import { useMemo } from 'react'
import { CircleGeometry, DoubleSide, MeshStandardMaterial } from 'three'
import type { BufferGeometry, Texture } from 'three'
import { block, merge, panel } from './castleBlocks'
import {
  getBambooTexture,
  getCofferTexture,
  getGoldTexture,
  getPineTexture,
  getPlumTexture,
  getRanmaTexture,
  getSakuraTexture,
  getShojiTexture,
  getTatamiTexture,
  getTigerTexture,
} from './castleArt'

export type ArtKind = 'plum' | 'pine' | 'sakura' | 'tiger' | 'bamboo' | 'gold'

export function artTexture(kind: ArtKind): Texture {
  switch (kind) {
    case 'plum':
      return getPlumTexture()
    case 'pine':
      return getPineTexture()
    case 'sakura':
      return getSakuraTexture()
    case 'tiger':
      return getTigerTexture()
    case 'bamboo':
      return getBambooTexture()
    default:
      return getGoldTexture()
  }
}

/** 실내 공통 재질. 한 번 만들어 모든 벽이 나눠 쓴다. */
export function useCastleMaterials() {
  return useMemo(() => {
    const art = (kind: ArtKind) =>
      new MeshStandardMaterial({
        map: artTexture(kind),
        emissiveMap: artTexture(kind),
        emissive: '#ffffff',
        emissiveIntensity: 0.24,
        metalness: 0.32,
        roughness: 0.55,
      })
    const arts = {
      plum: art('plum'),
      pine: art('pine'),
      sakura: art('sakura'),
      tiger: art('tiger'),
      bamboo: art('bamboo'),
      gold: art('gold'),
    }
    const ranmaTexture = getRanmaTexture()
    return {
      arts,
      hinoki: new MeshStandardMaterial({ color: '#c99f66', roughness: 0.72 }),
      hinokiDark: new MeshStandardMaterial({
        color: '#8a5d36',
        roughness: 0.6,
      }),
      lacquer: new MeshStandardMaterial({
        color: '#2c1a14',
        roughness: 0.35,
        metalness: 0.15,
      }),
      plaster: new MeshStandardMaterial({ color: '#f3efe6', roughness: 1 }),
      goldDark: new MeshStandardMaterial({
        color: '#8a6a28',
        metalness: 0.4,
        roughness: 0.5,
      }),
      discs: new MeshStandardMaterial({
        color: '#e3b94d',
        metalness: 0.7,
        roughness: 0.35,
        emissive: '#3a2608',
        emissiveIntensity: 0.4,
      }),
      ranma: new MeshStandardMaterial({
        map: ranmaTexture,
        alphaTest: 0.5,
        side: DoubleSide,
        roughness: 0.7,
      }),
      shoji: new MeshStandardMaterial({
        map: getShojiTexture(),
        emissiveMap: getShojiTexture(),
        emissive: '#ffe9b8',
        emissiveIntensity: 0.55,
        roughness: 1,
      }),
      tatami: new MeshStandardMaterial({
        map: getTatamiTexture(),
        roughness: 1,
      }),
      coffer: new MeshStandardMaterial({
        map: getCofferTexture(),
        emissiveMap: getCofferTexture(),
        emissive: '#ffffff',
        emissiveIntensity: 0.18,
        metalness: 0.35,
        roughness: 0.55,
      }),
      board: new MeshStandardMaterial({ color: '#b98a52', roughness: 0.75 }),
    }
  }, [])
}

export type Segment = {
  /** 벽을 따라 잰 너비. */
  w: number
  kind: 'art' | 'shoji' | 'plaster'
  art?: ArtKind
}

/**
 * 벽 전체 길이 total을 한 칸이 대략 unit인 칸들로 나눠, kinds를 돌아가며 채운다.
 * 벽 길이가 바뀌어도 칸 너비를 손으로 맞추지 않는다.
 */
export function fitSegments(
  total: number,
  kinds: Omit<Segment, 'w'>[],
  unit = 2.4,
): Segment[] {
  const count = Math.max(1, Math.round(total / unit))
  return Array.from({ length: count }, (_, index) => ({
    ...kinds[index % kinds.length],
    w: total / count,
  }))
}

const POST = 0.2
const NAGESHI_Y = 2.4
const RANMA_Y0 = 2.6
const RANMA_Y1 = 3.4

/**
 * 한 줄 벽의 안쪽 면. 로컬 좌표는 x가 벽을 따라, y가 위, z가 방 안쪽이다.
 * 후스마 그림 판, 기둥, 나게시, 못가리개, 란마, 소벽을 세운다.
 */
export function WallRun({
  segments,
  height,
  floor = 0,
  mats,
}: {
  segments: Segment[]
  /** 바닥에서 천장 아래까지의 높이. */
  height: number
  /** 이 벽의 바닥 높이(로컬 y). 한 단 높은 상단은 0.3이다. */
  floor?: number
  mats: ReturnType<typeof useCastleMaterials>
}) {
  const built = useMemo(() => {
    const total = segments.reduce((sum, segment) => sum + segment.w, 0)
    const frame: BufferGeometry[] = []
    const discs: BufferGeometry[] = []
    const ranmaBack: BufferGeometry[] = []
    const ranma: BufferGeometry[] = []
    const plaster: BufferGeometry[] = []
    const shoji: BufferGeometry[] = []
    const artParts = new Map<ArtKind, BufferGeometry[]>()
    const top = floor + height
    // 나게시: 벽 전체를 감는 수평재
    frame.push(
      block(0, 0, total, 0.14, floor + NAGESHI_Y, 0.16),
      block(0, 0, total, 0.1, floor, 0.12),
    )
    let u = 0
    const posts: number[] = [0]
    segments.forEach((segment) => {
      const cx = u + segment.w / 2
      if (segment.kind === 'art') {
        const kind = segment.art ?? 'gold'
        const list = artParts.get(kind) ?? []
        list.push(
          panel(
            segment.w - POST,
            NAGESHI_Y - 0.14,
            cx,
            floor + 0.12 + (NAGESHI_Y - 0.14) / 2,
            0.03,
          ),
        )
        artParts.set(kind, list)
      } else if (segment.kind === 'shoji') {
        shoji.push(
          panel(
            segment.w - POST,
            NAGESHI_Y - 0.14,
            cx,
            floor + 0.12 + (NAGESHI_Y - 0.14) / 2,
            0.05,
            (segment.w - POST) / 1.0,
            (NAGESHI_Y - 0.14) / 1.0,
          ),
        )
      }
      // 란마(소벽 위): 금박 뒷면 위에 대나무살 격자
      ranmaBack.push(
        panel(
          segment.w - POST,
          RANMA_Y1 - RANMA_Y0,
          cx,
          floor + (RANMA_Y0 + RANMA_Y1) / 2,
          0.03,
        ),
      )
      ranma.push(
        panel(
          segment.w - POST,
          RANMA_Y1 - RANMA_Y0,
          cx,
          floor + (RANMA_Y0 + RANMA_Y1) / 2,
          0.06,
          (segment.w - POST) / 2.56,
          1,
        ),
      )
      // 나게시와 란마 사이, 란마 위의 소벽
      plaster.push(
        panel(
          segment.w,
          top - (floor + RANMA_Y1),
          cx,
          (floor + RANMA_Y1 + top) / 2,
          0.02,
        ),
      )
      u += segment.w
      posts.push(u)
    })
    // 기둥과 못가리개
    posts.forEach((x) => {
      frame.push(block(x - POST / 2, 0, x + POST / 2, 0.2, floor, height))
      const disc = new CircleGeometry(0.05, 14)
      disc.translate(x, floor + NAGESHI_Y + 0.08, 0.215)
      discs.push(disc)
    })
    // 같은 그림은 한 메시로 합쳐 그리는 횟수를 줄인다.
    const arts = [...artParts].map(([kind, list]) => ({
      kind,
      geometry: merge(list),
    }))
    return {
      frame: merge(frame),
      discs: merge(discs),
      ranmaBack: ranmaBack.length ? merge(ranmaBack) : null,
      ranma: ranma.length ? merge(ranma) : null,
      plaster: plaster.length ? merge(plaster) : null,
      shoji: shoji.length ? merge(shoji) : null,
      arts,
    }
  }, [segments, height, floor])
  return (
    <group>
      <mesh geometry={built.frame}>
        <primitive object={mats.hinoki} attach="material" />
      </mesh>
      <mesh geometry={built.discs}>
        <primitive object={mats.discs} attach="material" />
      </mesh>
      {built.plaster && (
        <mesh geometry={built.plaster}>
          <primitive object={mats.plaster} attach="material" />
        </mesh>
      )}
      {built.ranmaBack && (
        <mesh geometry={built.ranmaBack}>
          <primitive object={mats.goldDark} attach="material" />
        </mesh>
      )}
      {built.ranma && (
        <mesh geometry={built.ranma}>
          <primitive object={mats.ranma} attach="material" />
        </mesh>
      )}
      {built.shoji && (
        <mesh geometry={built.shoji}>
          <primitive object={mats.shoji} attach="material" />
        </mesh>
      )}
      {built.arts.map(({ kind, geometry }) => (
        <mesh key={kind} geometry={geometry}>
          <primitive object={mats.arts[kind]} attach="material" />
        </mesh>
      ))}
    </group>
  )
}

/** 바닥부터 천장까지 이어지는 1층 쇼지와 회벽. */
export function PlainWallRun({
  segments,
  height,
  mats,
}: {
  segments: Segment[]
  height: number
  mats: ReturnType<typeof useCastleMaterials>
}) {
  const built = useMemo(() => {
    const rail = 0.12
    const paperHeight = height - 2 * rail
    const frame = [block(-POST / 2, 0, POST / 2, 0.2, 0, height)]
    const shoji: BufferGeometry[] = []
    const plaster: BufferGeometry[] = []
    let x = 0

    for (const segment of segments) {
      const end = x + segment.w
      const width = segment.w - POST
      const isShoji = segment.kind === 'shoji'
      const panels = isShoji ? shoji : plaster
      panels.push(
        panel(
          width,
          paperHeight,
          (x + end) / 2,
          height / 2,
          0.04,
          Math.max(1, Math.round(width / 1.15)),
          Math.max(1, Math.round(paperHeight / 1.65)),
        ),
      )
      frame.push(block(end - POST / 2, 0, end + POST / 2, 0.2, 0, height))
      x = end
    }
    frame.push(
      block(0, 0, x, 0.14, 0, rail),
      block(0, 0, x, 0.14, height - rail, rail),
    )
    return {
      frame: merge(frame),
      shoji: shoji.length ? merge(shoji) : null,
      plaster: plaster.length ? merge(plaster) : null,
    }
  }, [segments, height])

  return (
    <group>
      <mesh geometry={built.frame} material={mats.hinoki} />
      {built.shoji && <mesh geometry={built.shoji} material={mats.shoji} />}
      {built.plaster && (
        <mesh geometry={built.plaster} material={mats.plaster} />
      )}
    </group>
  )
}
