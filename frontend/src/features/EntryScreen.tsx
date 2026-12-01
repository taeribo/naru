import { useEffect, useRef, useState } from 'react'
import { randomNickname } from '../scenes/nickname'
import { OUTFIT_COLORS } from '../scenes/VisitorModel'
import type { OutfitColorId } from '../scenes/VisitorModel'
import './entry.css'
import { LANTERN_SWING_MS, Lantern } from './Lantern'
import type { LanternStage } from './Lantern'
import { useSceneReady } from './sceneReady'
import { enterWithProfile, randomOutfit, savedProfile } from './visitorProfile'

/**
 * 첫 화면 '등불 아래': 카드 없이 풍경 위에 종이 등불을 띄운다.
 * 등불을 톡 치면 흔들리며 불이 켜지고 오늘의 이름이 비친다. 옷 색을 고른 뒤 축제에 들어간다.
 * 입장한 뒤에는 이번 방문 동안 이름과 옷 색을 바꾸지 않는다.
 * 고르는 동안 뒤에서 3D 장면을 미리 불러온다.
 */
export function EntryScreen() {
  // 지난번에 쓴 이름이 있으면 이미 켜진 등불로 보여 준다.
  const [nickname, setNickname] = useState<string | null>(
    () => savedProfile?.nickname ?? null,
  )
  const [stage, setStage] = useState<LanternStage>(() =>
    savedProfile ? 'lit' : 'dark',
  )
  const [color, setColor] = useState<OutfitColorId>(
    () => savedProfile?.color ?? 'blue',
  )
  // 차림(기모노/하카마)은 이름과 함께 등불을 칠 때마다 새로 뽑는다.
  const [outfit, setOutfit] = useState(
    () => savedProfile?.outfit ?? randomOutfit(),
  )
  const timer = useRef<number | undefined>(undefined)
  const ready = useSceneReady()
  const lit = stage === 'lit' && nickname !== null

  useEffect(() => () => window.clearTimeout(timer.current), [])

  function tap() {
    if (stage === 'swinging') return
    setStage('swinging')
    timer.current = window.setTimeout(() => {
      setNickname((last) => randomNickname(last ?? undefined))
      setOutfit(randomOutfit())
      setStage('lit')
    }, LANTERN_SWING_MS)
  }

  return (
    <div className="entry">
      <form
        className="entry__stage"
        aria-labelledby="entry-title"
        onSubmit={(event) => {
          event.preventDefault()
          if (lit) enterWithProfile({ nickname, color, outfit })
        }}
      >
        <div className="entry__lightpool" data-lit={lit} aria-hidden="true" />
        <h1 id="entry-title" className="entry__title">
          새 해
        </h1>

        <button
          type="button"
          className="entry__lantern"
          onClick={tap}
          aria-label={
            lit ? '등불 다시 쳐서 이름 바꾸기' : '등불 쳐서 이름 밝히기'
          }
        >
          <Lantern stage={stage} nickname={nickname ?? ''} />
        </button>
        <p className="entry__caption">
          {lit ? '톡 치면 다른 이름이 비쳐요' : '등불을 톡 쳐 보세요'}
        </p>

        <div className="entry__swatches" role="radiogroup" aria-label="옷 색">
          {OUTFIT_COLORS.map((option) => (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={color === option.id}
              aria-label={option.label}
              title={option.label}
              className="entry__swatch"
              style={{ background: option.swatch }}
              onClick={() => setColor(option.id)}
            />
          ))}
          <span className="entry__swatch-name">
            {OUTFIT_COLORS.find((option) => option.id === color)?.label}
          </span>
        </div>

        <button type="submit" className="entry__enter" disabled={!lit}>
          축제 입장하기
        </button>

        <p className="entry__status" role="status">
          {ready ? '풍경이 준비됐어요' : '풍경을 불러오는 중…'}
        </p>
        <p className="entry__help">
          <span className="only-mouse">
            바닥 클릭으로 이동 · 드래그로 둘러보기 · 휠로 확대·축소
          </span>
          <span className="only-touch">
            톡 눌러 이동 · 오른쪽 아래 원으로 조종 · 두 손가락으로 확대
          </span>
        </p>
      </form>
    </div>
  )
}
