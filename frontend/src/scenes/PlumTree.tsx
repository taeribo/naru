import { useMemo } from 'react'
import {
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Euler,
  Matrix4,
  Quaternion,
  SRGBColorSpace,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { IS_PHONE } from './device'
import { taperedTube } from './shapes'
import { barkSnow, blossomSnow, snowProgramKey } from './snow'
import { getBarkTexture } from './textures'
import { createRandom } from './waterGardenLayout'

/**
 * 매화나무: 낮고 굽은 줄기에서 가지가 옆으로 넓게 뻗고, 가는 가지마다 작은 다섯 잎 꽃이 빽빽이 핀다.
 * 가지 윗면에는 눈이 얹힌다. 홍매(진분홍)와 백매(흰색에 분홍 기운) 두 가지 색을 쓴다.
 */
const FLOWER_COUNT = IS_PHONE ? 2200 : 4800
const TREE_HEIGHT = 4.6

interface Built {
  bark: BufferGeometry
  samples: Vector3[]
  tips: Vector3[]
}

const built = new Map<number, Built>()

function build(seed: number): Built {
  const cached = built.get(seed)
  if (cached) return cached
  const random = createRandom(seed)
  const limbs: BufferGeometry[] = []
  const samples: Vector3[] = []
  const tips: Vector3[] = []

  // 낮게 굽은 줄기: 위로 오르며 옆으로 기운다.
  const lean = (random() - 0.5) * 0.9
  const trunk = new CatmullRomCurve3([
    new Vector3(0, 0, 0),
    new Vector3(0.18 * lean, 0.7, 0.12),
    new Vector3(-0.3 * lean, 1.35, -0.15),
    new Vector3(0.5 * lean, 2.0, 0.1),
    new Vector3(0.7 * lean, 2.4, 0.05),
  ])
  limbs.push(taperedTube(trunk, 0.4, 0.17, 8, 0.5))

  const grow = (
    start: Vector3,
    direction: Vector3,
    length: number,
    radius: number,
    depth: number,
  ) => {
    const steps = 3
    const points = [start.clone()]
    const heading = direction.clone().normalize()
    for (let step = 1; step <= steps; step += 1) {
      heading
        .add(
          new Vector3(
            (random() - 0.5) * 0.7,
            (random() - 0.5) * 0.5 + 0.05,
            (random() - 0.5) * 0.7,
          ),
        )
        .normalize()
      points.push(
        points[step - 1].clone().addScaledVector(heading, length / steps),
      )
    }
    const curve = new CatmullRomCurve3(points)
    limbs.push(taperedTube(curve, radius, radius * 0.45, 5, 0, 5))
    if (depth >= 2) {
      for (const t of [0.35, 0.6, 0.85, 1])
        samples.push(curve.getPointAt(t).clone())
      tips.push(curve.getPointAt(1).clone())
    } else if (depth === 1) {
      for (const t of [0.7, 1]) samples.push(curve.getPointAt(t).clone())
    }
    if (depth >= 3) return
    const children = depth === 0 ? 3 : 2
    for (let child = 0; child < children; child += 1) {
      const t = 0.35 + (child / children) * 0.55 + random() * 0.1
      const side = new Vector3(random() - 0.5, random() * 0.7, random() - 0.5)
      grow(
        curve.getPointAt(t),
        curve.getTangentAt(t).add(side.multiplyScalar(1.7)),
        length * (0.6 + random() * 0.15),
        radius * 0.55,
        depth + 1,
      )
    }
  }

  const top = trunk.getPointAt(1)
  for (let index = 0; index < 6; index += 1) {
    const angle = index * 2.39996 + random() * 0.5
    grow(
      trunk.getPointAt(0.55 + (index / 6) * 0.45),
      new Vector3(Math.cos(angle), 0.55 + random() * 0.4, Math.sin(angle)),
      1.9 + random() * 0.8,
      0.15,
      0,
    )
  }
  grow(top, new Vector3(0.1, 1, -0.05), 1.7, 0.14, 0)

  const result = { bark: mergeGeometries(limbs), samples, tips }
  built.set(seed, result)
  return result
}

/** 매화꽃: 둥근 다섯 장의 꽃잎과 붉은 가운데, 노란 수술. */
let flowerTexture: CanvasTexture | null = null
function getPlumTexture() {
  if (flowerTexture) return flowerTexture
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const g = canvas.getContext('2d')!
  const half = size / 2
  for (let petal = 0; petal < 5; petal += 1) {
    g.save()
    g.translate(half, half)
    g.rotate((petal * Math.PI * 2) / 5)
    const gradient = g.createRadialGradient(
      0,
      -half * 0.5,
      2,
      0,
      -half * 0.5,
      half * 0.46,
    )
    gradient.addColorStop(0, '#ffffff')
    gradient.addColorStop(0.7, '#fff6f8')
    gradient.addColorStop(1, '#f7d9e2')
    g.fillStyle = gradient
    g.beginPath()
    g.arc(0, -half * 0.5, half * 0.42, 0, Math.PI * 2)
    g.fill()
    g.restore()
  }
  g.fillStyle = '#e07b9b'
  g.beginPath()
  g.arc(half, half, half * 0.16, 0, Math.PI * 2)
  g.fill()
  for (let index = 0; index < 9; index += 1) {
    const angle = (index / 9) * Math.PI * 2
    g.strokeStyle = '#d9b7a0'
    g.lineWidth = 1.2
    g.beginPath()
    g.moveTo(half, half)
    g.lineTo(
      half + Math.cos(angle) * half * 0.34,
      half + Math.sin(angle) * half * 0.34,
    )
    g.stroke()
    g.fillStyle = '#f2c94c'
    g.beginPath()
    g.arc(
      half + Math.cos(angle) * half * 0.36,
      half + Math.sin(angle) * half * 0.36,
      2.2,
      0,
      Math.PI * 2,
    )
    g.fill()
  }
  flowerTexture = new CanvasTexture(canvas)
  flowerTexture.colorSpace = SRGBColorSpace
  flowerTexture.anisotropy = 4
  return flowerTexture
}

type Variety = 'red' | 'white'
const TONES: Record<Variety, [string, string]> = {
  red: ['#d9486f', '#f6a5be'],
  white: ['#f2b8cb', '#ffffff'],
}

function Flowers({
  built: tree,
  variety,
  count,
}: {
  built: Built
  variety: Variety
  count: number
}) {
  const texture = useMemo(getPlumTexture, [])
  return (
    <instancedMesh
      args={[undefined, undefined, count]}
      frustumCulled={false}
      ref={(mesh) => {
        if (!mesh) return
        const random = createRandom(variety === 'red' ? 71 : 37)
        const matrix = new Matrix4()
        const quaternion = new Quaternion()
        const rotation = new Euler()
        const position = new Vector3()
        const scale = new Vector3()
        const color = new Color()
        const [deep, bright] = TONES[variety].map((tone) => new Color(tone))
        for (let index = 0; index < count; index += 1) {
          // 열에 하나는 가지 끝 둘레(구름처럼 모이는 꽃), 나머지는 가는 가지를 따라 핀다.
          const cluster = index % 3 === 0
          const origin = cluster
            ? tree.tips[index % tree.tips.length]
            : tree.samples[index % tree.samples.length]
          const spread = cluster ? 0.7 : 0.42
          position.set(
            origin.x + (random() + random() - 1) * spread * 1.4,
            origin.y + (random() + random() - 1) * spread,
            origin.z + (random() + random() - 1) * spread * 1.4,
          )
          rotation.set(
            random() * Math.PI * 2,
            random() * Math.PI * 2,
            random() * Math.PI * 2,
          )
          quaternion.setFromEuler(rotation)
          const size = 0.17 + random() * 0.17
          scale.set(size, size, size)
          mesh.setMatrixAt(index, matrix.compose(position, quaternion, scale))
          const glow = Math.min(
            1,
            Math.max(0, (position.y - 1.8) / 3.2 + (random() - 0.5) * 0.8),
          )
          mesh.setColorAt(index, color.copy(deep).lerp(bright, glow))
        }
        mesh.instanceMatrix.needsUpdate = true
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      }}
    >
      <planeGeometry args={[1, 1]} />
      <meshStandardMaterial
        map={texture}
        onBeforeCompile={blossomSnow}
        customProgramCacheKey={snowProgramKey}
        roughness={0.92}
        emissive={variety === 'red' ? '#b03a5a' : '#e8c2cf'}
        emissiveIntensity={0.14}
        alphaTest={0.45}
        side={DoubleSide}
      />
    </instancedMesh>
  )
}

export function PlumTree({
  x,
  y,
  z,
  seed = 1,
  scale = 1,
  yaw = 0,
  variety = 'white',
}: {
  x: number
  y: number
  z: number
  seed?: number
  scale?: number
  yaw?: number
  variety?: Variety
}) {
  const tree = useMemo(() => build(seed), [seed])
  const bark = useMemo(getBarkTexture, [])
  return (
    <group position={[x, y, z]} rotation-y={yaw} scale={scale}>
      <mesh geometry={tree.bark} castShadow>
        <meshStandardMaterial
          map={bark}
          onBeforeCompile={barkSnow}
          customProgramCacheKey={snowProgramKey}
          roughness={1}
          color="#8a7468"
        />
      </mesh>
      <Flowers built={tree} variety={variety} count={FLOWER_COUNT} />
    </group>
  )
}

export const PLUM_HEIGHT = TREE_HEIGHT
