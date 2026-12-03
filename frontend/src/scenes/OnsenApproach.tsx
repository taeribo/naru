import { useMemo } from 'react'
import { CatmullRomCurve3, TubeGeometry, Vector3 } from 'three'
import { useSurface } from './surfaces'
import { ONSEN_HEIGHT, ONSEN_STAIRS, ONSEN_WALL_X } from './terrain'

const PATH_Z = (ONSEN_STAIRS.z0 + ONSEN_STAIRS.z1) / 2
/** 시메나와: 굵은 기둥 두 개 사이를 건너는 금줄. 길 입구를 표시한다. */
function Shimenawa({ x }: { x: number }) {
  const wood = useSurface('wood')
  const half = 2.7
  const rope = useMemo(() => {
    const curve = new CatmullRomCurve3([
      new Vector3(0, 3.05, -half),
      new Vector3(0, 2.7, -half / 2),
      new Vector3(0, 2.55, 0),
      new Vector3(0, 2.7, half / 2),
      new Vector3(0, 3.05, half),
    ])
    return new TubeGeometry(curve, 24, 0.1, 6, false)
  }, [])
  return (
    <group position={[x, 0, PATH_Z]}>
      {[-half, half].map((z) => (
        <group key={z} position={[0, 0, z]}>
          <mesh position-y={1.7} castShadow>
            <cylinderGeometry args={[0.2, 0.26, 3.4, 10]} />
            <meshStandardMaterial {...wood} color="#8a4a30" roughness={0.9} />
          </mesh>
          <mesh position-y={0.22}>
            <cylinderGeometry args={[0.36, 0.42, 0.44, 10]} />
            <meshStandardMaterial color="#6f6a72" roughness={1} />
          </mesh>
        </group>
      ))}
      <mesh geometry={rope} castShadow>
        <meshStandardMaterial color="#d6bd85" roughness={1} />
      </mesh>
    </group>
  )
}

/** 온천 참배길: 시메나와를 둔다. */
export function OnsenApproach() {
  return (
    <group position-y={ONSEN_HEIGHT}>
      <Shimenawa x={ONSEN_WALL_X} />
    </group>
  )
}
