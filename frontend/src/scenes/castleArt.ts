import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

/**
 * 성 실내용 그림 텍스처. 가노파 장벽화의 구성(금박 바탕, 먹선, 안료 몇 가지)을 본떠
 * 직접 그린 모티프다. 외부 이미지는 쓰지 않는다. 한 번 만들면 다시 쓴다.
 */
function createRandom(seed: number) {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

function canvas(width: number, height: number) {
  const element = document.createElement('canvas')
  element.width = width
  element.height = height
  const context = element.getContext('2d')!
  return { element, context }
}

function finish(element: HTMLCanvasElement, repeat = false) {
  const texture = new CanvasTexture(element)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  if (repeat) texture.wrapS = texture.wrapT = RepeatWrapping
  return texture
}

const cache = new Map<string, CanvasTexture>()
function cached(key: string, make: () => CanvasTexture) {
  let texture = cache.get(key)
  if (!texture) {
    texture = make()
    cache.set(key, texture)
  }
  return texture
}

/** 금박 바탕: 네모난 박 조각을 이어 붙인 이음매가 은은하게 보인다. */
function goldLeaf(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  leaf = 96,
  seed = 7,
) {
  const random = createRandom(seed)
  context.fillStyle = '#d8aa3c'
  context.fillRect(0, 0, width, height)
  for (let y = 0; y < height; y += leaf) {
    for (let x = 0; x < width; x += leaf) {
      const shade = random()
      context.fillStyle =
        shade < 0.33 ? '#dcae41' : shade < 0.66 ? '#e3b94d' : '#d3a438'
      context.fillRect(x + 1, y + 1, leaf - 2, leaf - 2)
    }
  }
  context.strokeStyle = 'rgba(122,82,14,0.28)'
  context.lineWidth = 2
  for (let y = 0; y <= height; y += leaf) {
    context.beginPath()
    context.moveTo(0, y)
    context.lineTo(width, y)
    context.stroke()
  }
  for (let x = 0; x <= width; x += leaf) {
    context.beginPath()
    context.moveTo(x, 0)
    context.lineTo(x, height)
    context.stroke()
  }
  // 금가루 안개: 위쪽이 살짝 밝다.
  const haze = context.createLinearGradient(0, 0, 0, height)
  haze.addColorStop(0, 'rgba(255,236,170,0.22)')
  haze.addColorStop(1, 'rgba(120,80,10,0.18)')
  context.fillStyle = haze
  context.fillRect(0, 0, width, height)
}

type Brush = {
  context: CanvasRenderingContext2D
  random: () => number
}

/** 가지: 휘어지며 갈라지는 먹선 위에 눈(흰색)을 얹고 끝에 꽃을 단다. */
function branch(
  { context, random }: Brush,
  x: number,
  y: number,
  angle: number,
  length: number,
  width: number,
  depth: number,
  options: { snow: boolean; blossom: string; blossomCore: string },
) {
  if (width < 1.3 || depth > 7) return
  const steps = 7
  let px = x
  let py = y
  let a = angle
  for (let step = 0; step < steps; step += 1) {
    const w = width * (1 - step / (steps * 1.6))
    a += (random() - 0.5) * 0.5
    const nx = px + Math.cos(a) * (length / steps)
    const ny = py + Math.sin(a) * (length / steps)
    context.strokeStyle = '#2f2820'
    context.lineWidth = w
    context.lineCap = 'round'
    context.beginPath()
    context.moveTo(px, py)
    context.lineTo(nx, ny)
    context.stroke()
    if (options.snow && w > 2.2) {
      context.strokeStyle = 'rgba(247,244,236,0.92)'
      context.lineWidth = w * 0.55
      context.beginPath()
      context.moveTo(px, py - w * 0.2)
      context.lineTo(nx, ny - w * 0.2)
      context.stroke()
    }
    px = nx
    py = ny
  }
  const splits = depth < 2 ? 3 : 2
  for (let split = 0; split < splits; split += 1) {
    const spread = (split - (splits - 1) / 2) * (0.55 + random() * 0.35)
    branch(
      { context, random },
      px,
      py,
      a + spread - 0.15,
      length * (0.62 + random() * 0.14),
      width * 0.62,
      depth + 1,
      options,
    )
  }
  if (depth >= 3) {
    for (let flower = 0; flower < 2; flower += 1) {
      const fx = px + (random() - 0.5) * 26
      const fy = py + (random() - 0.5) * 22
      const radius = 5 + random() * 4
      for (let petal = 0; petal < 5; petal += 1) {
        const pa = (petal / 5) * Math.PI * 2 + random()
        context.fillStyle = options.blossom
        context.beginPath()
        context.arc(
          fx + Math.cos(pa) * radius * 0.8,
          fy + Math.sin(pa) * radius * 0.8,
          radius * 0.7,
          0,
          Math.PI * 2,
        )
        context.fill()
      }
      context.fillStyle = options.blossomCore
      context.beginPath()
      context.arc(fx, fy, radius * 0.35, 0, Math.PI * 2)
      context.fill()
    }
  }
}

/** 눈 덮인 매화 고목(도코노마 주벽). 가로로 길다. */
export function getPlumTexture() {
  return cached('plum', () => {
    const { element, context } = canvas(1536, 896)
    goldLeaf(context, 1536, 896, 112, 11)
    const random = createRandom(23)
    // 바닥의 물결과 언덕: 청록이 금빛 위에 얇게 깔린다.
    context.fillStyle = 'rgba(86,150,150,0.55)'
    context.beginPath()
    context.moveTo(0, 760)
    context.bezierCurveTo(260, 720, 420, 800, 700, 770)
    context.bezierCurveTo(1000, 730, 1260, 800, 1536, 760)
    context.lineTo(1536, 896)
    context.lineTo(0, 896)
    context.fill()
    context.fillStyle = 'rgba(244,240,230,0.85)'
    context.beginPath()
    context.moveTo(940, 790)
    context.bezierCurveTo(1100, 740, 1300, 770, 1536, 735)
    context.lineTo(1536, 780)
    context.bezierCurveTo(1300, 810, 1100, 800, 940, 830)
    context.fill()
    const brush = { context, random }
    const options = { snow: true, blossom: '#f4c2cf', blossomCore: '#d96b8d' }
    // 둥치는 왼쪽 아래에서 솟아 오른쪽으로 휜다.
    branch(brush, 130, 840, -1.05, 330, 44, 0, options)
    branch(brush, 130, 840, -0.2, 420, 36, 1, options)
    branch(brush, 420, 560, -0.1, 380, 24, 2, options)
    branch(brush, 720, 470, 0.05, 340, 16, 3, options)
    return finish(element)
  })
}

/** 소나무: 비틀린 줄기와 층층이 쌓인 바늘잎 덩어리. */
export function getPineTexture() {
  return cached('pine', () => {
    const { element, context } = canvas(1024, 1024)
    goldLeaf(context, 1024, 1024, 128, 31)
    const random = createRandom(5)
    context.fillStyle = 'rgba(244,236,214,0.55)'
    for (let band = 0; band < 3; band += 1) {
      context.beginPath()
      context.ellipse(
        300 + band * 260,
        700 + band * 40,
        360,
        22,
        0,
        0,
        Math.PI * 2,
      )
      context.fill()
    }
    // 줄기
    context.strokeStyle = '#2c241e'
    context.lineCap = 'round'
    const trunk: [number, number][] = [
      [360, 1010],
      [330, 780],
      [470, 600],
      [380, 430],
      [520, 290],
    ]
    for (let index = 0; index < trunk.length - 1; index += 1) {
      context.lineWidth = 64 - index * 11
      context.beginPath()
      context.moveTo(...trunk[index])
      context.lineTo(...trunk[index + 1])
      context.stroke()
    }
    // 바늘잎 덩어리
    const clumps: [number, number, number][] = [
      [300, 560, 170],
      [640, 520, 190],
      [250, 360, 150],
      [560, 250, 200],
      [820, 330, 120],
    ]
    clumps.forEach(([cx, cy, size]) => {
      for (let needle = 0; needle < 120; needle += 1) {
        const a = random() * Math.PI * 2
        const r = random() * size
        const nx = cx + Math.cos(a) * r
        const ny = cy + Math.sin(a) * r * 0.42
        context.strokeStyle = needle % 3 ? '#4a7a5a' : '#2f5c47'
        context.lineWidth = 3
        context.beginPath()
        context.moveTo(nx, ny)
        context.lineTo(nx + Math.cos(a) * 30, ny + Math.sin(a) * 14 - 8)
        context.stroke()
      }
    })
    return finish(element)
  })
}

/** 벚꽃 가지와 새. */
export function getSakuraTexture() {
  return cached('sakura', () => {
    const { element, context } = canvas(1024, 1024)
    goldLeaf(context, 1024, 1024, 128, 47)
    const random = createRandom(61)
    const brush = { context, random }
    branch(brush, 20, 300, 0.3, 330, 34, 0, {
      snow: false,
      blossom: '#f6d3dc',
      blossomCore: '#d96b8d',
    })
    branch(brush, 20, 300, 0.75, 280, 24, 1, {
      snow: false,
      blossom: '#f6d3dc',
      blossomCore: '#d96b8d',
    })
    // 새(참새 크기): 몸, 머리, 꼬리, 부리
    context.fillStyle = '#8a8276'
    context.beginPath()
    context.ellipse(640, 700, 70, 40, -0.3, 0, Math.PI * 2)
    context.fill()
    context.fillStyle = '#f0ece2'
    context.beginPath()
    context.ellipse(650, 722, 46, 22, -0.3, 0, Math.PI * 2)
    context.fill()
    context.fillStyle = '#8a8276'
    context.beginPath()
    context.arc(702, 662, 28, 0, Math.PI * 2)
    context.fill()
    context.fillStyle = '#2c241e'
    context.beginPath()
    context.arc(712, 656, 4, 0, Math.PI * 2)
    context.fill()
    context.fillStyle = '#d9a441'
    context.beginPath()
    context.moveTo(728, 664)
    context.lineTo(752, 670)
    context.lineTo(728, 676)
    context.fill()
    context.strokeStyle = '#4b453d'
    context.lineWidth = 10
    context.beginPath()
    context.moveTo(580, 716)
    context.lineTo(510, 760)
    context.stroke()
    context.lineWidth = 5
    context.beginPath()
    context.moveTo(640, 738)
    context.lineTo(634, 774)
    context.moveTo(668, 736)
    context.lineTo(668, 774)
    context.stroke()
    context.strokeStyle = '#2f2820'
    context.lineWidth = 12
    context.beginPath()
    context.moveTo(480, 784)
    context.lineTo(800, 760)
    context.stroke()
    return finish(element)
  })
}

function bamboo(
  { context, random }: Brush,
  x: number,
  top: number,
  bottom: number,
  width: number,
) {
  context.strokeStyle = '#4c8a63'
  context.lineWidth = width
  context.lineCap = 'butt'
  const segment = 150
  for (let y = bottom; y > top; y -= segment) {
    context.beginPath()
    context.moveTo(x, y)
    context.lineTo(x, Math.max(top, y - segment + 8))
    context.stroke()
    context.fillStyle = '#2f5c47'
    context.fillRect(x - width * 0.62, y - segment + 2, width * 1.24, 7)
  }
  // 잎
  for (let leaf = 0; leaf < 9; leaf += 1) {
    const ly = top + 20 + leaf * ((bottom - top) / 14) * random() * 1.4
    const dir = random() < 0.5 ? -1 : 1
    context.fillStyle = leaf % 2 ? '#3f7a58' : '#5d9a73'
    context.beginPath()
    context.moveTo(x, ly)
    context.quadraticCurveTo(
      x + dir * 70,
      ly - 30 + random() * 20,
      x + dir * 130,
      ly + 30,
    )
    context.quadraticCurveTo(x + dir * 70, ly + 6, x, ly)
    context.fill()
  }
}

/** 호랑이와 대나무. 호랑이는 몸통, 줄무늬, 얼굴, 꼬리만 단순하게 그린 평면 도식이다. */
export function getTigerTexture() {
  return cached('tiger', () => {
    const { element, context } = canvas(1024, 1024)
    goldLeaf(context, 1024, 1024, 128, 83)
    const random = createRandom(97)
    const brush = { context, random }
    bamboo(brush, 120, 20, 1000, 34)
    bamboo(brush, 230, 120, 1000, 26)
    bamboo(brush, 880, 60, 1000, 30)
    // 바닥 물
    context.fillStyle = 'rgba(70,120,170,0.6)'
    context.beginPath()
    context.ellipse(760, 950, 360, 60, 0, 0, Math.PI * 2)
    context.fill()
    // 몸통
    context.fillStyle = '#dc8d3b'
    context.beginPath()
    context.ellipse(560, 700, 260, 120, -0.05, 0, Math.PI * 2)
    context.fill()
    context.fillStyle = '#f0d9b0'
    context.beginPath()
    context.ellipse(560, 770, 210, 50, 0, 0, Math.PI * 2)
    context.fill()
    // 다리
    context.fillStyle = '#dc8d3b'
    ;[330, 410, 690, 770].forEach((legX) => {
      context.beginPath()
      context.roundRect(legX - 28, 740, 56, 190, 24)
      context.fill()
    })
    // 꼬리
    context.strokeStyle = '#dc8d3b'
    context.lineWidth = 36
    context.lineCap = 'round'
    context.beginPath()
    context.moveTo(800, 660)
    context.bezierCurveTo(930, 640, 960, 520, 900, 450)
    context.stroke()
    // 줄무늬
    context.strokeStyle = '#2a211b'
    context.lineWidth = 15
    for (let stripe = 0; stripe < 11; stripe += 1) {
      const sx = 350 + stripe * 36
      context.beginPath()
      context.moveTo(sx, 600 + (stripe % 2) * 8)
      context.quadraticCurveTo(sx + 14, 670, sx - 6, 740)
      context.stroke()
    }
    ;[330, 410, 690, 770].forEach((legX) => {
      context.lineWidth = 10
      context.beginPath()
      context.moveTo(legX - 26, 800)
      context.lineTo(legX + 24, 790)
      context.moveTo(legX - 26, 850)
      context.lineTo(legX + 24, 840)
      context.stroke()
    })
    context.lineWidth = 13
    for (let ring = 0; ring < 4; ring += 1) {
      context.beginPath()
      context.moveTo(930 - ring * 6, 590 - ring * 36)
      context.lineTo(960 + ring * 2, 590 - ring * 36 - 8)
      context.stroke()
    }
    // 머리
    context.fillStyle = '#dc8d3b'
    context.beginPath()
    context.ellipse(280, 610, 118, 104, 0, 0, Math.PI * 2)
    context.fill()
    context.beginPath()
    context.arc(210, 520, 34, 0, Math.PI * 2)
    context.arc(350, 520, 34, 0, Math.PI * 2)
    context.fill()
    context.fillStyle = '#f4eadb'
    context.beginPath()
    context.ellipse(280, 660, 66, 44, 0, 0, Math.PI * 2)
    context.fill()
    context.fillStyle = '#2a211b'
    ;[240, 320].forEach((eyeX) => {
      context.beginPath()
      context.ellipse(eyeX, 596, 12, 9, 0, 0, Math.PI * 2)
      context.fill()
    })
    context.beginPath()
    context.moveTo(268, 636)
    context.lineTo(292, 636)
    context.lineTo(280, 652)
    context.fill()
    context.lineWidth = 10
    context.strokeStyle = '#2a211b'
    context.beginPath()
    context.moveTo(250, 540)
    context.lineTo(262, 560)
    context.moveTo(310, 540)
    context.lineTo(298, 560)
    context.moveTo(280, 536)
    context.lineTo(280, 560)
    context.stroke()
    return finish(element)
  })
}

/** 대나무만 그린 후스마(호랑이 방의 옆 칸). */
export function getBambooTexture() {
  return cached('bamboo', () => {
    const { element, context } = canvas(1024, 1024)
    goldLeaf(context, 1024, 1024, 128, 19)
    const random = createRandom(41)
    const brush = { context, random }
    bamboo(brush, 200, 10, 1010, 40)
    bamboo(brush, 470, 90, 1010, 30)
    bamboo(brush, 730, 30, 1010, 36)
    bamboo(brush, 940, 140, 1010, 24)
    return finish(element)
  })
}

/** 금박만 있는 벽(호랑이·매화 사이의 쉼). */
export function getGoldTexture() {
  return cached('gold', () => {
    const { element, context } = canvas(512, 512)
    goldLeaf(context, 512, 512, 128, 3)
    return finish(element, true)
  })
}

/** 다다미 한 장(0.9×1.8m). 긴 변에 짙은 가장자리 천이 있다. */
export function getTatamiTexture() {
  return cached('tatami', () => {
    const { element, context } = canvas(256, 512)
    const random = createRandom(13)
    context.fillStyle = '#c8c086'
    context.fillRect(0, 0, 256, 512)
    for (let y = 0; y < 512; y += 3) {
      const shade = random()
      context.fillStyle =
        shade < 0.5 ? 'rgba(255,248,180,0.14)' : 'rgba(110,100,50,0.12)'
      context.fillRect(0, y, 256, 2)
    }
    context.fillStyle = '#25283a'
    context.fillRect(0, 0, 14, 512)
    context.fillRect(242, 0, 14, 512)
    context.fillStyle = '#b89a45'
    context.fillRect(14, 0, 2, 512)
    context.fillRect(240, 0, 2, 512)
    context.strokeStyle = 'rgba(70,60,30,0.5)'
    context.lineWidth = 2
    context.strokeRect(1, 1, 254, 510)
    return finish(element, true)
  })
}

/** 격천장 한 칸(0.6m 정방): 금박 바탕에 칠한 테두리와 작은 꽃. */
export function getCofferTexture() {
  return cached('coffer', () => {
    const { element, context } = canvas(256, 256)
    goldLeaf(context, 256, 256, 128, 71)
    context.strokeStyle = '#6d4426'
    context.lineWidth = 18
    context.strokeRect(0, 0, 256, 256)
    context.strokeStyle = '#a97a3b'
    context.lineWidth = 3
    context.strokeRect(14, 14, 228, 228)
    for (let petal = 0; petal < 8; petal += 1) {
      const a = (petal / 8) * Math.PI * 2
      context.fillStyle = petal % 2 ? '#b8453a' : '#3f8a6a'
      context.beginPath()
      context.ellipse(
        128 + Math.cos(a) * 34,
        128 + Math.sin(a) * 34,
        20,
        11,
        a,
        0,
        Math.PI * 2,
      )
      context.fill()
    }
    context.fillStyle = '#f2e3a9'
    context.beginPath()
    context.arc(128, 128, 14, 0, Math.PI * 2)
    context.fill()
    return finish(element, true)
  })
}

/** 쇼지: 따뜻한 종이와 편백 격자. 알파 없이 불투명하며 발광으로 쓴다. */
export function getShojiTexture() {
  return cached('shoji', () => {
    const { element, context } = canvas(256, 256)
    context.fillStyle = '#f3ecd8'
    context.fillRect(0, 0, 256, 256)
    context.strokeStyle = '#a97a3b'
    context.lineWidth = 6
    for (let index = 0; index <= 4; index += 1) {
      context.beginPath()
      context.moveTo(index * 64, 0)
      context.lineTo(index * 64, 256)
      context.moveTo(0, index * 64)
      context.lineTo(256, index * 64)
      context.stroke()
    }
    return finish(element, true)
  })
}

/** 란마: 대나무살 격자(살이 아닌 곳은 투명). */
export function getRanmaTexture() {
  return cached('ranma', () => {
    const { element, context } = canvas(512, 128)
    context.clearRect(0, 0, 512, 128)
    context.fillStyle = '#c99f66'
    for (let x = 0; x < 512; x += 16) context.fillRect(x + 5, 0, 6, 128)
    context.fillRect(0, 54, 512, 6)
    return finish(element, true)
  })
}
