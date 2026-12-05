import { useFrame } from '@react-three/fiber'
import { useRef, useState } from 'react'
import type { RefObject } from 'react'
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
} from 'three'
import type { Group, Mesh } from 'three'
import { bellArmMotion } from '../features/bellGame'
import { Chopsticks, FoodProp, FoodTray, foodGrip } from './FoodProp'
import type { ShopKind } from './shopStyles'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** 얼굴 분장: 게이샤의 흰 화장, 가부키의 구마도리, 노의 가면. 없으면 맨얼굴이다. */
export type Makeup = 'geisha' | 'kabuki' | 'kabuki-blue' | 'noh' | 'hannya'

/** 기모노(여) 또는 하오리·하카마(남) 차림. */
export type VisitorLook =
  | {
      outfit: 'kimono'
      robe: string
      pattern: string
      obi: string
      cord: string
      hair: string
      flower: string
      makeup?: Makeup
    }
  | {
      outfit: 'hakama'
      haori: string
      hakama: string
      stripe: string
      hair: string
      makeup?: Makeup
    }

const KIMONO_LOOKS = [
  {
    robe: '#c93a5a',
    pattern: '#ffd6e0',
    obi: '#3a1f2a',
    cord: '#6fd3d6',
    flower: '#e64d68',
  },
  {
    robe: '#3e6fb8',
    pattern: '#d9ecff',
    obi: '#f1d38a',
    cord: '#c93a5a',
    flower: '#ffb3c6',
  },
  {
    robe: '#8a4fb3',
    pattern: '#f3dcff',
    obi: '#2c2238',
    cord: '#f1d38a',
    flower: '#ff8fb0',
  },
  {
    robe: '#e07a3a',
    pattern: '#fff0d6',
    obi: '#5a2a1c',
    cord: '#9fd6a8',
    flower: '#d6304c',
  },
] as const
const HAKAMA_LOOKS = [
  { haori: '#1d1b23', hakama: '#8f8a80', stripe: '#6f6a62' },
  { haori: '#273452', hakama: '#6b6f7a', stripe: '#545864' },
  { haori: '#3b4637', hakama: '#9a8468', stripe: '#7c6a52' },
] as const
const HAIR = ['#1b1a22', '#3a2620', '#4a2c1f'] as const

/**
 * 입장 화면에서 고르는 옷 색. 기모노는 겉옷 색, 하오리 차림은 하오리 색이 바뀐다.
 * 하오리는 품위 있게 같은 색 계열의 짙은 톤을 쓴다.
 */
export const OUTFIT_COLORS = [
  {
    id: 'red',
    label: '다홍',
    swatch: '#b0544a',
    kimono: {
      robe: '#c93a3f',
      pattern: '#ffd9d2',
      obi: '#3a1f2a',
      cord: '#f1d38a',
      flower: '#ffb3a6',
    },
    hakama: { haori: '#6e2427', hakama: '#8f8a80', stripe: '#6f6a62' },
  },
  {
    id: 'blue',
    label: '쪽빛',
    swatch: '#4e6c98',
    kimono: {
      robe: '#3e6fb8',
      pattern: '#d9ecff',
      obi: '#f1d38a',
      cord: '#c93a5a',
      flower: '#ffb3c6',
    },
    hakama: { haori: '#273452', hakama: '#6b6f7a', stripe: '#545864' },
  },
  {
    id: 'green',
    label: '솔잎',
    swatch: '#5a8565',
    kimono: {
      robe: '#3f8a5a',
      pattern: '#e2f5df',
      obi: '#f1d38a',
      cord: '#c93a5a',
      flower: '#ff9fb0',
    },
    hakama: { haori: '#2f4433', hakama: '#9a8468', stripe: '#7c6a52' },
  },
  {
    id: 'yellow',
    label: '유채',
    swatch: '#c39a4c',
    kimono: {
      robe: '#d9a432',
      pattern: '#fff4d6',
      obi: '#5a2a1c',
      cord: '#3e6fb8',
      flower: '#d6304c',
    },
    hakama: { haori: '#7a5a1f', hakama: '#6b6f7a', stripe: '#545864' },
  },
  {
    id: 'purple',
    label: '보라',
    swatch: '#7a6096',
    kimono: {
      robe: '#8a4fb3',
      pattern: '#f3dcff',
      obi: '#2c2238',
      cord: '#f1d38a',
      flower: '#ff8fb0',
    },
    hakama: { haori: '#3d2a55', hakama: '#8f8a80', stripe: '#6f6a62' },
  },
  {
    id: 'pink',
    label: '벚꽃',
    swatch: '#d098a8',
    kimono: {
      robe: '#e07f9c',
      pattern: '#fff0f4',
      obi: '#5a2a3c',
      cord: '#6fd3d6',
      flower: '#c93a5a',
    },
    hakama: { haori: '#7a3b52', hakama: '#9a8468', stripe: '#7c6a52' },
  },
] as const
export type OutfitColorId = (typeof OUTFIT_COLORS)[number]['id']
export type VisitorOutfit = VisitorLook['outfit']

const SKIN = '#f6d6bd'
const TABI = '#f7f3ec'
const ZORI = '#d8c3a0'
const HEAD_Y = 1.05
const HEAD_R = 0.25

function hash(text: string) {
  let value = 2166136261
  for (const char of text) {
    value ^= char.charCodeAt(0)
    value = Math.imul(value, 16777619)
  }
  return value >>> 0
}

/**
 * 같은 방문자는 언제나 같은 차림이 되도록 아이디로 정한다.
 * color를 주면(입장 화면에서 고른 옷 색) 그 색으로 칠한다.
 * outfit을 주면(입장 화면에서 등불과 함께 뽑은 차림) 아이디 대신 그 차림을 쓴다.
 */
export function lookFor(
  id: string,
  color?: OutfitColorId | null,
  outfit?: VisitorOutfit | null,
): VisitorLook {
  const seed = hash(id)
  const hair = HAIR[(seed >>> 4) % HAIR.length]
  const theme = OUTFIT_COLORS.find((option) => option.id === color)
  if ((outfit ?? (seed % 2 === 0 ? 'kimono' : 'hakama')) === 'kimono') {
    return {
      outfit: 'kimono',
      hair,
      ...(theme?.kimono ?? KIMONO_LOOKS[(seed >>> 8) % KIMONO_LOOKS.length]),
    }
  }
  return {
    outfit: 'hakama',
    hair,
    ...(theme?.hakama ?? HAKAMA_LOOKS[(seed >>> 8) % HAKAMA_LOOKS.length]),
  }
}

/*
 * 그리기 횟수를 줄이려고 몸통·다리·팔을 각각 합친다. 앉을 때 접히는 기모노 아랫자락만 따로 둔다.
 * 색은 꼭짓점 색으로 칠하고, 무늬 천만 텍스처 왼쪽 3/4(무늬 영역)을 쓴다.
 * 나머지 부위는 텍스처 오른쪽의 흰 영역을 찍어 꼭짓점 색이 그대로 보인다.
 */
const PATTERN_U = 0.75
const PLAIN_UV = [0.9, 0.5] as const

type Vec3 = [number, number, number]
type Piece = {
  geometry: BufferGeometry
  /** null이면 무늬 천. */
  color: string | null
  position?: Vec3
  rotation?: Vec3
  scale?: Vec3 | number
}

function bake(pieces: Piece[]) {
  const parts = pieces.map(
    ({
      geometry,
      color,
      position = [0, 0, 0],
      rotation = [0, 0, 0],
      scale = 1,
    }) => {
      const scaled: Vec3 =
        typeof scale === 'number' ? [scale, scale, scale] : scale
      geometry.applyMatrix4(
        new Matrix4().compose(
          new Vector3(...position),
          new Quaternion().setFromEuler(new Euler(...rotation)),
          new Vector3(...scaled),
        ),
      )
      const count = geometry.getAttribute('position').count
      const tint = new Color(color ?? '#ffffff')
      const colors = new Float32Array(count * 3)
      const uv = geometry.getAttribute('uv')
      for (let index = 0; index < count; index += 1) {
        colors.set([tint.r, tint.g, tint.b], index * 3)
        if (color === null) uv.setX(index, uv.getX(index) * PATTERN_U)
        else uv.setXY(index, PLAIN_UV[0], PLAIN_UV[1])
      }
      geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
      return geometry
    },
  )
  const merged = mergeGeometries(parts)
  parts.forEach((part) => part.dispose())
  return merged
}

function clothTexture(look: VisitorLook) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const context = canvas.getContext('2d')
  if (context) {
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, 256, 256)
    const width = 256 * PATTERN_U
    context.save()
    context.beginPath()
    context.rect(0, 0, width, 256)
    context.clip()
    if (look.outfit === 'kimono') {
      context.fillStyle = look.robe
      context.fillRect(0, 0, width, 256)
      const spots = [
        [22, 30],
        [110, 18],
        [170, 70],
        [60, 95],
        [140, 150],
        [20, 170],
        [95, 215],
        [178, 230],
      ]
      // 원래 무늬 한 장을 가로 3칸·세로 2칸으로 줄여 깔아 꽃을 잘게 만든다.
      const tileX = width / 3
      for (let column = 0; column < 3; column += 1) {
        for (let row = 0; row < 2; row += 1) {
          for (const [x, y] of spots) {
            const cx = column * tileX + (x / width) * tileX
            const cy = row * 128 + y / 2
            context.fillStyle = look.pattern
            for (let petal = 0; petal < 5; petal += 1) {
              const angle = (petal / 5) * Math.PI * 2
              context.beginPath()
              context.arc(
                cx + Math.cos(angle) * 3.4,
                cy + Math.sin(angle) * 3.4,
                2.8,
                0,
                Math.PI * 2,
              )
              context.fill()
            }
            context.fillStyle = '#f2c94c'
            context.beginPath()
            context.arc(cx, cy, 1.3, 0, Math.PI * 2)
            context.fill()
          }
        }
      }
    } else {
      context.fillStyle = look.hakama
      context.fillRect(0, 0, width, 256)
      context.fillStyle = look.stripe
      for (let x = 0; x < width; x += 12) context.fillRect(x, 0, 4, 256)
    }
    context.restore()
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

const sphere = (radius: number, width = 12, height = 10) =>
  new SphereGeometry(radius, width, height)
const cylinder = (top: number, bottom: number, height: number, sides = 14) =>
  new CylinderGeometry(top, bottom, height, sides)
const box = (x: number, y: number, z: number) => new BoxGeometry(x, y, z)
/** 세로(y축)로 선 캡슐. length는 둥근 끝을 뺀 몸통 길이. */
const capsule = (radius: number, length: number) =>
  new CapsuleGeometry(radius, length, 4, 10)

/** 얼굴 앞면을 덮는 분장 판(머리 구에서 앞쪽 조각을 떼어 낸 모양). */
const MAKEUP_PATCH = new SphereGeometry(
  HEAD_R * 1.006,
  20,
  14,
  Math.PI * 1.5 - 0.95,
  1.9,
  0.6,
  1.55,
)
const MAKEUP_BASE: Record<Makeup, string> = {
  geisha: '#fbf5ec',
  kabuki: '#faf7f0',
  noh: '#e9dcc2',
  'kabuki-blue': '#faf7f0',
  hannya: '#c9503f',
}

/** 분장의 선과 입술. 모두 얼굴 판 바로 앞에 얇게 붙인다. */
function makeupLines(kind: Makeup): Piece[] {
  const line = (
    color: string,
    x: number,
    y: number,
    width: number,
    height: number,
    tilt: number,
    turn = 0,
  ): Piece => {
    const z = -Math.sqrt(
      Math.max(0.0001, (HEAD_R * 1.006) ** 2 - x * x - (y - HEAD_Y) ** 2),
    )
    return {
      geometry: box(width, height, 0.008),
      color,
      position: [x, y, z - 0.002],
      rotation: [0, turn, tilt],
    }
  }
  const pieces: Piece[] = []
  const kabuki = kind === 'kabuki' || kind === 'kabuki-blue'
  const kumadori = kind === 'kabuki-blue' ? '#2a52a8' : '#c4271d'
  for (const side of [-1, 1]) {
    if (kabuki) {
      // 구마도리: 굵은 붉은 눈썹과 눈가에서 볼·이마로 뻗는 선
      pieces.push(
        line(kumadori, side * 0.1, HEAD_Y + 0.075, 0.1, 0.028, side * 0.4),
        line(
          kumadori,
          side * 0.17,
          HEAD_Y - 0.06,
          0.02,
          0.13,
          side * 0.5,
          side * 0.7,
        ),
        line(
          kumadori,
          side * 0.13,
          HEAD_Y + 0.15,
          0.018,
          0.09,
          -side * 0.35,
          side * 0.4,
        ),
        line('#15110f', side * 0.09, HEAD_Y + 0.03, 0.07, 0.012, side * 0.25),
      )
    } else if (kind === 'hannya') {
      // 한냐 가면: 금빛 눈, 치켜 올라간 굵은 눈썹, 이마의 뿔
      pieces.push(
        {
          geometry: sphere(0.034, 8, 6),
          color: '#f1c24a',
          position: [side * 0.088, HEAD_Y - 0.008, -0.238],
          scale: [1.1, 0.8, 0.4],
        },
        line('#2a1410', side * 0.095, HEAD_Y + 0.07, 0.1, 0.022, -side * 0.5),
        {
          geometry: new ConeGeometry(0.03, 0.14, 6),
          color: '#efe1b8',
          position: [side * 0.085, HEAD_Y + 0.26, -0.1],
          rotation: [-0.25, 0, -side * 0.35],
        },
      )
    } else if (kind === 'noh') {
      // 가면: 높이 그린 눈썹, 가는 눈, 이마의 점
      pieces.push(
        line('#1a1410', side * 0.09, HEAD_Y + 0.095, 0.075, 0.012, side * 0.3),
        line('#1a1410', side * 0.085, HEAD_Y + 0.025, 0.06, 0.01, -side * 0.12),
        line('#1a1410', side * 0.05, HEAD_Y + 0.15, 0.014, 0.014, 0),
      )
    } else {
      // 게이샤: 가는 눈썹, 눈가의 붉은 선
      pieces.push(
        line('#1a1410', side * 0.09, HEAD_Y + 0.07, 0.07, 0.009, side * 0.2),
        line('#d9605a', side * 0.12, HEAD_Y + 0.012, 0.04, 0.01, side * 0.2),
      )
    }
  }
  const lips =
    kind === 'geisha' ? 0.032 : kabuki ? 0.05 : kind === 'hannya' ? 0.06 : 0.026
  pieces.push({
    geometry: sphere(lips, 8, 6),
    color: kind === 'noh' ? '#a8362b' : '#c0262c',
    position: [0, HEAD_Y - 0.098, -0.241],
    scale: [1.2, 0.5, 0.35],
  })
  return pieces
}

export type VisitorEmote = 'smile' | 'cry' | 'angry' | 'wave'
type Expression = Exclude<VisitorEmote, 'wave'>

function emoteFace(expression: Expression, makeup?: Makeup): Piece[] {
  const pieces: Piece[] = []
  if (makeup)
    pieces.push({
      geometry: MAKEUP_PATCH.clone(),
      color: MAKEUP_BASE[makeup],
      position: [0, HEAD_Y, 0],
    })
  const ink = '#281820'
  for (const side of [-1, 1]) {
    if (expression === 'smile') {
      pieces.push({
        geometry: new TorusGeometry(0.032, 0.008, 5, 10, Math.PI),
        color: ink,
        position: [side * 0.085, HEAD_Y - 0.012, -0.244],
      })
    } else {
      pieces.push(
        {
          geometry: sphere(0.025, 10, 8),
          color: ink,
          position: [side * 0.085, HEAD_Y - 0.012, -0.246],
          scale: [1, 1.15, 0.45],
        },
        {
          geometry: box(0.071, 0.014, 0.009),
          color: ink,
          position: [side * 0.085, HEAD_Y + 0.041, -0.248],
          rotation: [0, 0, (expression === 'angry' ? 1 : -1) * side * 0.42],
        },
      )
    }
    if (expression === 'cry')
      pieces.push({
        geometry: sphere(0.022, 9, 7),
        color: '#56b7f2',
        position: [side * 0.112, HEAD_Y - 0.061, -0.226],
        scale: [0.75, 1.85, 0.5],
      })
    if (expression === 'angry')
      pieces.push({
        geometry: sphere(0.035, 9, 7),
        color: '#e66f72',
        position: [side * 0.139, HEAD_Y - 0.065, -0.202],
        scale: [1, 0.7, 0.3],
      })
  }
  pieces.push({
    geometry: new TorusGeometry(0.036, 0.009, 6, 12, Math.PI),
    color: '#862f46',
    position: [0, HEAD_Y - 0.094, -0.241],
    rotation: [0, 0, expression === 'smile' ? Math.PI : 0],
  })
  return pieces
}

function face(
  blush: boolean,
  makeup?: Makeup,
  expression?: Expression,
): Piece[] {
  if (expression) return emoteFace(expression, makeup)
  const pieces: Piece[] = [-1, 1].map((side) => ({
    geometry: sphere(0.03, 8, 6),
    color: '#1b1418',
    position: [side * 0.085, HEAD_Y - 0.01, -0.232],
    scale: [1, 1.25, 0.45],
  }))
  if (makeup) {
    pieces.push(
      {
        geometry: MAKEUP_PATCH.clone(),
        color: MAKEUP_BASE[makeup],
        position: [0, HEAD_Y, 0],
      },
      ...makeupLines(makeup),
    )
    return pieces
  }
  if (blush) {
    for (const side of [-1, 1]) {
      pieces.push({
        geometry: sphere(0.036, 8, 6),
        color: '#f4a9ae',
        position: [side * 0.14, HEAD_Y - 0.075, -0.193],
        rotation: [0, side * 0.62, 0],
        scale: [1, 0.6, 0.3],
      })
    }
  }
  pieces.push({
    geometry: new TorusGeometry(0.028, 0.0065, 5, 10, Math.PI),
    color: '#8a3a3a',
    position: [0, HEAD_Y - 0.095, -0.229],
    rotation: [0, 0, Math.PI],
  })
  return pieces
}

function head(hair: string, long: boolean): Piece[] {
  return [
    { geometry: sphere(HEAD_R, 22, 16), color: SKIN, position: [0, HEAD_Y, 0] },
    {
      geometry: new SphereGeometry(
        HEAD_R,
        22,
        10,
        0,
        Math.PI * 2,
        0,
        Math.PI * 0.36,
      ),
      color: hair,
      position: [0, HEAD_Y, 0],
      scale: 1.05,
    },
    {
      geometry: new SphereGeometry(
        HEAD_R,
        22,
        12,
        0,
        Math.PI,
        0,
        Math.PI * (long ? 0.8 : 0.62),
      ),
      color: hair,
      position: [0, HEAD_Y, 0],
      scale: 1.06,
    },
    ...[-1, 1].map(
      (side): Piece => ({
        geometry: box(0.06, long ? 0.26 : 0.15, 0.12),
        color: hair,
        position: [side * 0.235, HEAD_Y - (long ? 0.06 : 0.02), -0.05],
        rotation: [0, 0, side * 0.12],
      }),
    ),
  ]
}

function collar(inner: string): Piece[] {
  return [-1, 1].map((side) => ({
    geometry: box(0.04, 0.2, 0.02),
    color: inner,
    position: [side * 0.035, 0.7, -0.152],
    rotation: [0.18, 0, -side * 0.55],
  }))
}

/** 버선과 조리. drop만큼 아래(골반 관절 기준)로 내려 둔다. */
function leg(drop: number, extra: Piece[]): Piece[] {
  return [
    {
      geometry: cylinder(0.045, 0.05, 0.09, 10),
      color: TABI,
      position: [0, 0.045 - drop, 0],
    },
    {
      geometry: box(0.085, 0.024, 0.16),
      color: ZORI,
      position: [0, 0.012 - drop, -0.025],
    },
    ...extra.map((piece) => {
      const [x, y, z] = piece.position ?? [0, 0, 0]
      return { ...piece, position: [x, y - drop, z] as Vec3 }
    }),
  ]
}

const ARM_LENGTH = 0.3
const armTilt = (side: number) => side * 0.16
/** 어깨 관절에서 팔 방향으로 distance만큼 내려간 점. */
const alongArm = (side: number, distance: number): Vec3 => [
  Math.sin(armTilt(side)) * distance,
  -Math.cos(armTilt(side)) * distance,
  0,
]

/**
 * 어깨에서 늘어진 원기둥 팔. 원점은 어깨 관절.
 * 소매는 끝으로 갈수록 살짝 넓어지고, 소맷부리에서 손목과 손이 나온다.
 */
function arm(side: number, sleeve: string | null, flare: number): Piece[] {
  const tilt = armTilt(side)
  const length = ARM_LENGTH
  const along = (distance: number) => alongArm(side, distance)
  return [
    { geometry: sphere(0.068, 12, 10), color: sleeve },
    {
      geometry: cylinder(0.064, flare, length),
      color: sleeve,
      position: along(length / 2),
      rotation: [0, 0, tilt],
    },
    {
      geometry: cylinder(0.034, 0.036, 0.08, 10),
      color: SKIN,
      position: along(length + 0.01),
      rotation: [0, 0, tilt],
    },
    {
      geometry: sphere(0.046, 12, 10),
      color: SKIN,
      position: along(length + 0.06),
    },
  ]
}

/*
 * 사진 포즈(브이·볼하트)에서만 쓰는 벙어리장갑 같은 손. 평소의 둥근 손 대신 팔 끝(손목)에 붙인다.
 * 원점은 손목, 손가락은 -y로 뻗는다. 팔을 들면 +z가 앞(카메라 쪽)을 향하므로 브이는 손바닥을 +z로 둔다.
 * 손가락은 굵은 캡슐 두어 개로만 나눠 장갑처럼 뭉툭하게 보이게 한다.
 */
type HandGesture = 'rest' | 'v' | 'heart'
const HAND_WRIST = ARM_LENGTH + 0.045
/**
 * 손목 꺾기(rad, 팔을 드는 방향과 같은 축). 팔을 앞으로 든 채라 손끝이 카메라를 향하므로
 * 손목을 젖혀 손끝이 위를 보게 하고 손바닥·손 모양이 정면에서 보이게 한다.
 */
const WRIST_BEND: Record<HandGesture, number> = {
  rest: 0,
  v: 0.45,
  heart: 1.05,
}

function mittenPieces(gesture: HandGesture, side: number): Piece[] {
  // 몸 안쪽(얼굴 가운데) 방향의 x 부호.
  const inward = -side
  switch (gesture) {
    case 'v': {
      const finger = (dir: number): Piece => {
        const angle = dir * 0.3
        const base: Vec3 = [dir * 0.013, -0.068, -0.002]
        const reach = 0.046
        return {
          geometry: capsule(0.0175, 0.05),
          color: SKIN,
          position: [
            base[0] + Math.sin(angle) * reach,
            base[1] - Math.cos(angle) * reach,
            base[2],
          ],
          rotation: [0, 0, angle],
        }
      }
      return [
        // 주먹(손등·손바닥).
        {
          geometry: sphere(0.043, 14, 12),
          color: SKIN,
          position: [0, -0.042, 0],
          scale: [1.05, 1.0, 0.82],
        },
        // 접은 약지·새끼를 하나로 뭉친 마디.
        {
          geometry: capsule(0.02, 0.028),
          color: SKIN,
          position: [-inward * 0.004, -0.066, 0.019],
          rotation: [0, 0, Math.PI / 2],
        },
        // 접은 손가락을 누르는 엄지.
        {
          geometry: capsule(0.015, 0.026),
          color: SKIN,
          position: [inward * 0.006, -0.05, 0.034],
          rotation: [0, 0, Math.PI / 2 - inward * 0.35],
        },
        finger(1),
        finger(-1),
      ]
    }
    case 'heart': {
      // 볼하트: 손을 반쪽 하트(C자)로 오므려 볼에 댄다. 손끝은 위에서 얼굴 쪽으로 감기고,
      // 엄지는 아래에서 얼굴 쪽으로 모여 두 손과 얼굴이 하트 모양이 된다.
      // Rz(a)는 -y(손끝 방향)를 (sin a, -cos a)로 돌린다.
      const toward = (angle: number, reach: number, from: Vec3): Vec3 => [
        from[0] + Math.sin(angle) * reach,
        from[1] - Math.cos(angle) * reach,
        from[2],
      ]
      const rise = inward * 0.28
      const curl = inward * 1.9
      const thumb = inward * 2.25
      const knuckle = toward(rise, 0.062, [0, -0.032, 0])
      return [
        // 손바닥.
        {
          geometry: sphere(0.04, 14, 12),
          color: SKIN,
          position: [0, -0.035, 0],
          scale: [0.95, 1.05, 0.72],
        },
        // 네 손가락을 감싼 장갑: 위로 솟았다가
        {
          geometry: capsule(0.024, 0.03),
          color: SKIN,
          position: toward(rise, 0.035, [0, -0.04, 0]),
          rotation: [0, 0, rise],
          scale: [1, 1, 0.8],
        },
        // 마디를 둥글게 이어
        {
          geometry: sphere(0.024, 12, 10),
          color: SKIN,
          position: knuckle,
          scale: [1, 1, 0.8],
        },
        // 얼굴 쪽 아래로 감긴다.
        {
          geometry: capsule(0.021, 0.02),
          color: SKIN,
          position: toward(curl, 0.022, knuckle),
          rotation: [0, 0, curl],
          scale: [1, 1, 0.8],
        },
        // 엄지: 손목 쪽에서 얼굴 쪽 아래로.
        {
          geometry: capsule(0.015, 0.024),
          color: SKIN,
          position: toward(thumb, 0.03, [inward * 0.022, -0.028, 0]),
          rotation: [0, 0, thumb],
        },
      ]
    }
    case 'rest':
      // 자연스럽게 내린 손: 장갑 몸통과 앞쪽 엄지.
      return [
        {
          geometry: sphere(0.043, 14, 12),
          color: SKIN,
          position: [0, -0.05, 0],
          scale: [0.76, 1.4, 1.0],
        },
        {
          geometry: capsule(0.016, 0.024),
          color: SKIN,
          position: [inward * 0.012, -0.034, -0.034],
          rotation: [0.55, 0, 0],
        },
      ]
  }
}

const mittens = new Map<string, BufferGeometry>()
function mittenGeometry(gesture: HandGesture, side: number) {
  const key = `${gesture}:${side}`
  let geometry = mittens.get(key)
  if (!geometry) {
    geometry = bake(mittenPieces(gesture, side))
    mittens.set(key, geometry)
  }
  return geometry
}

type Parts = {
  body: Piece[]
  skirt?: Piece
  leg: Piece[]
  arms: [Piece[], Piece[]]
  hip: number
  shoulder: [number, number]
  legSpread: number
}

const KIMONO_HIP = 0.5
const KIMONO_ANKLE_PIVOT = 0.2
/**
 * 썰매에 앉을 때(안쪽 좌표): 아랫자락을 앞으로 눕히는 각도와 몸을 썰매 판보다 띄우는 높이.
 * 썰매 판은 낮아서(땅 위 0.28m) 의자처럼 엉덩이를 판에 맞추면, 아래로 갈수록 넓어지는 기모노 자락과
 * 굵은 하카마 다리가 눈 속에 묻힌다. 자락을 수평으로 펴고, 가장 낮은 곳(자락 끝 테두리·다리 아래)이
 * 꼬챙이로 밀며 몸을 숙여도 눈 위에 남도록 띄운다. 자락은 썰매 판을 덮고 앉은 모양이 된다.
 */
const SLED_SKIRT_FOLD = 1.62
const SLED_LIFT = { kimono: 0.085, hakama: 0.05 }
/** 썰매에서 기모노 버선을 앞으로 눕히는 각도(자락 끝으로 발이 나온다). */
const SLED_TABI = 1.35

function kimonoCloth(
  top: number,
  bottom: number,
  height: number,
  from: number,
  to: number,
) {
  const geometry = cylinder(top, bottom, height, 18)
  const uv = geometry.getAttribute('uv')
  for (let index = 0; index < uv.count; index += 1)
    uv.setY(index, from + uv.getY(index) * (to - from))
  return geometry
}

function kimonoParts(
  look: Extract<VisitorLook, { outfit: 'kimono' }>,
  expression?: Expression,
): Parts {
  const body: Piece[] = [
    {
      geometry: kimonoCloth(0.15, 0.1783, 0.27, 0.35 / 0.62, 1),
      color: null,
      position: [0, 0.635, 0],
    },
    {
      geometry: sphere(0.165, 16, 10),
      color: look.robe,
      position: [0, 0.765, 0],
      scale: [1, 0.45, 0.9],
    },
    ...collar('#fbf6ee'),
    {
      geometry: cylinder(0.168, 0.176, 0.14, 18),
      color: look.obi,
      position: [0, 0.565, 0],
    },
    {
      geometry: cylinder(0.181, 0.181, 0.02, 18),
      color: look.cord,
      position: [0, 0.565, 0],
    },
    {
      geometry: sphere(0.024, 8, 6),
      color: look.cord,
      position: [0, 0.565, -0.18],
      scale: [1.4, 1, 0.7],
    },
    // 등 뒤 오타이코 매듭
    {
      geometry: box(0.24, 0.17, 0.07),
      color: look.obi,
      position: [0, 0.6, 0.2],
    },
    ...head(look.hair, true),
    {
      geometry: sphere(0.115, 14, 10),
      color: look.hair,
      position: [0, HEAD_Y + 0.25, 0.06],
    },
    {
      geometry: cylinder(0.011, 0.011, 0.36, 6),
      color: '#e9b44c',
      position: [0.02, HEAD_Y + 0.28, 0.06],
      rotation: [0, 0, -1.05],
    },
    ...face(true, look.makeup, expression),
  ]
  for (const [x, y, z] of [
    [-0.09, HEAD_Y + 0.27, -0.03],
    [-0.15, HEAD_Y + 0.2, -0.02],
  ]) {
    for (let petal = 0; petal < 5; petal += 1) {
      const angle = (petal / 5) * Math.PI * 2
      body.push({
        geometry: sphere(0.022, 6, 5),
        color: look.flower,
        position: [x + Math.cos(angle) * 0.03, y + Math.sin(angle) * 0.03, z],
      })
    }
    body.push({
      geometry: sphere(0.016, 6, 5),
      color: '#f2c94c',
      position: [x, y, z],
    })
  }
  return {
    body,
    skirt: {
      geometry: kimonoCloth(0.1783, 0.215, 0.35, 0, 0.35 / 0.62),
      color: null,
      position: [0, -0.175, 0],
    },
    leg: leg(KIMONO_ANKLE_PIVOT, [
      {
        geometry: cylinder(0.042, 0.045, 0.12, 10),
        color: TABI,
        position: [0, 0.14, 0],
      },
    ]),
    arms: [arm(-1, null, 0.085), arm(1, null, 0.085)],
    hip: KIMONO_HIP,
    shoulder: [0.165, 0.76],
    legSpread: 0.065,
  }
}

function hakamaParts(
  look: Extract<VisitorLook, { outfit: 'hakama' }>,
  expression?: Expression,
): Parts {
  const body: Piece[] = [
    {
      geometry: cylinder(0.17, 0.2, 0.14, 18),
      color: null,
      position: [0, 0.47, 0],
    },
    {
      geometry: cylinder(0.158, 0.18, 0.34, 18),
      color: look.haori,
      position: [0, 0.63, 0],
    },
    {
      geometry: sphere(0.17, 16, 10),
      color: look.haori,
      position: [0, 0.775, 0],
      scale: [1, 0.45, 0.9],
    },
    ...collar('#cfcac4'),
    // 가문 문양
    ...[-1, 1].map(
      (side): Piece => ({
        geometry: cylinder(0.022, 0.022, 0.006, 12),
        color: '#f3efe6',
        position: [side * 0.085, 0.73, -0.152],
        rotation: [Math.PI / 2 - 0.12, 0, 0],
      }),
    ),
    // 하오리 끈
    {
      geometry: sphere(0.03, 10, 8),
      color: '#f3efe6',
      position: [0, 0.6, -0.185],
    },
    ...head(look.hair, false),
    ...face(false, look.makeup, expression),
  ]
  const hip = 0.5
  return {
    body,
    leg: leg(hip, [
      {
        geometry: cylinder(0.095, 0.135, 0.42, 14),
        color: null,
        position: [0, 0.3, 0],
      },
    ]),
    arms: [arm(-1, look.haori, 0.078), arm(1, look.haori, 0.078)],
    hip,
    shoulder: [0.17, 0.77],
    legSpread: 0.085,
  }
}

/** 온천 수건(흰 무명). */
const TOWEL = '#f4f1ea'
const TOWEL_FOLD = '#e4ddd0'

/** 머리 위에 접어 올린 물수건. 끝에 쪽빛 줄무늬. */
function headTowel(): Piece[] {
  return [
    {
      geometry: box(0.3, 0.05, 0.17),
      color: TOWEL,
      position: [0, HEAD_Y + 0.265, -0.05],
      rotation: [0.12, 0.18, 0.07],
    },
    {
      geometry: box(0.26, 0.03, 0.15),
      color: TOWEL_FOLD,
      position: [0.01, HEAD_Y + 0.295, -0.05],
      rotation: [0.12, 0.18, 0.07],
    },
    {
      geometry: box(0.04, 0.052, 0.172),
      color: '#6f93c0',
      position: [0.11, HEAD_Y + 0.279, -0.028],
      rotation: [0.12, 0.18, 0.07],
    },
  ]
}

/** 맨다리와 맨발. 원점은 골반 관절. */
function bareLeg(drop: number): Piece[] {
  return [
    {
      geometry: cylinder(0.052, 0.046, drop, 10),
      color: SKIN,
      position: [0, -drop / 2, 0],
    },
    {
      geometry: box(0.075, 0.04, 0.13),
      color: SKIN,
      position: [0, 0.02 - drop, -0.025],
    },
  ]
}

/** 온천 차림(여): 어깨를 드러낸 전신 수건 가운, 맨발, 머리 물수건. */
function kimonoBathParts(
  look: Extract<VisitorLook, { outfit: 'kimono' }>,
  expression?: Expression,
): Parts {
  const body: Piece[] = [
    {
      geometry: cylinder(0.155, 0.2, 0.5, 18),
      color: TOWEL,
      position: [0, 0.47, 0],
    },
    {
      geometry: cylinder(0.162, 0.162, 0.05, 18),
      color: TOWEL_FOLD,
      position: [0, 0.705, 0],
    },
    {
      geometry: box(0.06, 0.09, 0.02),
      color: TOWEL_FOLD,
      position: [0.08, 0.665, -0.163],
      rotation: [0, 0, 0.2],
    },
    {
      geometry: cylinder(0.148, 0.155, 0.06, 18),
      color: SKIN,
      position: [0, 0.74, 0],
    },
    {
      geometry: sphere(0.165, 16, 10),
      color: SKIN,
      position: [0, 0.765, 0],
      scale: [1, 0.45, 0.9],
    },
    ...head(look.hair, true),
    {
      geometry: sphere(0.115, 14, 10),
      color: look.hair,
      position: [0, HEAD_Y + 0.2, 0.12],
    },
    ...face(true, undefined, expression),
    ...headTowel(),
  ]
  const hip = 0.2
  return {
    body,
    leg: bareLeg(hip),
    arms: [arm(-1, SKIN, 0.062), arm(1, SKIN, 0.062)],
    hip,
    shoulder: [0.165, 0.76],
    legSpread: 0.065,
  }
}

/** 온천 차림(남): 맨 상체에 허리 수건만 두르고 맨발, 머리 물수건. */
function hakamaBathParts(
  look: Extract<VisitorLook, { outfit: 'hakama' }>,
  expression?: Expression,
): Parts {
  const body: Piece[] = [
    {
      geometry: cylinder(0.158, 0.17, 0.36, 18),
      color: SKIN,
      position: [0, 0.62, 0],
    },
    {
      geometry: sphere(0.17, 16, 10),
      color: SKIN,
      position: [0, 0.775, 0],
      scale: [1, 0.45, 0.9],
    },
    {
      geometry: cylinder(0.18, 0.205, 0.24, 18),
      color: TOWEL,
      position: [0, 0.4, 0],
    },
    {
      geometry: box(0.1, 0.22, 0.02),
      color: TOWEL_FOLD,
      position: [0.1, 0.4, -0.2],
      rotation: [0, 0, 0.08],
    },
    ...head(look.hair, false),
    ...face(false, undefined, expression),
    ...headTowel(),
  ]
  const hip = 0.5
  return {
    body,
    leg: bareLeg(hip),
    arms: [arm(-1, SKIN, 0.064), arm(1, SKIN, 0.064)],
    hip,
    shoulder: [0.17, 0.77],
    legSpread: 0.085,
  }
}

type Baked = {
  material: MeshStandardMaterial
  body: BufferGeometry
  skirt?: BufferGeometry
  leg: BufferGeometry
  arms: [BufferGeometry, BufferGeometry]
  /** 손(팔 끝의 구)을 뺀 팔. 사진 포즈에서 장갑 손을 따로 붙일 때 쓴다. */
  bareArms: [BufferGeometry, BufferGeometry]
  hip: number
  shoulder: [number, number]
  legSpread: number
}

/** 팔 조각의 마지막은 손 구다. bake가 도형을 바꾸므로 복제해서 쓴다. */
const withoutHand = (pieces: Piece[]) =>
  pieces
    .slice(0, -1)
    .map((piece) => ({ ...piece, geometry: piece.geometry.clone() }))

const bakedLooks = new Map<string, Baked>()

/** 같은 차림끼리는 구운 도형과 재질을 함께 쓴다. */
function bakedLook(
  look: VisitorLook,
  bathing = false,
  expression?: Expression,
): Baked {
  const key =
    JSON.stringify(look) + (bathing ? ':bath' : '') + (expression ?? '')
  const existing = bakedLooks.get(key)
  if (existing) return existing
  const parts =
    look.outfit === 'kimono'
      ? bathing
        ? kimonoBathParts(look, expression)
        : kimonoParts(look, expression)
      : bathing
        ? hakamaBathParts(look, expression)
        : hakamaParts(look, expression)
  const result: Baked = {
    material: new MeshStandardMaterial({
      map: clothTexture(look),
      vertexColors: true,
      roughness: 0.72,
      side: DoubleSide,
    }),
    body: bake(parts.body),
    skirt: parts.skirt && bake([parts.skirt]),
    leg: bake(parts.leg),
    bareArms: [
      bake(withoutHand(parts.arms[0])),
      bake(withoutHand(parts.arms[1])),
    ],
    arms: [bake(parts.arms[0]), bake(parts.arms[1])],
    hip: parts.hip,
    shoulder: parts.shoulder,
    legSpread: parts.legSpread,
  }
  bakedLooks.set(key, result)
  return result
}

/** 서 있기(걷기 포함), 의자에 앉기, 앉아서 무언가 먹기, 긴 국자로 달걀 넣기, 소원패 걸기, 종 치기, 샘물 마시기, 운세통 흔들기. */
export type VisitorPose =
  | 'stand'
  | 'sit'
  | 'eat'
  /** 노점 앞에 선 채로 받은 음식을 먹는다. */
  | 'nibble'
  | 'ladle'
  | 'hang'
  | 'ring'
  | 'drink'
  | 'tea'
  | 'pour'
  | 'play'
  | 'draw'
  | 'feed'
  | 'sled'
  /** 노점 앞에서 음식을 건네받는다(오른손을 앞으로 내밀었다가 거둔다). */
  | 'receive'
  /** 사당 참배: 새전을 던지고 두 번 절, 두 번 손뼉, 손 모아 기도, 한 번 절(二礼二拍手一礼). */
  | 'pray'
  /** 사진 포즈(사진 모드에서 내 화면에만): 브이, 손 흔들기, 볼하트, 만세, 공손히 인사. */
  | PhotoPose

export type PhotoPose = 'v' | 'wave' | 'heart' | 'cheer' | 'bow'
export const PHOTO_POSES: PhotoPose[] = ['v', 'wave', 'heart', 'cheer', 'bow']

/**
 * 사진 포즈의 팔·몸 자세. 시작하면 0.35초 동안 자세를 잡고, 그 뒤로는 살짝 숨 쉬듯 움직인다.
 * left·right의 x는 팔을 앞·위로 드는 각도(0.15 = 차렷, 약 3 = 머리 위), z는 몸 쪽으로 모으는(+) 정도,
 * bow는 허리 숙임, tilt는 몸 전체를 옆으로 갸웃하는 각도(rad).
 */
function photoMotion(pose: PhotoPose, time: number) {
  const settle = smoothStep(time / 0.35)
  const breathe = Math.sin(time * 2.2) * 0.04
  const blend = (to: number) => 0.15 + (to - 0.15) * settle
  switch (pose) {
    case 'v':
      // 오른손을 얼굴 바로 옆으로 들어 브이(얼굴을 가리지 않게 조금 벌린다), 몸은 살짝 갸웃.
      return {
        left: { x: blend(0.25), z: 0 },
        right: { x: blend(2.6) + breathe, z: -0.12 * settle },
        bow: 0,
        tilt: 0.1 * settle,
      }
    case 'wave':
      // 오른손을 높이 들어 좌우로 흔든다.
      return {
        left: { x: blend(0.2), z: 0 },
        right: {
          x: blend(2.75),
          z: (-0.25 + Math.sin(time * 7.5) * 0.32) * settle,
        },
        bow: 0,
        tilt: -0.05 * settle,
      }
    case 'heart':
      // 볼하트: 두 팔을 얼굴 앞쪽으로 들어 손을 양 볼(눈 아래)에 댄다.
      // 팔을 머리 위로 너무 올리거나 가운데로 모으면 손이 큰 머리 속이나 턱 밑으로 숨는다.
      return {
        left: { x: blend(1.95), z: 0.16 * settle },
        right: { x: blend(1.95), z: 0.16 * settle },
        bow: 0,
        tilt: 0.07 * settle + breathe * 0.4,
      }
    case 'cheer':
      // 두 팔을 활짝 벌려 만세, 신나서 가볍게 들썩인다.
      return {
        left: { x: blend(2.7) + breathe * 2, z: -0.5 * settle },
        right: { x: blend(2.7) + breathe * 2, z: -0.5 * settle },
        bow: -0.04 * settle,
        tilt: 0,
      }
    case 'bow':
      // 두 손을 앞에 모으고 허리를 숙여 인사.
      return {
        left: { x: blend(0.55), z: 0.32 * settle },
        right: { x: blend(0.55), z: 0.32 * settle },
        bow: 0.5 * settle,
        tilt: 0,
      }
  }
}

/** 잉어에게 먹이를 던지는 동작 길이(초). */
export const FEED_SECONDS = 4.6

/** 앉아서 찻주전자를 들어 잔에 차를 따르는 동작 길이(초). */
export const POUR_SECONDS = 3.8

/**
 * 차 따르기: 오른손으로 주전자를 잔 위까지 들어 올리고(0~0.9초), 주둥이를 기울여 따르다(~2.9초),
 * 다시 손을 내린다. tilt는 주둥이를 낮추는 손목 각도, stream은 물줄기가 흐르는 구간이다.
 */
function pourMotion(time: number) {
  const reach = smoothStep(time / 0.9)
  const back = smoothStep((time - 2.9) / 0.9)
  const tilt =
    smoothStep((time - 0.9) / 0.5) * (1 - smoothStep((time - 2.6) / 0.3))
  const hold = reach * (1 - back)
  const arm = 0.15 + 1.3 * hold
  return {
    arm,
    // 팔이 들려도 주전자는 바로 세우고, 따를 때만 주둥이를 내린다.
    wrist: -arm - 0.6 * tilt,
    lean: 0.12 * hold,
    off: 0.55 * hold,
  }
}

/** 대나무 국자로 샘물을 떠 마시는 동작 길이(초). */
export const DRINK_SECONDS = 3.6

/*
 * 먹고 마실 때 손이 가는 자리(팔 각도 arm: 0.15 = 차렷, 1.57 = 앞으로 수평 / inward: 몸 가운데로 모으는 정도).
 * 머리가 큰 인형 비례(어깨 높이 0.76, 입 0.956·앞 0.24)에 맞춰 손이 얼굴 옆이 아니라 입 바로 앞에 오게 잡았다.
 * - 가슴 앞: 손이 명치 높이 앞에 온다(음식을 들고 씹는 동안).
 * - 입 앞: 손이 입 바로 아래 앞에 와서 꼬치·젓가락 끝이 입에 닿는다.
 * - 입술 앞: 국자 머리 바로 뒤를 짧게 쥔 손이 입 높이 앞에 와서 국자 머리를 입술에 댄다.
 */
const HOLD_CHEST = { arm: 1.05, inward: 0.34 }
// 팔은 굽지 않는 한 토막(어깨~손 0.36)이라, 손이 닿는 구면 위에서 입 바로 아래(0.1)·앞(0.08)을 고른다.
const HOLD_MOUTH = { arm: 1.86, inward: 0.54 }
const HOLD_SIP = { arm: 2.06, inward: 0.49 }
/** 왼손으로 접시를 가슴 앞에 받쳐 든다. */
const HOLD_PLATE = { arm: 0.98, inward: 0.32 }

/** 한 입 먹는 주기(초): 가슴 앞에서 들고 있다가 입으로 가져가 베어 물고, 내려서 씹는다. */
const BITE_CYCLE = 3.2

/** 먹기: 오른팔 각도·모으기, 입에 닿아 있는 정도(lift), 음식 쪽으로 고개(상체)를 숙이는 정도. */
function biteMotion(time: number) {
  const phase = time % BITE_CYCLE
  // 처음 0.4초는 차렷에서 가슴 앞으로 든다.
  const ready = smoothStep(time / 0.4)
  const lift =
    smoothStep((phase - 0.5) / 0.5) * (1 - smoothStep((phase - 1.4) / 0.5))
  const mix = (from: number, to: number) => from + (to - from) * lift
  return {
    arm: 0.15 + (mix(HOLD_CHEST.arm, HOLD_MOUTH.arm) - 0.15) * ready,
    inward: mix(HOLD_CHEST.inward, HOLD_MOUTH.inward) * ready,
    lift,
    nod: 0.07 * lift,
  }
}

/** 국자를 입에 댈 때 손이 쥐는 자리: 국자 머리에서 이만큼(m). 머리 바로 뒤를 짧게 쥔다. */
const HISHAKU_SIP_GRIP = 0.08

/**
 * 샘물 마시기: 국자를 수반에 담가 뜬 뒤(0.6~1.2초), 입 앞으로 가져와 국자 머리를 입술에 대고 마신다.
 * 마실 때는 국자 머리 바로 뒤를 쥐고 머리를 얼굴 쪽으로, 손잡이는 앞으로 뻗게 돌린다(머리가 위를 보며
 * 입 쪽으로 살짝 기운다). wrist는 그 손목 각도, grip은 머리 쪽을 짧게 쥐도록 국자를 손 쪽으로 당기는
 * 거리, support는 받쳐 드는 왼손.
 */
function drinkMotion(time: number) {
  const reach = smoothStep(time / 0.6)
  const dip =
    smoothStep((time - 0.6) / 0.4) * (1 - smoothStep((time - 1.2) / 0.3))
  const lift =
    smoothStep((time - 1.4) / 0.6) * (1 - smoothStep((time - 2.9) / 0.6))
  const scoop = 0.15 + 1.05 * reach - 0.2 * dip
  const arm = scoop + (HOLD_SIP.arm - scoop) * lift
  // 손에서 국자 머리 쪽이 얼굴(뒤)을 향하고(3π/2), 입 쪽으로 조금 더 기울인 각도.
  const toLips = (Math.PI * 3) / 2 + 0.35 - HOLD_SIP.arm
  return {
    arm,
    inward: HOLD_SIP.inward * lift,
    wrist: toLips * lift,
    grip: (HISHAKU_LENGTH - HISHAKU_SIP_GRIP) * lift,
    support: 0.15 + 1.1 * lift,
    supportInward: 0.36 * lift,
    lean: 0.16 * dip * (1 - lift) - 0.05 * lift,
  }
}

/** 찻집에서 잔으로 차 마시기: 잔을 입술로 가져와 살짝 기울여 마시고 내린다(국자 뜨기는 없다). */
function teaMotion(time: number) {
  const lift =
    smoothStep((time - 0.2) / 0.7) * (1 - smoothStep((time - 2.6) / 0.7))
  const tilt =
    smoothStep((time - 0.9) / 0.4) * (1 - smoothStep((time - 2.3) / 0.4))
  const arm = 0.45 + (HOLD_MOUTH.arm + 0.08 - 0.45) * lift
  return {
    arm,
    inward: HOLD_MOUTH.inward * lift,
    // 잔은 똑바로 세우고, 입에 댄 동안만 얼굴 쪽으로 기울인다.
    wrist: -arm + 0.55 * tilt,
    grip: 0,
    support: 0.45 + 0.75 * lift,
    supportInward: 0.34 * lift,
    lean: -0.05 * tilt,
  }
}

/** 운세통을 흔들어 막대를 뽑는 동작 길이(초). */
export const DRAW_SECONDS = 2.8

/** 운세통 흔들기: 두 손으로 들어 올려 흔들고, 기울여 막대를 빼낸 뒤 내린다. */
function drawMotion(time: number) {
  const hold = smoothStep(time / 0.5)
  const shake =
    time > 0.5 && time < 1.7 ? Math.sin((time - 0.5) * 22) * 0.12 : 0
  const tilt =
    smoothStep((time - 1.8) / 0.3) * (1 - smoothStep((time - 2.3) / 0.4))
  const lower = smoothStep((time - 2.3) / 0.5)
  return {
    arms:
      (0.15 + 1.35 * hold + shake + 0.45 * tilt) * (1 - lower) + 0.15 * lower,
    tilt,
  }
}

const smoothStep = (t: number) => {
  const clamped = Math.min(1, Math.max(0, t))
  return clamped * clamped * (3 - 2 * clamped)
}

/** 사당 참배 동작 길이(초)와 새전이 새전함에 닿는 순간·손뼉 치는 순간. */
export const PRAY_SECONDS = 8
export const PRAY_COIN_LANDS = 1.0
export const PRAY_CLAPS = [3.5, 3.9]

/**
 * 참배 동작: 오른손으로 새전을 던지고(0~1초) → 두 번 깊이 절(1.2~2.8초) → 두 손을 앞으로 모아
 * 두 번 손뼉(3.1~4.3초) → 손을 모은 채 고개 숙여 기도(4.3~6.2초) → 한 번 깊이 절(6.4~7.3초).
 * right·left는 팔을 앞으로 드는 각도, inward는 두 손을 가운데로 모으는 정도, bow는 허리 숙임(rad).
 */
function prayMotion(time: number) {
  const bump = (start: number, end: number) => {
    const t = (time - start) / (end - start)
    return t <= 0 || t >= 1 ? 0 : Math.sin(t * Math.PI)
  }
  const toss = bump(0, 1)
  const hands =
    smoothStep((time - 3.0) / 0.3) * (1 - smoothStep((time - 6.1) / 0.3))
  const clap = PRAY_CLAPS.reduce(
    (sum, at) => sum + Math.exp(-(((time - at) / 0.06) ** 2)),
    0,
  )
  const bow =
    0.7 * (bump(1.2, 1.95) + bump(2.05, 2.8) + bump(6.4, 7.3)) +
    0.2 * smoothStep((time - 4.3) / 0.3) * (1 - smoothStep((time - 6.1) / 0.3))
  return {
    right: 0.15 + 1.3 * toss + 1.15 * hands,
    left: 0.15 + 1.15 * hands,
    // 손뼉 순간에는 두 손이 살짝 벌어졌다가 맞닿는다.
    inward: hands * (0.36 - 0.06 * Math.min(1, clap)) + 0.08 * clap * hands,
    bow,
  }
}

/** 소원패를 걸이에 거는 동작 길이(초). */
export const HANG_SECONDS = 2.4
/** 소원패가 손에서 걸이로 옮겨 가는 순간(초). */
export const HANG_RELEASE = 1.3

/** 시간에 따른 소원패 든 팔의 각도: 들어 올려 걸이에 걸고 내린다. */
function hangAngle(time: number) {
  const smooth = (t: number) => t * t * (3 - 2 * t)
  const rise = smooth(Math.min(1, time / 0.7))
  const fall = smooth(Math.min(1, Math.max(0, (time - 1.6) / 0.8)))
  return 0.15 + 2.15 * rise * (1 - fall)
}

const PLAQUE_GEOMETRY = new BoxGeometry(0.17, 0.15, 0.02)
const PLAQUE_MATERIAL = new MeshStandardMaterial({
  color: '#d9b27a',
  roughness: 1,
})

/** 국자로 달걀을 떠서 우물에 넣는 동작 길이(초). */
export const LADLE_SECONDS = 2.8
/** 국자 끝이 물에 잠기는 순간(초). 이때 달걀이 국자에서 우물로 옮겨 간다. */
const LADLE_DIP = 1.9

/** 시간에 따른 국자 든 팔의 각도: 들어 올려 우물 위로 → 살짝 흔들다 물에 담그기 → 내려놓기. */
function ladleAngle(time: number) {
  const smooth = (t: number) => t * t * (3 - 2 * t)
  const span = (from: number, to: number, start: number, end: number) =>
    from +
    (to - from) *
      smooth(Math.min(1, Math.max(0, (time - start) / (end - start))))
  if (time < 0.6) return span(0.3, 2.55, 0, 0.6)
  if (time < 1.3) return 2.55 + Math.sin((time - 0.6) * 14) * 0.04
  if (time < 2.3) return span(2.55, 2.3, 1.3, LADLE_DIP)
  return span(2.3, 0.3, 2.3, LADLE_SECONDS)
}

const LADLE_LENGTH = 1.75
const LADLE_HANDLE = new CylinderGeometry(0.016, 0.016, LADLE_LENGTH, 6)
const LADLE_CUP = new SphereGeometry(0.1, 12, 8, 0, Math.PI * 2, Math.PI / 2)
/** 나무 국자: 반사 없이 무광으로. */
const LADLE_MATERIAL = new MeshStandardMaterial({
  color: '#a8743f',
  metalness: 0,
  roughness: 1,
  side: DoubleSide,
})

/** 찻잔(다실에서 차를 마실 때 손에 든다). */
const TEA_CUP = new CylinderGeometry(0.06, 0.04, 0.075, 12)
const TEA_CUP_MATERIAL = new MeshStandardMaterial({
  color: '#f4efe6',
  roughness: 0.45,
})
/** 손에 든 찻주전자(규스): 몸통, 뚜껑, 앞으로 뻗은 주둥이, 뒤쪽 손잡이. 손 위치가 원점이고 주둥이는 -z를 향한다. */
const POT_BODY = new SphereGeometry(0.07, 14, 10).scale(1, 0.82, 1)
const POT_LID = new CylinderGeometry(0.03, 0.045, 0.025, 10)
const POT_SPOUT = new CylinderGeometry(0.012, 0.022, 0.1, 8)
const POT_HANDLE = new TorusGeometry(0.05, 0.009, 6, 12, Math.PI)
const POT_MATERIAL = new MeshStandardMaterial({
  color: '#2c2a2e',
  metalness: 0.55,
  roughness: 0.4,
})
const TEA_LIQUID = new CylinderGeometry(0.052, 0.052, 0.01, 12)
const TEA_LIQUID_MATERIAL = new MeshStandardMaterial({
  color: '#a8bb52',
  roughness: 0.3,
})
const HISHAKU_LENGTH = 0.62
const HISHAKU_HANDLE = new CylinderGeometry(0.012, 0.012, HISHAKU_LENGTH, 6)
const HISHAKU_CUP = new CylinderGeometry(0.07, 0.065, 0.1, 10, 1, true)
const HISHAKU_MATERIAL = new MeshStandardMaterial({
  color: '#c8b678',
  roughness: 0.85,
  side: DoubleSide,
})
const OMIKUJI_BOX = new CylinderGeometry(0.075, 0.075, 0.32, 6)
/** 썰매 꼬챙이: 나무 자루 끝에 짧은 쇠촉. 양손에 하나씩 쥔다. */
const SLED_STICK_LENGTH = 0.72
const SLED_STICK = new CylinderGeometry(0.016, 0.016, SLED_STICK_LENGTH, 6)
const SLED_STICK_TIP = new CylinderGeometry(0.004, 0.012, 0.09, 6)
const SLED_STICK_MATERIAL = new MeshStandardMaterial({
  color: '#a67b4a',
  roughness: 0.9,
})
const SLED_TIP_MATERIAL = new MeshStandardMaterial({
  color: '#5b5650',
  metalness: 0.6,
  roughness: 0.5,
})

const OMIKUJI_MATERIAL = new MeshStandardMaterial({
  color: '#b8432f',
  roughness: 0.7,
})

const EGG_GEOMETRY = new SphereGeometry(0.05, 10, 8).scale(1, 1.25, 1)
const EGG_MATERIAL = new MeshStandardMaterial({
  color: '#f3ecdc',
  roughness: 0.5,
})

/**
 * 머리·팔·다리·옷을 갖춘 이등신 방문자. 앞(얼굴)은 -Z 방향.
 * motion.current(0~1)에 따라 팔다리를 흔들며 걷는다. 한 명당 그리기 5번.
 * pose가 sit이면 엉덩이가 원점에 오도록 내려앉고, eat이면 손에 든 달걀을 입으로 가져간다.
 */
/** 광장 풍경에 비해 작아 보여 캐릭터를 이전 크기의 1.5배로 키운다(발 위치는 그대로). */
export const VISITOR_SCALE = 2

export function VisitorModel({
  look,
  motion,
  pose = 'stand',
  emote = null,
  bathing = false,
  playAngle = 1.2,
  tap = 0.25,
  food = null,
  tray = null,
}: {
  look: VisitorLook
  motion?: RefObject<number>
  pose?: VisitorPose
  emote?: VisitorEmote | null
  /** 노점에서 받은 음식. 걸을 때는 앞으로 들고, 먹을 때는 입으로 가져간다. */
  food?: ShopKind | null
  /** 여러 개 담은 음식. 있으면 서 있거나 걸을 때 두 손으로 쟁반을 받쳐 든다. */
  tray?: ShopKind[] | null
  /** 악기를 연주하는 자세(play)에서 두 팔을 앞으로 드는 각도(rad)와 오른팔이 두드리는 폭. */
  playAngle?: number
  tap?: number
  /** 온천 안: 목욕 차림(여 전신 수건 가운, 남 허리 수건)과 머리 물수건. */
  bathing?: boolean
}) {
  const reaction = pose === 'stand' ? emote : null
  const model = bakedLook(
    look,
    bathing,
    reaction === 'wave' ? 'smile' : (reaction ?? undefined),
  )
  const legPivot = model.skirt ? KIMONO_ANKLE_PIVOT : model.hip
  // 브이·볼하트 포즈에서만 장갑 손으로 바꾼다. [왼손, 오른손]
  const hands: [HandGesture, HandGesture] | null =
    pose === 'v' ? ['rest', 'v'] : pose === 'heart' ? ['heart', 'heart'] : null
  const skirt = useRef<Mesh>(null)
  const legs = useRef<(Group | null)[]>([])
  const arms = useRef<(Group | null)[]>([])
  const body = useRef<Group>(null)
  const root = useRef<Group>(null)
  const phase = useRef(0)
  const waveTime = useRef(0)
  const settle = useRef(0)
  const bite = useRef(0)
  const ladleTime = useRef(0)
  const hangTime = useRef(0)
  const ringTime = useRef(0)
  const drinkTime = useRef(0)
  const receiveTime = useRef(0)
  const prayTime = useRef(0)
  const photoTime = useRef(0)
  /** 참배 중 두 손을 모으거나 허리를 숙여서 팔·몸 자세를 되돌려야 하는지. */
  const twisted = useRef(false)
  const pourTime = useRef(0)
  const pot = useRef<Group>(null)
  const playTime = useRef(0)
  const drawTime = useRef(0)
  const feedTime = useRef(0)
  const push = useRef(0)
  const lastPose = useRef(pose)
  const hishaku = useRef<Group>(null)
  const hishakuGrip = useRef<Group>(null)
  /** 오른손에 든 음식(꼬치·잔·접시), 먹을 때 왼손에 받친 접시, 접시 음식을 집는 젓가락. */
  const foodHand = useRef<Mesh>(null)
  const foodPlate = useRef<Mesh>(null)
  const sticks = useRef<Mesh>(null)
  const omikuji = useRef<Group>(null)
  const [holdingPlaque, setHoldingPlaque] = useState(true)
  const [holdingEgg, setHoldingEgg] = useState(true)

  useFrame((_state, delta) => {
    // 자세가 바뀌면 동작 시계를 처음으로 되돌린다. 같은 체험을 다시 해도 처음부터 다시 움직인다.
    if (lastPose.current !== pose) {
      lastPose.current = pose
      ladleTime.current = 0
      hangTime.current = 0
      ringTime.current = 0
      drinkTime.current = 0
      receiveTime.current = 0
      prayTime.current = 0
      photoTime.current = 0
      pourTime.current = 0
      drawTime.current = 0
    }
    const wasWaving = waveTime.current > 0
    waveTime.current = reaction === 'wave' ? waveTime.current + delta : 0
    const speed = pose === 'stand' ? Math.min(1, motion?.current ?? 0) : 0
    const seated =
      pose === 'sit' ||
      pose === 'eat' ||
      pose === 'sled' ||
      pose === 'tea' ||
      pose === 'pour' ||
      pose === 'play'
        ? 1
        : 0
    const ease = Math.min(1, delta * 8)
    const previousSit = settle.current
    settle.current += (seated - settle.current) * ease
    if (Math.abs(seated - settle.current) < 0.001) settle.current = seated
    const sit = settle.current
    if (
      speed === 0 &&
      phase.current === 0 &&
      sit === 0 &&
      previousSit === 0 &&
      pose === 'stand' &&
      !reaction &&
      !wasWaving &&
      !food &&
      !tray?.length &&
      !twisted.current
    )
      return
    phase.current = speed === 0 ? 0 : phase.current + delta * 9 * speed
    bite.current =
      pose === 'eat' || pose === 'nibble' ? bite.current + delta : 0
    ladleTime.current = pose === 'ladle' ? ladleTime.current + delta : 0
    hangTime.current = pose === 'hang' ? hangTime.current + delta : 0
    ringTime.current = pose === 'ring' ? ringTime.current + delta : 0
    receiveTime.current = pose === 'receive' ? receiveTime.current + delta : 0
    prayTime.current = pose === 'pray' ? prayTime.current + delta : 0
    const pray = pose === 'pray' ? prayMotion(prayTime.current) : null
    const photoPose = PHOTO_POSES.includes(pose as PhotoPose)
      ? (pose as PhotoPose)
      : null
    photoTime.current = photoPose ? photoTime.current + delta : 0
    const photo = photoPose ? photoMotion(photoPose, photoTime.current) : null
    twisted.current = !!pray || !!photo
    drinkTime.current =
      pose === 'drink' || pose === 'tea' ? drinkTime.current + delta : 0
    pourTime.current = pose === 'pour' ? pourTime.current + delta : 0
    drawTime.current = pose === 'draw' ? drawTime.current + delta : 0
    playTime.current = pose === 'play' ? playTime.current + delta : 0
    feedTime.current = pose === 'feed' ? feedTime.current + delta : 0
    // 썰매: 움직이는 동안 꼬챙이를 찍어 뒤로 미는 박자.
    const gliding = pose === 'sled' ? Math.min(1, motion?.current ?? 0) : 0
    push.current = gliding > 0 ? push.current + delta * 6.5 : 0
    const stroke = Math.max(0, Math.sin(push.current)) * gliding
    const ring = bellArmMotion(ringTime.current)
    const drink =
      pose === 'tea'
        ? teaMotion(drinkTime.current)
        : drinkMotion(drinkTime.current)
    const eating = pose === 'eat' || pose === 'nibble'
    const meal = eating ? biteMotion(bite.current) : null
    const grip = food ? foodGrip(food) : null
    // 접시 음식은 왼손에 접시를 받치고 오른손 젓가락으로 집어 먹는다.
    const plateMeal = eating && grip === 'plate'
    const pour = pourMotion(pourTime.current)
    if (pot.current) pot.current.rotation.x = pour.wrist
    const draw = drawMotion(drawTime.current)
    if (hishaku.current) hishaku.current.rotation.x = drink.wrist
    if (hishakuGrip.current) hishakuGrip.current.position.y = drink.grip
    if (omikuji.current) omikuji.current.rotation.x = -1.2 * draw.tilt
    const released = hangTime.current >= HANG_RELEASE
    if (pose === 'hang' && released === holdingPlaque)
      setHoldingPlaque(!released)
    if (pose !== 'hang' && !holdingPlaque) setHoldingPlaque(true)
    const dipped = ladleTime.current >= LADLE_DIP
    if (pose === 'ladle' && dipped === holdingEgg) setHoldingEgg(!dipped)
    if (pose !== 'ladle' && !holdingEgg) setHoldingEgg(true)
    const swing = Math.sin(phase.current) * speed
    // 앉으면 다리를 앞으로 내밀고, 손은 무릎 위에 모은다.
    if (skirt.current)
      skirt.current.rotation.x = (pose === 'sled' ? SLED_SKIRT_FOLD : 1.4) * sit
    legs.current.forEach((limb, index) => {
      if (!limb) return
      const walk = swing * 0.55 * (index === 0 ? 1 : -1) * (1 - sit)
      if (model.skirt) {
        // 아랫자락은 무릎 위로 접고 버선은 그 끝에서 아래로 내린다.
        limb.position.y = legPivot + 0.23 * sit
        limb.position.z = -0.36 * sit
        limb.rotation.x = walk + (pose === 'sled' ? SLED_TABI : 0.18) * sit
      } else {
        // 썰매에서는 다리를 판자 위로 쭉 편다.
        limb.rotation.x = walk + (pose === 'sled' ? 1.52 : 1.3) * sit
      }
    })
    // 먹을 때는 한쪽 팔을 입가로 올렸다 내렸다 한다.
    const holdingTray = !!tray?.length && pose === 'stand'
    arms.current.forEach((limb, index) => {
      if (!limb) return
      const walking = swing * 0.5 * (index === 0 ? -1 : 1) * (1 - sit)
      // 손을 가운데로 모으는 비틀기(참배 때만). 다른 자세에서는 0으로 되돌린다.
      limb.rotation.z = pray ? (index === 0 ? 1 : -1) * pray.inward : 0
      if (photo) {
        const arm = index === 1 ? photo.right : photo.left
        limb.rotation.x = arm.x
        limb.rotation.z = (index === 0 ? 1 : -1) * arm.z
        return
      }
      if (reaction === 'wave' && index === 1) {
        const progress = Math.min(1, waveTime.current / 0.27)
        limb.rotation.x = 2.36 * progress
        limb.rotation.z =
          progress * (0.55 + Math.sin(waveTime.current * 11) * 0.3)
        return
      }
      if (pray) {
        limb.rotation.x = index === 1 ? pray.right : pray.left
        return
      }
      if (pose === 'receive') {
        // 오른손을 앞으로 내밀어 받고, 받은 뒤 가슴 앞으로 거둔다.
        const reach = Math.min(1, receiveTime.current / 0.4)
        const back = Math.min(1, Math.max(0, (receiveTime.current - 1.1) / 0.5))
        limb.rotation.x =
          index === 1 ? 0.15 + 1.15 * reach - 0.45 * back : 0.15 + 0.3 * reach
        return
      }
      // 쟁반은 두 손으로 가슴 앞에 받쳐 든다(걸어도 흔들지 않는다).
      if (holdingTray) {
        limb.rotation.x = 0.95
        limb.rotation.z = (index === 0 ? 1 : -1) * 0.12
        return
      }
      // 먹을 때: 오른손은 가슴 앞과 입 앞을 오가며 한 입씩 먹는다.
      // 왼손은 접시를 받치거나, 서 있으면 가슴 앞에 가볍게, 앉아 있으면 무릎 위에 둔다.
      if (meal) {
        if (index === 1) {
          limb.rotation.x = meal.arm
          limb.rotation.z = -meal.inward
        } else if (plateMeal) {
          limb.rotation.x = HOLD_PLATE.arm
          limb.rotation.z = HOLD_PLATE.inward
        } else {
          limb.rotation.x = pose === 'nibble' ? 0.45 : 0.45 * sit
          limb.rotation.z = pose === 'nibble' ? 0.15 : 0
        }
        return
      }
      // 음식을 들고 걸을 때 오른손은 가슴 앞에 든다.
      if (food && pose === 'stand' && index === 1) {
        limb.rotation.x = 0.8
        return
      }
      if (pose === 'ring') {
        limb.rotation.x = ring.arms
        return
      }
      if (pose === 'drink' || pose === 'tea') {
        limb.rotation.x = index === 1 ? drink.arm : drink.support
        limb.rotation.z = index === 1 ? -drink.inward : drink.supportInward
        return
      }
      if (pose === 'pour') {
        // 오른손은 주전자를 들고, 왼손은 소맷자락을 받치듯 가볍게 앞으로 낸다.
        limb.rotation.x = index === 1 ? pour.arm : 0.15 + 0.5 * pour.off
        return
      }
      if (pose === 'play') {
        // 악기를 든 두 팔. 오른팔은 박자에 맞춰 두드린다.
        limb.rotation.x =
          playAngle + (index === 1 ? Math.sin(playTime.current * 6) * tap : 0)
        return
      }
      if (pose === 'sled') {
        limb.rotation.x = 0.55 + 0.7 * stroke
        return
      }
      if (pose === 'draw') {
        limb.rotation.x = draw.arms
        return
      }
      if (pose === 'feed') {
        // 오른팔을 앞으로 뻗어 먹이를 한 줌씩 뿌린다. 왼팔은 가볍게 든다.
        limb.rotation.x =
          index === 1 ? 0.95 + Math.sin(feedTime.current * 5) * 0.4 : 0.3
        return
      }
      if (pose === 'hang') {
        limb.rotation.x = index === 1 ? hangAngle(hangTime.current) : 0.15
        return
      }
      if (pose === 'ladle') {
        limb.rotation.x = index === 1 ? ladleAngle(ladleTime.current) : 0.15
        return
      }
      limb.rotation.x = walking + 0.45 * sit
    })
    // 들고 있는 음식은 팔 각도를 거슬러 기울여 늘 자연스럽게 보이게 한다.
    // (팔 각도 θ에 음식 기울기 r을 더한 값이 0이면 똑바로 서고, +이면 위쪽이 얼굴 쪽으로 눕는다.)
    const right = arms.current[1]?.rotation.x ?? 0
    const left = arms.current[0]?.rotation.x ?? 0
    const lift = meal?.lift ?? 0
    if (foodHand.current) {
      foodHand.current.rotation.x =
        grip === 'skewer'
          ? // 베어 물 때는 꼬치 끝을 입 쪽으로 눕혀 맨 위 경단이 입에 닿게 한다.
            0.3 + 0.75 * lift - right
          : grip === 'cup'
            ? 0.7 * lift - right
            : -right
    }
    if (foodPlate.current) foodPlate.current.rotation.x = -left
    // 젓가락: 가슴 앞에서는 접시를 향해 앞으로 숙이고, 입 앞에서는 끝이 입을 향한다.
    if (sticks.current) sticks.current.rotation.x = -2 + 3.05 * lift - right
    if (body.current) {
      // 참배 때는 엉덩이를 축으로 허리를 숙인다(몸통을 돌리고 엉덩이 자리가 그대로 있게 옮긴다).
      const bow = pray?.bow ?? photo?.bow ?? meal?.nod ?? 0
      body.current.rotation.x = -bow
      body.current.position.z = model.hip * Math.sin(bow)
      body.current.position.y =
        Math.abs(Math.cos(phase.current)) * 0.03 * speed +
        model.hip * (1 - Math.cos(bow)) +
        (pose === 'hang'
          ? Math.sin(Math.min(1, hangTime.current / 2.4) * Math.PI) * 0.06
          : 0)
    }
    if (root.current) {
      const lift =
        pose === 'sled'
          ? model.skirt
            ? SLED_LIFT.kimono
            : SLED_LIFT.hakama
          : 0
      root.current.position.y = (lift - model.hip) * sit * VISITOR_SCALE
      root.current.rotation.z = photo?.tilt ?? 0
      root.current.rotation.x =
        pose === 'ring'
          ? -ring.lean
          : pose === 'drink' || pose === 'tea'
            ? -drink.lean
            : pose === 'pour'
              ? -pour.lean
              : pose === 'feed'
                ? -0.12
                : 0
      // 썰매를 밀 때는 몸은 그대로 두고 팔(꼬챙이)만 움직인다. 몸을 숙이면 앞으로 뻗은 발이 눈에 박힌다.
    }
  })

  return (
    <group ref={root} scale={VISITOR_SCALE}>
      {[-1, 1].map((side, index) => (
        <group
          key={side}
          position={[side * model.legSpread, legPivot, 0]}
          ref={(node) => {
            legs.current[index] = node
          }}
        >
          <mesh geometry={model.leg} material={model.material} />
        </group>
      ))}
      <group ref={body}>
        <mesh geometry={model.body} material={model.material} />
        {!!tray?.length && pose === 'stand' && (
          <group position={[0, 0.56, -0.31]}>
            <FoodTray items={tray} />
          </group>
        )}
        {model.skirt && (
          <mesh
            ref={skirt}
            geometry={model.skirt}
            material={model.material}
            position-y={model.hip}
          />
        )}
        {[-1, 1].map((side, index) => (
          <group
            key={side}
            position={[side * model.shoulder[0], model.shoulder[1], 0]}
            ref={(node) => {
              arms.current[index] = node
            }}
          >
            {hands ? (
              <>
                <mesh
                  geometry={model.bareArms[index]}
                  material={model.material}
                />
                <mesh
                  geometry={mittenGeometry(hands[index], side)}
                  material={model.material}
                  position={alongArm(side, HAND_WRIST)}
                  rotation={[WRIST_BEND[hands[index]], 0, armTilt(side)]}
                />
              </>
            ) : (
              <mesh geometry={model.arms[index]} material={model.material} />
            )}
            {index === 1 && pose === 'ladle' && (
              <group position-y={-0.36}>
                <mesh
                  geometry={LADLE_HANDLE}
                  material={LADLE_MATERIAL}
                  position-y={-LADLE_LENGTH / 2}
                />
                <mesh
                  geometry={LADLE_CUP}
                  material={LADLE_MATERIAL}
                  position={[0, -LADLE_LENGTH, 0.02]}
                  rotation-x={-Math.PI / 2}
                />
                {holdingEgg && (
                  <mesh
                    geometry={EGG_GEOMETRY}
                    material={EGG_MATERIAL}
                    position={[0, -LADLE_LENGTH, -0.03]}
                    rotation-x={Math.PI / 2}
                  />
                )}
              </group>
            )}
            {index === 1 && pose === 'tea' && (
              <group position-y={-0.38} ref={hishaku}>
                <mesh
                  geometry={TEA_CUP}
                  material={TEA_CUP_MATERIAL}
                  position={[0, -0.04, -0.04]}
                />
                <mesh
                  geometry={TEA_LIQUID}
                  material={TEA_LIQUID_MATERIAL}
                  position={[0, -0.01, -0.04]}
                />
              </group>
            )}
            {index === 1 && pose === 'pour' && (
              <group position={[0, -0.38, 0]} ref={pot}>
                <mesh
                  geometry={POT_BODY}
                  material={POT_MATERIAL}
                  position={[0, 0, -0.08]}
                />
                <mesh
                  geometry={POT_LID}
                  material={POT_MATERIAL}
                  position={[0, 0.06, -0.08]}
                />
                <mesh
                  geometry={POT_SPOUT}
                  material={POT_MATERIAL}
                  position={[0, 0.02, -0.17]}
                  rotation-x={Math.PI / 2 + 0.35}
                />
                <mesh
                  geometry={POT_HANDLE}
                  material={POT_MATERIAL}
                  position={[0, 0.02, -0.01]}
                  rotation-y={Math.PI / 2}
                />
              </group>
            )}
            {index === 1 && pose === 'drink' && (
              <group position-y={-0.38} ref={hishaku}>
                <group ref={hishakuGrip}>
                  <mesh
                    geometry={HISHAKU_HANDLE}
                    material={HISHAKU_MATERIAL}
                    position-y={-HISHAKU_LENGTH / 2}
                  />
                  <mesh
                    geometry={HISHAKU_CUP}
                    material={HISHAKU_MATERIAL}
                    position={[0, -HISHAKU_LENGTH, -0.06]}
                    rotation-x={Math.PI / 2}
                  />
                </group>
              </group>
            )}
            {pose === 'sled' && (
              <group position-y={-0.38} rotation-x={-1.1}>
                <mesh
                  geometry={SLED_STICK}
                  material={SLED_STICK_MATERIAL}
                  position-y={-SLED_STICK_LENGTH / 2 + 0.12}
                />
                <mesh
                  geometry={SLED_STICK_TIP}
                  material={SLED_TIP_MATERIAL}
                  position-y={-SLED_STICK_LENGTH + 0.08}
                  rotation-x={Math.PI}
                />
              </group>
            )}
            {index === 1 && pose === 'draw' && (
              <group position={[-0.07, -0.42, -0.06]} ref={omikuji}>
                <mesh geometry={OMIKUJI_BOX} material={OMIKUJI_MATERIAL} />
              </group>
            )}
            {index === 1 && pose === 'hang' && holdingPlaque && (
              <mesh
                geometry={PLAQUE_GEOMETRY}
                material={PLAQUE_MATERIAL}
                position={[0, -0.43, -0.04]}
              />
            )}
            {index === 1 && pose === 'eat' && !food && (
              <mesh
                geometry={EGG_GEOMETRY}
                material={EGG_MATERIAL}
                position={[0, -0.41, -0.04]}
              />
            )}
            {index === 1 &&
              food &&
              !(tray?.length && pose === 'stand') &&
              (pose === 'stand' ||
                pose === 'eat' ||
                pose === 'nibble' ||
                pose === 'receive') &&
              ((pose === 'eat' || pose === 'nibble') &&
              foodGrip(food) === 'plate' ? (
                <Chopsticks ref={sticks} />
              ) : (
                <FoodProp kind={food} ref={foodHand} />
              ))}
            {index === 0 &&
              food &&
              (pose === 'eat' || pose === 'nibble') &&
              foodGrip(food) === 'plate' && (
                <FoodProp kind={food} ref={foodPlate} />
              )}
          </group>
        ))}
      </group>
    </group>
  )
}
