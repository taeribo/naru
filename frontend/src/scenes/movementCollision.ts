import { Box3, Matrix3, Matrix4, Raycaster, Vector3 } from 'three'
import type {
  Group,
  InstancedMesh,
  Intersection,
  Material,
  Mesh,
  Object3D,
} from 'three'
import { hallFloor } from './hallLayout'
import { onsenGround } from './onsenEntry'
import { groundHeight } from './terrain'
import { inBellZone } from './waterGardenLayout'

type Position = { x: number; z: number; floor?: number }

const roots = new Set<Group>()
const bounds = new WeakMap<Mesh, Box3>()
const ray = new Raycaster()
const start = new Vector3()
const direction = new Vector3()
const normal = new Vector3()
const normalMatrix = new Matrix3()
const instanceMatrix = new Matrix4()
const intersections: Intersection[] = []
const corridor = new Box3()
const rayBounds = new Box3()
const BODY_OFFSETS = [0, -0.23, 0.23]
const BODY_HEIGHTS = [0.55, 1.04]
const FRONT_CLEARANCE = 0.16

export function registerMovementGeometry(group: Group) {
  roots.add(group)
  return () => {
    roots.delete(group)
  }
}

/** 지형·벚나무처럼 삼각형이 많은 메시는 높이 판정이나 차단 구역이 이미 막으므로 벽 검사에서 뺀다(userData.movementIgnore). */
function solid(material: Material) {
  return material.visible && !material.transparent
}

/** 메시 자신이나 부모 그룹에 movementIgnore가 있으면 벽으로 보지 않는다(당줄·매듭처럼 움직이는 가는 장식). */
function ignored(mesh: Object3D) {
  for (let node: Object3D | null = mesh; node; node = node.parent)
    if (node.userData.movementIgnore) return true
  return false
}

function meshBounds(mesh: Mesh) {
  let box = bounds.get(mesh)
  if (box) return box
  const instances = mesh as InstancedMesh
  if (instances.isInstancedMesh) {
    if (!instances.boundingBox) instances.computeBoundingBox()
    box = instances.boundingBox?.clone()
  } else {
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
    box = mesh.geometry.boundingBox?.clone()
  }
  box = (box ?? new Box3()).applyMatrix4(mesh.matrixWorld)
  bounds.set(mesh, box)
  return box
}

function feet(x: number, z: number, floor?: number) {
  return Math.max(groundHeight(x, z, floor), onsenGround(x, z), hallFloor(x, z))
}

function hitsWall(mesh: Mesh) {
  if (!meshBounds(mesh).intersectsBox(rayBounds)) return false
  intersections.length = 0
  mesh.raycast(ray, intersections)
  return intersections.some((hit) => {
    if (!hit.face || hit.distance < 0.001 || hit.distance > ray.far)
      return false
    const material = Array.isArray(mesh.material)
      ? mesh.material[hit.face.materialIndex ?? 0]
      : mesh.material
    if (!material || !solid(material)) return false
    if (hit.instanceId !== undefined) {
      ;(mesh as InstancedMesh).getMatrixAt(hit.instanceId, instanceMatrix)
      instanceMatrix.premultiply(mesh.matrixWorld)
      normalMatrix.getNormalMatrix(instanceMatrix)
    } else {
      normalMatrix.getNormalMatrix(mesh.matrixWorld)
    }
    normal.copy(hit.face.normal).applyNormalMatrix(normalMatrix)
    // 경사면과 바닥은 높이 판정이 처리하고, 몸을 향하는 벽·기둥의 면만 막는다.
    // 벽과 거의 나란히 스치는 이동(약 6° 이내)은 막지 않는다. 안 그러면 벽 곁 통로를 정확히 평행으로만 지날 수 있다.
    return Math.abs(normal.y) < 0.65 && normal.dot(direction) < -0.1
  })
}

/** 키보드·터치·경로 이동 요청이 그려진 건물이나 가구를 가로지르는지 확인한다. */
export function movementHitsScene(from: Position, to: Position) {
  const dx = to.x - from.x
  const dz = to.z - from.z
  const distance = Math.hypot(dx, dz)
  if (!roots.size || distance < 0.01) return false
  // 종루 섬·돌다리 안의 이동은 물체가 있어도 막지 않는다.
  if (inBellZone(from.x, from.z) && inBellZone(to.x, to.z)) return false
  const nearby: Mesh[] = []
  corridor.min.set(
    Math.min(from.x, to.x) - 0.4,
    -Infinity,
    Math.min(from.z, to.z) - 0.4,
  )
  corridor.max.set(
    Math.max(from.x, to.x) + 0.4,
    Infinity,
    Math.max(from.z, to.z) + 0.4,
  )
  for (const root of roots) {
    root.traverseVisible((object) => {
      const mesh = object as Mesh
      if (!mesh.isMesh || !mesh.geometry || ignored(mesh)) return
      const materials = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material]
      if (materials.some(solid) && meshBounds(mesh).intersectsBox(corridor))
        nearby.push(mesh)
    })
  }
  const steps = Math.ceil(distance / 1.5)
  for (let index = 0; index < steps; index += 1) {
    const x = from.x + (dx * index) / steps
    const z = from.z + (dz * index) / steps
    const endX = x + dx / steps
    const endZ = z + dz / steps
    const y = feet(x, z, from.floor)
    const endY = feet(endX, endZ, from.floor)
    direction.set(endX - x, endY - y, endZ - z)
    ray.far = direction.length()
    direction.divideScalar(ray.far)
    ray.far += FRONT_CLEARANCE
    const paddedX = endX + direction.x * FRONT_CLEARANCE
    const paddedY = endY + direction.y * FRONT_CLEARANCE
    const paddedZ = endZ + direction.z * FRONT_CLEARANCE
    for (const side of BODY_OFFSETS) {
      const ox = (dz / distance) * side
      const oz = (-dx / distance) * side
      for (const height of BODY_HEIGHTS) {
        start.set(x + ox, y + height, z + oz)
        ray.set(start, direction)
        rayBounds.min.set(
          Math.min(x, paddedX) + ox,
          Math.min(y, paddedY) + height,
          Math.min(z, paddedZ) + oz,
        )
        rayBounds.max.set(
          Math.max(x, paddedX) + ox,
          Math.max(y, paddedY) + height,
          Math.max(z, paddedZ) + oz,
        )
        if (nearby.some(hitsWall)) return true
      }
    }
  }
  return false
}
