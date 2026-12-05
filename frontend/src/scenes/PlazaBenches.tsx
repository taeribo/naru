import { Html } from '@react-three/drei'
import {
  keepNearbyActionVisible,
  nearbyActionPosition,
} from './nearbyActionPosition'
import type { Snack } from './OnsenTamago'
import {
  BENCHES,
  BENCH_INTERACTION_RANGE,
  BENCH_SCALE,
  PLAZA_SEATS,
  SEAT_HEIGHT,
  benchDistance,
} from './benchLayout'

export function PlazaBenches({
  visitor,
  snack,
  onSnack,
  onStop,
}: {
  visitor?: { x: number; z: number; floor?: number }
  snack: Snack | null
  onSnack: (snack: Snack | null) => void
  onStop: (x: number, z: number) => void
}) {
  const nearest =
    visitor && !visitor.floor
      ? PLAZA_SEATS.reduce<{
          seat: (typeof PLAZA_SEATS)[number]
          distance: number
        } | null>((best, seat, index) => {
          const distance = benchDistance(visitor.x, visitor.z, index)
          return distance <= BENCH_INTERACTION_RANGE &&
            (!best || distance < best.distance)
            ? { seat, distance }
            : best
        }, null)
      : null
  return PLAZA_SEATS.map((seat, index) => {
    const { x, z, yaw } = seat
    const active = snack?.spot === seat
    const near = nearest?.seat === seat

    return (
      <group key={`${x}:${z}`} position={[x, 0, z]}>
        {index < BENCHES.length && (
          <group rotation-y={yaw} scale={[...BENCH_SCALE]}>
            {[-0.22, -0.07, 0.08, 0.23].map((depth) => (
              <mesh key={depth} position={[0, SEAT_HEIGHT - 0.06, depth]}>
                <boxGeometry args={[1.95, 0.12, 0.137]} />
                <meshStandardMaterial color="#5b3929" roughness={0.87} />
              </mesh>
            ))}
            {[0.69, 0.88].map((height) => (
              <mesh
                key={height}
                position={[0, height, 0.26]}
                rotation-x={-0.13}
              >
                <boxGeometry args={[1.95, 0.145, 0.09]} />
                <meshStandardMaterial color="#674432" roughness={0.87} />
              </mesh>
            ))}
            {[-0.74, 0.74].map((side) => (
              <group key={side} position-x={side}>
                <mesh position={[0, 0.22, -0.21]}>
                  <boxGeometry args={[0.1, 0.44, 0.11]} />
                  <meshStandardMaterial color="#302923" roughness={0.9} />
                </mesh>
                <mesh position={[0, 0.46, 0.25]}>
                  <boxGeometry args={[0.1, 0.92, 0.11]} />
                  <meshStandardMaterial color="#302923" roughness={0.9} />
                </mesh>
              </group>
            ))}
          </group>
        )}
        {((near && !snack) || (active && snack.arrived)) && (
          <Html
            center
            calculatePosition={nearbyActionPosition}
            onOcclude={keepNearbyActionVisible}
            zIndexRange={[9, 7]}
          >
            <button
              type="button"
              className="zone-label zone-label--nearby nearby-action"
              onClick={() => {
                if (active) {
                  onSnack(null)
                } else if (visitor) {
                  const anchor = { x: visitor.x, z: visitor.z }
                  // 보행 위치는 벤치 밖에 두고 렌더링된 캐릭터를 좌석 높이에 앉힌다.
                  onStop(anchor.x, anchor.z)
                  onSnack({
                    spot: seat,
                    arrived: true,
                    pose: 'sit',
                    anchor,
                    range: 0.9,
                  })
                }
              }}
            >
              {active ? '일어나기' : '앉기'}
            </button>
          </Html>
        )}
      </group>
    )
  })
}
