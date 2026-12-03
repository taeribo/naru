import { ambienceOutput } from './ambience'

const OVERTONES = [
  [174, 0.21, 2.3],
  [283, 0.11, 1.65],
  [487, 0.065, 1.15],
  [729, 0.03, 0.6],
]
/**
 * 소리가 켜져 있으면 효과음 버스(기본 약 0.9 × 마스터 0.8)를 지나므로,
 * 기본 음량에서 예전과 같은 크기로 들리도록 키우는 배율.
 */
const BUS_BOOST = 1.4

function strike(audio: BaseAudioContext, out: AudioNode, boost: number) {
  const start = audio.currentTime
  return Promise.all(
    OVERTONES.map(([frequency, volume, duration]) => {
      const tone = audio.createOscillator()
      const envelope = audio.createGain()
      tone.frequency.value = frequency
      envelope.gain.setValueAtTime(0.001, start)
      envelope.gain.exponentialRampToValueAtTime(volume * boost, start + 0.025)
      envelope.gain.exponentialRampToValueAtTime(0.001, start + duration)
      tone.connect(envelope).connect(out)
      return new Promise<void>((resolve) => {
        tone.onended = () => {
          envelope.disconnect()
          resolve()
        }
        tone.start(start)
        tone.stop(start + duration)
      })
    }),
  )
}

/**
 * 범종 소리: 낮은 울림과 배음 몇 개를 겹쳐 길게 잦아들게 한다.
 * 소리가 켜져 있으면 효과음 음량을 따르고, 꺼져 있어도 종을 친 사람에게는 예전처럼 들린다.
 */
export async function playBell() {
  const shared = ambienceOutput()
  if (shared) {
    await strike(shared.context, shared.sfx, BUS_BOOST)
    return
  }
  const audio = new AudioContext()
  try {
    await audio.resume()
    await strike(audio, audio.destination, 1)
  } finally {
    await audio.close()
  }
}
