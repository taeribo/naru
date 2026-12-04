import { useFrame, useThree } from '@react-three/fiber'
import { useRef } from 'react'
import { Box3, Vector3 } from 'three'
import type { Object3D } from 'three'

/**
 * 휴대폰 전용: 카메라에서 멀리 떨어진 구조물 묶음(온천 테라스, 섬 종루, 성, 수경 정원 등)을 그리지 않는다.
 * 휴대폰은 그리기 호출 수가 프레임을 가장 많이 잡아먹는데, 이 묶음들은 입구 쪽에서 보면 손톱만 하다.
 * 장면 맨 위 묶음들의 경계 상자를 한 번 재 두고, 0.25초마다 거리만 비교한다.
 * 광장 전체를 덮는 큰 묶음(지형·광장 정원)과 사람(방문자)이 든 묶음은 건드리지 않는다.
 */
const FAR = 75
/** 스스로 보이기를 바꾸는 묶음(성 뒤 정원은 방문자 거리로 켜고 끈다)은 그대로 둔다. */
const SELF_MANAGED = new Set(['rear-garden'])
/** 광장 전체를 덮는 묶음(지형, 광장 정원)은 거르지 않는다. */
const MAX_SPREAD = 110
const CHECK_SECONDS = 0.25

interface Candidate {
  object: Object3D
  /** 바닥에서 본 경계 상자 [minX, maxX, minZ, maxZ]. */
  bounds: [number, number, number, number]
}

function holdsVisitor(object: Object3D) {
  let found = false
  object.traverse((child) => {
    if (child.userData?.keepOpaque) found = true
  })
  return found
}

export function PhoneFarCull() {
  const scene = useThree((state) => state.scene)
  const candidates = useRef<Candidate[] | null>(null)
  const counted = useRef(0)
  const since = useRef(0)

  useFrame(({ camera }, delta) => {
    since.current += delta
    if (since.current < CHECK_SECONDS) return
    since.current = 0
    // 장면 맨 위 묶음(Suspense 안쪽 그룹들)을 처음 한 번, 그리고 개수가 바뀔 때 다시 모은다.
    const tops = scene.children.flatMap((child) =>
      child.children.length > 10 ? child.children : [child],
    )
    if (!candidates.current || counted.current !== tops.length) {
      counted.current = tops.length
      const box = new Box3()
      const size = new Vector3()
      candidates.current = tops.flatMap((object) => {
        if (
          SELF_MANAGED.has(object.name) ||
          object.userData?.keepOpaque ||
          holdsVisitor(object)
        )
          return []
        box.setFromObject(object)
        if (box.isEmpty()) return []
        box.getSize(size)
        const spread = Math.max(size.x, size.z)
        if (spread > MAX_SPREAD) return []
        return [
          {
            object,
            bounds: [box.min.x, box.max.x, box.min.z, box.max.z] as [
              number,
              number,
              number,
              number,
            ],
          },
        ]
      })
    }
    const { x, z } = camera.position
    for (const { object, bounds } of candidates.current) {
      // 경계 상자에서 카메라에 가장 가까운 점까지의 거리로 판단한다(넓은 묶음도 안전하게).
      const [minX, maxX, minZ, maxZ] = bounds
      const dx = Math.max(minX - x, 0, x - maxX)
      const dz = Math.max(minZ - z, 0, z - maxZ)
      const far = Math.hypot(dx, dz) > FAR
      if (object.visible === far) object.visible = !far
    }
  })
  return null
}
