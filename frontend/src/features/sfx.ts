import { ambienceOutput } from './ambience'

/**
 * 체험·이동 효과음. 음원 파일 없이 Web Audio로 합성한다.
 * 소리가 켜져 있을 때만 효과음 버스(소리 설정의 효과음 음량)로 들리고, 내 캐릭터가 하는 일에만 소리를 낸다.
 *
 * - 한 번 울리는 소리: playFootstep, playClap, playCoin, playKoiPlop, playLadleDip, playShake, playStickDraw, playShutter
 * - 이어지는 소리: setLoop(이름, 크기 0~1). 매 프레임(또는 상태가 바뀔 때) 크기를 넘기면 부드럽게 따라간다.
 */

export type FootSurface = 'snow' | 'stone' | 'wood'
export type LoopName = 'slide' | 'water' | 'boil'

/** 효과음 버스(소리 설정의 효과음 음량) 아래 크기. 버스 기본값이 약 0.9다. */
const SFX_LEVEL = 1

let bus: GainNode | undefined
let busMaster: GainNode | undefined
let noise: AudioBuffer | undefined

/** 소리가 켜져 있으면 효과음 버스를 돌려준다. 꺼져 있으면 undefined. */
function output() {
  const out = ambienceOutput()
  if (!out) return undefined
  const { context, sfx: master } = out
  if (!bus || busMaster !== master) {
    bus = context.createGain()
    bus.gain.value = SFX_LEVEL
    bus.connect(master)
    busMaster = master
    stopAllLoops()
  }
  if (!noise || noise.sampleRate !== context.sampleRate) {
    noise = context.createBuffer(
      1,
      Math.floor(context.sampleRate * 6),
      context.sampleRate,
    )
    const data = noise.getChannelData(0)
    for (let index = 0; index < data.length; index += 1)
      data[index] = Math.random() * 2 - 1
  }
  return { context, bus, noise }
}

type Out = NonNullable<ReturnType<typeof output>>

/** 짧은 잡음 알갱이: 필터를 거친 잡음을 빠르게 올렸다가 지수로 줄인다. */
function grain(
  { context, bus, noise }: Out,
  when: number,
  {
    type = 'bandpass',
    frequency,
    q = 1,
    level,
    attack = 0.002,
    decay,
    sweepTo,
  }: {
    type?: BiquadFilterType
    frequency: number
    q?: number
    level: number
    attack?: number
    decay: number
    /** 주면 필터 중심이 frequency에서 이 값으로 미끄러진다(스윽 쓸리는 소리). */
    sweepTo?: number
  },
  to: AudioNode = bus,
) {
  const source = context.createBufferSource()
  source.buffer = noise
  const filter = context.createBiquadFilter()
  filter.type = type
  filter.frequency.setValueAtTime(frequency, when)
  if (sweepTo)
    filter.frequency.exponentialRampToValueAtTime(
      sweepTo,
      when + attack + decay,
    )
  filter.Q.value = q
  const gain = context.createGain()
  gain.gain.setValueAtTime(0.0001, when)
  gain.gain.exponentialRampToValueAtTime(level, when + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, when + attack + decay)
  source.connect(filter).connect(gain).connect(to)
  source.start(when, Math.random() * 5)
  source.stop(when + attack + decay + 0.02)
}

/** 짧은 음 하나(마루 울림·먹이 톡·국자 퐁당). from→to로 음높이가 미끄러진다. */
function tone(
  { context, bus }: Out,
  when: number,
  {
    from,
    to = from,
    glide = 0.03,
    level,
    decay,
    type = 'sine',
  }: {
    from: number
    to?: number
    glide?: number
    level: number
    decay: number
    type?: OscillatorType
  },
  dest: AudioNode = bus,
) {
  const osc = context.createOscillator()
  osc.type = type
  osc.frequency.setValueAtTime(from, when)
  osc.frequency.exponentialRampToValueAtTime(to, when + glide)
  const gain = context.createGain()
  gain.gain.setValueAtTime(0.0001, when)
  gain.gain.exponentialRampToValueAtTime(level, when + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.0001, when + decay)
  osc.connect(gain).connect(dest)
  osc.start(when)
  osc.stop(when + decay + 0.02)
}

const jitter = (base: number, spread: number) =>
  base * (1 + (Math.random() * 2 - 1) * spread)

const FOOTSTEP_DURATION = 0.32
const FOOTSTEP_COUNT = 6
const footstepSamples = new Map<
  FootSurface,
  AudioBuffer | 'loading' | 'failed'
>()
const lastFootstep = new Map<FootSurface, number>()

/** 녹음에서 잘라낸 개별 발소리를 발 디디는 순간마다 하나씩 재생한다. */
export function playFootstep(surface: FootSurface, strength = 1) {
  const out = output()
  if (!out) return
  const sample = footstepSamples.get(surface)
  if (sample === undefined) {
    footstepSamples.set(surface, 'loading')
    void fetch(`${import.meta.env.BASE_URL}audio/footsteps/${surface}.wav`)
      .then((response) => {
        if (!response.ok) throw new Error('Footstep recording unavailable')
        return response.arrayBuffer()
      })
      .then((bytes) => out.context.decodeAudioData(bytes))
      .then((buffer) => footstepSamples.set(surface, buffer))
      .catch(() => footstepSamples.set(surface, 'failed'))
    return
  }
  if (sample === 'loading') return
  if (sample === 'failed') {
    footstepFallback(surface, strength)
    return
  }

  const previous = lastFootstep.get(surface)
  const count = previous === undefined ? FOOTSTEP_COUNT : FOOTSTEP_COUNT - 1
  const pick = Math.floor(Math.random() * count)
  const index = previous !== undefined && pick >= previous ? pick + 1 : pick
  lastFootstep.set(surface, index)
  const source = out.context.createBufferSource()
  source.buffer = sample
  source.playbackRate.value = jitter(1, 0.045)
  const gain = out.context.createGain()
  gain.gain.value = 0.65 * strength * jitter(1, 0.1)
  source.connect(gain).connect(out.bus)
  source.onended = () => gain.disconnect()
  source.start(
    out.context.currentTime,
    index * FOOTSTEP_DURATION,
    FOOTSTEP_DURATION,
  )
}

/** 녹음 파일을 받지 못할 때만 쓰는 대체 발소리. */
function footstepFallback(surface: FootSurface, strength = 1) {
  const out = output()
  if (!out) return
  const now = out.context.currentTime + 0.005
  const level = strength * jitter(1, 0.15)
  if (surface === 'snow') {
    grain(out, now, {
      frequency: jitter(1600, 0.18),
      sweepTo: jitter(820, 0.15),
      q: 0.9,
      level: 0.145 * level,
      attack: jitter(0.047, 0.2),
      decay: jitter(0.15, 0.2),
    })
    grain(out, now + 0.014, {
      type: 'lowpass',
      frequency: 430,
      level: 0.035 * level,
      attack: 0.03,
      decay: 0.1,
    })
    return
  }
  if (surface === 'stone') {
    grain(out, now, {
      frequency: jitter(520, 0.16),
      sweepTo: 420,
      q: 0.85,
      level: 0.105 * level,
      attack: 0.019,
      decay: 0.07,
    })
    grain(out, now + 0.016, {
      frequency: jitter(1450, 0.2),
      sweepTo: 850,
      q: 0.9,
      level: 0.075 * level,
      attack: 0.027,
      decay: jitter(0.085, 0.2),
    })
    return
  }
  grain(out, now, {
    frequency: jitter(430, 0.14),
    sweepTo: 335,
    q: 0.95,
    level: 0.11 * level,
    attack: 0.019,
    decay: jitter(0.092, 0.15),
  })
  grain(out, now + 0.018, {
    frequency: jitter(960, 0.2),
    sweepTo: 680,
    q: 0.85,
    level: 0.05 * level,
    attack: 0.028,
    decay: 0.075,
  })
}

/** 잉어 먹이가 수면에 떨어지는 톡, 가끔 잉어가 받아먹는 뻐끔. */
export function playKoiPlop(gulp = false) {
  const out = output()
  if (!out) return
  const now = out.context.currentTime + 0.005
  if (gulp) {
    tone(out, now, { from: 260, to: 520, glide: 0.06, level: 0.16, decay: 0.1 })
    grain(out, now, {
      type: 'lowpass',
      frequency: 600,
      level: 0.12,
      attack: 0.01,
      decay: 0.12,
    })
    return
  }
  const start = jitter(900, 0.25)
  tone(out, now, {
    from: start,
    to: start * 2.1,
    glide: 0.02,
    level: jitter(0.07, 0.3),
    decay: 0.045,
  })
}

/** 국자가 온천 우물 물에 잠기는 소리(달걀을 넣을 때). */
export function playLadleDip() {
  const out = output()
  if (!out) return
  const now = out.context.currentTime + 0.005
  grain(out, now, {
    frequency: 900,
    q: 0.8,
    level: 0.22,
    attack: 0.02,
    decay: 0.35,
  })
  tone(out, now + 0.03, {
    from: 380,
    to: 760,
    glide: 0.08,
    level: 0.12,
    decay: 0.14,
  })
  tone(out, now + 0.22, {
    from: 900,
    to: 1700,
    glide: 0.03,
    level: 0.05,
    decay: 0.05,
  })
}

/** 국자로 물을 뜰 때의 작은 물결과 한 모금 삼키는 짧은 소리. */
export function playSpringWater(action: 'scoop' | 'sip') {
  const out = output()
  if (!out) return
  const now = out.context.currentTime + 0.005
  if (action === 'scoop') {
    grain(out, now, {
      frequency: 1450,
      sweepTo: 740,
      q: 0.8,
      level: 0.12,
      attack: 0.013,
      decay: 0.12,
    })
    tone(out, now + 0.035, {
      from: 650,
      to: 980,
      glide: 0.055,
      level: 0.034,
      decay: 0.085,
    })
    return
  }
  grain(out, now, {
    frequency: 1150,
    sweepTo: 540,
    q: 0.8,
    level: 0.09,
    attack: 0.037,
    decay: 0.16,
  })
  tone(out, now + 0.11, {
    from: 285,
    to: 155,
    glide: 0.055,
    level: 0.038,
    decay: 0.11,
  })
}

/**
 * 운세통(나무 통 속 막대)을 흔드는 소리. 흔드는 방향이 바뀔 때마다 막대가 통 벽에 부딪쳐
 * 짤그락거린다. seconds 동안 swingsPerSecond로 흔든다.
 */
export function playShake(seconds: number, swingsPerSecond = 7) {
  const out = output()
  if (!out) return
  const start = out.context.currentTime + 0.01
  const swings = Math.round(seconds * swingsPerSecond)
  for (let swing = 0; swing < swings; swing += 1) {
    const at = start + swing / swingsPerSecond
    // 통 벽에 부딪치는 둔한 나무 소리.
    grain(out, at, {
      frequency: jitter(700, 0.1),
      q: 3,
      level: 0.14,
      attack: 0.002,
      decay: 0.05,
    })
    // 막대끼리 부딪치는 짧은 딸깍 여러 개.
    const clicks = 4 + Math.floor(Math.random() * 4)
    for (let index = 0; index < clicks; index += 1) {
      grain(out, at + Math.random() * 0.05, {
        frequency: jitter(2800, 0.3),
        q: 6,
        level: jitter(0.12, 0.4),
        attack: 0.001,
        decay: jitter(0.012, 0.4),
      })
    }
  }
}

/** 참배 손뼉 한 번: 맑고 짧게 탁. */
export function playClap() {
  const out = output()
  if (!out) return
  const now = out.context.currentTime + 0.005
  grain(out, now, {
    frequency: jitter(1500, 0.08),
    q: 0.9,
    level: 0.32,
    attack: 0.002,
    decay: 0.07,
  })
  grain(out, now, {
    type: 'lowpass',
    frequency: 520,
    level: 0.16,
    attack: 0.002,
    decay: 0.05,
  })
}

/** 새전(동전)이 나무 새전함 살에 부딪치며 떨어지는 소리: 쨍그랑 몇 번 뒤 둔한 툭. */
export function playCoin() {
  const out = output()
  if (!out) return
  const now = out.context.currentTime + 0.005
  const bounces = [0, 0.09, 0.15]
  bounces.forEach((at, index) => {
    for (const ratio of [1, 2.76, 5.4]) {
      tone(out, now + at, {
        from: 3150 * ratio * jitter(1, 0.02),
        level: (0.07 / ratio) * (1 - index * 0.3),
        decay: 0.18 / Math.sqrt(ratio),
      })
    }
  })
  grain(out, now + 0.22, {
    type: 'lowpass',
    frequency: 650,
    level: 0.12,
    attack: 0.003,
    decay: 0.06,
  })
}

/** 운세통을 기울여 막대 하나가 구멍으로 미끄러져 나오는 소리. */
export function playStickDraw() {
  const out = output()
  if (!out) return
  const now = out.context.currentTime + 0.005
  grain(out, now, {
    frequency: 1800,
    q: 2,
    level: 0.07,
    attack: 0.08,
    decay: 0.22,
  })
  grain(out, now + 0.3, {
    frequency: 1200,
    q: 5,
    level: 0.15,
    attack: 0.001,
    decay: 0.04,
  })
}

/** 사진 찰칵: 셔터 막이 열리고 닫히는 짧은 딸깍 두 번. */
export function playShutter() {
  const out = output()
  if (!out) return
  const now = out.context.currentTime + 0.005
  grain(out, now, {
    type: 'highpass',
    frequency: 2600,
    q: 0.8,
    level: 0.22,
    attack: 0.001,
    decay: 0.03,
  })
  grain(out, now + 0.075, {
    frequency: 1500,
    q: 1.6,
    level: 0.16,
    attack: 0.001,
    decay: 0.05,
  })
}

/* ───────────────────────── 이어지는 소리 ───────────────────────── */

interface Loop {
  gain: GainNode
  stop: () => void
}
const loops = new Map<LoopName, Loop>()
/** 마지막으로 받은 크기. 크기가 0이 된 지 오래되면 노드를 정리한다. */
const levels = new Map<LoopName, { level: number; since: number }>()

function stopAllLoops() {
  loops.forEach((loop) => {
    loop.stop()
    loop.gain.disconnect()
  })
  loops.clear()
  levels.clear()
}

function noiseLoop(out: Out) {
  const source = out.context.createBufferSource()
  source.buffer = out.noise
  source.loop = true
  source.start(0, Math.random() * 5)
  return source
}

/** 보글보글 끓는 온천 우물: 낮은 웅웅거림과 잇단 거품 터지는 소리. */
function boilLoop(out: Out, gain: GainNode): () => void {
  const { context } = out
  const rumble = noiseLoop(out)
  const low = context.createBiquadFilter()
  low.type = 'lowpass'
  low.frequency.value = 320
  const rumbleGain = context.createGain()
  rumbleGain.gain.value = 0.35
  rumble.connect(low).connect(rumbleGain).connect(gain)
  const timer = window.setInterval(() => {
    const now = context.currentTime
    const bubbles = 1 + Math.floor(Math.random() * 3)
    for (let index = 0; index < bubbles; index += 1) {
      const at = now + Math.random() * 0.06
      const start = jitter(420, 0.45)
      const osc = context.createOscillator()
      const level = context.createGain()
      osc.frequency.setValueAtTime(start, at)
      osc.frequency.exponentialRampToValueAtTime(start * 2.4, at + 0.035)
      level.gain.setValueAtTime(0.0001, at)
      level.gain.exponentialRampToValueAtTime(jitter(0.12, 0.5), at + 0.004)
      level.gain.exponentialRampToValueAtTime(0.0001, at + 0.05)
      osc.connect(level).connect(gain)
      osc.start(at)
      osc.stop(at + 0.07)
    }
  }, 70)
  return () => {
    window.clearInterval(timer)
    rumble.stop()
  }
}

/** 썰매가 눈 위를 스윽스윽 미끄러진다: 낮은 쓸림 위에 몸이 흔들리는 박자로 스윽. */
function slideLoop(out: Out, gain: GainNode): () => void {
  const { context } = out
  const bed = noiseLoop(out)
  const low = context.createBiquadFilter()
  low.type = 'lowpass'
  low.frequency.value = 900
  const bedGain = context.createGain()
  bedGain.gain.value = 0.14
  bed.connect(low).connect(bedGain).connect(gain)
  const swish = () =>
    grain(
      out,
      context.currentTime + 0.01,
      {
        frequency: jitter(1500, 0.15),
        sweepTo: jitter(650, 0.15),
        q: 0.8,
        level: jitter(0.32, 0.2),
        attack: jitter(0.12, 0.2),
        decay: jitter(0.3, 0.2),
      },
      gain,
    )
  swish()
  const timer = window.setInterval(swish, 480)
  return () => {
    window.clearInterval(timer)
    bed.stop()
  }
}

/** A quiet stream bed with a softer, uneven layer of ripples. */
function waterLoop(out: Out, gain: GainNode): () => void {
  const { context } = out
  const source = noiseLoop(out)
  const filter = context.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = 720
  filter.Q.value = 0.65
  const bed = context.createGain()
  bed.gain.value = 0.11
  source.connect(filter).connect(bed).connect(gain)

  const timer = window.setInterval(() => {
    grain(
      out,
      context.currentTime + Math.random() * 0.09,
      {
        frequency: jitter(1450, 0.45),
        sweepTo: 920,
        q: 1.25,
        level: jitter(0.055, 0.35),
        attack: 0.03,
        decay: jitter(0.27, 0.26),
      },
      gain,
    )
  }, 290)

  return () => {
    window.clearInterval(timer)
    source.stop()
    source.disconnect()
    filter.disconnect()
    bed.disconnect()
  }
}

const LOOP_MAKERS: Record<LoopName, (out: Out, gain: GainNode) => () => void> =
  {
    slide: slideLoop,
    water: waterLoop,
    boil: boilLoop,
  }

/**
 * 이어지는 소리의 크기를 정한다(0이면 잦아들며 꺼진다). 여러 번 불러도 되며,
 * 소리가 꺼져 있으면 아무 일도 하지 않는다.
 */
export function setLoop(name: LoopName, level: number) {
  const out = output()
  if (!out) {
    // 소리를 끄면 이어지던 소리의 타이머도 함께 멈춘다.
    stopAllLoops()
    return
  }
  const now = out.context.currentTime
  let loop = loops.get(name)
  const previous = levels.get(name)
  if (!loop && level <= 0.001) return
  if (!loop) {
    const gain = out.context.createGain()
    gain.gain.value = 0
    gain.connect(out.bus)
    loop = { gain, stop: LOOP_MAKERS[name](out, gain) }
    loops.set(name, loop)
  }
  if (!previous || Math.abs(previous.level - level) > 0.01)
    loop.gain.gain.setTargetAtTime(level, now, 0.15)
  if (level > 0.001 || !previous || previous.level > 0.001) {
    levels.set(name, { level, since: now })
    return
  }
  // 0으로 줄인 뒤 1초가 지나면 노드를 정리한다.
  if (now - previous.since > 1) {
    loop.stop()
    loop.gain.disconnect()
    loops.delete(name)
    levels.delete(name)
  }
}

/** 이어지는 소리를 한 번 끄고 정리를 예약한다(체험이 끝났을 때). */
export function stopLoop(name: LoopName) {
  setLoop(name, 0)
  window.setTimeout(() => setLoop(name, 0), 1200)
}
