import { useSyncExternalStore } from 'react'
import { OUTFIT_COLORS } from '../scenes/VisitorModel'
import type { OutfitColorId, VisitorOutfit } from '../scenes/VisitorModel'

/**
 * 입장 화면에서 고른 내 닉네임·옷 색과, 등불과 함께 뽑은 차림(기모노/하카마).
 * 이 브라우저에 저장해 다음 방문 때 입장 화면에 미리 채워 둔다.
 * 초안: 아직 서버로 보내지 않아 내 화면에서만 적용된다.
 */
export type VisitorProfile = {
  nickname: string
  color: OutfitColorId
  outfit: VisitorOutfit
}

/** 기모노(여)·하카마(남) 차림을 반반 확률로 뽑는다. */
export function randomOutfit(): VisitorOutfit {
  return Math.random() < 0.5 ? 'kimono' : 'hakama'
}

const KEY = 'naru.profile'
const listeners = new Set<() => void>()

function read(): VisitorProfile | null {
  try {
    const saved = JSON.parse(
      window.localStorage.getItem(KEY) ?? 'null',
    ) as Partial<VisitorProfile> | null
    if (
      typeof saved?.nickname === 'string' &&
      OUTFIT_COLORS.some((option) => option.id === saved.color)
    )
      return {
        nickname: saved.nickname,
        color: saved.color as OutfitColorId,
        // 차림을 저장하기 전 버전의 값이면 새로 뽑는다.
        outfit:
          saved.outfit === 'kimono' || saved.outfit === 'hakama'
            ? saved.outfit
            : randomOutfit(),
      }
  } catch {
    // 저장된 값이 깨졌으면 새로 고른다.
  }
  return null
}

/** 지난번에 고른 값(입장 화면을 미리 채울 때 쓴다). */
export const savedProfile = read()

/** 이번 방문에 입장하며 정한 값. 입장 전에는 null. */
let current: VisitorProfile | null = null

export function enterWithProfile(profile: VisitorProfile) {
  current = profile
  try {
    window.localStorage.setItem(KEY, JSON.stringify(profile))
  } catch {
    // 저장이 막힌 브라우저에서는 이번 방문 동안만 쓴다.
  }
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useVisitorProfile() {
  return useSyncExternalStore(subscribe, () => current)
}
