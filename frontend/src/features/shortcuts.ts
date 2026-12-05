/** 키보드 단축키가 동작해도 되는 입력인지. 수정키·IME 조합·입력창 포커스면 건너뛴다. */
export function isShortcut(event: KeyboardEvent, code: string) {
  if (event.code !== code || event.repeat) return false
  if (event.defaultPrevented || event.isComposing) return false
  if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey)
    return false
  const target = event.target
  return !(
    target instanceof HTMLElement &&
    (target.isContentEditable || target.closest('input, textarea, select'))
  )
}

/** 지도·소원·후원 같은 모달이 열려 있는지. */
export function dialogIsOpen() {
  return document.querySelector('dialog[open]') !== null
}
