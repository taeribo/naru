import { LanternStrings } from './FestivalRim'
import { Shop } from './StreetStalls'
import { LANE_SHOPS, LANE_STRINGS } from './laneLayout'
import { PooledLight } from './lightPool'

const lights = LANE_SHOPS.filter((shop) => shop.glow)

/** 오른쪽 노점과 정면 처마 조명. */
export function LaneStreet() {
  return (
    <group>
      {LANE_SHOPS.map(({ x, z, yaw, kind }, index) => (
        <group key={index} position={[x, 0, z]} rotation-y={yaw}>
          <Shop kind={kind} shadow={false} />
        </group>
      ))}
      <LanternStrings shops={LANE_SHOPS} strings={LANE_STRINGS} />
      {lights.map(({ x, z, yaw }, index) => (
        <PooledLight
          key={index}
          position={[x + Math.sin(yaw) * 2.2, 2.4, z + Math.cos(yaw) * 2.2]}
          color="#ffb060"
          intensity={16}
          distance={12}
        />
      ))}
    </group>
  )
}
