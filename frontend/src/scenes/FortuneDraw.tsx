import { Html } from '@react-three/drei'
import { useEffect, useRef } from 'react'
import type { WorldPlayer } from '../services/world'
import type { Seat, Snack } from './OnsenTamago'
import {
  FORTUNE_HALL,
  FORTUNE_SCALE,
  FORTUNE_STAND_Z,
  FORTUNE_YAW,
  zoneToWorld,
} from './hallLayout'
import { ZONES } from './terrain'
import { DRAW_SECONDS } from './VisitorModel'
import { playShake, playStickDraw } from '../features/sfx'

/** 운세통 앞(수여소 마루 위)에 서서 운세통을 바라본다. */
const DRAW_SPOT: Seat = {
  ...zoneToWorld(ZONES.fortune, FORTUNE_YAW, FORTUNE_SCALE, 0, FORTUNE_STAND_Z),
  y: FORTUNE_HALL.floor * FORTUNE_SCALE,
  yaw: FORTUNE_YAW,
}
const NOTE_AT = zoneToWorld(
  ZONES.fortune,
  FORTUNE_YAW,
  FORTUNE_SCALE,
  0,
  FORTUNE_STAND_Z,
)

/**
 * 운세 뽑기 동작: 운세뽑기를 고르면 수여소 마루 위로 걸어 들어가 운세통을 흔들어 막대를 뽑고,
 * 그다음 운세 한지(FortunePanel)를 연다. 동작은 내 화면에서만 보인다.
 */
export function FortuneDraw({
  signal,
  visitor,
  snack,
  onSnack,
  onMove,
  onDrawn,
}: {
  /** 운세뽑기를 고를 때마다 1씩 늘어나는 값. */
  signal: number
  visitor: WorldPlayer | undefined
  snack: Snack | null
  onSnack: (snack: Snack | null) => void
  onMove: (x: number, z: number) => void
  onDrawn: () => void
}) {
  const handled = useRef(0)
  const drawn = useRef(onDrawn)
  drawn.current = onDrawn

  useEffect(() => {
    if (!signal || signal === handled.current || !visitor) return
    handled.current = signal
    onSnack({ spot: DRAW_SPOT, arrived: false, pose: 'draw' })
    onMove(DRAW_SPOT.x, DRAW_SPOT.z)
  }, [signal, visitor, onSnack, onMove])

  const mine = snack?.pose === 'draw'
  const drawing = mine && !!snack?.arrived

  useEffect(() => {
    if (!drawing) return
    const timer = window.setTimeout(() => {
      onSnack(null)
      drawn.current()
    }, DRAW_SECONDS * 1000)
    return () => window.clearTimeout(timer)
  }, [drawing, onSnack])

  // VisitorModel의 drawMotion과 맞춘다: 0.5~1.7초 흔들고, 1.8초쯤 기울여 막대를 뽑는다.
  useEffect(() => {
    if (!drawing) return
    const shake = window.setTimeout(() => playShake(1.2), 500)
    const stick = window.setTimeout(playStickDraw, 1800)
    return () => {
      window.clearTimeout(shake)
      window.clearTimeout(stick)
    }
  }, [drawing])

  if (!mine) return null
  return (
    <Html position={[NOTE_AT.x, 4.4, NOTE_AT.z]} center zIndexRange={[3, 0]}>
      <div className="tamago-panel">
        <p className="tamago-panel__note">
          {drawing
            ? '운세통을 흔들어 막대 하나를 뽑는 중…'
            : '수여소 마루로 올라가는 중…'}
        </p>
      </div>
    </Html>
  )
}
