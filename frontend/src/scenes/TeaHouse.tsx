import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CanvasTexture,
  DoubleSide,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three'
import type { Group, Mesh } from 'three'
import type { WorldPlayer } from '../services/world'
import { getPlumTexture } from './castleArt'
import {
  CASTLE_FLOOR_Y,
  GARDEN_TEAHOUSE,
  TEAHOUSE_DOOR,
  TEAHOUSE_FLOOR,
  TEAHOUSE_INNER,
  TEA_SEATS,
  TEA_TABLE,
} from './castleLayout'
import { PooledLight } from './lightPool'
import type { Snack } from './OnsenTamago'
import { roofSnow, snowProgramKey } from './snow'
import { roofGeometry } from './shapes'
import { SteamPlume } from './SteamPlume'
import { teaView } from './teaView'
import { useSurface } from './surfaces'
import { DRINK_SECONDS, POUR_SECONDS } from './VisitorModel'
import { playClip } from '../features/sounds'

/**
 * 정원 동쪽의 다실(11.2m × 9.6m). 남쪽 문으로 들어가 안에서 다과상 앞에 앉아 차를 따라 마실 수 있다.
 * 안에 들어가면 지붕을 숨기고 벽을 투명하게 해 안이 보인다.
 */
const Y = CASTLE_FLOOR_Y
const FLOOR_TOP = Y + TEAHOUSE_FLOOR
const [X0, X1, Z0, Z1] = GARDEN_TEAHOUSE
const CX = (X0 + X1) / 2
const CZ = (Z0 + Z1) / 2
const WIDTH = X1 - X0
const DEPTH = Z1 - Z0
const WALL = 0.4
/** 벽 높이: 성 1층 대청 천장 가장자리(6.42m)와 같게 맞춘다. */
const WALL_HEIGHT = 6.4
const ROOF_HEIGHT = 3.6
/** 방석 윗면 높이. 바닥에 앉는다. */
const SEAT_HEIGHT = 0.1
/** 낮은 차상(차부다이) 높이. */
const TABLE_TOP = 0.4
const ROUNDS = 3
const TABLE_CZ = (TEA_TABLE[2] + TEA_TABLE[3]) / 2 - CZ

const PLASTER = new MeshStandardMaterial({
  color: '#e4d8bf',
  roughness: 1,
  transparent: true,
})
const WOOD = new MeshStandardMaterial({ color: '#4a3326', roughness: 0.7 })
const WOOD_LIGHT = new MeshStandardMaterial({
  color: '#8a6a47',
  roughness: 0.8,
})
const LACQUER = new MeshStandardMaterial({ color: '#2b1a16', roughness: 0.32 })
const CLOTH = new MeshStandardMaterial({ color: '#9c3b34', roughness: 1 })
const PORCELAIN = new MeshStandardMaterial({ color: '#f4efe6', roughness: 0.4 })
const IRON = new MeshStandardMaterial({
  color: '#25272b',
  roughness: 0.5,
  metalness: 0.5,
})
const PAPER = new MeshStandardMaterial({
  color: '#fff1d6',
  emissive: '#ffb25c',
  emissiveIntensity: 0.9,
  roughness: 1,
  side: DoubleSide,
})
const GREEN_TEA = new MeshStandardMaterial({
  color: '#a8bb52',
  roughness: 0.25,
})
const SNOW = new MeshStandardMaterial({ color: '#f3f6fb', roughness: 1 })
const COAL = new MeshBasicMaterial({ color: '#ff7a2e' })

const SWEETS = ['#f4b6c8', '#fbf7ee', '#a9c47a', '#e8c35a', '#cf8f7a'].map(
  (color) => new MeshStandardMaterial({ color, roughness: 0.8 }),
)

/** 다다미: 한 장 1.8m × 0.9m, 골풀 결과 천 테두리. */
let tatamiTexture: CanvasTexture | null = null
function getTatami() {
  if (tatamiTexture) return tatamiTexture
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const g = canvas.getContext('2d')!
  g.fillStyle = '#b9b27c'
  g.fillRect(0, 0, size, size)
  // 가는 골풀 결(가로)
  for (let y = 0; y < size; y += 3) {
    g.fillStyle =
      y % 6 === 0 ? 'rgba(120,112,60,0.18)' : 'rgba(224,218,160,0.16)'
    g.fillRect(0, y, size, 1.5)
  }
  // 두 장이 위아래로 놓인다(한 장 = 타일 절반).
  g.fillStyle = '#2d3b33'
  g.fillRect(0, size / 2 - 5, size, 10)
  g.fillRect(0, 0, size, 5)
  g.fillRect(0, size - 5, size, 5)
  g.fillRect(0, 0, 5, size)
  g.fillRect(size - 5, 0, 5, size)
  tatamiTexture = new CanvasTexture(canvas)
  tatamiTexture.colorSpace = SRGBColorSpace
  tatamiTexture.wrapS = tatamiTexture.wrapT = RepeatWrapping
  tatamiTexture.repeat.set((WIDTH - 2 * WALL) / 1.8, (DEPTH - 2 * WALL) / 1.8)
  tatamiTexture.anisotropy = 4
  return tatamiTexture
}

function Posts() {
  const spots: [number, number][] = [
    [-WIDTH / 2, -DEPTH / 2],
    [WIDTH / 2, -DEPTH / 2],
    [-WIDTH / 2, DEPTH / 2],
    [WIDTH / 2, DEPTH / 2],
    [-WIDTH / 6, DEPTH / 2],
    [WIDTH / 6, DEPTH / 2],
  ]
  return (
    <group>
      {spots.map(([x, z]) => (
        <mesh
          key={`${x},${z}`}
          material={WOOD}
          position={[x, WALL_HEIGHT / 2, z]}
          castShadow
        >
          <boxGeometry args={[0.3, WALL_HEIGHT, 0.3]} />
        </mesh>
      ))}
      {/* 문 앞 처마 아래 기둥 */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          material={WOOD}
          position={[
            side * (TEAHOUSE_DOOR.width / 2 + 1.4),
            2.3,
            DEPTH / 2 + 1.1,
          ]}
          castShadow
        >
          <boxGeometry args={[0.28, 4.6, 0.28]} />
        </mesh>
      ))}
    </group>
  )
}

/** 한지 창과 문틀. 바깥쪽 판은 안에 들어가면 숨긴다. */
function Windows({ outside }: { outside: boolean }) {
  // 벽마다 안쪽 면과 바깥쪽 면의 자리. 한지 판은 양면이 보이므로 방향은 따로 돌리지 않는다.
  const gap = outside ? -0.02 : WALL + 0.02
  const north = [-3.9, 3.9].map((x) => ({
    x,
    z: -DEPTH / 2 + gap,
    rot: 0,
  }))
  return (
    <group>
      {north.map((item, index) => (
        <group
          key={index}
          position={[item.x, 3.3, item.z]}
          rotation-y={item.rot}
        >
          <mesh material={PAPER}>
            <planeGeometry args={[2.1, 2.6]} />
          </mesh>
          {[-0.7, 0, 0.7].map((x) => (
            <mesh key={x} material={WOOD} position={[x, 0, 0.012]}>
              <boxGeometry args={[0.04, 2.6, 0.03]} />
            </mesh>
          ))}
          <mesh material={WOOD} position={[0, 0, 0.012]}>
            <boxGeometry args={[2.1, 0.04, 0.03]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** 허리벽 + 높은 인방 + 가는 창살만 남긴 큰 개방창. 인방은 벽 재질이라 안에 들어가면 함께 투명해진다. */
const SILL = 0.85
const HEAD = 4.7
function OpenWall({
  w,
  x,
  z,
  alongZ,
}: {
  w: number
  x: number
  z: number
  alongZ?: boolean
}) {
  const d = WALL
  const size = (length: number, height: number): [number, number, number] =>
    alongZ ? [d, height, length] : [length, height, d]
  const posts = Math.max(1, Math.round(w / 1.6) - 1)
  return (
    <group position={[x, 0, z]}>
      <mesh material={PLASTER} position-y={SILL / 2} castShadow>
        <boxGeometry args={size(w, SILL)} />
      </mesh>
      <mesh material={PLASTER} position-y={(HEAD + WALL_HEIGHT) / 2} castShadow>
        <boxGeometry args={size(w, WALL_HEIGHT - HEAD)} />
      </mesh>
      <mesh material={WOOD} position-y={SILL + 0.04}>
        <boxGeometry args={size(w, 0.08)} />
      </mesh>
      <mesh material={WOOD} position-y={HEAD - 0.05}>
        <boxGeometry args={size(w, 0.1)} />
      </mesh>
      {Array.from({ length: posts }, (_, index) => {
        const offset = -w / 2 + ((index + 1) * w) / (posts + 1)
        return (
          <mesh
            key={index}
            material={WOOD}
            position={
              alongZ
                ? [0, (SILL + HEAD) / 2, offset]
                : [offset, (SILL + HEAD) / 2, 0]
            }
          >
            <boxGeometry args={[0.12, HEAD - SILL, 0.12]} />
          </mesh>
        )
      })}
      {/* 칸 하나 걸러 닫힌 한지 쇼지 문, 나머지는 열어 정원을 본다 */}
      {Array.from({ length: posts + 1 }, (_, bay) => {
        if (bay % 2 === 0) return null
        const bayW = w / (posts + 1)
        const center = -w / 2 + (bay + 0.5) * bayW
        const height = HEAD - SILL - 0.1
        return (
          <group
            key={bay}
            position={
              alongZ
                ? [0, SILL + 0.05 + height / 2, center]
                : [center, SILL + 0.05 + height / 2, 0]
            }
            rotation-y={alongZ ? Math.PI / 2 : 0}
          >
            <mesh material={PAPER}>
              <planeGeometry args={[bayW - 0.14, height]} />
            </mesh>
            {[-0.25, 0.25].map((u) => (
              <mesh key={u} material={WOOD} position={[u * bayW, 0, 0.01]}>
                <boxGeometry args={[0.035, height, 0.03]} />
              </mesh>
            ))}
            {[-0.3, 0, 0.3].map((v) => (
              <mesh key={v} material={WOOD} position={[0, v * height, 0.01]}>
                <boxGeometry args={[bayW - 0.14, 0.035, 0.03]} />
              </mesh>
            ))}
          </group>
        )
      })}
    </group>
  )
}

function Table() {
  return (
    <group position={[0, FLOOR_TOP - Y, TABLE_CZ]}>
      {/* 상판과 다리 */}
      <mesh material={LACQUER} position-y={TABLE_TOP} castShadow receiveShadow>
        <boxGeometry args={[3, 0.09, 1.2]} />
      </mesh>
      <mesh material={CLOTH} position-y={TABLE_TOP + 0.052}>
        <boxGeometry args={[0.7, 0.012, 1.1]} />
      </mesh>
      {[-1.3, 1.3].flatMap((x) =>
        [-0.45, 0.45].map((z) => (
          <mesh
            key={`${x},${z}`}
            material={LACQUER}
            position={[x, TABLE_TOP / 2, z]}
          >
            <boxGeometry args={[0.1, TABLE_TOP, 0.1]} />
          </mesh>
        )),
      )}
      {/* 삼단 과자 받침과 화과자 */}
      <group position={[-0.45, TABLE_TOP + 0.06, 0]}>
        {[0, 0.22, 0.44].map((y, tier) => (
          <group key={y}>
            <mesh material={LACQUER} position-y={y + 0.02}>
              <cylinderGeometry
                args={[0.32 - tier * 0.06, 0.32 - tier * 0.06, 0.035, 18]}
              />
            </mesh>
            {Array.from({ length: 6 - tier }, (_, index) => {
              const angle = (index / (6 - tier)) * Math.PI * 2
              const ring = 0.2 - tier * 0.04
              return (
                <mesh
                  key={index}
                  material={SWEETS[(index + tier) % SWEETS.length]}
                  position={[
                    Math.cos(angle) * ring,
                    y + 0.075,
                    Math.sin(angle) * ring,
                  ]}
                  scale={[1, 0.62, 1]}
                >
                  <sphereGeometry args={[0.05, 10, 8]} />
                </mesh>
              )
            })}
          </group>
        ))}
        {[0.11, 0.33].map((y) => (
          <mesh key={y} material={LACQUER} position-y={y}>
            <cylinderGeometry args={[0.02, 0.02, 0.2, 6]} />
          </mesh>
        ))}
      </group>
      {/* 자리마다 놓인 작은 접시와 화과자 */}
      {TEA_SEATS.map((seat, index) => {
        const dz = seat.z - CZ - TABLE_CZ
        const z = dz > 0 ? 0.32 : -0.32
        const x = seat.x - CX + (index % 2 ? 0.38 : -0.38)
        return (
          <group key={index} position={[x, TABLE_TOP + 0.05, z]}>
            <mesh material={PORCELAIN}>
              <cylinderGeometry args={[0.12, 0.1, 0.02, 14]} />
            </mesh>
            <mesh
              material={SWEETS[index % SWEETS.length]}
              position-y={0.04}
              scale={[1, 0.65, 1]}
            >
              <sphereGeometry args={[0.055, 10, 8]} />
            </mesh>
            <mesh
              material={SWEETS[(index + 2) % SWEETS.length]}
              position={[0.07, 0.032, 0.03]}
              scale={[1, 0.6, 1]}
            >
              <sphereGeometry args={[0.04, 10, 8]} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

/** 바닥에 놓인 방석(자부톤). */
function Cushions() {
  return (
    <group>
      {TEA_SEATS.map((seat, index) => (
        <group
          key={index}
          position={[seat.x - CX, FLOOR_TOP - Y, seat.z - CZ]}
          rotation-y={seat.yaw}
        >
          <mesh material={CLOTH} position-y={0.05} castShadow receiveShadow>
            <boxGeometry args={[0.78, 0.09, 0.78]} />
          </mesh>
          <mesh material={WOOD_LIGHT} position-y={0.098}>
            <boxGeometry args={[0.5, 0.008, 0.5]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** 북쪽 벽의 도코노마(그림 벽): 눈 덮인 매화 그림, 꽃병, 낮은 단. */
function Tokonoma() {
  const art = useMemo(getPlumTexture, [])
  const z = -DEPTH / 2 + WALL + 0.03
  return (
    <group position={[0, FLOOR_TOP - Y, z]}>
      <mesh position={[0, 2.8, 0.02]}>
        <planeGeometry args={[5.4, 3.1]} />
        <meshStandardMaterial map={art} roughness={0.9} />
      </mesh>
      <mesh material={WOOD} position={[0, 4.4, 0.04]}>
        <boxGeometry args={[4.8, 0.12, 0.1]} />
      </mesh>
      <mesh material={WOOD} position={[0, 0.4, 0.4]}>
        <boxGeometry args={[4.8, 0.14, 0.9]} />
      </mesh>
      {/* 꽃병과 매화 한 가지 */}
      <mesh material={PORCELAIN} position={[1.6, 0.74, 0.4]}>
        <cylinderGeometry args={[0.1, 0.14, 0.42, 12]} />
      </mesh>
      {[0.2, -0.1, 0.05].map((tilt, index) => (
        <group key={index} position={[1.6, 0.95, 0.4]} rotation-z={tilt}>
          <mesh material={WOOD} position-y={0.4}>
            <cylinderGeometry args={[0.012, 0.02, 0.8, 5]} />
          </mesh>
          {[0.45, 0.62, 0.78].map((y) => (
            <mesh
              key={y}
              material={SWEETS[0]}
              position={[(y - 0.6) * 0.3, y, 0]}
            >
              <sphereGeometry args={[0.06, 6, 5]} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

/** 방 서쪽의 화로와 철 주전자(김이 오른다). */
function Brazier() {
  return (
    <group position={[-WIDTH / 2 + 1.5, FLOOR_TOP - Y, 1.6]}>
      <mesh material={WOOD} position-y={0.22}>
        <boxGeometry args={[0.9, 0.44, 0.9]} />
      </mesh>
      <mesh material={COAL} position-y={0.45}>
        <boxGeometry args={[0.6, 0.02, 0.6]} />
      </mesh>
      <mesh material={IRON} position-y={0.7} scale={[1, 0.85, 1]}>
        <sphereGeometry args={[0.24, 14, 10]} />
      </mesh>
      <mesh material={IRON} position-y={0.95}>
        <cylinderGeometry args={[0.08, 0.1, 0.06, 10]} />
      </mesh>
      <SteamPlume
        position={[0, 1.05, 0]}
        radius={0.1}
        height={1.1}
        count={14}
        size={0.5}
        speed={0.12}
        opacity={0.3}
        seed={4}
      />
    </group>
  )
}

function HangingLanterns() {
  return (
    <group>
      {[-3.2, 3.2].map((x) => (
        <group key={x} position={[x, 5.0, 0.6]}>
          <mesh material={WOOD} position-y={0.3}>
            <cylinderGeometry args={[0.01, 0.01, 0.6, 4]} />
          </mesh>
          <mesh material={PAPER} scale={[1, 1.15, 1]}>
            <sphereGeometry args={[0.28, 12, 10]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

type Stage = 'idle' | 'walking' | 'seated' | 'pouring' | 'drinking' | 'done'
const AFTERTASTES = [
  '따뜻한 차가 목을 타고 내려가며 몸이 풀려요',
  '달콤한 화과자 뒤로 쌉싸름한 차 맛이 퍼져요',
  '김 서린 찻잔을 두 손으로 감싸니 마음이 놓여요',
]

/** 차를 따르는 동안 움직이는 찻주전자·찻잔·물줄기. */
function TeaSet({ stage, seat }: { stage: Stage; seat: number }) {
  const pot = useRef<Group>(null)
  const stream = useRef<Mesh>(null)
  const liquid = useRef<Mesh>(null)
  const elapsed = useRef(0)
  const target = TEA_SEATS[seat]
  // 찻잔은 자리 앞 상 위에 놓인다.
  const cupX = target.x - CX
  const cupZ =
    (target.z > CZ + TABLE_CZ ? TEA_TABLE[3] - 0.3 : TEA_TABLE[2] + 0.3) - CZ
  const rest = { x: 0.62, z: 0 }
  useFrame((_state, delta) => {
    if (!pot.current || !stream.current || !liquid.current) return
    const pouring = stage === 'pouring'
    elapsed.current = pouring ? elapsed.current + delta : 0
    const t = Math.min(1, elapsed.current / POUR_SECONDS)
    // 따르는 동안은 캐릭터가 주전자를 들고 있으므로 상 위 주전자는 숨긴다.
    pot.current.visible = !pouring
    // 주둥이가 잔 위에 기울어 있는 구간(0.9~2.6초)에 물줄기가 흐른다.
    const flowing = pouring && t > 0.27 && t < 0.72
    stream.current.visible = flowing
    const fill = pouring ? Math.min(1, Math.max(0, (t - 0.22) / 0.6)) : 0
    const full = stage === 'drinking' || stage === 'done' ? 0 : fill
    liquid.current.visible = full > 0.02
    liquid.current.position.y = TABLE_TOP + 0.05 + 0.012 + 0.05 * full
  })
  return (
    <group position={[0, FLOOR_TOP - Y, 0]}>
      <group ref={pot} position={[rest.x, TABLE_TOP + 0.1, TABLE_CZ]}>
        <mesh material={IRON} scale={[1, 0.8, 1]}>
          <sphereGeometry args={[0.13, 12, 10]} />
        </mesh>
        <mesh material={IRON} position-y={0.11}>
          <cylinderGeometry args={[0.05, 0.06, 0.04, 10]} />
        </mesh>
        <mesh material={IRON} position={[0.16, 0.02, 0]} rotation-z={-0.9}>
          <cylinderGeometry args={[0.014, 0.025, 0.14, 6]} />
        </mesh>
        <mesh
          material={IRON}
          position={[0, 0.04, -0.14]}
          rotation-y={Math.PI / 2}
        >
          <torusGeometry args={[0.07, 0.014, 6, 12, Math.PI]} />
        </mesh>
      </group>
      {TEA_SEATS.map((_, index) => {
        const side = TEA_SEATS[index]
        const z =
          (side.z > CZ + TABLE_CZ ? TEA_TABLE[3] - 0.3 : TEA_TABLE[2] + 0.3) -
          CZ
        return (
          <mesh
            key={index}
            material={PORCELAIN}
            position={[side.x - CX, TABLE_TOP + 0.05 + 0.045, z]}
          >
            <cylinderGeometry args={[0.06, 0.04, 0.075, 12]} />
          </mesh>
        )
      })}
      <mesh
        ref={stream}
        material={GREEN_TEA}
        position={[cupX, TABLE_TOP + 0.05 + 0.15, cupZ]}
        visible={false}
      >
        <cylinderGeometry args={[0.008, 0.008, 0.14, 5]} />
      </mesh>
      <mesh
        ref={liquid}
        material={GREEN_TEA}
        position={[cupX, TABLE_TOP + 0.05 + 0.02, cupZ]}
        visible={false}
      >
        <cylinderGeometry args={[0.052, 0.052, 0.008, 12]} />
      </mesh>
    </group>
  )
}

/**
 * 다실 안에서 차 마시기: 안에서 다과상 근처에 서면 버튼이 나타난다.
 * 누르면 가까운 자리로 걸어가 앉고, 주전자로 차를 따라 한 잔을 마신다. 내 화면에서만 보이고 서버에 남기지 않는다.
 */
function TeaService({
  visitor,
  snack,
  onSnack,
  onMove,
  stage,
  setStage,
  setSeat,
}: {
  visitor: WorldPlayer | undefined
  snack: Snack | null
  onSnack: (snack: Snack | null) => void
  onMove: (x: number, z: number) => void
  stage: Stage
  setStage: (stage: Stage) => void
  setSeat: (seat: number) => void
}) {
  const [line, setLine] = useState(0)
  const [round, setRound] = useState(0)
  const latest = useRef(snack)
  latest.current = snack
  const inside =
    !!visitor &&
    visitor.x > TEAHOUSE_INNER[0] - 0.6 &&
    visitor.x < TEAHOUSE_INNER[1] + 0.6 &&
    visitor.z > TEAHOUSE_INNER[2] - 0.6 &&
    visitor.z < TEAHOUSE_INNER[3] + 0.6

  // 자리로 가다 다른 곳으로 가거나 일어서면 처음으로 돌아간다.
  useEffect(() => {
    if (!snack && stage !== 'idle' && stage !== 'done') {
      setStage('idle')
      setRound(0)
    }
  }, [snack, stage, setStage])

  useEffect(() => {
    if (stage === 'walking' && snack?.arrived) setStage('seated')
  }, [stage, snack, setStage])

  // 차를 따를 때의 소리. 마실 때는 소리를 내지 않는다.
  useEffect(() => {
    if (stage === 'pouring') return playClip('pour')
  }, [stage])

  useEffect(() => {
    if (stage !== 'pouring') return
    const timer = window.setTimeout(() => {
      const current = latest.current
      if (!current) return
      onSnack({ ...current, pose: 'tea' })
      setStage('drinking')
    }, POUR_SECONDS * 1000)
    return () => window.clearTimeout(timer)
  }, [stage, onSnack, setStage])

  useEffect(() => {
    if (stage !== 'drinking') return
    const timer = window.setTimeout(() => {
      const current = latest.current
      if (current) onSnack({ ...current, pose: 'sit' })
      setLine(Math.floor(Math.random() * AFTERTASTES.length))
      // 세 잔을 마시면 다 마신 것으로 본다.
      setStage(round >= ROUNDS ? 'done' : 'seated')
    }, DRINK_SECONDS * 1000)
    return () => window.clearTimeout(timer)
  }, [stage, round, onSnack, setStage])

  useEffect(() => {
    if (stage !== 'done') return
    const timer = window.setTimeout(() => {
      onSnack(null)
      setStage('idle')
      setRound(0)
    }, 4200)
    return () => window.clearTimeout(timer)
  }, [stage, onSnack, setStage])

  function pour() {
    // 주전자를 들고 잔에 따르는 동작을 시작한다(앉은 자리는 그대로).
    if (latest.current) onSnack({ ...latest.current, pose: 'pour' })
    setRound((count) => count + 1)
    setStage('pouring')
  }

  function start() {
    if (!visitor) return
    let best = 0
    TEA_SEATS.forEach((seat, index) => {
      const here = Math.hypot(seat.x - visitor.x, seat.z - visitor.z)
      const there = Math.hypot(
        TEA_SEATS[best].x - visitor.x,
        TEA_SEATS[best].z - visitor.z,
      )
      if (here < there) best = index
    })
    const seat = TEA_SEATS[best]
    setSeat(best)
    setRound(0)
    setStage('walking')
    onSnack({
      spot: {
        x: seat.x,
        z: seat.z,
        y: FLOOR_TOP + SEAT_HEIGHT + 0.02,
        yaw: seat.yaw,
      },
      arrived: false,
      pose: 'sit',
    })
    onMove(seat.x, seat.z)
  }

  const show = stage !== 'idle' || (inside && !snack)
  if (!show) return null
  return (
    <Html
      position={[CX, Y + 2.6, CZ + TABLE_CZ]}
      center
      zIndexRange={[100, 0]}
      // 벽·가구에 가려지지 않도록 화면 아래쪽 가운데에 고정한다.
      calculatePosition={(_object, _camera, size) => [
        size.width / 2,
        size.height - 150,
      ]}
    >
      <div className="tamago-panel">
        {stage === 'walking' ? (
          <p className="tamago-panel__note">다과상 앞 자리로 가는 중…</p>
        ) : stage === 'seated' ? (
          <div>
            {round > 0 && (
              <p className="tamago-panel__note">{AFTERTASTES[line]}</p>
            )}
            <button type="button" className="zone-label" onClick={pour}>
              <strong>차 따르기</strong>
              <span>
                {round}/{ROUNDS}잔 마셨어요
              </span>
            </button>
          </div>
        ) : stage === 'pouring' ? (
          <p className="tamago-panel__note">
            찻주전자로 차를 따르는 중… ({round}/{ROUNDS})
          </p>
        ) : stage === 'drinking' ? (
          <p className="tamago-panel__note">
            따뜻한 차를 천천히 마시는 중… ({round}/{ROUNDS})
          </p>
        ) : stage === 'done' ? (
          <p className="tamago-panel__note">
            차를 다 마셨어요. {AFTERTASTES[line]}
          </p>
        ) : (
          <button type="button" className="zone-label" onClick={start}>
            <strong>차 따라 마시기</strong>
            <span>바닥 방석에 앉아 차를 세 잔 따라 마셔요</span>
          </button>
        )}
      </div>
    </Html>
  )
}

export function TeaHouse({
  visitor,
  snack,
  onSnack,
  onMove,
}: {
  visitor?: WorldPlayer
  snack: Snack | null
  onSnack: (snack: Snack | null) => void
  onMove: (x: number, z: number) => void
}) {
  const roofSurface = useSurface('roof')
  const stone = useSurface('stone')
  const roof = useMemo(
    () => roofGeometry(WIDTH / 2 + 1.5, DEPTH / 2 + 1.4, ROOF_HEIGHT, 0.5),
    [],
  )
  const tatami = useMemo(getTatami, [])
  const [stage, setStage] = useState<Stage>('idle')
  const [seat, setSeat] = useState(0)
  const visitorRef = useRef(visitor)
  visitorRef.current = visitor

  useFrame(() => {
    const v = visitorRef.current
    const inside =
      !!v &&
      v.x > TEAHOUSE_INNER[0] - 0.2 &&
      v.x < TEAHOUSE_INNER[1] + 0.2 &&
      v.z > TEAHOUSE_INNER[2] - 0.2 &&
      v.z < TEAHOUSE_INNER[3] + 0.2
    // 벽과 지붕은 그대로 두고, 카메라가 방 안에 머물도록 알린다.
    teaView.inside = inside
  })

  return (
    <group position={[CX, Y, CZ]} name="tea-house">
      {/* 바닥: 안쪽 다다미와 바깥 굽도리돌 */}
      <mesh position={[0, TEAHOUSE_FLOOR - 0.01, 0]} receiveShadow>
        <boxGeometry args={[WIDTH - 2 * WALL, 0.05, DEPTH - 2 * WALL]} />
        <meshStandardMaterial map={tatami} roughness={1} />
      </mesh>
      {/* 북쪽 벽: 도코노마가 있는 막힌 벽 */}
      <mesh
        material={PLASTER}
        position={[0, WALL_HEIGHT / 2, -DEPTH / 2 + WALL / 2]}
        castShadow
      >
        <boxGeometry args={[WIDTH, WALL_HEIGHT, WALL]} />
      </mesh>
      {/* 서·동·남쪽은 정원이 잘 보이게 낮은 허리벽과 높은 인방 사이를 크게 터 둔다. */}
      <OpenWall w={DEPTH} x={-WIDTH / 2 + WALL / 2} z={0} alongZ />
      <OpenWall w={DEPTH} x={WIDTH / 2 - WALL / 2} z={0} alongZ />
      <OpenWall
        w={(WIDTH - TEAHOUSE_DOOR.width) / 2}
        x={-(WIDTH + TEAHOUSE_DOOR.width) / 4}
        z={DEPTH / 2 - WALL / 2}
      />
      <OpenWall
        w={(WIDTH - TEAHOUSE_DOOR.width) / 2}
        x={(WIDTH + TEAHOUSE_DOOR.width) / 4}
        z={DEPTH / 2 - WALL / 2}
      />
      {/* 문 위 상인방과 굽도리 목재 */}
      <mesh
        material={WOOD}
        position={[0, TEAHOUSE_DOOR.height + 0.3, DEPTH / 2 - WALL / 2]}
      >
        <boxGeometry args={[TEAHOUSE_DOOR.width + 0.4, 0.6, WALL + 0.1]} />
      </mesh>
      <mesh
        material={PLASTER}
        position={[
          0,
          (TEAHOUSE_DOOR.height + 0.6 + WALL_HEIGHT) / 2,
          DEPTH / 2 - WALL / 2,
        ]}
      >
        <boxGeometry
          args={[
            TEAHOUSE_DOOR.width + 0.02,
            WALL_HEIGHT - TEAHOUSE_DOOR.height - 0.6,
            WALL,
          ]}
        />
      </mesh>
      {/* 열어 둔 미닫이 문짝 */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          material={PAPER}
          position={[
            side * (TEAHOUSE_DOOR.width / 2 + 0.55),
            TEAHOUSE_DOOR.height / 2,
            DEPTH / 2 + 0.02,
          ]}
        >
          <boxGeometry args={[1.0, TEAHOUSE_DOOR.height, 0.04]} />
        </mesh>
      ))}
      <Posts />
      <Windows outside />
      <Windows outside={false} />
      {/* 문 앞 마루 */}
      <mesh
        material={WOOD}
        position={[0, TEAHOUSE_FLOOR - 0.01, DEPTH / 2 + 0.7]}
        receiveShadow
      >
        <boxGeometry args={[TEAHOUSE_DOOR.width + 1.2, 0.05, 1.5]} />
      </mesh>
      {/* 석재 굽도리: 건물 둘레의 낮은 돌 */}
      {[
        [0, -DEPTH / 2 - 0.15, WIDTH + 0.6, 0.3],
        [0, DEPTH / 2 + 0.15, WIDTH + 0.6, 0.3],
        [-WIDTH / 2 - 0.15, 0, 0.3, DEPTH],
        [WIDTH / 2 + 0.15, 0, 0.3, DEPTH],
      ].map(([x, z, w, d], index) => (
        <mesh key={index} position={[x, 0.07, z]} receiveShadow>
          <boxGeometry args={[w, 0.14, d]} />
          <meshStandardMaterial {...stone} color="#8f8c88" />
        </mesh>
      ))}
      <Tokonoma />
      <Table />
      <Cushions />
      <Brazier />
      <HangingLanterns />
      <TeaSet stage={stage} seat={seat} />
      <PooledLight
        position={[0, 4.8, 0.4]}
        color="#ffbf70"
        intensity={10}
        distance={13}
        decay={1.6}
      />
      {/* 지붕: 눈 덮인 기와 */}
      <group>
        <mesh geometry={roof} position-y={WALL_HEIGHT} castShadow>
          <meshStandardMaterial
            onBeforeCompile={roofSnow}
            customProgramCacheKey={snowProgramKey}
            {...roofSurface}
            color="#8e929a"
            roughness={0.8}
            side={DoubleSide}
          />
        </mesh>
        <mesh
          material={SNOW}
          position={[0, WALL_HEIGHT + ROOF_HEIGHT - 0.05, 0]}
          scale={[1, 1, 1]}
        >
          <boxGeometry args={[WIDTH * 0.35, 0.12, 0.5]} />
        </mesh>
        {/* 천장 보: 안에서 올려다보면 서까래 천장이 보인다 */}
        {[-3.6, -1.2, 1.2, 3.6].map((x) => (
          <mesh key={x} material={WOOD} position={[x, WALL_HEIGHT - 0.2, 0]}>
            <boxGeometry args={[0.2, 0.22, DEPTH - 0.6]} />
          </mesh>
        ))}
        {[-2.6, 0, 2.6].map((z) => (
          <mesh key={z} material={WOOD} position={[0, WALL_HEIGHT - 0.14, z]}>
            <boxGeometry args={[WIDTH - 0.6, 0.12, 0.14]} />
          </mesh>
        ))}
        {/* 보 */}
        <mesh material={WOOD} position={[0, WALL_HEIGHT - 0.05, 0]}>
          <boxGeometry args={[WIDTH + 0.2, 0.16, DEPTH + 0.2]} />
        </mesh>
        <mesh material={WOOD} position={[0, WALL_HEIGHT - 0.35, DEPTH / 2 + 1]}>
          <boxGeometry args={[WIDTH * 0.55, 0.16, 0.16]} />
        </mesh>
      </group>
      <TeaService
        visitor={visitor}
        snack={snack}
        onSnack={onSnack}
        onMove={onMove}
        stage={stage}
        setStage={setStage}
        setSeat={setSeat}
      />
    </group>
  )
}
