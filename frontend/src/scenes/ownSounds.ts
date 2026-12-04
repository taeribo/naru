import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import { MathUtils } from 'three'
import type { Group } from 'three'
import { playFootstep, setLoop, stopLoop } from '../features/sfx'
import { footSurface } from './footSurface'
import { distanceToOutline, isNearWater } from './riverLayout'

const WATER_RANGE = 1
const WATER_CHECK_INTERVAL = 0.12
function streamVolume(x: number, y: number, z: number) {
  if (y >= 1.5 || !isNearWater(x, z, WATER_RANGE)) return 0
  const distance = distanceToOutline(x, z)
  return (1 - MathUtils.smoothstep(distance, 0.15, WATER_RANGE)) * 0.455
}

/** VisitorModel의 걷기 위상 속도(phase += delta * 9 * 걷기 세기)와 같다. 위상 π마다 한 걸음. */
const STEP_RATE = 9
/**
 * 계단으로 보는 오르내림 빠르기(m/s). 걷기 약 2.2m/s에 계단 기울기(단 높이/디딤폭 약 0.5)를 곱하면
 * 1m/s 안팎이라, 경사로·발밑 높이 보정의 작은 흔들림과 구분되게 이보다 낮게 잡는다.
 */
const STAIR_CLIMB = 0.35
/** 계단에서 벗어난 뒤에도 잠깐(초) 계단으로 본다. 층계참에서 발소리가 바뀌어 튀지 않게. */
const STAIR_HOLD = 0.4

/**
 * 내 캐릭터가 내는 소리: 걸음마다 발밑(눈·돌·마루)에 맞는 발소리, 계단에서는 돌 발소리,
 * 썰매를 탈 때 눈 위를 미끄러지는 소리. 온천 탕 안처럼 물속에서는 발소리를 내지 않는다.
 * motion은 PlazaVisitors가 실제로 움직인 거리로 정한 걷기 세기(0~1)다.
 */
export function useOwnSounds(
  own: boolean,
  group: RefObject<Group | null>,
  motion: RefObject<number>,
  sledding: boolean,
  seated: boolean,
) {
  const stepPhase = useRef(0)
  const last = useRef<{ x: number; y: number; z: number } | null>(null)
  const stairTime = useRef(0)
  const waterTime = useRef(0)

  useEffect(() => {
    if (!own) return
    return () => {
      stopLoop('slide')
      stopLoop('water')
    }
  }, [own])

  useFrame((_state, delta) => {
    if (!own || !group.current || delta <= 0) return
    const { x, y, z } = group.current.position
    waterTime.current -= delta
    if (waterTime.current <= 0) {
      setLoop('water', streamVolume(x, y, z))
      waterTime.current = WATER_CHECK_INTERVAL
    }

    const previous = last.current
    const speed = previous
      ? Math.hypot(x - previous.x, z - previous.z) / delta
      : 0
    const climb = previous ? Math.abs(y - previous.y) / delta : 0
    last.current = { x, y, z }

    // 썰매: 실제로 미끄러진 속도만큼 스윽스윽.
    setLoop('slide', sledding ? Math.min(1, speed / 3) * 0.9 : 0)

    // 걸으면서 높이가 오르내리면 계단이다.
    stairTime.current =
      speed > 0.3 && climb > STAIR_CLIMB
        ? STAIR_HOLD
        : Math.max(0, stairTime.current - delta)

    // 걸음: 걷기 위상이 π를 넘을 때마다 한 번.
    const walking = !sledding && !seated ? (motion.current ?? 0) : 0
    if (walking > 0.05) {
      const before = Math.floor(stepPhase.current / Math.PI)
      stepPhase.current += delta * STEP_RATE * walking
      if (Math.floor(stepPhase.current / Math.PI) !== before) {
        const surface = stairTime.current > 0 ? 'stone' : footSurface(x, z)
        if (surface !== 'water') playFootstep(surface, 0.6 + 0.4 * walking)
      }
    } else {
      // 멈췄다 다시 걸으면 첫 발을 곧 딛는다.
      stepPhase.current = Math.PI * 0.6
    }
  })
}
