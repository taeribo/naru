import { Html } from '@react-three/drei'
import type { Snack } from './OnsenTamago'
import { BENCHES, BENCH_SCALE, PLAZA_SEATS, SEAT_HEIGHT } from './benchLayout'

const INTERACTION_RANGE = 3.5

export function PlazaBenches({
  visitor,
  snack,
  onSnack,
  onMove,
}: {
  visitor?: { x: number; z: number; floor?: number }
  snack: Snack | null
  onSnack: (snack: Snack | null) => void
  onMove: (x: number, z: number) => void
}) {
  return PLAZA_SEATS.map((seat, index) => {
    const { x, z, yaw } = seat
    const active = snack?.spot === seat
    const near =
      visitor &&
      !visitor.floor &&
      Math.hypot(visitor.x - x, visitor.z - z) <= INTERACTION_RANGE

    return (
      <group
        key={`${x}:${z}`}
        position={[
          x,
          index < BENCHES.length ? seat.y - SEAT_HEIGHT * BENCH_SCALE[1] : 0,
          z,
        ]}
      >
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
            position-y={
              index < BENCHES.length
                ? SEAT_HEIGHT * BENCH_SCALE[1] + 1.12
                : seat.y + 1.12
            }
            center
            zIndexRange={[3, 0]}
            occlude
          >
            <button
              type="button"
              className="zone-label zone-label--nearby"
              onClick={() => {
                if (active) {
                  onSnack(null)
                } else {
                  onSnack({ spot: seat, arrived: false, pose: 'sit' })
                  onMove(x, z)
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
