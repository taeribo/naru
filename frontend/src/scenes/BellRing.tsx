import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import type { MeshStandardMaterial, Object3D } from 'three'
import {
  bellGame,
  settleSeconds,
  thrustSeconds,
  useBellGame,
} from '../features/bellGame'
import { playBell } from '../features/bellSound'
import type { WorldPlayer } from '../services/world'
import type { Seat, Snack } from './OnsenTamago'
import { ZONES } from './terrain'
import { BELL_SCALE, BELL_TOWER, BELL_YAW, bellCord } from './hallLayout'
import { ISLAND_BELL, ISLAND_TOP } from './waterGardenLayout'

/**
 * 종각(Halls.tsx의 BellHall)에서 흔들 수 있게 등록해 두는 부품.
 * striker는 당목과 밧줄, bell은 범종으로 둘 다 위쪽 매듭을 축으로 x축 회전한다.
 * cord는 아래로 늘어진 당줄(길이 방향 scale.y), knob은 그 끝 매듭(position.y)이다.
 */
export const bellParts: {
  striker: Object3D | null
  bell: Object3D | null
  bellMaterial: MeshStandardMaterial | null
  cord: Object3D | null
  knob: Object3D | null
} = {
  striker: null,
  bell: null,
  bellMaterial: null,
  cord: null,
  knob: null,
}

/** 종루 구역의 놓임새(hallLayout.ts). */
const HALL_YAW = BELL_YAW
const HALL_SCALE = BELL_SCALE
/** 종루 기단 윗면 높이(섬 지면 + 기단 높이). 발이 묻히지 않게 이 위에 선다. */
const PAD_TOP = ISLAND_TOP + ISLAND_BELL.podium

/** 종 오른쪽(구역 +x)에 서서 왼쪽(종)을 바라본다. */
const RING_SPOT: Seat = {
  x: ZONES.bell[0] + Math.cos(HALL_YAW) * BELL_TOWER.standX * HALL_SCALE,
  z: ZONES.bell[1] - Math.sin(HALL_YAW) * BELL_TOWER.standX * HALL_SCALE,
  y: PAD_TOP,
  yaw: HALL_YAW + Math.PI / 2,
}

/** 가득 당겼을 때 당목이 뒤로 젖혀지는 각도. */
const PULLED_BACK = -0.25
/** 당목이 종에 닿는 각도. */
const HIT_ANGLE = 0.1

const smooth = (t: number) => {
  const clamped = Math.min(1, Math.max(0, t))
  return clamped * clamped * (3 - 2 * clamped)
}

/**
 * 종 울리기 동작: 종 울리기를 누르면 당줄 앞으로 걸어가 줄을 잡는다.
 * 누르고 있는 동안(BellGauge) 줄을 당겨 당목이 젖혀지고, 놓으면 세기만큼 크게 휘둘러 종을 친다.
 * 당목이 닿는 순간 세기에 맞춰 소리가 나고 범종이 흔들린다.
 */
export function BellRing({
  signal,
  visitor,
  snack,
  onSnack,
  onMove,
}: {
  /** 종 울리기를 누를 때마다 1씩 늘어나는 값. */
  signal: number
  visitor: WorldPlayer | undefined
  snack: Snack | null
  onSnack: (snack: Snack | null) => void
  onMove: (x: number, z: number) => void
}) {
  const handled = useRef(0)
  const rang = useRef(false)
  const ended = useRef(false)
  const game = useBellGame()
  const hitAt = useRef(-1)
  const lastPhase = useRef(game.phase)

  useEffect(() => {
    if (!signal || signal === handled.current || !visitor) return
    handled.current = signal
    onSnack({ spot: RING_SPOT, arrived: false, pose: 'ring' })
    onMove(RING_SPOT.x, RING_SPOT.z)
  }, [signal, visitor, onSnack, onMove])

  const ringing = !!snack?.arrived && snack.pose === 'ring'
  useEffect(() => {
    if (!ringing) return
    rang.current = false
    ended.current = false
    bellGame.begin()
    // 다른 곳으로 걸어가 체험이 끊기면 게이지도 닫는다.
    return () => {
      bellGame.cancel()
    }
  }, [ringing])

  // 게이지의 "그만두기"로 닫혔을 때 캐릭터도 자리에서 풀어 준다.
  useEffect(() => {
    // 게이지가 열려 있다가(idle이 아니던 상태에서) 닫힌 경우만 '그만두기'로 본다.
    if (ringing && lastPhase.current !== 'idle' && game.phase === 'idle')
      onSnack(null)
    // '다시 치기'는 새 판을 열자마자 당기기 시작하므로 ready를 거치지 않을 수 있다.
    // 새 판이 열리면 울림·마무리 표시를 처음으로 되돌린다.
    if (game.phase === 'ready' || game.phase === 'charging') {
      rang.current = false
      ended.current = false
    }
    lastPhase.current = game.phase
  }, [ringing, game.phase, onSnack])

  useFrame(({ clock }) => {
    const now = clock.elapsedTime
    const { striker, bell, bellMaterial, cord, knob } = bellParts
    const current = bellGame.get()
    let pulled = 0
    if (
      ringing &&
      (current.phase === 'ready' || current.phase === 'charging')
    ) {
      pulled = smooth(bellGame.charge())
      if (striker)
        striker.rotation.x += (PULLED_BACK * pulled - striker.rotation.x) * 0.3
    } else if (ringing && current.phase === 'struck') {
      const time = (performance.now() - current.strikeAt) / 1000
      const dash = thrustSeconds(current.power)
      const from = PULLED_BACK * smooth(current.power)
      pulled = current.power * (1 - smooth(time / (dash * 0.6)))
      if (striker) {
        if (time < dash) {
          striker.rotation.x = from + (HIT_ANGLE - from) * smooth(time / dash)
        } else {
          // 맞고 튕겨 나와 잦아든다. 세게 칠수록 오래 흔들린다.
          const after = time - dash
          striker.rotation.x =
            HIT_ANGLE *
            Math.cos(after * 7) *
            Math.exp(-after * (2.6 - 1.4 * current.power))
        }
      }
      if (time >= dash && !rang.current) {
        rang.current = true
        hitAt.current = now
        void playBell({
          power: current.force,
          perfect: current.result === 'perfect',
        }).catch(() => {})
      }
      if (time >= settleSeconds(current.power) && !ended.current) {
        ended.current = true
        // 자리를 뜨지 않고 당줄 앞에 선 채로 '다시 치기'를 기다린다.
        bellGame.finish()
      }
    } else if (striker && striker.rotation.x !== 0) {
      striker.rotation.x *= 0.9
      if (Math.abs(striker.rotation.x) < 0.001) striker.rotation.x = 0
    }
    // 당줄은 당목 뒤끝에 묶여 있어, 당목이 젖혀지면 윗끝이 따라가고 줄을 당기면 길어진다.
    const { ax, ay, kx, ky } = bellCord(
      striker ? striker.rotation.x : 0,
      pulled,
    )
    if (cord) {
      cord.position.set(ax, ay, 0)
      cord.rotation.z = Math.atan2(kx - ax, ay - ky)
      cord.scale.y = Math.hypot(kx - ax, ay - ky)
    }
    if (knob) knob.position.set(kx, ky, 0)
    // 맞은 범종은 세기만큼 흔들리다 멈추고, 맑게 울리면 은은히 빛난다.
    if (bell && hitAt.current >= 0) {
      const after = now - hitAt.current
      const power = current.force
      const decay = 1.1 - 0.6 * power
      bell.rotation.x =
        (0.015 + 0.075 * power) *
        Math.sin(after * 3.2) *
        Math.exp(-after * decay)
      if (bellMaterial) {
        const glow = current.result === 'perfect' ? 1.4 : 0.35 * power
        bellMaterial.emissiveIntensity = glow * Math.exp(-after * 0.9)
      }
      if (after > 3.9 / decay) {
        bell.rotation.x = 0
        if (bellMaterial) bellMaterial.emissiveIntensity = 0
        hitAt.current = -1
      }
    }
  })

  return null
}
