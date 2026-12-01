import { useEffect, useRef } from 'react'
import { Vector3 } from 'three'
import type { Object3D, PointLight } from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { IS_PHONE } from './device'

/**
 * three.js는 PBR 재질의 모든 픽셀에서 씬의 점광원을 전부 계산한다(거리 컬링 없음).
 * 그래서 점광원을 장면에 흩어 두는 대신 고정된 개수의 광원 풀만 올리고,
 * 카메라에 가까운 광원 자리로 옮겨 쓴다. 광원 개수가 변하지 않아 셰이더 재컴파일도 없다.
 */
const SLOTS = IS_PHONE ? 6 : 8

type LightProps = {
  position: [number, number, number]
  color: string
  intensity: number
  distance: number
  decay?: number
  /** 불빛이 일렁이는 위상. 정하면 intensity가 일렁인다. */
  flicker?: number
  /** 0 이하를 돌려주면 후보에서 빠진다(성 안에 있을 때만 켜기 등). */
  gate?: () => number
}

type Source = {
  anchor: Object3D
  world: Vector3
  ready: boolean
  props: { current: LightProps }
}

const sources = new Set<Source>()

/** 풀에 등록되는 점광원. 일반 pointLight처럼 부모 그룹 안에 둔다. */
export function PooledLight(props: LightProps) {
  const anchor = useRef<Object3D>(null)
  const latest = useRef(props)
  latest.current = props
  useEffect(() => {
    const object = anchor.current
    if (!object) return
    const source: Source = {
      anchor: object,
      world: new Vector3(),
      ready: false,
      props: latest,
    }
    sources.add(source)
    return () => {
      sources.delete(source)
    }
  }, [])
  return <object3D ref={anchor} position={props.position} />
}

type Slot = { source: Source | null; level: number }
type Ranked = { source: Source; score: number }

/** Canvas 루트에 한 번만 둔다. */
export function LightPool() {
  const camera = useThree((state) => state.camera)
  const lights = useRef<(PointLight | null)[]>([])
  const slots = useRef<Slot[]>(
    Array.from({ length: SLOTS }, () => ({ source: null, level: 0 })),
  )
  // 매 프레임 새 배열을 만들지 않도록 순위 목록과 선택 표시를 재사용한다.
  const ranked = useRef<Ranked[]>([])
  const wanted = useRef(new Set<Source>())
  useFrame(({ clock }, delta) => {
    const list = ranked.current
    let count = 0
    sources.forEach((source) => {
      if (!source.ready) {
        source.anchor.updateWorldMatrix(true, false)
        source.anchor.getWorldPosition(source.world)
        source.ready = true
      }
      const p = source.props.current
      if (p.gate && p.gate() <= 0) return
      const score = camera.position.distanceTo(source.world) - p.distance
      const entry = (list[count] ??= { source, score })
      entry.source = source
      entry.score = score
      count += 1
    })
    list.length = count
    list.sort((a, b) => a.score - b.score)
    const chosen = wanted.current
    chosen.clear()
    const top = Math.min(count, SLOTS)
    for (let i = 0; i < top; i += 1) chosen.add(list[i].source)

    const k = 1 - Math.exp(-Math.min(delta, 0.1) * 8)
    slots.current.forEach((slot, index) => {
      const light = lights.current[index]
      if (!light) return
      if (slot.source && !chosen.has(slot.source) && slot.level < 0.01) {
        slot.source = null
        slot.level = 0
      }
      if (!slot.source) {
        for (let i = 0; i < top; i += 1) {
          const candidate = list[i].source
          if (slots.current.some((other) => other.source === candidate))
            continue
          const p = candidate.props.current
          slot.source = candidate
          light.position.copy(candidate.world)
          light.color.set(p.color)
          light.distance = p.distance
          light.decay = p.decay ?? 2
          break
        }
      }
      const source = slot.source
      if (!source) {
        light.intensity = 0
        return
      }
      slot.level += ((chosen.has(source) ? 1 : 0) - slot.level) * k
      const p = source.props.current
      let flicker = 1
      if (p.flicker !== undefined) {
        const t = clock.elapsedTime + p.flicker
        flicker =
          0.88 + 0.08 * Math.sin(t * 7.3) + 0.06 * Math.sin(t * 12.9 + 1.7)
      }
      light.intensity = p.intensity * slot.level * flicker
    })
  })
  return (
    <>
      {Array.from({ length: SLOTS }, (_, index) => (
        <pointLight
          key={index}
          ref={(light) => {
            lights.current[index] = light
          }}
          intensity={0}
        />
      ))}
    </>
  )
}
