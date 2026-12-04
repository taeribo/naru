import {
  Color,
  Euler,
  IcosahedronGeometry,
  Matrix4,
  Quaternion,
  Vector3,
} from 'three'
import type { BufferGeometry, InstancedMesh } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { insideOutline, riverbedHeight } from './riverLayout'
import { elevation } from './terrain'
import { ISLAND, createRandom, gardenHeight } from './waterGardenLayout'
import type { Point } from './waterGardenLayout'
import { IS_PHONE } from './device'

/** 지형과 섬을 포함한 그 자리의 실제 땅(물 아래면 강바닥) 높이. */
export function landY(x: number, z: number) {
  return riverbedHeight(x, z, elevation(x, z))
}

/** 걷는 사람이 서는 높이(다리·징검다리·기단 포함). 정원 밖이면 지형 높이. */
export function standY(x: number, z: number) {
  return gardenHeight(x, z, elevation(x, z)) ?? landY(x, z)
}

/** 섬 둘레 점 중 바깥에 물이 닿는 것만 남긴다. 물이 좁아져 땅과 이어진 쪽은 석축을 쌓지 않는다. */
export function wetIslandPoints(points: Point[]) {
  return points.filter(([x, z]) => {
    const length = Math.hypot(x - ISLAND.x, z - ISLAND.z)
    return insideOutline(
      x + ((x - ISLAND.x) / length) * 1.2,
      z + ((z - ISLAND.z) / length) * 1.2,
    )
  })
}

/** 모서리가 불규칙한 자연석 한 덩이(인스턴스로 크기·기울기를 달리해 쓴다). */
export function jaggedRock() {
  // 휴대폰은 바위 하나를 80 대신 20 삼각형으로 만든다(수백 개라 차이가 크다).
  const geometry = new IcosahedronGeometry(1, IS_PHONE ? 0 : 1)
  const random = createRandom(31)
  const position = geometry.attributes.position
  const seen = new Map<string, number>()
  for (let index = 0; index < position.count; index += 1) {
    const key = [
      position.getX(index),
      position.getY(index),
      position.getZ(index),
    ]
      .map((value) => value.toFixed(3))
      .join()
    if (!seen.has(key)) seen.set(key, 0.84 + random() * 0.32)
    const factor = seen.get(key) ?? 1
    position.setXYZ(
      index,
      position.getX(index) * factor,
      position.getY(index) * factor,
      position.getZ(index) * factor,
    )
  }
  geometry.computeVertexNormals()
  return geometry
}

export interface Placement {
  position: [number, number, number]
  scale: [number, number, number]
  /** y축 회전. */
  yaw: number
  /** x, z축으로 기울이는 각도(yaw 적용 전). */
  tilt?: [number, number]
  color?: Color
}

const matrix = new Matrix4()
const quaternion = new Quaternion()
const euler = new Euler()
const scale = new Vector3()
const position = new Vector3()

/** 같은 모양을 한 번에 그리도록 위치·크기·회전·색을 인스턴스에 넣는다. */
export function placeInstances(mesh: InstancedMesh | null, items: Placement[]) {
  if (!mesh) return
  items.forEach((item, index) => {
    euler.set(item.tilt?.[0] ?? 0, item.yaw, item.tilt?.[1] ?? 0, 'YXZ')
    quaternion.setFromEuler(euler)
    matrix.compose(
      position.fromArray(item.position),
      quaternion,
      scale.fromArray(item.scale),
    )
    mesh.setMatrixAt(index, matrix)
    if (item.color) mesh.setColorAt(index, item.color)
  })
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  mesh.computeBoundingSphere()
}

export interface Part {
  geometry: BufferGeometry
  position?: [number, number, number]
  rotation?: [number, number, number]
  scale?: [number, number, number]
}

/** 여러 조각을 한 지오메트리로 합쳐 그리기 횟수를 줄인다. 조각은 모두 위치·법선·uv가 있는 인덱스 지오메트리여야 한다. */
export function mergeParts(parts: Part[]) {
  const transform = new Matrix4()
  const moved = parts.map(
    ({
      geometry,
      position = [0, 0, 0],
      rotation = [0, 0, 0],
      scale = [1, 1, 1],
    }) => {
      const copy = geometry.clone()
      transform.compose(
        new Vector3(...position),
        new Quaternion().setFromEuler(new Euler(...rotation)),
        new Vector3(...scale),
      )
      return copy.applyMatrix4(transform)
    },
  )
  const merged = mergeGeometries(moved)
  for (const geometry of moved) geometry.dispose()
  return merged
}
