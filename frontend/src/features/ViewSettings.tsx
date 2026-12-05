import { useEffect, useRef, useState } from 'react'
import { IS_PHONE } from '../scenes/device'

/** 화면 설정: 전체 화면 켜기·끄기. 전체 화면을 지원하지 않는 휴대폰에서는 버튼을 그리지 않는다. */
export function ViewSettings() {
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const [fullscreen, setFullscreen] = useState(!!document.fullscreenElement)
  const canFullscreen = document.fullscreenEnabled

  useEffect(() => {
    const sync = () => setFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])

  if (IS_PHONE && !canFullscreen) return null

  function close() {
    dialog.current?.close()
    trigger.current?.focus()
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen()
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="corner-button"
        aria-label="화면 설정"
        title="화면 설정"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
        </svg>
        <small>화면</small>
      </button>
      <dialog
        ref={dialog}
        className="plaza-panel view-panel"
        aria-labelledby="view-title"
        onCancel={(event) => {
          event.preventDefault()
          close()
        }}
      >
        <div className="panel-heading">
          <h2 id="view-title">화면 설정</h2>
          <button type="button" className="plaza-button" onClick={close}>
            닫기
          </button>
        </div>
        {canFullscreen && (
          <div className="view-row">
            <span>전체 화면</span>
            <button
              type="button"
              className="plaza-button"
              aria-pressed={fullscreen}
              onClick={toggleFullscreen}
            >
              {fullscreen ? '끄기' : '켜기'}
            </button>
          </div>
        )}
      </dialog>
    </>
  )
}
