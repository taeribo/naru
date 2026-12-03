import type { BathEntry } from './OnsenBath'

/**
 * 둘째 탕(바위 탕): 첫 탕 남쪽 마당에 앉는 자연석 노천탕. 긴 쪽이 남북으로 놓이고,
 * 돌계단은 북쪽(첫 탕·입구 계단 쪽)에서 들어간다. 좌표계는 첫 탕과 같은 방식(탕과 함께 돌아가는 로컬)이다.
 */
export const ROCK_BATH = {
  x: 70.5,
  z: 10.5,
  yaw: -Math.PI / 2,
  a: 7,
  b: 4.8,
} as const

export const ROCK_BATH_ENTRY: BathEntry = {
  z: 0,
  halfWidth: 0.85,
  steps: [
    { from: -9.1, to: -8.6, top: 0.28 },
    { from: -8.6, to: -8.1, top: 0.56 },
    { from: -8.1, to: -7.6, top: 0.84 },
    { from: -7.6, to: -5.7, top: 1.14 },
    { from: -5.7, to: -5.2, top: 0.7 },
    { from: -5.2, to: -4.7, top: 0.36 },
  ],
}
