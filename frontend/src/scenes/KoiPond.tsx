import {
  keepNearbyActionVisible,
  nearbyActionPosition,
} from './nearbyActionPosition'
import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { DoubleSide, Matrix4 } from 'three'
import type { Group, InstancedMesh, Mesh } from 'three'
import type { WorldPlayer } from '../services/world'
import { SPHERE, CONE, bake } from './bakedParts'
import type { Part } from './bakedParts'
import type { Snack } from './OnsenTamago'
import {
  KOI_SPOT,
  POND_CENTER,
  POND_CONTROLS,
  POND_HALF,
} from './plazaGardenLayout'
import { distanceToPolyline } from './waterGardenLayout'
import { POND_WATER_Y } from './PondWater'
import { FEED_SECONDS } from './VisitorModel'
import { playKoiPlop } from '../features/sfx'
import { IS_PHONE } from './device'

const FEED_SHORE_RANGE = 2.5
const POND_SHORE = [...POND_CONTROLS, POND_CONTROLS[0]]

/** 잉어의 크기 배율(캐릭터가 커져 몸길이 약 0.8m로 맞춘다). */
const KOI_SCALE = 1.3
const KOI_COUNT = IS_PHONE ? 12 : 24
const WATER_Y = POND_WATER_Y
/** 헤엄 범위(연못 반지름 8.6 × 3.7에서 가장자리 돌을 뺀 값). */
const SWIM = { x: POND_HALF.x * 0.76, z: POND_HALF.z * 0.5 }
const PELLETS = 16
/** 먹이를 던지는 손: 캐릭터 앞으로 뻗은 거리와 높이. */
const HAND_REACH = 0.9
const HAND_HEIGHT = 1.45

const AFTER_LINES = [
  '잉어들이 먹이를 향해 몰려들어 물결이 반짝여요',
  '비단 잉어가 입을 뻐끔거리며 먹이를 받아먹어요',
  '붉고 흰 비늘이 겨울 햇빛에 은은하게 빛나요',
]

/* ------------------------------ 비단 잉어 ------------------------------ */

type Variant =
  | 'kohaku'
  | 'tancho'
  | 'sanke'
  | 'ogon'
  | 'orange'
  | 'shiro'
  | 'asagi'
const VARIANTS: Variant[] = [
  'kohaku',
  'tancho',
  'sanke',
  'ogon',
  'kohaku',
  'asagi',
  'orange',
  'shiro',
  'sanke',
  'tancho',
  'ogon',
  'kohaku',
  'asagi',
  'orange',
  'sanke',
  'kohaku',
  'shiro',
  'ogon',
  'kohaku',
  'sanke',
]

const WHITE = '#f3eee4'
const RED = '#d9442a'
const SUMI = '#25242a'
const EYE = '#16161a'

const BASE: Record<Variant, string> = {
  kohaku: WHITE,
  tancho: WHITE,
  sanke: WHITE,
  shiro: WHITE,
  ogon: '#e3b43a',
  orange: '#e8742c',
  asagi: '#6f8ea3',
}
const FIN_TINT: Record<Variant, string> = {
  kohaku: '#f7f1e7',
  tancho: '#f7f1e7',
  sanke: '#f4efe6',
  shiro: '#f7f1e7',
  ogon: '#f0cf6a',
  orange: '#f2a063',
  asagi: '#e9a070',
}

/** 몸통(머리가 -z, 꼬리 쪽이 +z). 꼬리지느러미는 따로 구워 꼬리만 흔들 수 있게 한다. */
function koiBody(variant: Variant): Part[] {
  const base = BASE[variant]
  const fin = FIN_TINT[variant]
  const parts: Part[] = [
    // 머리, 주둥이, 몸통 세 마디, 꼬리자루.
    {
      geometry: SPHERE,
      color: base,
      position: [0, 0.002, -0.27],
      scale: [0.058, 0.05, 0.085],
    },
    {
      geometry: SPHERE,
      color: base,
      position: [0, -0.008, -0.345],
      scale: [0.036, 0.026, 0.05],
    },
    {
      geometry: SPHERE,
      color: base,
      position: [0, 0.004, -0.12],
      scale: [0.085, 0.072, 0.15],
    },
    {
      geometry: SPHERE,
      color: base,
      position: [0, 0.004, 0.05],
      scale: [0.078, 0.066, 0.15],
    },
    {
      geometry: SPHERE,
      color: base,
      position: [0, 0.002, 0.2],
      scale: [0.05, 0.046, 0.12],
    },
    {
      geometry: SPHERE,
      color: base,
      position: [0, 0, 0.29],
      scale: [0.026, 0.03, 0.07],
    },
    // 눈과 입수염.
    {
      geometry: SPHERE,
      color: EYE,
      position: [0.046, 0.022, -0.3],
      scale: [0.013, 0.013, 0.013],
    },
    {
      geometry: SPHERE,
      color: EYE,
      position: [-0.046, 0.022, -0.3],
      scale: [0.013, 0.013, 0.013],
    },
    {
      geometry: CONE,
      color: fin,
      position: [0.02, -0.012, -0.39],
      scale: [0.004, 0.05, 0.004],
      rotation: [-1.2, 0, -0.5],
    },
    {
      geometry: CONE,
      color: fin,
      position: [-0.02, -0.012, -0.39],
      scale: [0.004, 0.05, 0.004],
      rotation: [-1.2, 0, 0.5],
    },
    // 아가미 뚜껑.
    {
      geometry: SPHERE,
      color: base,
      position: [0.062, 0, -0.2],
      scale: [0.016, 0.05, 0.04],
    },
    {
      geometry: SPHERE,
      color: base,
      position: [-0.062, 0, -0.2],
      scale: [0.016, 0.05, 0.04],
    },
    // 가슴지느러미, 배지느러미, 뒷지느러미, 등지느러미.
    {
      geometry: SPHERE,
      color: fin,
      position: [0.105, -0.03, -0.14],
      scale: [0.075, 0.007, 0.042],
      rotation: [0, -0.55, 0.35],
    },
    {
      geometry: SPHERE,
      color: fin,
      position: [-0.105, -0.03, -0.14],
      scale: [0.075, 0.007, 0.042],
      rotation: [0, 0.55, -0.35],
    },
    {
      geometry: SPHERE,
      color: fin,
      position: [0.06, -0.055, 0.04],
      scale: [0.045, 0.006, 0.03],
      rotation: [0, -0.4, 0.3],
    },
    {
      geometry: SPHERE,
      color: fin,
      position: [-0.06, -0.055, 0.04],
      scale: [0.045, 0.006, 0.03],
      rotation: [0, 0.4, -0.3],
    },
    {
      geometry: SPHERE,
      color: fin,
      position: [0, -0.05, 0.17],
      scale: [0.006, 0.035, 0.05],
    },
    {
      geometry: SPHERE,
      color: fin,
      position: [0, 0.07, 0.0],
      scale: [0.007, 0.04, 0.14],
      rotation: [0.18, 0, 0],
    },
    {
      geometry: SPHERE,
      color: fin,
      position: [0, 0.052, 0.12],
      scale: [0.006, 0.026, 0.05],
      rotation: [0.3, 0, 0],
    },
  ]
  const patch = (
    x: number,
    y: number,
    z: number,
    w: number,
    l: number,
    color: string,
  ): Part => ({
    geometry: SPHERE,
    color,
    position: [x, y, z],
    scale: [w, 0.034, l],
  })
  if (variant === 'kohaku' || variant === 'sanke') {
    parts.push(
      patch(0, 0.028, -0.26, 0.05, 0.07, RED),
      patch(0.005, 0.048, -0.1, 0.07, 0.1, RED),
      patch(-0.01, 0.044, 0.07, 0.062, 0.085, RED),
      patch(0.004, 0.034, 0.21, 0.04, 0.05, RED),
    )
  }
  if (variant === 'sanke') {
    parts.push(
      patch(0.03, 0.054, -0.02, 0.026, 0.04, SUMI),
      patch(-0.03, 0.05, 0.14, 0.022, 0.035, SUMI),
      patch(0.012, 0.036, 0.26, 0.018, 0.03, SUMI),
    )
  }
  if (variant === 'tancho') {
    parts.push(patch(0, 0.04, -0.265, 0.03, 0.036, RED))
  }
  if (variant === 'asagi') {
    parts.push(
      patch(0.05, -0.012, -0.2, 0.03, 0.06, '#e07b43'),
      patch(-0.05, -0.012, -0.2, 0.03, 0.06, '#e07b43'),
      patch(0, -0.04, 0.0, 0.05, 0.2, '#e8803f'),
      patch(0, 0.05, -0.04, 0.03, 0.18, '#42586b'),
    )
  }
  if (variant === 'shiro') {
    parts.push(patch(0, 0.012, -0.335, 0.02, 0.025, '#e6a58f'))
  }
  // 황금 잉어: 등줄을 따라 비늘 무늬를 얹는다.
  if (variant === 'ogon') {
    for (let k = 0; k < 7; k += 1) {
      parts.push(
        patch(0, 0.066 - k * 0.003, -0.2 + k * 0.07, 0.03, 0.022, '#f1cf6c'),
      )
    }
  }
  return parts
}

function koiTail(variant: Variant): Part[] {
  const fin = FIN_TINT[variant]
  const base = BASE[variant]
  return [
    {
      geometry: SPHERE,
      color: base,
      position: [0, 0, 0.03],
      scale: [0.022, 0.026, 0.06],
    },
    // 위아래로 갈라진 꼬리지느러미 두 갈래와 가운데 살.
    {
      geometry: SPHERE,
      color: fin,
      position: [0, 0.05, 0.14],
      scale: [0.007, 0.065, 0.13],
      rotation: [0.45, 0, 0],
    },
    {
      geometry: SPHERE,
      color: fin,
      position: [0, -0.05, 0.14],
      scale: [0.007, 0.065, 0.13],
      rotation: [-0.45, 0, 0],
    },
    {
      geometry: SPHERE,
      color: fin,
      position: [0, 0, 0.13],
      scale: [0.006, 0.04, 0.11],
    },
  ]
}

const koiGeometries = new Map<
  Variant,
  { body: ReturnType<typeof bake>; tail: ReturnType<typeof bake> }
>()
const koiGeometry = (variant: Variant) => {
  let geometry = koiGeometries.get(variant)
  if (!geometry) {
    geometry = { body: bake(koiBody(variant)), tail: bake(koiTail(variant)) }
    koiGeometries.set(variant, geometry)
  }
  return geometry
}

/** 0~1 사이의 고정된 가짜 난수. */
const unit = (index: number, salt: number) => {
  const value = Math.sin(index * 91.7 + salt * 233.3) * 43758.5453
  return value - Math.floor(value)
}

function Koi({
  index,
  gather,
  state,
}: {
  index: number
  gather: { current: number }
  state: { current: FeedState }
}) {
  const group = useRef<Group>(null)
  const tail = useRef<Group>(null)
  const geometry = useMemo(
    () => koiGeometry(VARIANTS[index % VARIANTS.length]),
    [index],
  )
  const previous = useRef<[number, number] | null>(null)
  const weight = useRef(0)
  const yaw = useRef(unit(index, 1) * 6)
  const ax = SWIM.x * (0.45 + 0.55 * unit(index, 2))
  const az = SWIM.z * (0.45 + 0.55 * unit(index, 3))
  const wx = 0.09 + 0.07 * unit(index, 4)
  const wz = 0.11 + 0.08 * unit(index, 5)
  const px = unit(index, 6) * 6.28
  const pz = unit(index, 7) * 6.28

  useFrame(({ clock }, delta) => {
    const fish = group.current
    if (!fish) return
    const t = clock.elapsedTime
    weight.current +=
      (gather.current - weight.current) * (1 - Math.exp(-1.6 * delta))
    const w = weight.current
    const cruiseX = POND_CENTER[0] + Math.cos(t * wx + px) * ax
    const cruiseZ = POND_CENTER[1] + Math.sin(t * wz + pz) * az
    // 먹이 주변에서는 서로 겹치지 않게 조금씩 다른 자리를 맴돈다.
    const ring = 0.35 + 0.8 * unit(index, 8)
    const { targetX, targetZ } = state.current
    const gatherX = targetX + Math.cos(t * 0.9 + index * 2.4) * ring * 1.4
    const inward = targetZ > POND_CENTER[1] ? -1 : 1
    const gatherZ =
      targetZ + inward * Math.abs(Math.sin(t * 0.7 + index * 1.7)) * ring
    const x = cruiseX + (gatherX - cruiseX) * w
    const z = cruiseZ + (gatherZ - cruiseZ) * w
    const last = previous.current
    if (last) {
      const dx = x - last[0]
      const dz = z - last[1]
      if (Math.hypot(dx, dz) > 0.0008) {
        const target = Math.atan2(-dx, -dz)
        const turn = target - yaw.current
        yaw.current +=
          Math.atan2(Math.sin(turn), Math.cos(turn)) *
          (1 - Math.exp(-5 * delta))
      }
    }
    previous.current = [x, z]
    // 꼬리를 흔들듯 몸을 좌우로 살짝 비튼다. 먹이 앞에서는 더 활발하다.
    const wiggle = Math.sin(t * (5 + 4 * w) + index) * (0.1 + 0.08 * w)
    // 등지느러미가 물 밖으로 나오지 않게 물속 깊이 헤엄치고, 먹이 앞에서만 수면 가까이 오른다.
    const depth = 0.17 + (unit(index, 9) - 0.5) * 0.04 - 0.03 * w
    fish.position.set(x, WATER_Y - depth + Math.sin(t * 1.3 + index) * 0.012, z)
    fish.rotation.y = yaw.current + wiggle * 0.5
    if (tail.current) tail.current.rotation.y = -wiggle * 3.2
  })

  return (
    <group ref={group} scale={KOI_SCALE} userData={{ keepOpaque: true }}>
      <mesh geometry={geometry.body}>
        <meshStandardMaterial vertexColors roughness={0.35} side={DoubleSide} />
      </mesh>
      <group ref={tail} position={[0, 0, 0.32]}>
        <mesh geometry={geometry.tail}>
          <meshStandardMaterial
            vertexColors
            roughness={0.4}
            side={DoubleSide}
          />
        </mesh>
      </group>
    </group>
  )
}

/* ------------------------------ 먹이와 물결 ------------------------------ */

/** 지금 먹이를 주는 사람의 자리와 먹이가 떨어지는 물 위 자리(내 화면에서만 쓴다). */
interface FeedState {
  /** 서 있는 자리 */
  x: number
  z: number
  /** 바라보는 방향(yaw) */
  yaw: number
  /** 먹이가 떨어지는 물 위 자리 */
  targetX: number
  targetZ: number
}

function Pellets({
  feeding,
  state,
}: {
  feeding: { current: boolean }
  state: { current: FeedState }
}) {
  const mesh = useRef<InstancedMesh>(null)
  const rings = useRef<(Mesh | null)[]>([])
  const matrix = useMemo(() => new Matrix4(), [])
  useFrame(({ clock }) => {
    const pellets = mesh.current
    if (!pellets) return
    const t = clock.elapsedTime
    const { x: px, z: pz, yaw, targetX, targetZ } = state.current
    // 손은 바라보는 쪽 앞으로 뻗는다.
    const handX = px - Math.sin(yaw) * HAND_REACH
    const handZ = pz - Math.cos(yaw) * HAND_REACH
    for (let k = 0; k < PELLETS; k += 1) {
      const phase = (t * 1.1 + k / PELLETS) % 1
      const show = feeding.current && phase < 0.85
      const spread = 0.6 + 0.6 * unit(k, 11)
      const landX = targetX + (unit(k, 12) - 0.5) * spread * 2
      const landZ = targetZ + (unit(k, 13) - 0.5) * spread
      const f = phase / 0.85
      const x = handX + (landX - handX) * f
      const z = handZ + (landZ - handZ) * f
      const y =
        HAND_HEIGHT +
        (WATER_Y + 0.03 - HAND_HEIGHT) * f * f +
        0.55 * Math.sin(f * Math.PI)
      const size = show ? 1 : 0
      matrix.makeScale(size, size, size).setPosition(x, y, z)
      pellets.setMatrixAt(k, matrix)
    }
    pellets.instanceMatrix.needsUpdate = true
    // 먹이가 떨어진 자리에 번지는 물결.
    rings.current.forEach((ring, index) => {
      if (!ring) return
      const phase = (t * 0.8 + index / 3) % 1
      const size = feeding.current ? 0.3 + phase * 1.6 : 0
      ring.position.set(targetX, WATER_Y + 0.012, targetZ)
      ring.scale.set(size, size, size)
      ;(ring.material as { opacity: number }).opacity = (1 - phase) * 0.5
    })
  })
  return (
    <group>
      <instancedMesh
        ref={mesh}
        args={[undefined, undefined, PELLETS]}
        frustumCulled={false}
      >
        <sphereGeometry args={[0.05, 8, 6]} />
        <meshStandardMaterial color="#b98a4e" roughness={0.8} />
      </instancedMesh>
      {[0, 1, 2].map((index) => (
        <mesh
          key={index}
          ref={(node) => {
            rings.current[index] = node
          }}
          rotation-x={-Math.PI / 2}
        >
          <ringGeometry args={[0.9, 1, 28]} />
          <meshBasicMaterial
            color="#e6f3f6"
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  )
}

/* ------------------------------ 체험 ------------------------------ */

type Stage = 'idle' | 'feeding' | 'done'

/** 연못 앞 어디서든 있는 자리에서 바로 먹이를 준다. 먹이는 가장 가까운 물가로 떨어진다. */
function feedStateFor(x: number, z: number): FeedState {
  const side = z >= POND_CENTER[1] ? 1 : -1
  const targetX = Math.max(
    POND_CENTER[0] - POND_HALF.x + 4,
    Math.min(POND_CENTER[0] + POND_HALF.x - 4, x),
  )
  const shoreZ = POND_SHORE.slice(1).reduce((edge, [bx, bz], index) => {
    const [ax, az] = POND_SHORE[index]
    if (ax > targetX === bx > targetX) return edge
    const cross = az + ((targetX - ax) / (bx - ax)) * (bz - az)
    return side > 0 ? Math.max(edge, cross) : Math.min(edge, cross)
  }, POND_CENTER[1])
  const targetZ = shoreZ - side
  return {
    x,
    z,
    yaw: Math.atan2(-(targetX - x), -(targetZ - z)),
    targetX,
    targetZ,
  }
}

/**
 * 비단 잉어 먹이 주기: 연못 가까이 가면 버튼이 나타난다.
 * 누르면 선 자리에서 바로 먹이를 뿌리고, 잉어들이 그 앞으로 몰려든다. 내 화면에서만 보이고 서버에 남기지 않는다.
 */
export function KoiPond({
  visitor,
  snack,
  onSnack,
}: {
  visitor: WorldPlayer | undefined
  snack: Snack | null
  onSnack: (snack: Snack | null) => void
}) {
  const [stage, setStage] = useState<Stage>('idle')
  const [line, setLine] = useState(0)
  const [anchor, setAnchor] = useState<[number, number]>([0, 0])
  const gather = useRef(0)
  const feeding = useRef(false)
  const state = useRef<FeedState>(feedStateFor(KOI_SPOT.x, KOI_SPOT.z))
  const near =
    !!visitor &&
    visitor.floor === 0 &&
    Math.abs(visitor.x - POND_CENTER[0]) <= POND_HALF.x - 4 &&
    distanceToPolyline(visitor.x, visitor.z, POND_SHORE) <= FEED_SHORE_RANGE
  const mine = snack?.pose === 'feed'

  useEffect(() => {
    gather.current = stage === 'feeding' || stage === 'done' ? 1 : 0
    feeding.current = stage === 'feeding'
  }, [stage])

  // 먹이를 주다 다른 체험을 고르면 처음으로 돌아간다.
  useEffect(() => {
    if (stage === 'feeding' && !mine) setStage('idle')
  }, [stage, mine])

  // 먹이가 수면에 톡톡 떨어지고, 가끔 잉어가 뻐끔 받아먹는 소리.
  useEffect(() => {
    if (stage !== 'feeding') return
    let timer = 0
    const next = () => {
      playKoiPlop(Math.random() < 0.18)
      timer = window.setTimeout(next, 160 + Math.random() * 260)
    }
    timer = window.setTimeout(next, 450)
    return () => window.clearTimeout(timer)
  }, [stage])

  // 먹이 주기는 정해진 시간 뒤 반드시 끝난다.
  useEffect(() => {
    if (stage !== 'feeding') return
    const timer = window.setTimeout(() => {
      onSnack(null)
      setLine(Math.floor(Math.random() * AFTER_LINES.length))
      setStage('done')
    }, FEED_SECONDS * 1000)
    return () => window.clearTimeout(timer)
  }, [stage, onSnack])

  useEffect(() => {
    if (stage !== 'done') return
    const timer = window.setTimeout(() => setStage('idle'), 4200)
    return () => window.clearTimeout(timer)
  }, [stage])

  function feed() {
    if (!visitor || !near || snack) return
    const next = feedStateFor(visitor.x, visitor.z)
    state.current = next
    setAnchor([next.x, next.z])
    onSnack({
      spot: { x: next.x, y: 0, z: next.z, yaw: next.yaw },
      arrived: true,
      pose: 'feed',
    })
    setStage('feeding')
  }

  const show = stage !== 'idle' || (near && !snack)
  // 버튼은 서 있는 사람 머리 위에 띄운다. 먹이를 주는 동안에는 시작한 자리에 둔다.
  const at: [number, number] =
    stage === 'idle' && visitor ? [visitor.x, visitor.z] : anchor
  return (
    <group name="koi-pond">
      {Array.from({ length: KOI_COUNT }, (_, index) => (
        <Koi key={index} index={index} gather={gather} state={state} />
      ))}
      <Pellets feeding={feeding} state={state} />
      {show && (
        <Html
          position={[at[0], 4.2, at[1]]}
          center
          onOcclude={stage === 'idle' ? keepNearbyActionVisible : undefined}
          calculatePosition={
            stage === 'idle' ? nearbyActionPosition : undefined
          }
          zIndexRange={[3, 0]}
        >
          <div className="tamago-panel">
            {stage === 'feeding' ? (
              <p className="tamago-panel__note">잉어에게 먹이를 뿌리는 중…</p>
            ) : stage === 'done' ? (
              <p className="tamago-panel__note">{AFTER_LINES[line]}</p>
            ) : (
              <button
                type="button"
                className="zone-label nearby-action"
                onClick={feed}
              >
                <strong>잉어 먹이 주기</strong>
                <span>비단 잉어에게 먹이를 뿌려요</span>
              </button>
            )}
          </div>
        </Html>
      )}
    </group>
  )
}
