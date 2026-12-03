import type { BathEntry } from './OnsenBath'

/**
 * 둘째 탕(바위 탕): 첫 탕 남쪽 마당에 앉는 자연석 노천탕. 긴 쪽이 남북으로 놓이고,
 * 돌계단은 북쪽(첫 탕·입구 계단 쪽)에서 들어간다. 좌표계는 첫 탕과 같은 방식(탕과 함께 돌아가는 로컬)이다.
 */
export const ROCK_BATH = {
  x: 70.5,
  z: 11.2,
  yaw: -Math.PI / 2,
  a: 8.4,
  b: 6.4,
} as const

export const ROCK_BATH_ENTRY: BathEntry = {
  z: 0,
  halfWidth: 0.85,
  steps: [
    { from: -10.6, to: -10.1, top: 0.28 },
    { from: -10.1, to: -9.6, top: 0.56 },
    { from: -9.6, to: -9.1, top: 0.84 },
    { from: -9.1, to: -7.2, top: 1.14 },
    { from: -7.2, to: -6.7, top: 0.7 },
    { from: -6.7, to: -6.2, top: 0.36 },
  ],
}
