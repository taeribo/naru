/**
 * 광장 자연 소리: 겨울 밤바람을 바탕에 깔고 풍경과 아주 작은 화톳불 소리를 섞는다.
 * 음원 파일 없이 Web Audio로 직접 만들어 낸다.
 */
type Stop = () => void

/**
 * 층별 크기와 전체 크기. 종소리(최고 약 0.36)보다 작되 노트북·휴대폰 스피커에서도 들리도록,
 * 바람은 평균 약 0.06, 풍경·불티는 최고 0.1~0.15 안팎이 되게 맞췄다(OfflineAudioContext로 측정).
 */
const MIX = { wind: 0.9, furin: 0.8, fire: 0.5 }
const VOLUME = 0.8

function noiseSource(context: AudioContext, seconds: number) {
  const buffer = context.createBuffer(
    1,
    Math.floor(context.sampleRate * seconds),
    context.sampleRate,
  )
  const data = buffer.getChannelData(0)
  for (let index = 0; index < data.length; index += 1) {
    data[index] = Math.random() * 2 - 1
  }
  const source = context.createBufferSource()
  source.buffer = buffer
  source.loop = true
  return source
}

/**
 * 숲 위를 천천히 지나가는 바람. 세기와 결이 2초마다 조금씩 바뀐다.
 * 작은 스피커는 낮은 소리를 거의 못 내므로 쉬익 하는 중음역(약 400~1100Hz)에 둔다.
 */
function wind(context: AudioContext, out: AudioNode): Stop {
  const source = noiseSource(context, 6)
  const soften = context.createBiquadFilter()
  const filter = context.createBiquadFilter()
  const gain = context.createGain()
  soften.type = 'lowpass'
  soften.frequency.value = 1200
  filter.type = 'bandpass'
  filter.frequency.value = 650
  filter.Q.value = 0.5
  gain.gain.value = 0.55
  source.connect(soften).connect(filter).connect(gain).connect(out)
  source.start()
  const timer = window.setInterval(() => {
    const now = context.currentTime
    filter.frequency.setTargetAtTime(400 + Math.random() * 700, now, 1.6)
    gain.gain.setTargetAtTime(0.35 + Math.random() * 0.45, now, 1.8)
  }, 2200)
  return () => {
    window.clearInterval(timer)
    source.stop()
  }
}

/** 처마 끝 유리 풍경이 가끔 맑게 울린다. */
function furin(context: AudioContext, out: AudioNode): Stop {
  const ring = () => {
    const now = context.currentTime
    const base = [1568, 1760, 2093, 2349][Math.floor(Math.random() * 4)]
    for (const [ratio, level] of [
      [1, 0.22],
      [2.76, 0.08],
      [5.4, 0.035],
    ]) {
      const tone = context.createOscillator()
      const gain = context.createGain()
      tone.frequency.value = base * ratio
      gain.gain.setValueAtTime(0, now)
      gain.gain.linearRampToValueAtTime(level, now + 0.005)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.6 / ratio + 0.4)
      tone.connect(gain).connect(out)
      tone.start(now)
      tone.stop(now + 3.2)
    }
  }
  let timer = 0
  const next = () => {
    ring()
    if (Math.random() < 0.4) window.setTimeout(ring, 180 + Math.random() * 260)
    timer = window.setTimeout(next, 2200 + Math.random() * 4800)
  }
  timer = window.setTimeout(next, 600)
  return () => window.clearTimeout(timer)
}

/** 낮게 웅웅거리다 가끔 타닥 튀는 화톳불. */
function fire(context: AudioContext, out: AudioNode): Stop {
  const source = noiseSource(context, 5)
  const filter = context.createBiquadFilter()
  const gain = context.createGain()
  filter.type = 'lowpass'
  filter.frequency.value = 500
  gain.gain.value = 0.27
  source.connect(filter).connect(gain).connect(out)
  source.start()
  const crack = () => {
    const now = context.currentTime
    const burst = noiseSource(context, 0.05)
    const high = context.createBiquadFilter()
    const level = context.createGain()
    high.type = 'highpass'
    high.frequency.value = 1800 + Math.random() * 2500
    level.gain.setValueAtTime(0.12 + Math.random() * 0.25, now)
    level.gain.exponentialRampToValueAtTime(
      0.0001,
      now + 0.01 + Math.random() * 0.03,
    )
    burst.connect(high).connect(level).connect(out)
    burst.start(now)
    burst.stop(now + 0.05)
  }
  let timer = 0
  const next = () => {
    crack()
    if (Math.random() < 0.3) window.setTimeout(crack, 30)
    timer = window.setTimeout(
      next,
      40 + Math.random() * (Math.random() < 0.8 ? 260 : 1200),
    )
  }
  next()
  return () => {
    window.clearTimeout(timer)
    source.stop()
  }
}

const LAYERS = { wind, furin, fire }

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

/** 자연 소리가 켜져 있을 때만 다른 소리가 같은 출력(마스터)에 섞일 수 있게 한다. */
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
