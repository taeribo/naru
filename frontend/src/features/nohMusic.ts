import { setMusicDuck } from './ambience'
import { setZoneLoop } from './sounds'

/**
 * 성 1층 노 무대의 공연 소리(public/audio/noh.mp3). 소리가 켜져 있을 때만 들리고, 무대와 가까울수록 크다.
 * 가까이 갈수록 새해 배경 음악을 줄여 두 음악이 겹치지 않게 한다.
 */
const LEVEL = 1.6

let ducked = 1

/**
 * 무대까지의 거리(m)로 소리 크기를 정한다. null이면 성 밖이라 끈다.
 * muffle은 벽 너머(정원)에서 들릴 때 줄이는 배율이다.
 */
export function setNohProximity(distance: number | null, muffle = 1) {
  const proximity =
    distance === null
      ? 0
      : Math.max(0, Math.min(1, 1 - (distance - 4) / 20)) * muffle
  setZoneLoop('noh', proximity * LEVEL, 'music')
  const duck = 1 - proximity * 0.85
  if (Math.abs(duck - ducked) > 0.01) {
    ducked = duck
    setMusicDuck(duck)
  }
}
