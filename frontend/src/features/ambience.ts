/**
 * 광장 소리: 새해 배경 음악(public/audio/newyear.mp3)을 끊김 없이 되풀이한다.
 * 노 공연 소리 등 다른 소리도 이 출력(마스터)에 섞인다.
 */
type Stop = () => void

/** 층별 크기와 전체 크기. 음악은 종소리(최고 약 0.36)보다 작게 깔린다. */
const MIX = { music: 0.3 }
const VOLUME = 0.8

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
let stops: Stop[] = []

/** 소리를 켠다. 브라우저 정책상 사용자가 화면을 누른 뒤에 불러야 한다. */
export function startAmbience() {
  context ??= new AudioContext()
  if (context.state === 'suspended') void context.resume()
  if (stops.length) return
  master = context.createGain()
  master.gain.value = 0
  master.gain.setTargetAtTime(VOLUME, context.currentTime, 0.8)
  master.connect(context.destination)
  stops = Object.entries(MIX).map(([name, level]) => {
    const gain = context!.createGain()
    gain.gain.value = level
    gain.connect(master!)
    return LAYERS[name as keyof typeof LAYERS](context!, gain)
  })
}

/** 소리가 켜져 있을 때만 다른 소리가 같은 출력(마스터)에 섞일 수 있게 한다. */
export function ambienceOutput() {
  return context && master && stops.length ? { context, master } : undefined
}

/** 소리를 천천히 줄이며 끈다. */
export function stopAmbience() {
  if (!context || !master || !stops.length) return
  const fading = master
  const layers = stops
  stops = []
  fading.gain.setTargetAtTime(0, context.currentTime, 0.25)
  window.setTimeout(() => {
    layers.forEach((stop) => stop())
    fading.disconnect()
  }, 900)
}
