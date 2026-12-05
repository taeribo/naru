import { ambienceOutput } from './ambience'
import type { SoundCategory } from './ambience'

/**
 * 녹음 음원(public/audio) 재생. 소리가 켜져 있을 때만 들리고, 음악·효과음 버스를 지나므로
 * 소리 설정 패널의 켜기·음량을 그대로 따른다. 파일은 처음 쓸 때 한 번만 받아 풀어 둔다.
 *
 * - 한 번 재생: playClip(이름) → 멈추는 함수. 체험이 끝나기 전에 중단되면 부른다.
 * - 구역 루프: setZoneLoop(이름, 크기 0~1). 자주 불러도 되고, 크기가 0이면 잠시 뒤 정리한다.
 */
const FILES = {
  eat: 'eat.mp3',
  pour: 'pour.mp3',
  slurp: 'slurp.mp3',
  eggCrack: 'egg-crack.mp3',
  noh: 'noh.mp3',
  castleGarden: 'castle-garden.mp3',
  koiPond: 'koi-pond.mp3',
  riverValley: 'river-valley.mp3',
  onsen: 'onsen.mp3',
  bed: 'ambient-bed.mp3',
} as const
export type SoundName = keyof typeof FILES

const buffers = new Map<SoundName, Promise<AudioBuffer>>()

function load(context: AudioContext, name: SoundName) {
  let buffer = buffers.get(name)
  if (!buffer) {
    buffer = fetch(`${import.meta.env.BASE_URL}audio/${FILES[name]}`)
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status))
        return response.arrayBuffer()
      })
      .then((data) => context.decodeAudioData(data))
    // 받지 못하면 조용히 넘어가고 다음에 다시 받는다.
    buffer.catch(() => buffers.delete(name))
    buffers.set(name, buffer)
  }
  return buffer
}

/** 한 번 재생한다. 소리가 꺼져 있으면 아무것도 하지 않는다. 돌려주는 함수는 부드럽게 멈춘다. */
export function playClip(
  name: SoundName,
  level = 1,
  category: SoundCategory = 'sfx',
) {
  const out = ambienceOutput()
  if (!out) return () => {}
  const { context } = out
  let stopped = false
  let source: AudioBufferSourceNode | undefined
  const gain = context.createGain()
  gain.gain.value = level
  gain.connect(out[category])
  load(context, name)
    .then((buffer) => {
      if (stopped) return
      source = context.createBufferSource()
      source.buffer = buffer
      source.connect(gain)
      source.onended = () => gain.disconnect()
      source.start()
    })
    .catch(() => {})
  return () => {
    if (stopped) return
    stopped = true
    gain.gain.setTargetAtTime(0, context.currentTime, 0.08)
    window.setTimeout(() => {
      source?.stop()
      gain.disconnect()
    }, 400)
  }
}

interface ZoneLoop {
  gain: GainNode
  /** 이 루프가 붙은 버스. 소리를 껐다 켜서 버스가 바뀌면 다시 만든다. */
  bus: GainNode
  source?: AudioBufferSourceNode
  level: number
  /** 크기가 0이 된 시각(ms). 0이 아니면 정리 대기 중. */
  idleSince: number
}
const loops = new Map<SoundName, ZoneLoop>()
const IDLE_MS = 3000

function dropLoop(name: SoundName) {
  const loop = loops.get(name)
  if (!loop) return
  loops.delete(name)
  loop.source?.stop()
  loop.gain.disconnect()
}

/** 소리를 끈 뒤(버스가 사라진 뒤) 그 버스에 붙은 루프를 모두 멈춘다. */
export function dropZoneLoopsOn(buses: GainNode[]) {
  for (const [name, loop] of [...loops])
    if (buses.includes(loop.bus)) dropLoop(name)
}

/**
 * 반복 재생하는 소리의 크기를 정한다. 처음 0보다 커질 때 파일을 받아 틀고,
 * 0이 된 지 얼마 안 되어 다시 커지면 이어서 쓴다. 크기 변화는 부드럽게 따라간다.
 */
export function setZoneLoop(
  name: SoundName,
  level: number,
  category: SoundCategory = 'sfx',
) {
  const out = ambienceOutput()
  if (!out) return
  const { context } = out
  const bus = out[category]
  let loop = loops.get(name)
  if (loop && loop.bus !== bus) {
    dropLoop(name)
    loop = undefined
  }
  if (!loop) {
    if (level <= 0) return
    const gain = context.createGain()
    gain.gain.value = 0
    gain.connect(bus)
    const created: ZoneLoop = { gain, bus, level: 0, idleSince: 0 }
    loops.set(name, created)
    loop = created
    load(context, name)
      .then((buffer) => {
        if (loops.get(name) !== created) return
        const source = context.createBufferSource()
        source.buffer = buffer
        source.loop = true
        source.connect(gain)
        source.start()
        created.source = source
      })
      .catch(() => {
        if (loops.get(name) === created) dropLoop(name)
      })
  }
  if (Math.abs(level - loop.level) < 0.005 && (level > 0 || loop.idleSince)) {
    if (level <= 0 && performance.now() - loop.idleSince > IDLE_MS)
      dropLoop(name)
    return
  }
  loop.level = level
  loop.gain.gain.setTargetAtTime(level, context.currentTime, 0.6)
  if (level > 0) loop.idleSince = 0
  else if (!loop.idleSince) loop.idleSince = performance.now()
}
