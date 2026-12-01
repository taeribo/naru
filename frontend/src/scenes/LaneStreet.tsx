import { useMemo } from 'react'
import { Matrix4, Quaternion, Vector3 } from 'three'
import type { InstancedMesh } from 'three'
import { LanternSpans } from './ChochinStrings'
import { Architecture } from './EntranceArchitecture'
import { LanternStrings } from './FestivalRim'
import { Nobori } from './Japan'
import { Shop } from './StreetStalls'
import {
  LANE_POSTS,
  LANE_PROPS,
  LANE_SHOPS,
  LANE_SPANS,
  LANE_STRINGS,
} from './laneLayout'
import { PooledLight } from './lightPool'

const POST_HEIGHT = 3.1

/** 초롱 줄을 거는 나무 기둥. 한 번에 그린다. */
function Posts() {
  const place = useMemo(
    () => (mesh: InstancedMesh) => {
      const matrix = new Matrix4()
      const turn = new Quaternion()
      const scale = new Vector3(1, 1, 1)
      LANE_POSTS.forEach(([x, z], index) => {
        matrix.compose(new Vector3(x, POST_HEIGHT / 2, z), turn, scale)
        mesh.setMatrixAt(index, matrix)
      })
      mesh.instanceMatrix.needsUpdate = true
    },
    [],
  )
  return (
    <instancedMesh
      args={[undefined, undefined, LANE_POSTS.length]}
      frustumCulled={false}
      onUpdate={place}
    >
      <cylinderGeometry args={[0.07, 0.09, POST_HEIGHT, 6]} />
      <meshStandardMaterial color="#2a1a12" roughness={0.9} />
    </instancedMesh>
  )
}

/** 동쪽 가로 골목(요코초): 양옆 노점, 길을 가로지르는 초롱 줄, 쉼 자리의 석등과 노보리. */
export function LaneStreet() {
  // 점광원은 풀에서 가까운 곳으로 옮겨 쓰므로 골목에는 몇 곳만 대표로 둔다.
  const lights = useMemo(
    () => LANE_SHOPS.filter((shop) => shop.glow).slice(0, 4),
    [],
  )
  return (
    <group>
      {LANE_SHOPS.map(({ x, z, yaw, kind }, index) => (
        <group key={index} position={[x, 0, z]} rotation-y={yaw}>
          <Shop kind={kind} shadow={false} />
        </group>
      ))}
      <LanternStrings shops={LANE_SHOPS} strings={LANE_STRINGS} />
      <LanternSpans spans={LANE_SPANS} />
      <Posts />
      {LANE_PROPS.map(({ x, z, yaw, type }, index) =>
        type === 'lantern' ? (
          <Architecture
            key={index}
            model="stone-lantern"
            position={[x, 0, z]}
            scale={1.05}
            yaw={yaw}
          />
        ) : (
          <Nobori key={index} position={[x, 0, z]} yaw={yaw} />
        ),
      )}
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
