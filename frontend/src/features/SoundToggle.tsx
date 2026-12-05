import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import {
  DEFAULT_MIX,
  setCategoryMix,
  startAmbience,
  stopAmbience,
} from './ambience'
import type { CategoryMix, SoundCategory } from './ambience'

const STORAGE_KEY = 'naru.sound'
const MIX_KEY = 'naru.sound.mix'

function savedChoice() {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'on'
  } catch {
    return false
  }
}

function savedMix(): Record<SoundCategory, CategoryMix> {
  const mix = { music: { ...DEFAULT_MIX.music }, sfx: { ...DEFAULT_MIX.sfx } }
  try {
    const saved = JSON.parse(localStorage.getItem(MIX_KEY) ?? '{}') as Partial<
      Record<SoundCategory, Partial<CategoryMix>>
    >
    for (const category of ['music', 'sfx'] as const) {
      const value = saved[category]
      if (typeof value?.on === 'boolean') mix[category].on = value.on
      if (typeof value?.volume === 'number')
        mix[category].volume = Math.min(1, Math.max(0, value.volume))
    }
  } catch {
    // 저장된 값이 없거나 읽지 못하면 기본값을 쓴다.
  }
  return mix
}

const CATEGORIES: {
  id: SoundCategory
  title: string
  detail: string
  icon: ReactNode
}[] = [
  {
    id: 'music',
    title: '배경 음악',
    detail: '새해 음악과 성 안 노 공연',
    icon: (
      <path d="M9 18V6.5l10-2V16M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Zm10-2a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z" />
    ),
  },
  {
    id: 'sfx',
    title: '효과음',
    detail: '발소리·물소리와 체험 소리, 종소리',
    icon: (
      <path d="M12 4a5 5 0 0 0-5 5v3.5L5.5 15h13L17 12.5V9a5 5 0 0 0-5-5Zm-2 13.5a2 2 0 0 0 4 0" />
    ),
  },
]

/**
 * 오른쪽 위 소리 버튼과 소리 설정 패널("내가 듣는 소리").
 * 전체 소리를 켜고 끄고, 배경 음악·효과음을 따로 켜고 끄거나 음량을 바꾼다.
 * 기본은 꺼짐이고 선택은 다음 방문에도 기억한다. 브라우저는 사용자가 화면을 누르기 전에는
 * 소리를 막으므로, 저장된 선택이 켜짐이면 첫 터치·클릭 때 소리를 시작한다.
 */
export function SoundToggle() {
  const [on, setOn] = useState(savedChoice)
  const [mix, setMix] = useState(savedMix)
  const [open, setOpen] = useState(false)
  const panel = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off')
    } catch {
      // 저장하지 못해도 이번 방문에서는 그대로 동작한다.
    }
    if (!on) {
      stopAmbience()
      return
    }
    const begin = () => startAmbience()
    begin()
    window.addEventListener('pointerdown', begin, { once: true })
    window.addEventListener('keydown', begin, { once: true })
    return () => {
      window.removeEventListener('pointerdown', begin)
      window.removeEventListener('keydown', begin)
    }
  }, [on])

  useEffect(() => {
    setCategoryMix('music', mix.music)
    setCategoryMix('sfx', mix.sfx)
    try {
      localStorage.setItem(MIX_KEY, JSON.stringify(mix))
    } catch {
      // 저장하지 못해도 이번 방문에서는 그대로 동작한다.
    }
  }, [mix])

  useEffect(() => () => stopAmbience(), [])

  function show() {
    setOpen(true)
    panel.current?.showModal()
  }

  function close() {
    panel.current?.close()
    setOpen(false)
    trigger.current?.focus()
  }

  function update(category: SoundCategory, value: Partial<CategoryMix>) {
    setMix((current) => ({
      ...current,
      [category]: { ...current[category], ...value },
    }))
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={on ? 'corner-button' : 'corner-button corner-button--off'}
        aria-label="소리 설정"
        title="소리 설정"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={show}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path
            d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"
            fill="currentColor"
            fillOpacity=".25"
          />
          {on ? (
            <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
          ) : (
            <path d="M16 9.5l5 5M21 9.5l-5 5" />
          )}
        </svg>
        <small>{on ? '소리 켬' : '소리 끔'}</small>
      </button>
      <dialog
        ref={panel}
        className="sound-panel"
        aria-labelledby="sound-panel-title"
        onCancel={(event) => {
          event.preventDefault()
          close()
        }}
        onClick={(event) => {
          if (event.target === panel.current) close()
        }}
      >
        <div className="sound-panel__head">
          <div>
            <h2 id="sound-panel-title">내가 듣는 소리</h2>
            <p>배경 음악과 효과음을 내 취향대로</p>
          </div>
          <button
            type="button"
            role="switch"
            className="sound-switch"
            aria-checked={on}
            aria-label="소리 전체"
            onClick={() => setOn(!on)}
          >
            <span />
          </button>
          <button
            type="button"
            className="sound-panel__close"
            aria-label="소리 설정 닫기"
            onClick={close}
          >
            ×
          </button>
        </div>
        <p className="sound-panel__status">
          {on ? '소리가 켜져 있어요' : '소리가 꺼져 있어요'}
        </p>
        {CATEGORIES.map(({ id, title, detail, icon }) => {
          const value = mix[id]
          const percent = Math.round(value.volume * 100)
          const active = on && value.on
          return (
            <section
              key={id}
              className={active ? 'sound-card' : 'sound-card sound-card--muted'}
              aria-labelledby={`sound-${id}`}
            >
              <div className="sound-card__row">
                <span className="sound-card__icon" aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    {icon}
                  </svg>
                </span>
                <div className="sound-card__text">
                  <h3 id={`sound-${id}`}>{title}</h3>
                  <p>{detail}</p>
                </div>
                <button
                  type="button"
                  className={
                    value.on
                      ? 'sound-card__toggle'
                      : 'sound-card__toggle sound-card__toggle--off'
                  }
                  aria-pressed={value.on}
                  aria-label={`${title} ${value.on ? '끄기' : '켜기'}`}
                  onClick={() => update(id, { on: !value.on })}
                >
                  {value.on ? '켜짐' : '꺼짐'}
                </button>
              </div>
              <div className="sound-card__slider">
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={percent}
                  aria-label={`${title} 음량`}
                  aria-valuetext={`${percent}%`}
                  style={{ '--fill': `${percent}%` } as CSSProperties}
                  onChange={(event) =>
                    update(id, {
                      volume: Number(event.currentTarget.value) / 100,
                      // 음량을 올리면 꺼져 있던 소리도 다시 켠다.
                      ...(Number(event.currentTarget.value) > 0 && !value.on
                        ? { on: true }
                        : {}),
                    })
                  }
                />
                <output>{percent}%</output>
              </div>
            </section>
          )
        })}
      </dialog>
    </>
  )
}
