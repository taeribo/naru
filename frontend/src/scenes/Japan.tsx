import { useMemo } from 'react'
import { DoubleSide } from 'three'
import { ONSEN_HEIGHT, ZONES } from './terrain'
import { getNoboriTexture } from './textures'
import { BELL_YAW, FORTUNE_YAW, WISH_YAW } from './hallLayout'

export function Nobori({
  position,
  yaw = 0,
}: {
  position: [number, number, number]
  yaw?: number
}) {
  const banner = useMemo(getNoboriTexture, [])
  return (
    <group position={position} rotation-y={yaw}>
      <mesh position-y={3.2}>
        <cylinderGeometry args={[0.07, 0.09, 6.4, 6]} />
        <meshStandardMaterial color="#2a1a12" />
      </mesh>
      <mesh position-y={6.1} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.05, 0.05, 1.4, 6]} />
        <meshStandardMaterial color="#2a1a12" />
      </mesh>
      <mesh position={[0.6, 4.1, 0]}>
        <planeGeometry args={[1.2, 3.6]} />
        <meshStandardMaterial
          map={banner}
          emissiveMap={banner}
          emissive="#ffffff"
          emissiveIntensity={0.35}
          side={DoubleSide}
        />
      </mesh>
    </group>
  )
}

/** 구역 중심과 방향(yaw)에서 안쪽 좌표 (localX, localZ)를 월드 좌표로 바꾼다. */
function aside(
  [cx, cz]: readonly [number, number],
  yaw: number,
  localX: number,
  localZ: number,
): [number, number, number, number] {
  return [
    cx + localX * Math.cos(yaw) + localZ * Math.sin(yaw),
    cz - localX * Math.sin(yaw) + localZ * Math.cos(yaw),
    0,
    yaw + 0.3,
  ]
}

const BANNERS: (readonly [number, number, number, number])[] = [
  aside(ZONES.fortune, FORTUNE_YAW, -8.4, 1.6),
  aside(ZONES.wish, WISH_YAW, -5.9, 3.4),
  aside(ZONES.bell, BELL_YAW, 6.4, -0.6),
  [ZONES.rest[0] + 5.0, ZONES.rest[1] + 2.6, ONSEN_HEIGHT, -0.3],
]

/** 일본풍 연출: 체험 구역의 축제 깃발(노보리). */
export function Japan() {
  return (
    <group>
      {/* 체험 건물 입구 옆의 축제 깃발: 건물 안쪽 좌표(앞이 +z)로 두고 구역 방향대로 돌린다. */}
      {BANNERS.map(([x, z, y, yaw]) => (
        <Nobori key={`${x}-${z}`} position={[x, y, z]} yaw={yaw} />
      ))}
    </group>
  )
}
