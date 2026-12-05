import {
  keepNearbyActionVisible,
  nearbyActionPosition,
} from './nearbyActionPosition'
import { Html } from '@react-three/drei'
import { useEffect, useMemo, useState } from 'react'
import type { WorldPlayer } from '../services/world'
import type { Seat, Snack } from './OnsenTamago'
import { DEMIZUYA_PAD } from './hallLayout'
import { DEMIZUYA, DEMIZUYA_SCALE } from './plazaGardenLayout'
import { DRINK_SECONDS } from './VisitorModel'
import { playSpringWater } from '../features/sfx'

/** 돌 수반 앞에서 버튼이 나타나는 거리. */
const NEAR_DISTANCE = 7
/** 수반 서쪽 기둥 사이(수반 안쪽 좌표 x -0.85, 수반 가장자리에서 약 0.9m)에 서서 수반을 바라본다. */
const STAND_LOCAL_X = -0.85
const DRINK_SPOT: Seat = {
  x: DEMIZUYA.x + STAND_LOCAL_X * DEMIZUYA_SCALE[0] * Math.cos(DEMIZUYA.yaw),
  z: DEMIZUYA.z - STAND_LOCAL_X * DEMIZUYA_SCALE[0] * Math.sin(DEMIZUYA.yaw),
  y: DEMIZUYA_PAD.top * DEMIZUYA_SCALE[1],
  yaw: DEMIZUYA.yaw - Math.PI / 2,
}

/** 마시고 난 뒤 잠깐 보이는 한마디. 매번 하나를 고른다. */
const AFTERTASTES = [
  '시린 샘물이 목을 타고 내려가며 정신이 맑아져요',
  '겨울 샘물 맛이 달큰하게 남아요',
  '한 모금에 묵은 마음까지 씻겨 내려가요',
]

type Stage = 'idle' | 'walking' | 'drinking' | 'done'

/**
 * 데미즈야 샘물 마시기: 수반 가까이 가면 버튼이 나타난다.
 * 누르면 수반 앞으로 걸어가 대나무 국자로 물을 떠 마신다. 내 화면에서만 보이고 서버에 남기지 않는다.
 */
export function DrinkWater({
  visitor,
  snack,
  onSnack,
  onMove,
}: {
  visitor: WorldPlayer | undefined
  snack: Snack | null
  onSnack: (snack: Snack | null) => void
  onMove: (x: number, z: number) => void
}) {
  const [stage, setStage] = useState<Stage>('idle')
  const [line, setLine] = useState(0)
  const near =
    !!visitor &&
    Math.hypot(visitor.x - DEMIZUYA.x, visitor.z - DEMIZUYA.z) < NEAR_DISTANCE
  const mine = snack?.pose === 'drink'
  const drinking = mine && !!snack?.arrived

  // 걸어가다 다른 체험을 고르거나 자리를 뜨면 처음으로 돌아간다.
  useEffect(() => {
    if ((stage === 'walking' || stage === 'drinking') && !mine) setStage('idle')
  }, [stage, mine])

  useEffect(() => {
    if (!drinking) return
    setStage('drinking')
    // 국자가 물에 닿고 입으로 올라가는 동작에 맞춰 각각 한 번만 재생한다.
    const scoop = window.setTimeout(() => playSpringWater('scoop'), 850)
    const sip = window.setTimeout(() => playSpringWater('sip'), 2050)
    const timer = window.setTimeout(() => {
      onSnack(null)
      setLine(Math.floor(Math.random() * AFTERTASTES.length))
      setStage('done')
    }, DRINK_SECONDS * 1000)
    return () => {
      window.clearTimeout(timer)
      window.clearTimeout(scoop)
      window.clearTimeout(sip)
    }
  }, [drinking, onSnack])

  useEffect(() => {
    if (stage !== 'done') return
    const timer = window.setTimeout(() => setStage('idle'), 3800)
    return () => window.clearTimeout(timer)
  }, [stage])

  const label = useMemo(
    () =>
      [DEMIZUYA.x, 3.7 * DEMIZUYA_SCALE[1], DEMIZUYA.z] as [
        number,
        number,
        number,
      ],
    [],
  )

  function drink() {
    setStage('walking')
    onSnack({ spot: DRINK_SPOT, arrived: false, pose: 'drink' })
    onMove(DRINK_SPOT.x, DRINK_SPOT.z)
  }

  const show =
    stage === 'walking' ||
    stage === 'drinking' ||
    stage === 'done' ||
    (near && !snack)
  if (!show) return null
  return (
    <Html
      position={label}
      center
      zIndexRange={[3, 0]}
      onOcclude={stage === 'idle' ? keepNearbyActionVisible : undefined}
      calculatePosition={
        stage === 'drinking'
          ? (_object, _camera, size) => [size.width / 2, size.height - 150]
          : stage === 'idle'
            ? nearbyActionPosition
            : undefined
      }
      style={{ pointerEvents: stage === 'idle' ? 'auto' : 'none' }}
    >
      <div className="tamago-panel">
        {stage === 'walking' ? (
          <p className="tamago-panel__note">돌 수반 앞으로 가는 중…</p>
        ) : stage === 'drinking' ? (
          <p className="tamago-panel__note">
            대나무 국자로 샘물을 떠 올리는 중…
          </p>
        ) : stage === 'done' ? (
          <p className="tamago-panel__note">{AFTERTASTES[line]}</p>
        ) : (
          <button
            type="button"
            className="zone-label nearby-action"
            onClick={drink}
          >
            <strong>샘물 한 모금</strong>
            <span>대나무 국자로 떠 마셔요</span>
          </button>
        )}
      </div>
    </Html>
  )
}
