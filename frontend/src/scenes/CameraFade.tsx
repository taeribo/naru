import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { InstancedMesh, Mesh, Raycaster, Sphere, Vector3 } from 'three'
import type { Intersection, Material, Object3D } from 'three'
import type { WorldPlayer } from '../services/world'
import { castleView } from './castleView'
import { groundHeight } from './terrain'

/** 지형·하늘·산처럼 이보다 큰 물체는 가림 판정에서 뺀다. */
const LARGE_RADIUS = 20
/** 가렸을 때의 불투명도와 바뀌는 빠르기(초당). */
const FADED_OPACITY = 0.3
const FADE_SPEED = 5
/** 판정 간격(초). 레이캐스트를 매 프레임 하지 않는다. */
const CHECK_INTERVAL = 0.15
/** 장면 물체 목록을 다시 모으는 간격(초). 늦게 불러온 모델도 포함한다. */
const COLLECT_INTERVAL = 3

type Faded = {
  original: Material | Material[]
  faded: Material[]
  opacity: number
  wanted: number
}

function keepsOpaque(object: Object3D) {
  for (let node: Object3D | null = object; node; node = node.parent) {
    if (node.userData.keepOpaque) return true
  }
  return false
}

function materialsOf(mesh: Mesh) {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material]
}

/**
 * 카메라와 내 캐릭터 사이를 가리는 나무·석등·지붕을 반투명하게 한다.
 * 세로 화면에서는 시야가 좁아 가까운 나뭇잎이 화면을 통째로 덮기 쉬워서 필요하다.
 * 가려진 물체만 재질을 복제해 바꾸고, 벗어나면 원래 재질로 되돌린다.
 */
export function CameraFade({ visitor }: { visitor: WorldPlayer | undefined }) {
  const scene = useThree((state) => state.scene)
  const camera = useThree((state) => state.camera)
  const work = useMemo(
    () => ({
      candidates: [] as Mesh[],
      spheres: new Map<Mesh, Sphere>(),
      alongRay: [] as Mesh[],
      faded: new Map<Mesh, Faded>(),
      raycaster: new Raycaster(),
      head: new Vector3(),
      toCamera: new Vector3(),
      hits: [] as Intersection[],
      sinceCheck: CHECK_INTERVAL,
      sinceCollect: COLLECT_INTERVAL,
    }),
    [],
  )

  // 떠날 때 바꿔 둔 재질을 모두 되돌린다.
  useEffect(
    () => () => {
      for (const [mesh, state] of work.faded) {
        mesh.material = state.original
        state.faded.forEach((material) => material.dispose())
      }
      work.faded.clear()
    },
    [work],
  )

  useFrame((_, delta) => {
    work.sinceCollect += delta
    if (work.sinceCollect >= COLLECT_INTERVAL) {
      work.sinceCollect = 0
      work.candidates = []
      work.spheres.clear()
      scene.traverse((object) => {
        if (!(object instanceof Mesh) || !object.visible) return
        if (materialsOf(object).some((material) => material.transparent)) return
        if (keepsOpaque(object)) return
        const bounds =
          object instanceof InstancedMesh ? object : object.geometry
        if (!bounds.boundingSphere) bounds.computeBoundingSphere()
        if (!bounds.boundingSphere) return
        const sphere = bounds.boundingSphere
          .clone()
          .applyMatrix4(object.matrixWorld)
        if (!(object instanceof InstancedMesh) && sphere.radius > LARGE_RADIUS)
          return
        work.candidates.push(object)
        work.spheres.set(object, sphere)
      })
    }

    work.sinceCheck += delta
    if (work.sinceCheck >= CHECK_INTERVAL) {
      work.sinceCheck = 0
      const wanted = new Set<Mesh>()
      // 성 안에서는 벽에 맞춰 카메라를 당기는 처리가 따로 있어 건드리지 않는다.
      if (visitor && castleView.mode === 0) {
        const { head, toCamera, raycaster, hits, alongRay } = work
        head.set(
          visitor.x,
          groundHeight(visitor.x, visitor.z, visitor.floor) + 1,
          visitor.z,
        )
        toCamera.subVectors(camera.position, head)
        const reach = toCamera.length()
        if (reach > 0.5) {
          raycaster.set(head, toCamera.divideScalar(reach))
          raycaster.near = 0.4
          raycaster.far = reach
          hits.length = 0
          alongRay.length = 0
          // Reject meshes outside the short camera ray before testing their triangles.
          for (const mesh of work.candidates) {
            const sphere = work.spheres.get(mesh)
            if (
              mesh.visible &&
              sphere &&
              head.distanceToSquared(sphere.center) <=
                (reach + sphere.radius) ** 2 &&
              raycaster.ray.intersectsSphere(sphere)
            )
              alongRay.push(mesh)
          }
          raycaster.intersectObjects(alongRay, false, hits)
          for (const hit of hits) wanted.add(hit.object as Mesh)
        }
      }
      for (const [mesh, state] of work.faded)
        state.wanted = wanted.has(mesh) ? FADED_OPACITY : 1
      for (const mesh of wanted) {
        if (work.faded.has(mesh)) continue
        const original = mesh.material
        const faded = materialsOf(mesh).map((material) => {
          const copy = material.clone()
          copy.transparent = true
          copy.depthWrite = false
          return copy
        })
        mesh.material = Array.isArray(original) ? faded : faded[0]
        work.faded.set(mesh, {
          original,
          faded,
          opacity: 1,
          wanted: FADED_OPACITY,
        })
      }
    }

    // 불투명도를 부드럽게 바꾸고, 완전히 돌아온 물체는 원래 재질로 되돌린다.
    const step = FADE_SPEED * delta
    for (const [mesh, state] of work.faded) {
      const gap = state.wanted - state.opacity
      state.opacity += Math.sign(gap) * Math.min(Math.abs(gap), step)
      state.faded.forEach((material) => {
        material.opacity = state.opacity
      })
      if (state.wanted === 1 && state.opacity >= 1) {
        mesh.material = state.original
        state.faded.forEach((material) => material.dispose())
        work.faded.delete(mesh)
      }
    }
  })

  return null
}
