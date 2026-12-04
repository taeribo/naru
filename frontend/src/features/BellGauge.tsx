import { useEffect, useRef } from 'react'
import { bellGame, SWEET_HALF, useBellGame, type BellResult } from './bellGame'
import './bellGauge.css'

const RESULT_TEXT: Record<BellResult, string> = {
  perfect: '맑은 울림!',
  strong: '크게 울렸어요',
  medium: '은은하게 울렸어요',
  soft: '작게 울렸어요',
}

/**
 * 종 치기 게이지. 당줄 앞에 서면 나타나 누르고 있는 동안 차오르고, 놓으면 그 세기로 종을 친다.
 * 금빛 구간(매번 달라짐)에서 놓으면 맑은 울림이 난다. 마우스·터치로 누르거나 스페이스바를 쓴다.
 */
export function BellGauge() {
  const game = useBellGame()
  const active = game.phase !== 'idle'
  const fill = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!active) return
    let frame = 0
    const tick = () => {
      if (fill.current)
        fill.current.style.transform = `scaleX(${bellGame.charge()})`
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [active])

  useEffect(() => {
    if (!active) return
    const down = (event: KeyboardEvent) => {
      if (event.code === 'Space') {
        event.preventDefault()
        if (!event.repeat) bellGame.press()
      } else if (event.key === 'Escape') {
        bellGame.cancel()
      }
    }
    const up = (event: KeyboardEvent) => {
      if (event.code === 'Space') bellGame.release()
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [active])

  if (!active) return null
  const struck = game.phase === 'struck'
  const left = (game.sweet - SWEET_HALF) * 100
  return (
    <div className="bell-gauge" role="group" aria-label="종 치기 게이지">
      <p className="bell-gauge__hint" aria-live="polite">
        {struck && game.result
          ? RESULT_TEXT[game.result]
          : game.phase === 'charging'
            ? '금빛 구간에서 놓으세요'
            : '당줄을 길게 누르세요'}
      </p>
      <button
        type="button"
        className="bell-gauge__track"
        disabled={struck}
        aria-label="당줄 당기기: 누르고 있다가 놓으면 종을 칩니다"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId)
          bellGame.press()
        }}
        onPointerUp={() => bellGame.release()}
        onPointerCancel={() => bellGame.release()}
        onContextMenu={(event) => event.preventDefault()}
      >
        <span
          className="bell-gauge__sweet"
          data-perfect={struck && game.result === 'perfect'}
          style={{ left: `${left}%`, width: `${SWEET_HALF * 200}%` }}
        />
        <span ref={fill} className="bell-gauge__fill" />
      </button>
      <button
        type="button"
        className="plaza-button bell-gauge__cancel"
        onClick={() => bellGame.cancel()}
      >
        그만두기
      </button>
    </div>
  )
}
