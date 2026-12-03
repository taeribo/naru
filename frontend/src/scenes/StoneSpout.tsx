import { useMemo } from 'react'
import { useSurface } from './surfaces'
import { WaterFall } from './WaterFall'

/** 돌을 쌓은 출수구: 탕 돌 테두리 위 바위 더미에서 돌 홈통이 뻗어 나와 굵은 물줄기가 탕으로 떨어진다. */
const CURB_TOP = 1.12
const WATER_Y = 0.82
/** 홈통 길이와 물줄기가 떨어지는 자리(바위 더미 중심에서). 탕 물가보다 0.6m쯤 안쪽이다. */
const SPOUT_LENGTH = 2.4
const FALL_X = 2.3
export function StoneSpout({
  x,
  z,
  aim,
}: {
  x: number
  z: number
  /** 홈통이 향하는 방향(탕 중심 쪽). 로컬 +x가 이 방향이 되게 돌린다. */
  aim: number
}) {
  const stone = useSurface('stone')
  const rocks = useMemo(
    () =>
      [
        { p: [0, 0.2, 0], s: [0.85, 0.7, 0.8] },
        { p: [-0.35, 0.75, 0.2], s: [0.6, 0.55, 0.55] },
        { p: [0.1, 1.1, -0.15], s: [0.5, 0.45, 0.45] },
        { p: [0.15, 0.1, 0.6], s: [0.5, 0.4, 0.45] },
      ] as { p: [number, number, number]; s: [number, number, number] }[],
    [],
  )
  return (
    <group position={[x, CURB_TOP, z]} rotation-y={aim}>
      {rocks.map(({ p, s }, index) => (
        <mesh
          key={index}
          position={p}
          scale={s}
          rotation-y={index * 1.3}
          castShadow
          receiveShadow
        >
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial
            {...stone}
            color={index % 2 ? '#807a84' : '#8b858f'}
            roughness={1}
          />
        </mesh>
      ))}
      {/* 돌 홈통(수구) */}
      {/* 홈통을 테두리 너머까지 길게 내밀어 물줄기가 돌이 아닌 탕 물로 떨어지게 한다. */}
      <mesh
        position={[1.15, 0.62, 0]}
        rotation-z={Math.PI / 2 + 0.08}
        castShadow
      >
        <cylinderGeometry args={[0.18, 0.24, SPOUT_LENGTH, 10]} />
        <meshStandardMaterial {...stone} color="#9a949c" roughness={1} />
      </mesh>
      <WaterFall
        position={[FALL_X, WATER_Y - CURB_TOP + 0.02, 0]}
        height={0.52 + CURB_TOP - WATER_Y}
        radius={0.16}
      />
    </group>
  )
}
