import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import './arrival.css'

/** 축제 풍경에 맞춘 안내 문구. 1.4초마다 바뀐다. */
const LINES = [
  '눈 덮인 참배길에 첫 발을 딛는 중이에요',
  '도리이 너머로 축제 불빛이 번져요',
  '노점 등롱에 하나둘 불이 들어와요',
  '벚꽃 가지 끝에 눈송이가 내려앉아요',
  '멀리서 온천 김이 피어올라요',
]

const LAMPS = 6
/** 등롱이 하나씩 켜지는 간격(ms). 마지막 하나는 준비가 끝날 때 켜진다. */
const LAMP_MS = 650
const LINE_MS = 1400
/** 이 시간 안에 준비가 끝나면(대개 PC) 화면을 아예 띄우지 않는다. */
const SHOW_AFTER_MS = 300
/** 준비가 끝난 뒤 '도착했어요'를 보여 주고 사라지기까지(ms). */
const FADE_MS = 450

/**
 * '축제 입장하기'를 누른 뒤 풍경 준비와 공간 접속이 끝날 때까지 보여 주는 도착 화면.
 * 처진 줄에 매달린 작은 등롱이 왼쪽부터 하나씩 켜지고, 축제 풍경 문구가 바뀐다.
 */
export function ArrivalScreen({
  nickname,
  done,
}: {
  nickname: string
  /** 장면이 그려지고 공간에 들어갔으면 true. */
  done: boolean
}) {
  const [shown, setShown] = useState(false)
  const [gone, setGone] = useState(false)
  const [lit, setLit] = useState(1)
  const [line, setLine] = useState(0)
  const doneRef = useRef(done)
  doneRef.current = done

  // 잠깐 기다렸다가도 준비가 안 됐을 때만 띄운다.
  useEffect(() => {
    const show = window.setTimeout(() => {
      if (!doneRef.current) setShown(true)
      else setGone(true)
    }, SHOW_AFTER_MS)
    return () => window.clearTimeout(show)
  }, [])

  useEffect(() => {
    if (!shown || done) return
    const lamps = window.setInterval(
      () => setLit((value) => Math.min(LAMPS - 1, value + 1)),
      LAMP_MS,
    )
    const lines = window.setInterval(
      () => setLine((value) => (value + 1) % LINES.length),
      LINE_MS,
    )
    return () => {
      window.clearInterval(lamps)
      window.clearInterval(lines)
    }
  }, [shown, done])

  useEffect(() => {
    if (!shown || !done) return
    const hide = window.setTimeout(() => setGone(true), FADE_MS)
    return () => window.clearTimeout(hide)
  }, [shown, done])

  if (!shown || gone) return null
  return (
    <div className="arrive" data-done={done} role="status" aria-live="polite">
      <p className="arrive__name">
        <b>{nickname}</b> 님이 축제에 들어서고 있어요
      </p>
      <div className="arrive__rope" aria-hidden="true">
        {Array.from({ length: LAMPS }, (_, index) => (
          <span
            key={index}
            className="arrive__lamp"
            data-lit={done || index < lit}
            style={
              {
                '--sag': `${Math.sin(((index + 0.5) / LAMPS) * Math.PI) * 14}px`,
              } as CSSProperties
            }
          />
        ))}
      </div>
      <p className="arrive__line" key={done ? 'done' : line}>
        {done ? '축제에 도착했어요' : LINES[line]}
      </p>
    </div>
  )
}
