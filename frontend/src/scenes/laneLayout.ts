import { CatmullRomCurve3, Vector3 } from 'three'
import { frontString } from './festivalLayout'
import type { RimShop, RimString } from './festivalLayout'
import {
  YOKOCHO_PATH,
  YOKOCHO_WEST_PATH,
  YOKOCHO_WIDTH,
} from './plazaGardenLayout'
import type { Point } from './plazaGardenLayout'
import { STYLES } from './shopStyles'
import type { ShopKind } from './shopStyles'

/**
 * 가로 골목(요코초)의 노점과 장식 배치(순수 데이터).
 * 길 중심선을 따라 양옆에 노점을 세우고, 일정 간격으로 노점을 비워
 * 기둥·초롱 줄·노보리·석등이 있는 쉼 자리를 만든다. 길 끝에는 석등과 노보리가 마주 선다.
 * 동쪽 골목은 종 구역 쪽 광장 끝으로, 서쪽 골목은 서쪽 호코라(작은 사당)로 이어진다.
 */
const KINDS: ShopKind[] = [
  'yakisoba',
  'dango',
  'takoyaki',
  'okonomiyaki',
  'fruit',
  'izakaya',
]
/** 가게 몸통 깊이(StreetStalls와 같다). */
const SHOP_DEPTH = 3.2
/** 길 중심에서 가게 중심까지. 카운터와 처마가 앞으로 나와도 길 폭이 남는다. */
const OFFSET = YOKOCHO_WIDTH / 2 + 2.6
const GAP_HALF = 2.3
const POST_OFFSET = YOKOCHO_WIDTH / 2 + 0.7
const SPAN_SAG = 0.55

export interface LaneProp {
  x: number
  z: number
  yaw: number
  type: 'lantern' | 'nobori'
}
export interface LaneSpan {
  from: [number, number]
  to: [number, number]
  sag: number
}

export const LANE_SHOPS: RimShop[] = []
export const LANE_STRINGS: RimString[] = []
export const LANE_POSTS: [number, number][] = []
export const LANE_SPANS: LaneSpan[] = []
export const LANE_PROPS: LaneProp[] = []

function createRandom(seed: number) {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

interface Lane {
  path: Point[]
  /** 양쪽 가게의 난수 씨앗. */
  seeds: [number, number]
  /** 길 시작에서 잰 거리(m): 가게를 비우고 쉼 자리를 만드는 곳. */
  gaps: number[]
  /** 가게 중심 x가 이 조건을 만족하는 곳에만 가게를 놓는다(입구 시장과 화톳불을 피한다). */
  allowed: (shopX: number, halfWidth: number) => boolean
}

const LANES: Lane[] = [
  {
    path: YOKOCHO_PATH,
    seeds: [41, 53],
    gaps: [7, 16.5, 26, 35],
    allowed: (x, half) => x - half >= 12.5,
  },
  {
    path: YOKOCHO_WEST_PATH,
    seeds: [61, 73],
    gaps: [6.5, 15, 23.5],
    allowed: (x, half) => x + half <= -12.5,
  },
]

function addLane({ path, seeds, gaps, allowed }: Lane) {
  const curve = new CatmullRomCurve3(
    path.map(([x, z]) => new Vector3(x, 0, z)),
    false,
    'centripetal',
  )
  const length = curve.getLength()
  /** 길 위 s(m) 지점의 위치와 진행 방향 단위벡터. */
  const at = (s: number) => {
    const u = Math.min(1, Math.max(0, s / length))
    const point = curve.getPointAt(u)
    const tangent = curve.getTangentAt(u)
    return { x: point.x, z: point.z, tx: tangent.x, tz: tangent.z }
  }
  /** 길 왼쪽(+1)과 오른쪽(-1)으로 offset(m) 떨어진 지점. */
  const beside = (
    s: number,
    side: number,
    offset: number,
  ): [number, number] => {
    const { x, z, tx, tz } = at(s)
    return [x - tz * side * offset, z + tx * side * offset]
  }

  ;[-1, 1].forEach((side, sideIndex) => {
    const random = createRandom(seeds[sideIndex])
    let s = 2.5
    let index = side > 0 ? 2 : 0
    while (s < length - 6) {
      const kind = KINDS[index % KINDS.length]
      const width = STYLES[kind].width
      const gap = gaps.find((g) => s + width > g - GAP_HALF && s < g + GAP_HALF)
      if (gap !== undefined) {
        s = gap + GAP_HALF
        continue
      }
      const center = s + width / 2
      const lean = random() * 0.45
      const [x, z] = beside(center, side, OFFSET - lean)
      if (!allowed(x, width / 2)) {
        s += 1.2
        continue
      }
      const { tx, tz } = at(center)
      // 가게 앞면(+z)은 길 중심을 향한다.
      const yaw = Math.atan2(tz * side, -tx * side) + (random() - 0.5) * 0.12
      LANE_SHOPS.push({ x, z, yaw, kind, glow: index % 3 === 1 })
      LANE_STRINGS.push(frontString(x, z, yaw, width))
      s += width + 0.5 + random() * 0.9
      index += 1
    }
  })

  gaps.forEach((gap, index) => {
    // 한 쉼 자리에 기둥 두 쌍을 세우고 길을 가로지르는 초롱 줄 두 가닥을 건다.
    for (const along of [-0.7, 0.7]) {
      const left = beside(gap + along, 1, POST_OFFSET)
      const right = beside(gap + along, -1, POST_OFFSET)
      LANE_POSTS.push(left, right)
      LANE_SPANS.push({ from: left, to: right, sag: SPAN_SAG })
    }
    const { tx, tz } = at(gap)
    const yaw = Math.atan2(tx, tz)
    const [lx, lz] = beside(gap, 1, POST_OFFSET + 1.3)
    const [rx, rz] = beside(gap, -1, POST_OFFSET + 1.3)
    const flip = index % 2 === 0
    LANE_PROPS.push(
      { x: lx, z: lz, yaw, type: flip ? 'lantern' : 'nobori' },
      { x: rx, z: rz, yaw, type: flip ? 'nobori' : 'lantern' },
    )
  })

  // 길 끝: 석등 한 쌍이 길을 맺고 그 뒤로 노보리가 선다.
  const end = length - 0.4
  const { tx, tz } = at(end)
  const yaw = Math.atan2(-tx, -tz)
  for (const side of [-1, 1]) {
    const [x, z] = beside(end, side, 2.4)
    LANE_PROPS.push({ x, z, yaw, type: 'lantern' })
    const [nx, nz] = beside(end + 1.4, side, 3.6)
    LANE_PROPS.push({ x: nx, z: nz, yaw, type: 'nobori' })
  }
}

LANES.forEach(addLane)

/** 노점 몸통 둘레(카운터 포함)인지. 길찾기가 노점을 비켜 가게 한다. */
export function insideLaneShop(x: number, z: number) {
  return LANE_SHOPS.some((shop) => {
    const width = STYLES[shop.kind].width
    const dx = x - shop.x
    const dz = z - shop.z
    const cos = Math.cos(shop.yaw)
    const sin = Math.sin(shop.yaw)
    const localX = dx * cos - dz * sin
    const localZ = dx * sin + dz * cos
    return (
      Math.abs(localX) <= width / 2 + 0.2 &&
      localZ >= -SHOP_DEPTH / 2 - 0.3 &&
      localZ <= SHOP_DEPTH / 2 + 0.15
    )
  })
}
