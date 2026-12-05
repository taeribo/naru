import { useMemo } from 'react'
import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  SphereGeometry,
} from 'three'
import { bake } from './bakedParts'
import { projectSurfaceUvs, useSurface } from './surfaces'
import type { Part, Vec3 } from './bakedParts'

/**
 * 광장 북쪽 경계 바로 바깥, 연못 정원 동쪽 물가의 작은 사당(호코라).
 * 실제 마을 호코라처럼 화강암 돌 기단 위에 나무 사당을 얹는다: 줄눈이 보이는 돌 블록 기단과 돌계단,
 * 나무 토대·기둥·판벽·격자문, 앞으로 길게 흘러내리며 휘는 나가레즈쿠리 지붕(서까래, 박공널, 용마루),
 * 처마 아래 시메나와와 시데, 문 양옆 사카키 꽃병, 나무 새전함.
 * 돌·나무·지붕은 광장 공용 PBR 텍스처(surfaces)를 쓰고 꼭짓점 색으로 결 톤을 조금씩 달리한다.
 * 양옆에는 길 조명처럼 밝게 빛나는 나무 등롱 한 쌍(땅에 빛이 번진다), 낮은 나무 울타리(다마가키),
 * 눈 얹힌 둥근 관목.
 * 사람 크기로 만들고 광장 소품 배율(2.2)로 키운다. 안쪽 좌표의 앞(+z)이 광장(남쪽)을 본다.
 * 걷는 구역 바깥이라 광장 끝에서 바라보는 풍경이다.
 */

const POSITION: Vec3 = [28.6, -0.05, -40]
const SCALE = 2.2
/** 참배하며 서는 자리: 돌계단 바로 앞(광장 북쪽 끝 안쪽)에서 사당(−z)을 바라본다. */
export const SHRINE_PRAY_SPOT = { x: 28.6, y: 0, z: -37, yaw: 0 }
/** 새전함 윗면(월드 좌표). 새전이 여기로 떨어진다. */
export const SHRINE_OFFERING_BOX = {
  x: 28.6,
  y: -0.05 + 0.73 * 2.2,
  z: -40 + 0.18 * 2.2,
}
/** 등롱 기둥은 울타리 바깥, 기단 앞 모서리 옆에 선다. */
const LANTERN_X = 1.2

/* 텍스처 위에 곱하는 색. 화강암은 밝은 회백색, 나무는 비바람에 바랜 갈색, 지붕은 녹슨 동판빛 회청색. */
const GRANITE = '#ffffff'
const GRANITE_WARM = '#f1e9dc'
const GRANITE_DARK = '#3f3c38'
const TIMBER = '#ffffff'
const TIMBER_GREY = '#d9d6d2'
const TIMBER_DARK = '#86766a'
const SHADOW = '#1c1410'
const ROOF_PLATE = '#d4dad6'
const ROOF_EDGE = '#9fb0a8'

const STONE_DARK = '#7d796f'
const WOOD = '#6b4a30'
const WOOD_DARK = '#3d2a1e'
const POST = '#6e4d38'
const FRAME = '#4a3020'
const ROPE = '#cdb27a'
const PAPER = '#f7f5ef'
const SNOW = '#f2f4f8'
const SHRUB = '#2f4a2c'
const SAKAKI = '#2c4a26'
const VASE = '#eceae4'

const BOX = new BoxGeometry(1, 1, 1)
const CYLINDER = new CylinderGeometry(1, 1, 1, 10)
const SPHERE = new SphereGeometry(1, 12, 9)
const PYRAMID = new ConeGeometry(1, 1, 4).rotateY(Math.PI / 4)

const block = (
  color: string,
  size: Vec3,
  position: Vec3,
  rotation?: Vec3,
): Part => ({ geometry: BOX, color, scale: size, position, rotation })

/** 같은 결이 매번 나오도록 고정 씨앗 난수(mulberry32). */
function seeded(seed: number) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function canvasTexture(size: number, paint: (data: Uint8ClampedArray) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const context = canvas.getContext('2d')!
  const image = context.createImageData(size, size)
  paint(image.data)
  context.putImageData(image, 0, 0)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.anisotropy = 4
  return texture
}

/**
 * 화강암: 회백색 바탕에 검은 운모와 흰 석영 알갱이가 박히고, 큰 얼룩으로 풍화된 톤 차이가 난다.
 * 광장 공용 돌 텍스처는 자갈 포장 무늬라 통돌 블록에 맞지 않아 따로 그린다.
 */
function graniteTexture() {
  const size = 256
  const random = seeded(17)
  // 큰 얼룩: 성긴 격자 값을 부드럽게 보간한다(가장자리가 이어지게 감싼다).
  const cells = 8
  const blotch = Array.from({ length: cells * cells }, () => random())
  const smooth = (t: number) => t * t * (3 - 2 * t)
  const mottle = (x: number, y: number) => {
    const gx = (x / size) * cells
    const gy = (y / size) * cells
    const x0 = Math.floor(gx)
    const y0 = Math.floor(gy)
    const fx = smooth(gx - x0)
    const fy = smooth(gy - y0)
    const at = (cx: number, cy: number) =>
      blotch[(cy % cells) * cells + (cx % cells)]
    const top = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx
    const bottom = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx
    return top * (1 - fy) + bottom * fy
  }
  return canvasTexture(size, (data) => {
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const grain = random()
        let value = 176 + (mottle(x, y) - 0.5) * 34 + (random() - 0.5) * 22
        if (grain < 0.07) value -= 70 + random() * 40
        else if (grain > 0.93) value += 34
        const index = (y * size + x) * 4
        data[index] = value + 4
        data[index + 1] = value + 1
        data[index + 2] = value - 5
        data[index + 3] = 255
      }
    }
  })
}

/**
 * 비바람에 바랜 나무: 회갈색 바탕에 세로 나뭇결(가는 줄과 굵은 띠), 군데군데 짙은 갈라짐.
 * 광장 공용 나무 텍스처는 니스 칠한 붉은 목재라 오래된 마을 사당과 맞지 않아 따로 그린다.
 */
function weatheredWoodTexture() {
  const size = 256
  const random = seeded(29)
  const columns = Array.from({ length: size }, () => random())
  const bands = Array.from({ length: 16 }, () => random())
  const cracks = new Set(
    Array.from({ length: 7 }, () => Math.floor(random() * size)),
  )
  return canvasTexture(size, (data) => {
    for (let y = 0; y < size; y += 1) {
      const wave = Math.sin((y / size) * Math.PI * 2 * 3) * 2
      for (let x = 0; x < size; x += 1) {
        const column = (x + Math.round(wave) + size) % size
        const band = bands[Math.floor((column / size) * bands.length)]
        let value =
          118 +
          (band - 0.5) * 26 +
          (columns[column] - 0.5) * 30 +
          (random() - 0.5) * 10
        if (cracks.has(column)) value -= 46
        const index = (y * size + x) * 4
        data[index] = value + 18
        data[index + 1] = value + 4
        data[index + 2] = value - 10
        data[index + 3] = 255
      }
    }
  })
}

/** 돌 블록 사이 줄눈 폭. */
const JOINT = 0.028

/**
 * 한 줄의 돌 블록을 줄눈을 두고 늘어놓는다(뒤에 짙은 속돌이 있어 줄눈이 그늘져 보인다).
 * widths 합이 전체 폭이 되도록 준다.
 */
function stoneCourse(
  widths: number[],
  y: number,
  height: number,
  z: number,
  depth: number,
): Part[] {
  const total = widths.reduce((sum, width) => sum + width, 0)
  let x = -total / 2
  return widths.map((width, index) => {
    const part = block(
      index % 2 ? GRANITE_WARM : GRANITE,
      [width - JOINT, height - JOINT, depth],
      [x + width / 2, y, z],
    )
    x += width
    return part
  })
}

/** 돌계단, 줄눈이 보이는 화강암 기단, 사당을 받치는 돌 받침. */
function stoneParts(): Part[] {
  return [
    // 앞 돌계단 두 단(통돌)
    block(GRANITE_WARM, [1.3, 0.16, 0.32], [0, 0.08, 0.86]),
    block(GRANITE, [1.3, 0.32, 0.32], [0, 0.16, 0.54]),
    // 줄눈 뒤를 채우는 짙은 속돌
    block(GRANITE_DARK, [1.47, 0.44, 1.07], [0, 0.22, -0.17]),
    // 두 줄로 엇갈려 쌓은 돌 블록(앞뒤로 관통)
    ...stoneCourse([0.42, 0.56, 0.52], 0.11, 0.22, -0.17, 1.1),
    ...stoneCourse([0.58, 0.48, 0.44], 0.33, 0.22, -0.17, 1.1),
    // 기단 위 갓돌(살짝 내민 판석 세 장)
    ...stoneCourse([0.5, 0.54, 0.5], 0.47, 0.06, -0.17, 1.16),
    // 사당 받침돌
    block(GRANITE, [0.84, 0.1, 0.66], [0, 0.55, -0.31]),
  ]
}

/** 기둥 사이 판벽: 세로 판자를 결 톤을 번갈아 가며 붙인다. */
function boardWall(
  from: number,
  to: number,
  fixed: number,
  alongX: boolean,
): Part[] {
  const count = Math.max(2, Math.round(Math.abs(to - from) / 0.085))
  const step = (to - from) / count
  return Array.from({ length: count }, (_, index) => {
    const at = from + step * (index + 0.5)
    const width = Math.abs(step) - 0.006
    return block(
      index % 3 === 1 ? TIMBER_GREY : TIMBER,
      alongX ? [width, 0.46, 0.022] : [0.022, 0.46, width],
      alongX ? [at, 0.87, fixed] : [fixed, 0.87, at],
    )
  })
}

/** 몸체 크기(안쪽 좌표): 앞면 z, 뒷면 z, 좌우 반폭. */
const BODY = { front: -0.07, back: -0.55, half: 0.29 }
const BODY_Z = (BODY.front + BODY.back) / 2

/** 나무 토대·기둥·판벽·격자문·도리·두공, 처마 서까래, 새전함. */
function woodParts(): Part[] {
  const parts: Part[] = [
    // 토대
    block(TIMBER_DARK, [0.66, 0.05, 0.54], [0, 0.625, BODY_Z]),
    // 문 안쪽 어둠
    block(SHADOW, [0.5, 0.42, 0.02], [0, 0.87, BODY.front - 0.03]),
  ]
  // 네 모서리 기둥과 앞면 문설주
  for (const x of [-BODY.half, BODY.half]) {
    for (const z of [BODY.front, BODY.back]) {
      parts.push(block(TIMBER_DARK, [0.055, 0.52, 0.055], [x, 0.9, z]))
    }
  }
  // 옆·뒤 판벽
  parts.push(
    ...boardWall(-BODY.half, BODY.half, BODY.back, true),
    ...boardWall(BODY.back, BODY.front, -BODY.half, false),
    ...boardWall(BODY.back, BODY.front, BODY.half, false),
  )
  // 앞 격자문 두 짝: 테두리, 세로 살, 가로 살
  for (const side of [-1, 1]) {
    const cx = side * 0.13
    parts.push(
      block(TIMBER, [0.24, 0.03, 0.03], [cx, 1.08, BODY.front]),
      block(TIMBER, [0.24, 0.03, 0.03], [cx, 0.66, BODY.front]),
      block(TIMBER, [0.03, 0.44, 0.03], [cx - side * 0.105, 0.87, BODY.front]),
      block(TIMBER, [0.03, 0.44, 0.03], [cx + side * 0.105, 0.87, BODY.front]),
    )
    for (let bar = -1; bar <= 1; bar += 1) {
      parts.push(
        block(
          TIMBER_GREY,
          [0.014, 0.4, 0.016],
          [cx + bar * 0.05, 0.87, BODY.front + 0.004],
        ),
      )
    }
    for (const y of [0.76, 0.9, 1.0]) {
      parts.push(
        block(TIMBER_GREY, [0.2, 0.014, 0.016], [cx, y, BODY.front + 0.006]),
      )
    }
  }
  // 가로 인방(옆면 중간)과 머리 도리
  parts.push(
    block(TIMBER_DARK, [0.64, 0.035, 0.03], [0, 0.98, BODY.back - 0.014]),
    block(TIMBER_DARK, [0.03, 0.035, 0.52], [-BODY.half - 0.014, 0.98, BODY_Z]),
    block(TIMBER_DARK, [0.03, 0.035, 0.52], [BODY.half + 0.014, 0.98, BODY_Z]),
    block(TIMBER_DARK, [0.7, 0.05, 0.58], [0, 1.155, BODY_Z]),
    // 지붕 밑 박공 속(몸체 위를 막는 판)
    block(TIMBER, [0.58, 0.16, 0.46], [0, 1.25, BODY_Z]),
  )
  // 기둥머리 두공(짧은 받침 나무)
  for (const x of [-BODY.half, BODY.half]) {
    for (const z of [BODY.front, BODY.back]) {
      parts.push(block(TIMBER, [0.09, 0.04, 0.09], [x, 1.2, z]))
    }
  }
  // 앞 처마 서까래: 도리에서 처마 끝을 향해 줄지어 내민다.
  for (let index = 0; index < 11; index += 1) {
    const x = -0.45 + index * 0.09
    parts.push(
      block(TIMBER_GREY, [0.024, 0.026, 0.4], [x, 1.19, 0.12], [0.5, 0, 0]),
    )
  }
  for (let index = 0; index < 11; index += 1) {
    const x = -0.45 + index * 0.09
    parts.push(
      block(TIMBER_GREY, [0.024, 0.026, 0.26], [x, 1.25, -0.66], [-0.45, 0, 0]),
    )
  }
  // 새전함(나무 상자, 위에 가로 살)
  parts.push(block(TIMBER, [0.46, 0.24, 0.26], [0, 0.6, 0.18]))
  parts.push(block(TIMBER_DARK, [0.48, 0.03, 0.28], [0, 0.735, 0.18]))
  for (let index = 0; index < 4; index += 1) {
    parts.push(
      block(TIMBER_GREY, [0.44, 0.02, 0.025], [0, 0.755, 0.08 + index * 0.065]),
    )
  }
  return parts
}

/** 지붕 단면 곡선(용마루 → 처마). 용마루 쪽은 가파르고 처마로 갈수록 눕는 휜 지붕(소리). */
const RIDGE = { y: 1.56, z: -0.32 }
const SLOPES = [
  { run: 0.66, drop: 0.4 },
  { run: -0.48, drop: 0.3 },
]
const ROOF_HALF = 0.52
const ROOF_STEPS = 8

function slopePoints(run: number, drop: number) {
  return Array.from({ length: ROOF_STEPS + 1 }, (_, index) => {
    const t = index / ROOF_STEPS
    // 처마 끝에서 살짝 들린다.
    const lift = Math.max(0, t - 0.8) ** 2 * 0.6
    return {
      z: RIDGE.z + run * t,
      y: RIDGE.y - drop * (1 - (1 - t) ** 2) + lift,
    }
  })
}

/** 휜 지붕판(동판 지붕)과 눈: 곡선을 따라 짧은 판을 이어 붙인다. */
function roofParts(): { roof: Part[]; snow: Part[]; boards: Part[] } {
  const roof: Part[] = []
  const snow: Part[] = []
  const boards: Part[] = []
  for (const { run, drop } of SLOPES) {
    const points = slopePoints(run, drop)
    for (let index = 0; index < ROOF_STEPS; index += 1) {
      const a = points[index]
      const b = points[index + 1]
      const length = Math.hypot(b.z - a.z, b.y - a.y) + 0.01
      const angle = Math.atan2(-(b.y - a.y), b.z - a.z)
      const mid: Vec3 = [0, (a.y + b.y) / 2, (a.z + b.z) / 2]
      roof.push(
        block(ROOF_PLATE, [ROOF_HALF * 2, 0.045, length], mid, [angle, 0, 0]),
      )
      // 눈은 처마 끝 한 칸을 남겨 동판 끝이 보이게 한다.
      if (index < ROOF_STEPS - 1) {
        const nz = Math.sin(angle) * 0.035 * Math.sign(run)
        snow.push(
          block(
            SNOW,
            [ROOF_HALF * 2 - 0.06, 0.035, length],
            [0, mid[1] + Math.abs(Math.cos(angle)) * 0.035, mid[2] + nz],
            [angle, 0, 0],
          ),
        )
      }
      // 박공널: 양 옆 끝을 따라 내려가는 두꺼운 나무판
      for (const side of [-1, 1]) {
        boards.push(
          block(
            TIMBER_DARK,
            [0.03, 0.085, length],
            [side * (ROOF_HALF - 0.02), mid[1] - 0.04, mid[2]],
            [angle, 0, 0],
          ),
        )
      }
    }
    // 처마 끝 두꺼운 동판 테
    const eave = points[ROOF_STEPS]
    roof.push(
      block(
        ROOF_EDGE,
        [ROOF_HALF * 2 + 0.02, 0.07, 0.05],
        [0, eave.y - 0.01, eave.z],
      ),
    )
  }
  // 용마루와 양 끝 마루 장식
  roof.push(
    block(
      ROOF_EDGE,
      [ROOF_HALF * 2 + 0.06, 0.08, 0.1],
      [0, RIDGE.y + 0.04, RIDGE.z],
    ),
  )
  for (const side of [-1, 1]) {
    roof.push(
      block(
        ROOF_EDGE,
        [0.05, 0.14, 0.13],
        [side * (ROOF_HALF + 0.02), RIDGE.y + 0.07, RIDGE.z],
      ),
    )
  }
  snow.push(
    block(SNOW, [ROOF_HALF * 2, 0.04, 0.12], [0, RIDGE.y + 0.1, RIDGE.z]),
  )
  return { roof, snow, boards }
}

/** 문 양옆의 흰 꽃병과 사카키 가지. */
function sakakiParts(): Part[] {
  return [-0.2, 0.2].flatMap((x) => [
    {
      geometry: CYLINDER,
      color: VASE,
      scale: [0.022, 0.1, 0.022] as Vec3,
      position: [x, 0.7, BODY.front + 0.05] as Vec3,
    },
    {
      geometry: SPHERE,
      color: SAKAKI,
      scale: [0.055, 0.08, 0.04] as Vec3,
      position: [x, 0.8, BODY.front + 0.05] as Vec3,
    },
    {
      geometry: SPHERE,
      color: SAKAKI,
      scale: [0.04, 0.06, 0.035] as Vec3,
      position: [x + Math.sign(x) * 0.035, 0.86, BODY.front + 0.055] as Vec3,
    },
  ])
}

/** 처마 아래 시메나와(새끼줄)와 시데(번개 모양 흰 종이) 셋. */
function ropeParts(): Part[] {
  const parts: Part[] = [
    {
      geometry: CYLINDER,
      color: ROPE,
      scale: [0.025, 0.66, 0.025],
      position: [0, 1.11, BODY.front + 0.035],
      rotation: [0, 0, Math.PI / 2],
    },
  ]
  for (const x of [-0.2, 0, 0.2]) {
    // 접힌 종이 세 조각을 엇갈리게 내려 번개 모양을 만든다.
    for (let step = 0; step < 3; step += 1) {
      parts.push(
        block(
          PAPER,
          [0.045, 0.06, 0.008],
          [x + (step % 2 ? 0.02 : 0), 1.05 - step * 0.055, BODY.front + 0.04],
        ),
      )
    }
  }
  return parts
}

/**
 * 나무 등롱 기둥(입구 축제 등롱과 같은 꼴): 땅에 박은 받침돌, 나무 기둥, 짙은 나무 테두리를 두른
 * 한지 등롱(빛나는 한지는 따로 그린다), 사각뿔 지붕과 눈.
 */
const LANTERN_TOP = 1.04
const LANTERN_BOX = { width: 0.22, height: 0.28 }
const LANTERN_Y = LANTERN_TOP + 0.02 + LANTERN_BOX.height / 2

function lanternParts(x: number): Part[] {
  const half = LANTERN_BOX.width / 2 + 0.006
  return [
    block(STONE_DARK, [0.2, 0.08, 0.2], [x, 0.04, 0.05]),
    block(POST, [0.06, LANTERN_TOP, 0.06], [x, LANTERN_TOP / 2, 0.05]),
    // 한지 상자 네 모서리의 짙은 테두리와 위·아래 틀
    ...[-1, 1].flatMap((sx) =>
      [-1, 1].map((sz) =>
        block(
          FRAME,
          [0.02, LANTERN_BOX.height + 0.04, 0.02],
          [x + sx * half, LANTERN_Y, 0.05 + sz * half],
        ),
      ),
    ),
    block(
      FRAME,
      [LANTERN_BOX.width + 0.03, 0.025, LANTERN_BOX.width + 0.03],
      [x, LANTERN_TOP + 0.02, 0.05],
    ),
    block(
      FRAME,
      [LANTERN_BOX.width + 0.03, 0.025, LANTERN_BOX.width + 0.03],
      [x, LANTERN_Y + LANTERN_BOX.height / 2 + 0.01, 0.05],
    ),
    {
      geometry: PYRAMID,
      color: FRAME,
      scale: [0.21, 0.16, 0.21],
      position: [x, LANTERN_Y + LANTERN_BOX.height / 2 + 0.1, 0.05],
    },
    {
      geometry: PYRAMID,
      color: SNOW,
      scale: [0.15, 0.1, 0.15],
      position: [x, LANTERN_Y + LANTERN_BOX.height / 2 + 0.15, 0.05],
    },
  ]
}

/** 기단 옆과 뒤를 두르는 낮은 나무 울타리(기둥과 가로대 두 줄). */
function fenceParts(): Part[] {
  const parts: Part[] = []
  const posts: [number, number][] = [
    [-0.95, 0.25],
    [-0.95, -0.35],
    [-0.95, -0.9],
    [-0.35, -0.95],
    [0.35, -0.95],
    [0.95, -0.9],
    [0.95, -0.35],
    [0.95, 0.25],
  ]
  for (const [x, z] of posts) {
    parts.push(block(WOOD, [0.06, 0.62, 0.06], [x, 0.31, z]))
    parts.push(block(SNOW, [0.07, 0.03, 0.07], [x, 0.635, z]))
  }
  for (let index = 0; index < posts.length - 1; index += 1) {
    const [ax, az] = posts[index]
    const [bx, bz] = posts[index + 1]
    const length = Math.hypot(bx - ax, bz - az)
    const angle = Math.atan2(bz - az, bx - ax)
    for (const y of [0.24, 0.48]) {
      parts.push(
        block(
          WOOD_DARK,
          [length, 0.04, 0.03],
          [(ax + bx) / 2, y, (az + bz) / 2],
          [0, -angle, 0],
        ),
      )
    }
  }
  return parts
}

/** 눈 얹힌 둥근 관목(둘씩 겹친 덩어리). */
function shrubParts(x: number): Part[] {
  return [
    {
      geometry: SPHERE,
      color: SHRUB,
      scale: [0.32, 0.24, 0.3],
      position: [x, 0.18, 0.55],
    },
    {
      geometry: SPHERE,
      color: SHRUB,
      scale: [0.24, 0.2, 0.22],
      position: [x + Math.sign(x) * 0.24, 0.14, 0.32],
    },
    {
      geometry: SPHERE,
      color: SNOW,
      scale: [0.24, 0.08, 0.22],
      position: [x, 0.37, 0.55],
    },
    {
      geometry: SPHERE,
      color: SNOW,
      scale: [0.17, 0.06, 0.15],
      position: [x + Math.sign(x) * 0.24, 0.3, 0.32],
    },
  ]
}

/** 등롱 발치에 번지는 따뜻한 빛(길 조명 PathLights와 같은 그러데이션). */
function glowTexture() {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')!
  const gradient = context.createRadialGradient(
    size / 2,
    size / 2,
    0,
    size / 2,
    size / 2,
    size / 2,
  )
  gradient.addColorStop(0, 'rgba(255, 196, 120, 0.85)')
  gradient.addColorStop(0.35, 'rgba(255, 170, 90, 0.32)')
  gradient.addColorStop(1, 'rgba(255, 150, 70, 0)')
  context.fillStyle = gradient
  context.fillRect(0, 0, size, size)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}
/** 빛 번짐 지름(안쪽 좌표). 길 조명(5.2m)과 같은 크기가 되게 배율로 나눈다. */
const GLOW_SIZE = 5.2 / 2.2

/** 텍스처 결 크기(안쪽 좌표). 사당이 작아 광장 기본값(1.8)보다 촘촘히 깐다. */
const STONE_TILE = 0.9
const WOOD_TILE = 0.5
const ROOF_TILE = 0.6

export function NorthShrine() {
  const glow = useMemo(glowTexture, [])
  const granite = useMemo(graniteTexture, [])
  const timber = useMemo(weatheredWoodTexture, [])
  const roofSurface = useSurface('roof')
  const meshes = useMemo(() => {
    const { roof, snow, boards } = roofParts()
    return {
      stone: projectSurfaceUvs(bake(stoneParts()), STONE_TILE),
      wood: projectSurfaceUvs(bake([...woodParts(), ...boards]), WOOD_TILE),
      roof: projectSurfaceUvs(bake(roof), ROOF_TILE),
      plain: bake([
        ...snow,
        ...ropeParts(),
        ...sakakiParts(),
        ...lanternParts(-LANTERN_X),
        ...lanternParts(LANTERN_X),
        ...fenceParts(),
        ...shrubParts(-1.6),
        ...shrubParts(1.6),
      ]),
    }
  }, [])
  return (
    <group name="north-shrine" position={POSITION} scale={SCALE}>
      <mesh geometry={meshes.stone} castShadow receiveShadow>
        <meshStandardMaterial
          map={granite}
          bumpMap={granite}
          bumpScale={0.6}
          vertexColors
          roughness={0.95}
        />
      </mesh>
      <mesh geometry={meshes.wood} castShadow receiveShadow>
        <meshStandardMaterial
          map={timber}
          bumpMap={timber}
          bumpScale={0.8}
          vertexColors
          roughness={0.92}
        />
      </mesh>
      <mesh geometry={meshes.roof} castShadow receiveShadow>
        <meshStandardMaterial
          {...roofSurface}
          vertexColors
          roughness={0.8}
          metalness={0.15}
        />
      </mesh>
      <mesh geometry={meshes.plain} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.9} />
      </mesh>
      {/* 등롱 한지: 길 조명과 같은 밝기로 빛나고, 발치 눈 위로 빛이 번진다 */}
      {[-LANTERN_X, LANTERN_X].map((x) => (
        <group key={x} position={[x, 0, 0.05]}>
          <mesh position-y={LANTERN_Y}>
            <boxGeometry
              args={[LANTERN_BOX.width, LANTERN_BOX.height, LANTERN_BOX.width]}
            />
            <meshStandardMaterial
              color="#fff1d6"
              emissive="#ffb35c"
              emissiveIntensity={3.2}
              roughness={0.6}
              toneMapped={false}
            />
          </mesh>
          <mesh
            rotation-x={-Math.PI / 2}
            position-y={0.03}
            scale={GLOW_SIZE}
            renderOrder={2}
          >
            <planeGeometry />
            <meshBasicMaterial
              map={glow}
              transparent
              depthWrite={false}
              blending={AdditiveBlending}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  )
}
