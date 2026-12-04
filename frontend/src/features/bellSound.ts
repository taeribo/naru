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

/**
 * 녹음 음원(public/audio). 약하게: soft, 크게: toll(교회 종), 금빛 구간: deep + toll 겹침.
 * 받거나 풀지 못하면 아래 합성음으로 대신 울린다.
 */
const CLIPS = {
  soft: 'bell-soft.mp3',
  toll: 'bell-toll.mp3',
  deep: 'bell-deep.mp3',
} as const
type Clip = keyof typeof CLIPS
/** 이 세기 밑이면 약하게 친 소리를 쓴다(BellResult 'soft' 경계와 같다). */
const SOFT_BELOW = 0.33

const clips = new Map<Clip, Promise<AudioBuffer>>()

function loadClip(audio: BaseAudioContext, name: Clip) {
  let buffer = clips.get(name)
  if (!buffer) {
    buffer = fetch(`${import.meta.env.BASE_URL}audio/${CLIPS[name]}`)
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status))
        return response.arrayBuffer()
      })
      .then((data) => audio.decodeAudioData(data))
    buffer.catch(() => clips.delete(name))
    clips.set(name, buffer)
  }
  return buffer
}

/** 음원 하나를 틀고, 끝나면 풀린다. 시작을 늦추거나 음높이를 살짝 비틀 수 있다. */
function playBuffer(
  audio: BaseAudioContext,
  out: AudioNode,
  buffer: AudioBuffer,
  level: number,
  delay = 0,
  rate = 1,
) {
  const source = audio.createBufferSource()
  const gain = audio.createGain()
  source.buffer = buffer
  source.playbackRate.value = rate
  gain.gain.value = level
  source.connect(gain).connect(out)
  return new Promise<void>((resolve) => {
    source.onended = () => {
      gain.disconnect()
      resolve()
    }
    source.start(audio.currentTime + delay)
  })
}

/**
 * 세기에 맞는 녹음 소리를 튼다.
 * - 금빛 구간: 묵직한 울림과 교회 종을 아주 조금 어긋나게 겹쳐 웅장하게.
 * - 크게(보통 이상): 교회 종, 세기만큼 크게.
 * - 약하게: 약하게 친 소리.
 */
async function strikeClip(
  audio: BaseAudioContext,
  out: AudioNode,
  { power, perfect }: BellStrike,
) {
  if (perfect) {
    const [deep, toll] = await Promise.all([
      loadClip(audio, 'deep'),
      loadClip(audio, 'toll'),
    ])
    // 두 소리가 겹치면 커지므로 눌러서 찌그러지지 않게 한다.
    const limiter = audio.createDynamicsCompressor()
    limiter.threshold.value = -10
    limiter.ratio.value = 6
    limiter.connect(out)
    await Promise.all([
      playBuffer(audio, limiter, deep, 0.95),
      // 종소리는 조금 늦게, 반음보다 작게 낮춰 맥놀이가 생기게 한다.
      playBuffer(audio, limiter, toll, 0.75, 0.06, 0.985),
    ])
    limiter.disconnect()
    return
  }
  if (power < SOFT_BELOW) {
    await playBuffer(audio, out, await loadClip(audio, 'soft'), 0.7 + power)
    return
  }
  await playBuffer(
    audio,
    out,
    await loadClip(audio, 'toll'),
    0.55 + 0.45 * power,
  )
}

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
 * 범종 소리: 녹음 음원(약하게 / 크게 / 금빛 구간 겹침)을 쓰고, 음원을 쓸 수 없으면 낮은 울림과
 * 배음 몇 개를 겹친 합성음으로 대신한다. 합성음은 약하면 작고 짧게, 세면 크고 길게 울린다.
 * 소리가 켜져 있으면 효과음 음량을 따르고, 꺼져 있어도 종을 친 사람에게는 예전처럼 들린다.
 */
export async function playBell(
  hit: BellStrike = { power: 0.6, perfect: false },
) {
  const shared = ambienceOutput()
  if (shared) {
    try {
      await strikeClip(shared.context, shared.sfx, hit)
    } catch {
      await strike(shared.context, shared.sfx, BUS_BOOST, hit)
    }
    return
  }
  const audio = new AudioContext()
  try {
    await audio.resume()
    try {
      await strikeClip(audio, audio.destination, hit)
    } catch {
      await strike(audio, audio.destination, 1, hit)
    }
  } finally {
    await audio.close()
  }
}
