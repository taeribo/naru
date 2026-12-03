import { StrictMode, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { startAmbience, stopAmbience } from '../features/ambience'
import {
  playFootstep,
  playKoiPlop,
  playLadleDip,
  playShake,
  playStickDraw,
  setLoop,
  stopLoop,
} from '../features/sfx'
import type { FootSurface, LoopName } from '../features/sfx'

/** 미리듣기 전용: 효과음을 게임 밖에서 하나씩 들어 본다. 게임에는 연결하지 않는다. */

/** 걷는 속도(VisitorModel 위상 9/초 → 한 걸음 약 0.35초)로 발소리를 여러 번. */
function walk(surface: FootSurface) {
  for (let index = 0; index < 6; index += 1)
    window.setTimeout(() => playFootstep(surface, 0.9), index * 350)
}

function feedKoi() {
  for (let index = 0; index < 14; index += 1)
    window.setTimeout(
      () => playKoiPlop(Math.random() < 0.18),
      index * 280 + Math.random() * 120,
    )
}

const SHOTS: { label: string; play: () => void }[] = [
  { label: '발소리 · 눈 (스윽)', play: () => walk('snow') },
  { label: '발소리 · 돌길 (외부)', play: () => walk('stone') },
  { label: '발소리 · 마루 (내부)', play: () => walk('wood') },
  { label: '잉어 먹이 주기', play: feedKoi },
  { label: '온천 달걀 · 국자 넣기', play: playLadleDip },
  {
    label: '운세통 흔들고 막대 뽑기',
    play: () => {
      playShake(1.2)
      window.setTimeout(playStickDraw, 1300)
    },
  },
]

const LOOPS: { name: LoopName; label: string; seconds: number }[] = [
  { name: 'boil', label: '온천 달걀 · 보글보글 삶기', seconds: 5 },
  { name: 'slide', label: '썰매 타기', seconds: 4 },
]

function SfxPreview() {
  const [on, setOn] = useState(false)
  const timers = useRef<number[]>([])
  useEffect(() => () => stopAmbience(), [])

  function enable() {
    startAmbience()
    setOn(true)
  }

  function loop(name: LoopName, seconds: number) {
    setLoop(name, 0.85)
    timers.current.push(window.setTimeout(() => stopLoop(name), seconds * 1000))
  }

  return (
    <main
      style={{
        fontFamily: 'system-ui, sans-serif',
        maxWidth: 520,
        margin: '24px auto',
        padding: '0 16px',
        display: 'grid',
        gap: 10,
      }}
    >
      <h1 style={{ fontSize: 20 }}>효과음 미리듣기</h1>
      <p style={{ margin: 0, color: '#555' }}>
        배경 음악이 함께 켜집니다(게임과 같은 음량 균형). 효과음은 소리를 켜야
        들립니다.
      </p>
      {!on ? (
        <button type="button" onClick={enable}>
          소리 켜기
        </button>
      ) : (
        <>
          {SHOTS.map(({ label, play }) => (
            <button key={label} type="button" onClick={play}>
              {label}
            </button>
          ))}
          {LOOPS.map(({ name, label, seconds }) => (
            <button
              key={name}
              type="button"
              onClick={() => loop(name, seconds)}
            >
              {label} ({seconds}초)
            </button>
          ))}
        </>
      )}
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SfxPreview />
  </StrictMode>,
)
