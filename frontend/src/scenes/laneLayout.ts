import { frontString } from './festivalLayout'
import type { RimShop } from './festivalLayout'
import { SHOP_SCALE_XYZ, STYLES } from './shopStyles'

/** 노점 정면은 순환길 쪽을 향하고, 가게 앞에는 별도의 보행 폭을 둔다. */
const MARKET_Z = 43
const MARKET_YAW = Math.PI
const SHOP_DEPTH = 3.2

export const LANE_SHOPS: RimShop[] = [
  { x: 18.5, kind: 'takoyaki', glow: false, z: MARKET_Z, yaw: MARKET_YAW },
  { x: 25, kind: 'yakisoba', glow: true, z: MARKET_Z, yaw: MARKET_YAW },
  { x: 32.2, kind: 'okonomiyaki', glow: false, z: MARKET_Z, yaw: MARKET_YAW },
  { x: 39.2, kind: 'dango', glow: true, z: MARKET_Z, yaw: MARKET_YAW },
  { x: 46.1, kind: 'fruit', glow: false, z: MARKET_Z, yaw: MARKET_YAW },
]

export const LANE_STRINGS = LANE_SHOPS.map(({ x, z, yaw, kind }) =>
  frontString(x, z, yaw, STYLES[kind].width * SHOP_SCALE_XYZ[0]),
)

/** 노점 몸통 둘레(카운터 포함)인지. 길찾기가 노점을 비켜 가게 한다. */
export function insideLaneShop(x: number, z: number) {
  return LANE_SHOPS.some((shop) => {
    const width = STYLES[shop.kind].width * SHOP_SCALE_XYZ[0]
    const dx = x - shop.x
    const dz = z - shop.z
    const cos = Math.cos(shop.yaw)
    const sin = Math.sin(shop.yaw)
    const localX = dx * cos - dz * sin
    const localZ = dx * sin + dz * cos
    return (
      Math.abs(localX) <= width / 2 + 0.2 &&
      localZ >= (-SHOP_DEPTH / 2) * SHOP_SCALE_XYZ[2] - 0.3 &&
      localZ <= (SHOP_DEPTH / 2) * SHOP_SCALE_XYZ[2] + 0.15
    )
  })
}
