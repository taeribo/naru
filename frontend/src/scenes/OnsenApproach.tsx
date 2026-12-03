import { useMemo } from 'react'
import {
  BoxGeometry,
  CatmullRomCurve3,
  DoubleSide,
  PlaneGeometry,
  TubeGeometry,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { SnowCap } from './SnowCap'
import { projectSurfaceUvs, useSurface } from './surfaces'
import { ONSEN_HEIGHT, ONSEN_STAIRS, ONSEN_WALL_X } from './terrain'
import { getEmaTexture } from './textures'

const PATH_Z = (ONSEN_STAIRS.z0 + ONSEN_STAIRS.z1) / 2
/** 문(시메나와)에서 소원패 걸이까지의 배치 기준. */
const REACH = 3
const along = (fraction: number) => ONSEN_WALL_X + REACH * fraction
/** 에마 걸이: 소원 글이 적힌 나무 패가 줄지어 걸린 목조 틀. */
function EmaHanger({
  position,
  yaw = 0,
}: {
  position: [number, number, number]
  yaw?: number
}) {
  const wood = useSurface('wood')
  const ema = getEmaTexture()
  const plaques = useMemo(() => {
    const items = [1.95, 1.5, 1.05].flatMap((y, row) =>
      Array.from({ length: 7 }, (_, column) => {
        const plane = new PlaneGeometry(0.34, 0.34)
        plane.rotateY(((column * 7 + row) % 3) * 0.05 - 0.05)
        plane.translate(-1.2 + column * 0.4, y - 0.18, 0.12)
        return plane
      }),
    )
    return mergeGeometries(items)
  }, [])
  const frame = useMemo(() => {
    const parts = [
      new BoxGeometry(0.16, 2.5, 0.16).translate(-1.7, 1.25, 0),
      new BoxGeometry(0.16, 2.5, 0.16).translate(1.7, 1.25, 0),
      new BoxGeometry(3.7, 0.18, 0.3).translate(0, 2.4, 0),
      ...[1.95, 1.5, 1.05].map((y) =>
        new BoxGeometry(3.4, 0.07, 0.07).translate(0, y, 0.1),
      ),
    ]
    return projectSurfaceUvs(mergeGeometries(parts))
  }, [])
  const roof = useMemo(
    () => projectSurfaceUvs(new BoxGeometry(4.3, 0.1, 1.5)),
    [],
  )
  return (
    <group position={position} rotation-y={yaw}>
      <mesh geometry={frame} castShadow>
        <meshStandardMaterial {...wood} color="#7b2e22" roughness={0.8} />
      </mesh>
      <mesh geometry={plaques}>
        <meshStandardMaterial
          map={ema}
          alphaTest={0.5}
          side={DoubleSide}
          roughness={0.85}
        />
      </mesh>
      <mesh
        geometry={roof}
        position={[0, 2.62, 0.1]}
        rotation-x={0.18}
        castShadow
      >
        <meshStandardMaterial {...wood} color="#4a3426" />
        <SnowCap source={roof} thickness={0.1} />
      </mesh>
    </group>
  )
}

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

/** 온천 참배길: 시메나와와 소원패 걸이를 둔다. */
export function OnsenApproach() {
  return (
    <group position-y={ONSEN_HEIGHT}>
      <Shimenawa x={ONSEN_WALL_X} />
      <EmaHanger position={[along(0.64), 0, PATH_Z + 4.9]} />
    </group>
  )
}
