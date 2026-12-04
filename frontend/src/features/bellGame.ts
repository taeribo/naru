import { useSyncExternalStore } from 'react'

/**
 * 종 치기 게이지 게임. 당줄을 누르고 있으면 게이지가 차고, 놓는 순간의 세기로 종을 친다.
 * 금빛 구간(매번 무작위 자리)에서 놓으면 맑은 울림이 난다.
 * 이 모듈은 상태와 타이밍만 가진다. 동작은 BellRing(당목·범종)과 VisitorModel(팔), 화면은 BellGauge가 맡는다.
 */

/** 게이지가 가득 차는 데 걸리는 시간(초). */
export const CHARGE_SECONDS = 1.5
/** 금빛 구간의 반폭(게이지 0~1 기준). */
export const SWEET_HALF = 0.05
/** 아주 짧게 눌러도 이 세기 밑으로는 내려가지 않는다. */
const MIN_POWER = 0.08

/** done: 울림이 끝나고 당줄 앞에 그대로 서서 '다시 치기'를 기다린다. */
export type BellPhase = 'idle' | 'ready' | 'charging' | 'struck' | 'done'
export type BellResult = 'perfect' | 'strong' | 'medium' | 'soft'

export interface BellGameState {
  phase: BellPhase
  /** 금빛 구간 가운데(0~1). */
  sweet: number
  /** 놓은 순간의 세기(0~1). 게이지와 당기는 동작이 쓴다. */
  power: number
  /**
   * 종이 울리는 힘(0~1). 보통은 power와 같지만, 금빛 구간에서 놓으면 어디서 놓았든 가득 찬 세기로 울린다.
   * 소리·범종 흔들림·울림이 이 값을 쓴다.
   */
  force: number
  result: BellResult | null
  /** 놓은 시각(performance.now, ms). */
  strikeAt: number
}

let state: BellGameState = {
  phase: 'idle',
  sweet: 0.7,
  power: 0,
  force: 0,
  result: null,
  strikeAt: 0,
}
let pressedAt = 0
const listeners = new Set<() => void>()

function set(next: Partial<BellGameState>) {
  state = { ...state, ...next }
  listeners.forEach((listener) => listener())
}

const smooth = (t: number) => {
  const clamped = Math.min(1, Math.max(0, t))
  return clamped * clamped * (3 - 2 * clamped)
}

/** 놓은 뒤 당목이 종에 닿기까지(초). 세게 칠수록 크게 휘둘러 조금 더 걸린다. */
export const thrustSeconds = (power: number) => 0.2 + 0.2 * power
/** 놓은 뒤 동작이 끝나고 자리를 뜨기까지(초). */
export const settleSeconds = (power: number) => 1.1 + 1.7 * power

export const bellGame = {
  get: () => state,
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
  /** 당줄 앞에 도착했다: 새 금빛 구간을 정하고 기다린다. */
  begin() {
    set({
      phase: 'ready',
      sweet: 0.4 + Math.random() * 0.5,
      power: 0,
      force: 0,
      result: null,
    })
  },
  press() {
    if (state.phase !== 'ready') return
    pressedAt = performance.now()
    set({ phase: 'charging' })
  },
  release() {
    if (state.phase !== 'charging') return
    const power = Math.max(MIN_POWER, bellGame.charge())
    const perfect = Math.abs(power - state.sweet) <= SWEET_HALF
    set({
      phase: 'struck',
      power,
      force: perfect ? 1 : power,
      result: perfect
        ? 'perfect'
        : power >= 0.66
          ? 'strong'
          : power >= 0.33
            ? 'medium'
            : 'soft',
      strikeAt: performance.now(),
    })
  },
  /** 울림과 동작이 끝났다: 자리를 뜨지 않고 다시 칠 수 있게 기다린다. */
  finish() {
    if (state.phase === 'struck') set({ phase: 'done' })
  },
  /** 그만두거나 자리를 떠났다. */
  cancel() {
    if (state.phase !== 'idle') set({ phase: 'idle' })
  },
  /** 현재 게이지(0~1). 누르고 있는 동안에만 오른다. */
  charge() {
    if (state.phase === 'charging')
      return Math.min(
        1,
        (performance.now() - pressedAt) / 1000 / CHARGE_SECONDS,
      )
    return state.phase === 'struck' ? state.power : 0
  },
}

export function useBellGame() {
  return useSyncExternalStore(bellGame.subscribe, bellGame.get)
}

/**
 * 종 치는 사람의 팔·몸 동작(VisitorModel). arrived는 당줄 앞에 선 뒤 지난 시간(초).
 * 누르는 동안 줄을 점점 당기고, 놓으면 앞으로 밀어 친 뒤 팔을 내린다.
 */
export function bellArmMotion(arrived: number) {
  const reach = smooth(arrived / 0.5)
  let pull = 0
  let thrust = 0
  let release = 0
  if (state.phase === 'ready' || state.phase === 'charging') {
    pull = smooth(bellGame.charge())
  } else if (state.phase === 'struck') {
    const t = (performance.now() - state.strikeAt) / 1000
    const dash = thrustSeconds(state.power)
    pull = state.power * (1 - smooth(t / (dash * 0.6)))
    thrust =
      (0.45 + 0.55 * state.power) *
      smooth(t / dash) *
      (1 - smooth((t - dash - 0.05) / (0.3 + 0.3 * state.power)))
    release = smooth((t - settleSeconds(state.power) + 0.7) / 0.7)
  } else if (state.phase === 'done') {
    release = 1
  }
  const arms =
    (0.15 + 1.85 * reach + 0.25 * thrust - 0.25 * pull) * (1 - release) +
    0.15 * release
  return { arms, lean: -0.14 * pull + 0.12 * thrust }
}
