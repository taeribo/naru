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
 * 종 치기 패널. 당줄 앞에 서면 나타난다. 게이지는 힘을 보여 주기만 하고,
 * 아래 '당줄 당기기' 버튼을 누르고 있는 동안 게이지가 차오르며 놓으면 그 세기로 종을 친다.
 * 금빛 구간(매번 달라짐)에서 놓으면 맑은 울림이 난다. 마우스·터치로 누르거나 스페이스바를 쓴다.
 * 울림이 끝나면 자리를 뜨지 않고 '다시 치기'로 새 판을 연다. 그만두거나 걸어가면 닫힌다.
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
        if (event.repeat) return
        // 울림이 끝난 뒤에는 스페이스바가 '다시 치기'.
        if (bellGame.get().phase === 'done') bellGame.begin()
        else bellGame.press()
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
  const charging = game.phase === 'charging'
  const done = game.phase === 'done'
  const left = (game.sweet - SWEET_HALF) * 100
  return (
    <div className="bell-gauge" role="group" aria-label="종 치기">
      <p className="bell-gauge__hint" aria-live="polite">
        {(struck || done) && game.result
          ? RESULT_TEXT[game.result]
          : charging
            ? '금빛 구간에서 손을 떼세요'
            : '버튼을 눌러 당줄을 당기세요'}
      </p>
      <div
        className="bell-gauge__track"
        role="meter"
        aria-label="당긴 힘"
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <span
          className="bell-gauge__sweet"
          data-perfect={(struck || done) && game.result === 'perfect'}
          style={{ left: `${left}%`, width: `${SWEET_HALF * 200}%` }}
        />
        <span ref={fill} className="bell-gauge__fill" />
      </div>
      {done ? (
        <button
          type="button"
          className="bell-gauge__pull"
          onClick={() => bellGame.begin()}
        >
          <span className="bell-gauge__pull-title">다시 치기</span>
          <span className="bell-gauge__pull-sub">
            새 금빛 구간으로 한 번 더 울려요
          </span>
        </button>
      ) : (
        <button
          type="button"
          className="bell-gauge__pull"
          data-pulling={charging}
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
          <span className="bell-gauge__pull-title">
            {struck
              ? '종이 울리고 있어요'
              : charging
                ? '당기는 중…'
                : '당줄 당기기'}
          </span>
          <span className="bell-gauge__pull-sub">
            {struck
              ? '잠시만 기다려 주세요'
              : charging
                ? '놓으면 종을 칩니다'
                : '꾹 누르고 있다가 놓으세요 (스페이스바도 가능)'}
          </span>
        </button>
      )}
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
