/**
 * 광장 소리: 새해 배경 음악(public/audio/newyear.mp3)을 끊김 없이 되풀이한다.
 * 마스터 아래에 배경 음악 버스(새해 음악·노 공연)와 효과음 버스(발소리·물소리·체험 소리)를 두고,
 * 소리 설정 패널에서 버스마다 켜고 끄거나 음량을 바꾼다.
 */
import { dropZoneLoopsOn, setZoneLoop } from './sounds'

type Stop = () => void

/** 음악 층 크기. 버스 음량(기본 60%)과 곱해져 종소리(최고 약 0.36)보다 작게 깔린다. */
const MIX = { music: 1 }
const VOLUME = 0.8
/** 새해 음악 아래에 깔리는 잔잔한 소리(ambient-bed.mp3)의 크기. 음악 버스를 지난다. */
const BED_LEVEL = 0.35

export type SoundCategory = 'music' | 'sfx'
export interface CategoryMix {
  on: boolean
  /** 0~1 */
  volume: number
}
export const DEFAULT_MIX: Record<SoundCategory, CategoryMix> = {
  music: { on: true, volume: 0.6 },
  sfx: { on: true, volume: 0.6 },
}
/**
 * 슬라이더 값(0~1)을 버스 크기로 바꾼다. 귀는 크기를 로그로 느끼므로 제곱해 고르게 들리게 하고,
 * 기본값(60%)에서 음악 약 0.3, 효과음 약 0.9가 되게 맞췄다.
 */
const BUS_SCALE: Record<SoundCategory, number> = { music: 0.83, sfx: 2.5 }
let mix: Record<SoundCategory, CategoryMix> = {
  music: { ...DEFAULT_MIX.music },
  sfx: { ...DEFAULT_MIX.sfx },
}
const busGain = (category: SoundCategory) =>
  mix[category].on ? BUS_SCALE[category] * mix[category].volume ** 2 : 0

const MUSIC_URL = `${import.meta.env.BASE_URL}audio/newyear.mp3`
/** 곡 끝의 페이드아웃이 끝나는 곳(초). 여기서 곧바로 처음으로 돌아가 빈틈 없이 되풀이한다. */
const MUSIC_LOOP_END = 152.45

let musicBuffer: Promise<AudioBuffer> | undefined
/** 노 공연 소리가 들릴 때 음악을 줄이는 배율(1 = 그대로). */
let musicDuck = 1
let musicGain: GainNode | undefined

/**
 * 새해 배경 음악. 파일은 처음 켤 때 한 번만 받아 풀어 두고, 다시 켤 때는 그대로 쓴다.
 * <audio loop>는 되감을 때 틈이 생겨 AudioBufferSourceNode의 loop로 돌린다.
 */
function music(context: AudioContext, out: AudioNode): Stop {
  let stopped = false
  let source: AudioBufferSourceNode | undefined
  const gain = context.createGain()
  gain.gain.value = 0
  gain.connect(out)
  musicGain = gain
  musicBuffer ??= fetch(MUSIC_URL)
    .then((response) => response.arrayBuffer())
    .then((data) => context.decodeAudioData(data))
  musicBuffer
    .then((buffer) => {
      if (stopped) return
      source = context.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.loopEnd = Math.min(MUSIC_LOOP_END, buffer.duration)
      source.connect(gain)
      gain.gain.setTargetAtTime(musicDuck, context.currentTime, 0.8)
      source.start()
    })
    .catch(() => {
      // 음악을 받지 못하면 조용히 넘어가고, 다음에 켤 때 다시 받는다.
      musicBuffer = undefined
    })
  return () => {
    stopped = true
    source?.stop()
    if (musicGain === gain) musicGain = undefined
  }
}

/** 노 공연처럼 다른 음악이 가까이서 들릴 때 배경 음악을 줄인다. level은 0~1(1 = 그대로). */
export function setMusicDuck(level: number) {
  musicDuck = level
  if (context && musicGain)
    musicGain.gain.setTargetAtTime(level, context.currentTime, 0.5)
}

const LAYERS = { music }

let context: AudioContext | undefined
let master: GainNode | undefined
let buses: Record<SoundCategory, GainNode> | undefined
let stops: Stop[] = []

/** 배경 음악·효과음 버스의 켜짐과 음량을 바꾼다. 소리가 꺼져 있어도 값은 기억했다가 켤 때 쓴다. */
export function setCategoryMix(category: SoundCategory, value: CategoryMix) {
  mix = { ...mix, [category]: value }
  if (context && buses)
    buses[category].gain.setTargetAtTime(
      busGain(category),
      context.currentTime,
      0.08,
    )
}

/** 소리를 켠다. 브라우저 정책상 사용자가 화면을 누른 뒤에 불러야 한다. */
export function startAmbience() {
  context ??= new AudioContext()
  if (context.state === 'suspended') void context.resume()
  if (stops.length) return
  master = context.createGain()
  master.gain.value = 0
  master.gain.setTargetAtTime(VOLUME, context.currentTime, 0.8)
  master.connect(context.destination)
  const created = {
    music: context.createGain(),
    sfx: context.createGain(),
  }
  for (const category of ['music', 'sfx'] as const) {
    created[category].gain.value = busGain(category)
    created[category].connect(master)
  }
  buses = created
  stops = Object.entries(MIX).map(([name, level]) => {
    const gain = context!.createGain()
    gain.gain.value = level
    gain.connect(created.music)
    return LAYERS[name as keyof typeof LAYERS](context!, gain)
  })
  setZoneLoop('bed', BED_LEVEL, 'music')
}

/**
 * 소리가 켜져 있을 때만 다른 소리가 섞일 출력을 돌려준다.
 * 음악은 music 버스에, 효과음은 sfx 버스에 잇는다.
 */
export function ambienceOutput() {
  return context && master && buses && stops.length
    ? { context, master, music: buses.music, sfx: buses.sfx }
    : undefined
}

/** 소리를 천천히 줄이며 끈다. */
export function stopAmbience() {
  if (!context || !master || !stops.length) return
  const fading = master
  const layers = stops
  const oldBuses = buses ? [buses.music, buses.sfx] : []
  stops = []
  fading.gain.setTargetAtTime(0, context.currentTime, 0.25)
  window.setTimeout(() => {
    layers.forEach((stop) => stop())
    dropZoneLoopsOn(oldBuses)
    fading.disconnect()
  }, 900)
}
