import { ambienceOutput } from './ambience'

const OVERTONES = [
  [58, 0.14, 3.2],
  [116, 0.18, 3],
  [174, 0.26, 2.8],
  [283, 0.11, 1.65],
  [487, 0.065, 1.15],
  [729, 0.03, 0.6],
]
/** 맑은 울림일 때 더하는 소리: 한 옥타브 아래 웅웅거림과 살짝 어긋난 배음(맥놀이). */
const PERFECT_TONES = [
  [87, 0.16, 3.4],
  [175.6, 0.1, 3],
  [285.5, 0.06, 2.4],
  [1020, 0.018, 1.2],
]
/**
 * 소리가 켜져 있으면 효과음 버스(기본 약 0.9 × 마스터 0.8)를 지나므로,
 * 기본 음량에서 예전과 같은 크기로 들리도록 키우는 배율.
 */
const BUS_BOOST = 2

export interface BellStrike {
  /** 친 세기(0~1). 클수록 크고 길게 울린다. */
  power: number
  /** 금빛 구간에서 놓았는가. */
  perfect: boolean
}

/** 세기에 따른 음량·길이 배율. 약하면 작고 짧게, 세면 크고 길게. */
function shape({ power, perfect }: BellStrike) {
  return {
    volume: 0.55 + 1.25 * power + (perfect ? 0.35 : 0),
    length: 0.6 + 1.1 * power + (perfect ? 0.4 : 0),
    // 세게 칠수록 아주 조금 낮고 묵직하게
    pitch: 1.03 - 0.06 * power,
    echo: 0.14 + 0.5 * power + (perfect ? 0.15 : 0),
  }
}

function strike(
  audio: BaseAudioContext,
  out: AudioNode,
  boost: number,
  hit: BellStrike,
) {
  const start = audio.currentTime
  const { volume, length, pitch, echo } = shape(hit)
  const tones = hit.perfect ? [...OVERTONES, ...PERFECT_TONES] : OVERTONES

  // 울림: 짧게 되돌아오는 소리를 겹쳐 방 안에서 퍼지는 느낌을 낸다.
  const delay = audio.createDelay(0.6)
  const feedback = audio.createGain()
  const wet = audio.createGain()
  delay.delayTime.value = 0.27
  feedback.gain.value = 0.42 + 0.2 * hit.power
  wet.gain.value = echo
  const dry = audio.createGain()
  // 크게 울려도 찌그러지지 않게 눌러 준다.
  const limiter = audio.createDynamicsCompressor()
  limiter.threshold.value = -12
  limiter.ratio.value = 8
  limiter.connect(out)
  dry.connect(limiter)
  dry.connect(delay)
  delay.connect(feedback).connect(delay)
  delay.connect(wet).connect(limiter)
  const tail = Math.max(...tones.map(([, , duration]) => duration)) * length

  const playing = tones.map(([frequency, level, duration]) => {
    const tone = audio.createOscillator()
    const envelope = audio.createGain()
    tone.frequency.value = frequency * pitch
    envelope.gain.setValueAtTime(0.001, start)
    envelope.gain.exponentialRampToValueAtTime(
      level * boost * volume,
      start + 0.025,
    )
    envelope.gain.exponentialRampToValueAtTime(0.001, start + duration * length)
    tone.connect(envelope).connect(dry)
    return new Promise<void>((resolve) => {
      tone.onended = () => {
        envelope.disconnect()
        resolve()
      }
      tone.start(start)
      tone.stop(start + duration * length)
    })
  })
  // 울림 꼬리가 사라진 뒤에 되돌림 회로를 정리한다.
  const echoDone = new Promise<void>((resolve) =>
    window.setTimeout(
      () => {
        ;[dry, delay, feedback, wet, limiter].forEach((node) =>
          node.disconnect(),
        )
        resolve()
      },
      (tail + 2.5) * 1000,
    ),
  )
  return Promise.all([...playing, echoDone])
}

/**
 * 범종 소리: 낮은 울림과 배음 몇 개를 겹쳐 길게 잦아들게 한다.
 * 약하게 치면 작고 짧게, 세게 치면 크고 길게 울리며, 금빛 구간에서 놓으면 맑은 소리가 더해진다.
 * 소리가 켜져 있으면 효과음 음량을 따르고, 꺼져 있어도 종을 친 사람에게는 예전처럼 들린다.
 */
export async function playBell(
  hit: BellStrike = { power: 0.6, perfect: false },
) {
  const shared = ambienceOutput()
  if (shared) {
    await strike(shared.context, shared.sfx, BUS_BOOST, hit)
    return
  }
  const audio = new AudioContext()
  try {
    await audio.resume()
    await strike(audio, audio.destination, 1, hit)
  } finally {
    await audio.close()
  }
}
