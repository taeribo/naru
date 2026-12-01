import { useId } from 'react'
import './lantern.css'

export type LanternStage = 'dark' | 'swinging' | 'lit'

/** 흔들리는 시간(ms). 끝날 즈음 불이 켜진다(lantern.css의 흔들림과 같다). */
export const LANTERN_SWING_MS = 1000

/** 대나무 살 11줄: 몸통을 따라 아래로 살짝 휘고, 위아래로 갈수록 좁아진다. */
const RIBS = Array.from({ length: 11 }, (_, index) => {
  const t = (index + 1) / 12
  const y = 26 + t * 148
  const half = 74 * Math.sqrt(1 - ((t - 0.5) * 2) ** 2) + 6
  return `M${100 - half} ${y} Q100 ${y + 7} ${100 + half} ${y}`
})

/**
 * 입장 화면의 종이 등불(초친). 꺼진 채 매달려 있다가 톡 치면 흔들리며 불이 켜지고,
 * 등 위에 오늘의 이름이 먹으로 쓴 듯 비친다(꾸밈말은 작게, 동물 이름은 크게).
 */
export function Lantern({
  stage,
  nickname,
}: {
  stage: LanternStage
  nickname: string
}) {
  const id = useId()
  const lit = stage === 'lit'
  const space = nickname.lastIndexOf(' ')
  return (
    <span className="lantern" data-stage={stage}>
      <span className="lantern__cord" aria-hidden="true" />
      <span className="lantern__body">
        <svg
          className="lantern__paper"
          viewBox="0 0 200 200"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id={`${id}-light`} cx="50%" cy="48%">
              <stop offset="0%" stopColor={lit ? '#fff6dc' : '#d9cfbd'} />
              <stop offset="55%" stopColor={lit ? '#ffcf86' : '#bcae94'} />
              <stop offset="100%" stopColor={lit ? '#d0763a' : '#7d6e58'} />
            </radialGradient>
            {/* 한지 결: 잔 노이즈를 종이 모양 안에만 얹는다 */}
            <filter id={`${id}-washi`}>
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.9"
                numOctaves="2"
                seed="4"
              />
              <feColorMatrix values="0 0 0 0 0.35  0 0 0 0 0.22  0 0 0 0 0.12  0 0 0 0.16 0" />
              <feComposite in2="SourceGraphic" operator="in" />
            </filter>
          </defs>
          <ellipse
            cx="100"
            cy="100"
            rx="82"
            ry="80"
            fill={`url(#${id}-light)`}
          />
          <ellipse
            cx="100"
            cy="100"
            rx="82"
            ry="80"
            filter={`url(#${id}-washi)`}
          />
          {RIBS.map((d) => (
            <path
              key={d}
              d={d}
              fill="none"
              stroke={lit ? '#9a4f2266' : '#4a3a2a55'}
              strokeWidth="1.6"
            />
          ))}
          <rect x="62" y="12" width="76" height="16" rx="4" fill="#1d1512" />
          <rect x="62" y="172" width="76" height="16" rx="4" fill="#1d1512" />
          <rect x="66" y="14" width="68" height="2" fill="#ffffff22" />
        </svg>
        {lit && nickname && (
          <span className="lantern__ink" aria-live="polite">
            {space > 0 && <small>{nickname.slice(0, space)}</small>}
            <strong>{nickname.slice(space + 1)}</strong>
          </span>
        )}
      </span>
      <span className="lantern__tassel" aria-hidden="true" />
    </span>
  )
}
