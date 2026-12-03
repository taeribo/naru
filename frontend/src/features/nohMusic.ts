import { ambienceOutput, setMusicDuck } from './ambience'

/**
 * 성 1층 노 무대의 하야시(악사) 소리: 고츠즈미·오츠즈미·태고의 타격과 노칸(피리) 한 소절.
 * 음원 파일 없이 Web Audio로 만든다. 소리가 켜져 있을 때만 들리고, 무대와 가까울수록 크다.
 * 사람 목소리(지우타이·가케고에)는 합성이 어색해 넣지 않았다.
 */
/** 음악 버스(기본 약 0.3)를 지나므로 예전 마스터 기준 0.7과 같게 들리도록 키운 값. */
const LEVEL = 2.3
/** 한 번 연주하는 길이와 쉬는 길이(초). */
const PLAY_SECONDS = 8
const CYCLE_SECONDS = 14

let proximity = 0
let timer = 0
let nextStart = 0
let bus: GainNode | undefined
let busMaster: GainNode | undefined

/**
 * 무대까지의 거리(m)로 소리 크기를 정한다. null이면 성 밖이라 끈다.
 * muffle은 벽 너머(정원)에서 들릴 때 줄이는 배율이다.
 */
export function setNohProximity(distance: number | null, muffle = 1) {
  proximity =
    distance === null
      ? 0
      : Math.max(0, Math.min(1, 1 - (distance - 4) / 20)) * muffle
  if (proximity > 0 && !timer) timer = window.setInterval(tick, 400)
}

function tick() {
  const output = ambienceOutput()
  if (!output) return
  const { context, music: master } = output
  if (!bus || busMaster !== master) {
    bus = context.createGain()
    bus.gain.value = 0
    bus.connect(master)
    busMaster = master
    nextStart = 0
  }
  bus.gain.setTargetAtTime(proximity * LEVEL, context.currentTime, 0.4)
  // 무대에 가까울수록 새해 배경 음악을 줄여 두 음악이 겹치지 않게 한다.
  setMusicDuck(1 - proximity * 0.85)
  if (proximity === 0) {
    window.clearInterval(timer)
    timer = 0
    return
  }
  const now = context.currentTime
  if (now >= nextStart - 0.5) {
    const start = Math.max(nextStart, now + 0.1)
    perform(context, bus, start)
    nextStart = start + CYCLE_SECONDS
  }
}

function noiseBurst(
  context: AudioContext,
  to: AudioNode,
  when: number,
  duration: number,
  type: BiquadFilterType,
  frequency: number,
  q: number,
  level: number,
) {
  const length = Math.max(1, Math.floor(context.sampleRate * duration))
  const buffer = context.createBuffer(1, length, context.sampleRate)
  const data = buffer.getChannelData(0)
  for (let index = 0; index < length; index += 1)
    data[index] = Math.random() * 2 - 1
  const source = context.createBufferSource()
  source.buffer = buffer
  const filter = context.createBiquadFilter()
  filter.type = type
  filter.frequency.value = frequency
  filter.Q.value = q
  const gain = context.createGain()
  gain.gain.setValueAtTime(level, when)
  gain.gain.exponentialRampToValueAtTime(0.0001, when + duration)
  source.connect(filter).connect(gain).connect(to)
  source.start(when)
}

function tone(
  context: AudioContext,
  to: AudioNode,
  when: number,
  from: number,
  end: number,
  duration: number,
  level: number,
) {
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  oscillator.type = 'sine'
  oscillator.frequency.setValueAtTime(from, when)
  oscillator.frequency.exponentialRampToValueAtTime(end, when + duration)
  gain.gain.setValueAtTime(level, when)
  gain.gain.exponentialRampToValueAtTime(0.0001, when + duration)
  oscillator.connect(gain).connect(to)
  oscillator.start(when)
  oscillator.stop(when + duration + 0.05)
}

/** 음이 나는 내내 이어지는 숨소리. 피리는 소리 속에 계속 공기 소리가 섞인다. */
function breath(
  context: AudioContext,
  to: AudioNode,
  when: number,
  duration: number,
  frequency: number,
  level: number,
  wide: boolean,
) {
  const length = Math.max(1, Math.floor(context.sampleRate * (duration + 0.1)))
  const buffer = context.createBuffer(1, length, context.sampleRate)
  const data = buffer.getChannelData(0)
  for (let index = 0; index < length; index += 1)
    data[index] = Math.random() * 2 - 1
  const source = context.createBufferSource()
  source.buffer = buffer
  const filter = context.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = frequency * 1.6
  filter.Q.value = wide ? 0.6 : 1.1
  const gain = context.createGain()
  gain.gain.setValueAtTime(0.0001, when)
  gain.gain.linearRampToValueAtTime(level * 2.5, when + 0.05)
  gain.gain.setValueAtTime(level * 2.5, when + Math.max(0.06, duration - 0.3))
  gain.gain.exponentialRampToValueAtTime(0.0001, when + duration)
  source.connect(filter).connect(gain).connect(to)
  source.start(when)
}

interface Note {
  from?: number
  slide?: number
  level?: number
  air?: number
  vibrato?: number
  end?: number
  shrill?: boolean
}

/** 노칸: 아래에서 미끄러져 올라오는 거의 순음에 숨소리를 섞은 대나무 피리 소리. */
function nohkan(
  context: AudioContext,
  to: AudioNode,
  when: number,
  frequency: number,
  duration: number,
  note: Note = {},
) {
  const from = note.from ?? frequency * 0.9
  const slide = note.slide ?? 0.12
  const level = note.level ?? 0.2
  const main = context.createOscillator()
  const overtone = context.createOscillator()
  const overtoneGain = context.createGain()
  const gain = context.createGain()
  const lowpass = context.createBiquadFilter()
  main.type = 'sine'
  overtone.type = 'sine'
  overtoneGain.gain.value = 0.1
  main.frequency.setValueAtTime(from, when)
  main.frequency.exponentialRampToValueAtTime(frequency, when + slide)
  overtone.frequency.setValueAtTime(from * 2, when)
  overtone.frequency.exponentialRampToValueAtTime(frequency * 2, when + slide)
  if (note.end) {
    main.frequency.exponentialRampToValueAtTime(note.end, when + duration)
    overtone.frequency.exponentialRampToValueAtTime(
      note.end * 2,
      when + duration,
    )
  }
  const wobble = context.createOscillator()
  const wobbleGain = context.createGain()
  wobble.frequency.value = 4.2
  wobbleGain.gain.setValueAtTime(0, when)
  wobbleGain.gain.linearRampToValueAtTime(
    frequency * (note.vibrato ?? 0.0012),
    when + Math.max(0.3, duration * 0.5),
  )
  wobble.connect(wobbleGain)
  wobbleGain.connect(main.frequency)
  wobbleGain.connect(overtone.frequency)
  lowpass.type = 'lowpass'
  lowpass.frequency.value = frequency * 3.2
  gain.gain.setValueAtTime(0.0001, when)
  gain.gain.linearRampToValueAtTime(level, when + 0.08)
  gain.gain.setValueAtTime(level, when + Math.max(0.1, duration - 0.35))
  gain.gain.exponentialRampToValueAtTime(0.0001, when + duration)
  main.connect(lowpass)
  overtone.connect(overtoneGain).connect(lowpass)
  lowpass.connect(gain).connect(to)
  const stop = when + duration + 0.05
  main.start(when)
  overtone.start(when)
  wobble.start(when)
  main.stop(stop)
  overtone.stop(stop)
  wobble.stop(stop)
  breath(context, to, when, duration, frequency, note.air ?? 0.1, !!note.shrill)
  noiseBurst(context, to, when, 0.07, 'bandpass', frequency * 1.4, 1, 0.18)
}

const DRUM = {
  kotsuzumi(context: AudioContext, to: AudioNode, when: number) {
    tone(context, to, when, 540, 360, 0.28, 0.55)
    tone(context, to, when, 1080, 720, 0.12, 0.12)
    noiseBurst(context, to, when, 0.09, 'bandpass', 1900, 1.2, 0.35)
  },
  otsuzumi(context: AudioContext, to: AudioNode, when: number) {
    tone(context, to, when, 930, 820, 0.1, 0.5)
    noiseBurst(context, to, when, 0.07, 'highpass', 3200, 0.7, 0.7)
  },
  taiko(context: AudioContext, to: AudioNode, when: number) {
    tone(context, to, when, 150, 62, 0.45, 0.9)
    noiseBurst(context, to, when, 0.08, 'bandpass', 420, 0.8, 0.25)
  },
}

const HITS: [number, keyof typeof DRUM][] = [
  [0, 'otsuzumi'],
  [0.9, 'kotsuzumi'],
  [1.45, 'otsuzumi'],
  [2.4, 'kotsuzumi'],
  [2.9, 'otsuzumi'],
  [3.2, 'kotsuzumi'],
  [4.4, 'taiko'],
  [5.2, 'kotsuzumi'],
  [5.6, 'otsuzumi'],
  [6.5, 'taiko'],
  [7.2, 'kotsuzumi'],
  [7.5, 'otsuzumi'],
]

/** 일본풍 음계(미·파·라·시)를 따르는 피리 한 소절과 마지막의 높은 히시기. */
function perform(context: AudioContext, to: AudioNode, start: number) {
  for (const [offset, name] of HITS) DRUM[name](context, to, start + offset)
  const at = start + 0.2
  nohkan(context, to, at, 1319, 1.7, { from: 1180 })
  nohkan(context, to, at + 1.9, 1397, 0.45, { from: 1319, slide: 0.08 })
  nohkan(context, to, at + 2.4, 1760, 0.9, {
    from: 1397,
    slide: 0.25,
    end: 1660,
  })
  nohkan(context, to, at + 3.5, 1319, 1.3, {
    from: 1397,
    vibrato: 0.008,
    end: 1250,
  })
  nohkan(context, to, at + 5.0, 2300, 0.6, {
    from: 1900,
    end: 2750,
    slide: 0.35,
    level: 0.2,
    air: 0.2,
    vibrato: 0.002,
    shrill: true,
  })
}

export const NOH_PLAY_SECONDS = PLAY_SECONDS
