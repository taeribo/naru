import { useSyncExternalStore } from 'react'

/** 3D 장면이 처음 그려졌는지. 입장 화면에서 준비 상태를 보여 줄 때 쓴다. */
let ready = false
const listeners = new Set<() => void>()

export function markSceneReady() {
  if (ready) return
  ready = true
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useSceneReady() {
  return useSyncExternalStore(subscribe, () => ready)
}
