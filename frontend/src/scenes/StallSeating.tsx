import { useMemo } from 'react'
import { BOX, bake } from './bakedParts'
import type { Part, Vec3 } from './bakedParts'
import { PICNIC_LENGTH, SEATING_SCALE, SEATING_SETS } from './seatingLayout'

/**
 * 노점 쉼터의 나무 피크닉 테이블(사람 크기 안쪽 좌표, 원점은 바닥 가운데, 긴 쪽이 x):
 * 판자 상판, 양 끝 A자 다리, 다리를 잇는 가로대 위에 얹힌 양쪽 긴 의자.
 */

const WOOD = '#8a6440'
const WOOD_DARK = '#5a3a26'

const TABLE_TOP = 0.74
const SEAT_TOP = 0.45

const slab = (
  size: Vec3,
  position: Vec3,
  color = WOOD,
  rotation?: Vec3,
): Part => ({
  geometry: BOX,
  color,
  position,
  scale: size,
  rotation,
})

function picnicTable(): Part[] {
  const parts: Part[] = []
  // 상판: 판자 다섯 장
  for (let index = 0; index < 5; index += 1) {
    const z = -0.32 + index * 0.16
    parts.push(slab([PICNIC_LENGTH, 0.045, 0.145], [0, TABLE_TOP, z]))
  }
  // A자 다리(양 끝), 다리를 잇는 가로대
  const legX = PICNIC_LENGTH / 2 - 0.25
  for (const x of [-legX, legX]) {
    for (const side of [-1, 1]) {
      parts.push(
        slab([0.07, 0.86, 0.08], [x, 0.37, side * 0.3], WOOD_DARK, [
          side * 0.55,
          0,
          0,
        ]),
      )
    }
    parts.push(slab([0.07, 0.07, 1.5], [x, 0.4, 0], WOOD_DARK))
  }
  // 길어진 상판이 처지지 않게 가운데 아래를 받치는 세로 보.
  parts.push(
    slab(
      [PICNIC_LENGTH - 0.5, 0.06, 0.07],
      [0, TABLE_TOP - 0.05, 0],
      WOOD_DARK,
    ),
  )
  // 긴 의자 둘: 판자 두 장씩, 가로대 위에 얹힌다.
  for (const side of [-1, 1]) {
    for (const offset of [-0.07, 0.07]) {
      parts.push(
        slab(
          [PICNIC_LENGTH, 0.04, 0.13],
          [0, SEAT_TOP, side * (0.62 + offset)],
        ),
      )
    }
  }
  return parts
}

/** 동남쪽 노점 쉼터의 피크닉 테이블 두 개. */
export function StallSeating() {
  const geometry = useMemo(() => bake(picnicTable()), [])
  return (
    <group name="stall-seating">
      {SEATING_SETS.map(({ x, z, yaw }) => (
        <mesh
          key={`${x}:${z}`}
          geometry={geometry}
          position={[x, 0, z]}
          rotation-y={yaw}
          scale={SEATING_SCALE}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial vertexColors roughness={0.85} />
        </mesh>
      ))}
    </group>
  )
}
