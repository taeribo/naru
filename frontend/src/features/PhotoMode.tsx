import { useEffect, useRef, useState } from 'react'
import { IS_PHONE } from '../scenes/device'
import { PHOTO_POSES } from '../scenes/VisitorModel'
import type { PhotoPose } from '../scenes/VisitorModel'
import {
  photoMode,
  usePhotoMode,
  usePhotoPose,
  usePhotoSelfie,
} from './photoState'
import { playShutter } from './sfx'
import './photo.css'

const POSE_LABELS: Record<PhotoPose, string> = {
  v: '브이',
  wave: '손 흔들기',
  heart: '볼하트',
  cheer: '만세',
  bow: '인사',
}

/**
 * 아이폰·아이패드: 브라우저 내려받기는 '파일' 앱으로 가서 사진 앱에 남지 않는다.
 * 이때는 공유 시트의 '이미지 저장'으로 사진 앱에 넣는다.
 */
const IS_IOS =
  !/Android/i.test(navigator.userAgent) &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
    // 아이패드(iPadOS)는 맥처럼 보이므로 터치 지점 수로 가린다.
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))

function fileName() {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return `naru-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}.jpg`
}

/** 기기에 파일로 내려받는다(PC·안드로이드는 다운로드 폴더, 안드로이드는 갤러리에도 보인다). */
function downloadPhoto(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 4000)
}

/** 공유 시트로 보낸다(사진 앱에 저장, 메신저로 보내기). 공유를 못 하면 내려받기로 대신한다. */
async function sharePhoto(blob: Blob, name: string) {
  const file = new File([blob], name, { type: 'image/jpeg' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
    }
  }
  downloadPhoto(blob, name)
}

/** 오른쪽 위 사진 버튼. 누르면 사진 모드로 들어간다. */
export function PhotoButton({
  disabled,
  onOpen,
}: {
  disabled: boolean
  onOpen: () => void
}) {
  return (
    <button
      type="button"
      className="corner-button"
      aria-label="사진 찍기"
      disabled={disabled}
      onClick={() => {
        onOpen()
        photoMode.set(true)
      }}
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
          d="M4 8.5h3l1.6-2.3h6.8L17 8.5h3v10H4z"
          fill="currentColor"
          fillOpacity=".25"
        />
        <circle cx="12" cy="13.3" r="3.3" />
      </svg>
      <small>사진</small>
    </button>
  )
}

/**
 * 사진 모드 화면: 다른 버튼과 이름표를 걷어 내고 삼분할 안내선만 남긴다.
 * 끌어서 돌리고, 두 손가락(PC는 휠)으로 당기고, 두 손가락으로 끌거나(PC는 오른쪽 버튼) 화면을 옮겨 구도를 잡는다.
 * 셀카를 켜면 카메라가 내 캐릭터 앞으로 돌아와 얼굴을 마주 보고, 포즈를 고르면 내 캐릭터가 자세를 잡는다.
 * 찰칵하면 틀 안쪽만 사진으로 나오고 바로 기기에 저장된다(아이폰은 '사진 앱에 저장' 버튼으로).
 */
export function PhotoMode() {
  const active = usePhotoMode()
  const selfie = usePhotoSelfie()
  const pose = usePhotoPose()
  const frame = useRef<HTMLDivElement>(null)
  const [photo, setPhoto] = useState<{
    blob: Blob
    url: string
    name: string
  } | null>(null)
  const [flash, setFlash] = useState(0)
  const [busy, setBusy] = useState(false)
  const [posing, setPosing] = useState(false)
  const shutterButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!active) return
    shutterButton.current?.focus()
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        photoMode.set(false)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [active])

  useEffect(() => {
    if (active) return
    setPosing(false)
    setPhoto((current) => {
      if (current) URL.revokeObjectURL(current.url)
      return null
    })
  }, [active])

  if (!active) return null

  async function shoot() {
    if (busy) return
    setBusy(true)
    setPosing(false)
    playShutter()
    setFlash((count) => count + 1)
    const blob = await photoMode.take(
      frame.current?.getBoundingClientRect() ?? null,
    )
    setBusy(false)
    if (!blob) return
    const name = fileName()
    // 찍자마자 기기에 저장한다. 아이폰은 내려받기가 사진 앱에 남지 않아 버튼으로 저장한다.
    if (!IS_IOS) downloadPhoto(blob, name)
    setPhoto({ blob, name, url: URL.createObjectURL(blob) })
  }

  function again() {
    setPhoto((current) => {
      if (current) URL.revokeObjectURL(current.url)
      return null
    })
    window.setTimeout(() => shutterButton.current?.focus())
  }

  return (
    <div className="photo-mode" role="dialog" aria-label="사진 찍기">
      <div ref={frame} className="photo-mode__frame" aria-hidden="true">
        <span className="photo-mode__grid" />
      </div>
      {flash > 0 && <div key={flash} className="photo-mode__flash" />}
      {photo ? (
        <div className="photo-mode__result">
          <img src={photo.url} alt="방금 찍은 사진" />
          <p className="photo-mode__saved" role="status">
            {IS_IOS
              ? '아래 버튼으로 사진 앱에 저장하세요. 사진을 길게 눌러도 저장할 수 있어요.'
              : IS_PHONE
                ? '휴대폰에 저장했어요 (다운로드·갤러리)'
                : '사진을 저장했어요 (다운로드 폴더)'}
          </p>
          <div className="photo-mode__actions">
            {IS_IOS ? (
              <button
                type="button"
                className="plaza-button photo-mode__primary"
                onClick={() => void sharePhoto(photo.blob, photo.name)}
              >
                사진 앱에 저장
              </button>
            ) : IS_PHONE ? (
              <button
                type="button"
                className="plaza-button"
                onClick={() => void sharePhoto(photo.blob, photo.name)}
              >
                공유하기
              </button>
            ) : null}
            <button
              type="button"
              className="plaza-button photo-mode__primary"
              onClick={again}
            >
              계속 찍기
            </button>
          </div>
        </div>
      ) : (
        <>
          {posing ? (
            <div
              className="photo-mode__poses"
              role="group"
              aria-label="포즈 고르기"
            >
              <button
                type="button"
                aria-pressed={pose === null}
                onClick={() => photoMode.setPose(null)}
              >
                기본
              </button>
              {PHOTO_POSES.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={pose === name}
                  onClick={() => photoMode.setPose(name)}
                >
                  {POSE_LABELS[name]}
                </button>
              ))}
            </div>
          ) : (
            <p className="photo-mode__hint">
              {IS_PHONE
                ? '끌어서 돌리고, 두 손가락으로 당기거나 옮겨 구도를 잡아 보세요'
                : '끌어서 돌리고, 휠로 당기고, 오른쪽 버튼으로 끌어 옮겨 보세요'}
            </p>
          )}
          <button
            type="button"
            className="photo-mode__side photo-mode__side--left"
            aria-pressed={selfie}
            onClick={() => photoMode.setSelfie(!selfie)}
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
              <path d="M4 8.5h3l1.6-2.3h6.8L17 8.5h3v10H4z" />
              <path d="M9.2 13.6a3 3 0 0 1 5.3-1.9M14.8 13a3 3 0 0 1-5.3 1.9" />
              <path d="M14.6 9.9l-.1 1.8-1.8-.1M9.4 16.7l.1-1.8 1.8.1" />
            </svg>
            <span>{selfie ? '풍경' : '셀카'}</span>
          </button>
          <button
            ref={shutterButton}
            type="button"
            className="photo-mode__shutter"
            aria-label="찰칵, 사진 찍고 저장하기"
            disabled={busy}
            onClick={() => void shoot()}
          >
            <span />
          </button>
          <button
            type="button"
            className="photo-mode__side photo-mode__side--right"
            aria-expanded={posing}
            aria-pressed={pose !== null}
            onClick={() => setPosing((open) => !open)}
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
              <circle cx="12" cy="5.2" r="2.2" />
              <path d="M12 8.2v6.3M12 14.5l-3 5M12 14.5l3 5M5.5 6.5L12 10l6.5-3.5" />
            </svg>
            <span>{pose ? POSE_LABELS[pose] : '포즈'}</span>
          </button>
        </>
      )}
      <button
        type="button"
        className="plaza-button photo-mode__exit"
        onClick={() => photoMode.set(false)}
      >
        사진 모드 나가기
      </button>
    </div>
  )
}
