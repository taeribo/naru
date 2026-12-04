import { useMemo } from 'react'
import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  SRGBColorSpace,
  SphereGeometry,
} from 'three'
import { bake } from './bakedParts'
import type { Part, Vec3 } from './bakedParts'

/**
 * 광장 북쪽 경계 바로 바깥, 연못 정원 동쪽 물가의 작은 돌 사당(호코라).
 * 돌계단과 돌 기단 위에 박공지붕을 얹은 돌 사당, 처마 아래 시메나와와 시데, 나무 새전함.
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

const STONE = '#9a968c'
const STONE_DARK = '#7d796f'
const STONE_LIGHT = '#b3aea2'
const WOOD = '#6b4a30'
const WOOD_DARK = '#3d2a1e'
const POST = '#6e4d38'
const FRAME = '#4a3020'
const ROPE = '#cdb27a'
const PAPER = '#f7f5ef'
const SNOW = '#f2f4f8'
const SHRUB = '#2f4a2c'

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

/** 돌계단·기단·받침·사당 몸체와 박공지붕(눈 포함). */
function shrineParts(): Part[] {
  const parts: Part[] = [
    // 앞 돌계단 두 단
    block(STONE, [1.3, 0.16, 0.32], [0, 0.08, 0.86]),
    block(STONE, [1.3, 0.32, 0.32], [0, 0.16, 0.54]),
    // 돌 기단(가장자리 한 줄 밝은 돌)
    block(STONE_DARK, [1.5, 0.46, 1.1], [0, 0.23, -0.17]),
    block(STONE_LIGHT, [1.54, 0.04, 1.14], [0, 0.47, -0.17]),
    // 사당 받침(두 단)
    block(STONE, [0.86, 0.14, 0.72], [0, 0.56, -0.3]),
    block(STONE_LIGHT, [0.72, 0.12, 0.6], [0, 0.69, -0.3]),
    // 몸체
    block(STONE, [0.6, 0.56, 0.5], [0, 1.03, -0.3]),
    // 앞 문(어두운 나무 두 짝)과 문틀
    block(WOOD_DARK, [0.2, 0.38, 0.02], [-0.105, 1.0, -0.04]),
    block(WOOD_DARK, [0.2, 0.38, 0.02], [0.105, 1.0, -0.04]),
    block(STONE_LIGHT, [0.5, 0.04, 0.04], [0, 1.21, -0.03]),
    // 처마 받침 도리
    block(STONE_DARK, [0.74, 0.06, 0.62], [0, 1.34, -0.3]),
  ]
  // 박공지붕: 양쪽으로 기운 돌판 두 장과 용마루, 위에 눈
  for (const side of [-1, 1]) {
    parts.push(
      block(
        STONE_DARK,
        [0.56, 0.07, 0.86],
        [side * 0.24, 1.49, -0.3],
        [0, 0, side * -0.55],
      ),
      block(
        SNOW,
        [0.5, 0.035, 0.8],
        [side * 0.235, 1.535, -0.3],
        [0, 0, side * -0.55],
      ),
    )
  }
  parts.push(block(STONE, [0.08, 0.08, 0.9], [0, 1.64, -0.3]))
  parts.push(block(SNOW, [0.1, 0.04, 0.86], [0, 1.69, -0.3]))
  // 새전함(나무 상자, 위에 가로 살)
  parts.push(block(WOOD, [0.46, 0.24, 0.26], [0, 0.6, 0.18]))
  for (let index = 0; index < 4; index += 1) {
    parts.push(
      block(WOOD_DARK, [0.44, 0.02, 0.025], [0, 0.73, 0.08 + index * 0.065]),
    )
  }
  return parts
}

/** 처마 아래 시메나와(새끼줄)와 시데(번개 모양 흰 종이) 셋. */
function ropeParts(): Part[] {
  const parts: Part[] = [
    {
      geometry: CYLINDER,
      color: ROPE,
      scale: [0.025, 0.66, 0.025],
      position: [0, 1.28, -0.02],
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
          [x + (step % 2 ? 0.02 : 0), 1.22 - step * 0.055, -0.01],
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

export function NorthShrine() {
  const glow = useMemo(glowTexture, [])
  const stone = useMemo(
    () =>
      bake([
        ...shrineParts(),
        ...ropeParts(),
        ...lanternParts(-LANTERN_X),
        ...lanternParts(LANTERN_X),
        ...fenceParts(),
        ...shrubParts(-1.6),
        ...shrubParts(1.6),
      ]),
    [],
  )
  return (
    <group name="north-shrine" position={POSITION} scale={SCALE}>
      <mesh geometry={stone} castShadow receiveShadow>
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
