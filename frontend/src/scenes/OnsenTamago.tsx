import {
  keepNearbyActionVisible,
  nearbyActionPosition,
} from './nearbyActionPosition'
import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { WorldPlayer } from '../services/world'
import { LADLE_SECONDS } from './VisitorModel'
import type { ShopKind } from './shopStyles'
import { playLadleDip, setLoop, stopLoop } from '../features/sfx'
import { playClip } from '../features/sounds'
import type { VisitorPose } from './VisitorModel'
import {
  CanvasTexture,
  DoubleSide,
  DodecahedronGeometry,
  LatheGeometry,
  Matrix4,
  Quaternion,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
  Vector3,
} from 'three'
import type { Group, InstancedMesh } from 'three'
import { SteamPlume } from './SteamPlume'
import { TamagoTeahouse } from './ExperienceHalls'
import { projectSurfaceUvs, useSurface } from './surfaces'
import { ONSEN_HEIGHT } from './terrain'

/**
 * 온천 달걀 우물을 놓는 자리: 온천 테라스 북쪽 난간 앞(후지산을 마주 보는 쪽). 예전 대나무 울타리 북쪽 빈터다.
 * 찻집 앞(+z)이 남쪽(탕 쪽)을 보고, 달걀을 넣는 사람은 그 앞에서 북쪽(후지산 쪽)을 향해 선다.
 */
export const TAMAGO_POSITION: [number, number, number] = [
  69,
  ONSEN_HEIGHT,
  -35.4,
]
export const TAMAGO_YAW = 0
const SCALE = 1.8

/** 예전 자리(광장 뒤편 빈 마당). 찍어 둔 걷기 지도에 막힌 칸으로 남아 있어 길찾기에서 연다. */
export const OLD_TAMAGO = { x: 50, z: -27, radius: 3.4 }

/** 우물·찻집 둘레(여유 포함)인지. 우물 앞 서는 자리(+1.75)는 비워 둔다. */
export function insideTamago(x: number, z: number) {
  const dx = x - TAMAGO_POSITION[0]
  const dz = z - TAMAGO_POSITION[2]
  return (
    (Math.abs(dx) <= 2.4 && dz >= -3.4 && dz <= 1.05) ||
    // 찻집 양옆 벽과 앞뒤 기둥, 우물 둘레 바위: 그려진 것과 같은 자리를 막아야 길찾기가 돌아간다.
    (Math.abs(dx) >= 4.5 && Math.abs(dx) <= 5.2 && dz >= -3 && dz <= 2.45) ||
    TEAHOUSE_PILLARS.some(([px, pz]) => Math.hypot(dx - px, dz - pz) < 0.3) ||
    TAMAGO_ROCKS.some(([rx, rz]) => Math.hypot(dx - rx, dz - rz) < 0.85) ||
    insideEggBench(x, z)
  )
}

/** 찻집 앞뒤 기둥(우물 기준 m). 가운데 칸 둘레 기둥만 열린 통로를 만든다. */
const TEAHOUSE_PILLARS = [-2.6, 2.6].flatMap((px) => [
  [px, 2.25],
  [px, -2.8],
])
/** 우물 둘레에 놓은 바위(TamagoWell의 rocks를 SCALE 배 한 자리). */
const TAMAGO_ROCKS = [
  [-2.8, 1.7],
  [2.8, 1.25],
  [2.25, -1.9],
  [-2.9, -1.6],
]

/** 우물 앞에서 버튼이 나타나는 거리. */
const NEAR_DISTANCE = 6.5
/** 달걀이 다 삶아질 때까지(초). 실제로는 한참 걸리지만 기다리기 좋은 길이로 줄였다. */
const BOIL_SECONDS = 12
/** 자리에 앉아 달걀을 먹는 시간(초). */
const EAT_SECONDS = 6

type Stage = 'idle' | 'walking' | 'ladling' | 'boiling' | 'ready'

/** 걸터앉는 자리: 엉덩이가 놓일 높이와 바라보는 방향(얼굴은 -Z가 기준). */
export type Seat = { x: number; y: number; z: number; yaw: number }

/**
 * 내 캐릭터의 체험 자리와 자세(온천 달걀, 소원패 걸기 공용). spot까지 걸어가 도착(arrived)하면 그 자세를 취한다.
 * 서버로 보내지 않고 내 화면에서만 쓴다.
 */
export type Snack = {
  spot: Seat
  arrived: boolean
  pose: VisitorPose
  /** 벤치에 앉는 동안 서버 위치가 머무는 벤치 앞 보행 지점. */
  anchor?: { x: number; z: number }
  /**
   * 바로 자세를 취한 채 서버 위치가 자리까지 따라오기를 기다리는 중(벤치 앉기).
   * 그동안은 멀리 있어도 체험을 멈추지 않는다.
   */
  settling?: boolean
  /** 노점에서 받은 음식(들고 걷다가 자리에 앉아 먹는다). */
  food?: ShopKind
  /** 쟁반에 담아 온 음식 중 지금 먹는 것(food) 다음에 차례로 먹을 것들. */
  queue?: ShopKind[]
  /**
   * 서버 위치가 자리에서 이만큼(m)까지 떨어져 있어도 자세를 유지한다(기본 0.6).
   * 피크닉 테이블 의자처럼 몸이 물체에 막혀 자리 바로 위까지 갈 수 없는 곳에서 쓴다.
   */
  range?: number
}

/** 국자로 달걀을 넣을 때 서는 자리: 우물 바로 앞에서 우물을 바라본다. */
export const LADLE_SPOT: Seat = {
  x: TAMAGO_POSITION[0] + Math.sin(TAMAGO_YAW) * 1.75,
  y: ONSEN_HEIGHT,
  z: TAMAGO_POSITION[2] + Math.cos(TAMAGO_YAW) * 1.75,
  yaw: TAMAGO_YAW,
}
/**
 * 달걀을 먹는 평상 둘: 찻집 앞 양쪽 모서리, 우물 앞 가운데 길은 비우고 탕 쪽(남쪽)을 바라본다.
 * 평상마다 두 자리.
 */
const EGG_BENCHES = [-5.2, 5.2].map((dx) => ({
  x: TAMAGO_POSITION[0] + dx,
  z: TAMAGO_POSITION[2] + 5.5,
  yaw: Math.PI,
}))
const BENCH_HEIGHT = 0.46
const SEATS: Seat[] = EGG_BENCHES.flatMap(({ x, z, yaw }) =>
  [-0.45, 0.45].map((offset) => ({
    x: x + offset,
    z,
    y: ONSEN_HEIGHT + BENCH_HEIGHT + 0.02,
    yaw,
  })),
)

/** 평상(엔다이): 나무 다리 위에 붉은 모전을 깐 낮은 긴 의자. */
function EggBench() {
  const wood = useSurface('wood')
  return (
    <group>
      <mesh position-y={BENCH_HEIGHT - 0.04} castShadow receiveShadow>
        <boxGeometry args={[1.9, 0.08, 0.62]} />
        <meshStandardMaterial {...wood} color="#8a6440" roughness={0.9} />
      </mesh>
      <mesh position-y={BENCH_HEIGHT + 0.005} receiveShadow>
        <boxGeometry args={[1.84, 0.02, 0.58]} />
        <meshStandardMaterial color="#b3262a" roughness={1} />
      </mesh>
      {[-0.82, 0.82].flatMap((x) =>
        [-0.24, 0.24].map((z) => (
          <mesh key={`${x}:${z}`} position={[x, (BENCH_HEIGHT - 0.08) / 2, z]}>
            <boxGeometry args={[0.07, BENCH_HEIGHT - 0.08, 0.07]} />
            <meshStandardMaterial {...wood} color="#5a3a26" roughness={0.9} />
          </mesh>
        )),
      )}
    </group>
  )
}

function EggBenches() {
  return (
    <>
      {EGG_BENCHES.map(({ x, z, yaw }) => (
        <group key={x} position={[x, ONSEN_HEIGHT, z]} rotation-y={yaw}>
          <EggBench />
        </group>
      ))}
    </>
  )
}

/** 평상 자리(여유 포함)인지. 길찾기에서 막는다. */
function insideEggBench(x: number, z: number) {
  return EGG_BENCHES.some(
    (bench) => Math.abs(x - bench.x) <= 1.05 && Math.abs(z - bench.z) <= 0.42,
  )
}

let signTexture: CanvasTexture | null = null
function getSignTexture() {
  if (signTexture) return signTexture
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#17171a'
  ctx.fillRect(0, 0, 512, 256)
  ctx.strokeStyle = '#5c4a38'
  ctx.lineWidth = 10
  ctx.strokeRect(5, 5, 502, 246)
  // 노른자 같은 작은 달걀
  ctx.fillStyle = '#f2c94c'
  ctx.beginPath()
  ctx.ellipse(256, 50, 15, 20, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#f4efe4'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font =
    '700 92px "Yu Mincho", "Hiragino Mincho ProN", "Noto Serif JP", serif'
  ctx.fillText('温泉たまご', 256, 138, 470)
  ctx.font =
    '500 30px "Yu Mincho", "Hiragino Mincho ProN", "Noto Serif JP", serif'
  ctx.fillStyle = '#d8d0c2'
  ctx.fillText('ご自由にお召し上がりください', 256, 212, 440)
  signTexture = new CanvasTexture(canvas)
  signTexture.colorSpace = SRGBColorSpace
  signTexture.anisotropy = 4
  return signTexture
}

/** 받침이 잘록한 돌 우물: 아래는 넓고 허리는 좁고, 위는 달걀을 삶는 넓은 솥. */
function basinGeometry() {
  return new LatheGeometry(
    [
      new Vector2(0, 0),
      new Vector2(0.56, 0),
      new Vector2(0.52, 0.12),
      new Vector2(0.4, 0.42),
      new Vector2(0.42, 0.7),
      new Vector2(0.6, 0.9),
      new Vector2(0.72, 1.02),
      new Vector2(0.72, 1.1),
      new Vector2(0.64, 1.1),
      new Vector2(0, 1.06),
    ],
    24,
  )
}

/** 금속 대야에 담긴 달걀들. */
function Eggs({ count = 9 }: { count?: number }) {
  const geometry = useMemo(() => {
    const egg = new SphereGeometry(0.055, 10, 8)
    egg.scale(1, 1.25, 1)
    return egg
  }, [])
  return (
    <instancedMesh
      args={[geometry, undefined, count]}
      castShadow
      ref={(mesh: InstancedMesh | null) => {
        if (!mesh) return
        const matrix = new Matrix4()
        const rotation = new Quaternion()
        for (let index = 0; index < count; index += 1) {
          const angle = index * 2.4
          const radius = index === 0 ? 0 : 0.09 + (index % 3) * 0.05
          rotation.setFromAxisAngle(
            new Vector3(Math.sin(angle), 0, Math.cos(angle)),
            1.2 + (index % 4) * 0.2,
          )
          matrix.compose(
            new Vector3(
              Math.cos(angle) * radius,
              0.05 + (index % 2) * 0.03,
              Math.sin(angle) * radius,
            ),
            rotation,
            new Vector3(1, 1, 1),
          )
          mesh.setMatrixAt(index, matrix)
        }
        mesh.instanceMatrix.needsUpdate = true
      }}
    >
      <meshStandardMaterial color="#eadfca" roughness={0.55} />
    </instancedMesh>
  )
}

/**
 * 온천 달걀(온센 타마고) 우물: 온천수로 달걀을 삶는 돌 우물과 지붕 달린 나무 틀.
 * 뚜껑 틈으로 김이 오르고, 옆 선반에 삶은 달걀과 국자가 놓여 있다.
 */
function TamagoWell({ stage }: { stage: Stage }) {
  const stone = useSurface('stone')
  const wood = useSurface('wood')
  const basin = useMemo(basinGeometry, [])
  const pad = useMemo(
    () =>
      projectSurfaceUvs(new DodecahedronGeometry(1, 1).scale(2.1, 0.16, 1.7)),
    [],
  )
  const bowl = useMemo(
    () =>
      new LatheGeometry(
        [
          new Vector2(0, 0),
          new Vector2(0.2, 0.01),
          new Vector2(0.3, 0.1),
          new Vector2(0.32, 0.13),
        ],
        20,
      ),
    [],
  )
  const lid = useRef<Group>(null)
  const potEggs = useRef<Group>(null)

  // 계란을 넣으면 뚜껑을 옆으로 밀어 걸치고, 끓는 물속에서 달걀 바구니가 들썩인다.
  useFrame(({ clock }, delta) => {
    const open = stage === 'idle' || stage === 'walking' ? 0 : 1
    const ease = Math.min(1, delta * 4)
    if (lid.current) {
      const target = {
        x: 0.6 * open,
        y: 1.27 + 0.06 * open,
        tilt: -0.32 * open,
      }
      lid.current.position.x += (target.x - lid.current.position.x) * ease
      lid.current.position.y += (target.y - lid.current.position.y) * ease
      lid.current.rotation.z += (target.tilt - lid.current.rotation.z) * ease
    }
    if (potEggs.current) {
      const boil = stage === 'boiling' ? 1 : 0.25
      const t = clock.elapsedTime
      potEggs.current.position.y = 1.19 + Math.sin(t * 7) * 0.012 * boil
      potEggs.current.rotation.y = Math.sin(t * 1.3) * 0.2 * boil
    }
  })

  const rocks = useMemo(
    () =>
      [
        [-1.55, 0.16, 0.95, 0.3],
        [1.55, 0.2, 0.7, 0.34],
        [1.25, 0.16, -1.05, 0.3],
        [-1.6, 0.15, -0.9, 0.26],
      ] as const,
    [],
  )

  return (
    <group position={TAMAGO_POSITION} rotation-y={TAMAGO_YAW} scale={SCALE}>
      {/* 바닥: 낮게 깔린 넓적한 돌 */}
      <mesh geometry={pad} position-y={0.02} receiveShadow>
        <meshStandardMaterial {...stone} color="#7d7774" roughness={0.95} />
      </mesh>
      {rocks.map(([x, y, z, size], index) => (
        <mesh
          key={index}
          position={[x, y, z]}
          rotation={[index * 0.7, index * 1.3, 0.2]}
          scale={[size * 1.3, size, size * 1.1]}
          castShadow
          receiveShadow
        >
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial {...stone} color="#615b55" roughness={1} />
        </mesh>
      ))}

      {/* 돌 우물과 나무 뚜껑 */}
      <mesh geometry={basin} position-y={0.12} castShadow receiveShadow>
        <meshStandardMaterial {...stone} color="#bdb7ae" roughness={0.9} />
      </mesh>
      <group ref={lid} position-y={1.27}>
        <mesh castShadow>
          <cylinderGeometry args={[0.68, 0.68, 0.07, 28]} />
          <meshStandardMaterial {...wood} color="#7a3a24" roughness={0.6} />
        </mesh>
        <mesh position-y={0.07} castShadow>
          <boxGeometry args={[0.07, 0.07, 1.05]} />
          <meshStandardMaterial {...wood} color="#b8743a" roughness={0.7} />
        </mesh>
      </group>
      {/* 뚜껑 아래 온천수, 넣은 달걀은 대나무 바구니째 물에 잠긴다 */}
      <mesh position-y={1.17} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.62, 28]} />
        <meshStandardMaterial
          color="#9cc7bd"
          emissive="#3d6d66"
          emissiveIntensity={0.35}
          roughness={0.15}
        />
      </mesh>
      {(stage === 'boiling' || stage === 'ready') && (
        <group ref={potEggs} position-y={1.19}>
          <mesh rotation-x={Math.PI / 2}>
            <torusGeometry args={[0.24, 0.022, 6, 20]} />
            <meshStandardMaterial color="#c8a669" roughness={0.9} />
          </mesh>
          <Eggs count={5} />
        </group>
      )}
      {stage === 'boiling' && (
        <SteamPlume
          position={[0, 1.25, 0]}
          radius={0.35}
          height={2.6}
          count={22}
          size={0.85}
          opacity={0.42}
          speed={0.16}
          color={[0.95, 0.95, 0.97]}
          seed={12}
        />
      )}
      <SteamPlume
        position={[0, 1.3, 0]}
        radius={0.5}
        height={2.2}
        count={16}
        size={0.75}
        opacity={0.3}
        speed={0.07}
        color={[0.9, 0.9, 0.93]}
        seed={11}
      />

      {/* 찻집 건물(기둥·벽·지붕·노렌)과 앞 보에 매단 간판 */}
      <TamagoTeahouse />
      <mesh position={[0, 2.08, 1.3]}>
        <boxGeometry args={[1.5, 0.75, 0.05]} />
        <meshStandardMaterial color="#17171a" roughness={0.8} />
      </mesh>
      <mesh position={[0, 2.08, 1.327]}>
        <planeGeometry args={[1.48, 0.74]} />
        <meshStandardMaterial map={getSignTexture()} roughness={0.8} />
      </mesh>

      {/* 왼쪽 선반: 달걀 대야와 물통 */}
      <mesh position={[-1.0, 0.86, 0.2]} castShadow receiveShadow>
        <boxGeometry args={[0.62, 0.06, 0.62]} />
        <meshStandardMaterial {...wood} color="#6b4a30" roughness={0.85} />
      </mesh>
      <mesh position={[-1.0, 0.43, 0.2]} castShadow>
        <boxGeometry args={[0.08, 0.86, 0.08]} />
        <meshStandardMaterial {...wood} color="#5a3a26" roughness={0.85} />
      </mesh>
      <group position={[-1.0, 0.89, 0.2]}>
        <mesh geometry={bowl} castShadow>
          <meshStandardMaterial
            color="#c9c6c0"
            metalness={0.85}
            roughness={0.3}
            side={DoubleSide}
          />
        </mesh>
        <Eggs />
      </group>
      <mesh position={[-1.02, 0.36, -0.45]} castShadow>
        <cylinderGeometry args={[0.22, 0.19, 0.72, 16]} />
        <meshStandardMaterial
          color="#55575c"
          metalness={0.6}
          roughness={0.45}
        />
      </mesh>

      {/* 오른쪽 기둥에 건 국자: 달걀을 넣는 동안에는 손에 들려 있다 */}
      {stage !== 'ladling' && (
        <>
          <group position={[1.27, 1.55, 0.6]} rotation-z={-0.08}>
            <mesh>
              <cylinderGeometry args={[0.018, 0.018, 0.75, 6]} />
              <meshStandardMaterial
                color="#a8743f"
                metalness={0}
                roughness={1}
              />
            </mesh>
            <mesh position-y={-0.42} scale={[1, 0.6, 1]}>
              <sphereGeometry
                args={[0.08, 10, 8, 0, Math.PI * 2, Math.PI / 2]}
              />
              <meshStandardMaterial
                color="#a8743f"
                metalness={0}
                roughness={1}
                side={DoubleSide}
              />
            </mesh>
          </group>
        </>
      )}
    </group>
  )
}

/**
 * 온천 달걀 체험: 우물 앞에 가면 버튼이 나타난다.
 * 계란 넣기 → 삶는 동안 진행 표시 → 꺼내서 먹기(찻집 앞 평상에 앉아 먹는다).
 * 진행 상황은 내 화면에만 있고 서버에 저장하지 않는다.
 */
export function OnsenTamago({
  visitor,
  onMove,
  snack,
  onSnack,
}: {
  visitor: WorldPlayer | undefined
  onMove: (x: number, z: number) => void
  snack: Snack | null
  onSnack: (snack: Snack | null) => void
}) {
  const [stage, setStage] = useState<Stage>('idle')
  const [ate, setAte] = useState(false)
  const boilStart = useRef(0)
  const bar = useRef<HTMLSpanElement>(null)
  const seconds = useRef<HTMLSpanElement>(null)

  const near =
    !!visitor &&
    Math.hypot(visitor.x - TAMAGO_POSITION[0], visitor.z - TAMAGO_POSITION[2]) <
      NEAR_DISTANCE

  useFrame(({ clock }) => {
    if (stage !== 'boiling') return
    if (!boilStart.current) boilStart.current = clock.elapsedTime
    const elapsed = clock.elapsedTime - boilStart.current
    const progress = Math.min(1, elapsed / BOIL_SECONDS)
    if (bar.current) bar.current.style.transform = `scaleX(${progress})`
    if (seconds.current)
      seconds.current.textContent = String(
        Math.max(0, Math.ceil(BOIL_SECONDS - elapsed)),
      )
    if (progress >= 1) {
      boilStart.current = 0
      setStage('ready')
    }
  })

  // 정해진 자리에 도착하면 그 자세를 취한다. 도착한 뒤 움직이면 체험을 멈춘다.
  useEffect(() => {
    if (!snack || !visitor) return
    const { x, z } = snack.anchor ?? snack.spot
    const away = Math.hypot(visitor.x - x, visitor.z - z)
    const range = snack.range ?? 0.6
    if (snack.settling) {
      if (away < (snack.range ?? 0.3)) onSnack({ ...snack, settling: false })
      return
    }
    if (!snack.arrived && away < 0.3) {
      onSnack({ ...snack, arrived: true })
      if (snack.pose === 'ladle') setStage('ladling')
    } else if (snack.arrived && away > range) {
      onSnack(null)
      setStage((current) =>
        current === 'walking' || current === 'ladling' ? 'idle' : current,
      )
    }
  }, [snack, visitor, onSnack])

  // 바로 앉은 뒤 몇 초 안에 자리에 닿지 못하면(다른 곳으로 움직였으면) 평소처럼 거리로 판단한다.
  useEffect(() => {
    if (!snack?.settling) return
    const timer = window.setTimeout(
      () => onSnack({ ...snack, settling: false }),
      5000,
    )
    return () => window.clearTimeout(timer)
  }, [snack, onSnack])

  // 자리로 가다가 다른 곳으로 가 버리면 취소한다.
  useEffect(() => {
    if (!snack || snack.arrived) return
    const timer = window.setTimeout(() => {
      onSnack(null)
      setStage((current) => (current === 'walking' ? 'idle' : current))
    }, 40000)
    return () => window.clearTimeout(timer)
  }, [snack, onSnack])

  // 직접 움직여 체험이 취소되면(snack이 비면) 걷기·국자질 단계도 처음으로 돌아간다.
  useEffect(() => {
    if (!snack && (stage === 'walking' || stage === 'ladling')) setStage('idle')
  }, [snack, stage])

  // 국자 끝이 물에 잠기는 순간(VisitorModel의 LADLE_DIP) 퐁당.
  useEffect(() => {
    if (stage !== 'ladling') return
    const timer = window.setTimeout(playLadleDip, 1900)
    return () => window.clearTimeout(timer)
  }, [stage])

  // 삶는 동안 우물이 보글보글 끓는다. 우물에서 멀어질수록 작게 들린다.
  useEffect(() => {
    if (stage !== 'boiling') return
    return () => stopLoop('boil')
  }, [stage])
  const visitorAt = useRef(visitor)
  visitorAt.current = visitor
  useFrame(() => {
    if (stage !== 'boiling') return
    const at = visitorAt.current
    const distance = at
      ? Math.hypot(at.x - TAMAGO_POSITION[0], at.z - TAMAGO_POSITION[2])
      : 0
    setLoop('boil', Math.max(0, Math.min(1, 1 - (distance - 3) / 14)) * 0.85)
  })

  // 국자로 달걀을 다 넣으면 삶기 시작하고, 캐릭터는 다시 자유롭게 움직인다.
  useEffect(() => {
    if (stage !== 'ladling') return
    const timer = window.setTimeout(() => {
      setStage('boiling')
      onSnack(null)
    }, LADLE_SECONDS * 1000)
    return () => window.clearTimeout(timer)
  }, [stage, onSnack])

  useEffect(() => {
    // 노점 음식(food)을 먹는 건 StallFood가 맡는다.
    if (!snack?.arrived || snack.pose !== 'eat' || snack.food) return
    const timer = window.setTimeout(() => {
      onSnack({ ...snack, pose: 'sit' })
      setAte(true)
    }, EAT_SECONDS * 1000)
    return () => window.clearTimeout(timer)
  }, [snack, onSnack])

  useEffect(() => {
    if (!ate) return
    const timer = window.setTimeout(() => setAte(false), 4000)
    return () => window.clearTimeout(timer)
  }, [ate])

  function putEgg() {
    setStage('walking')
    onSnack({ spot: LADLE_SPOT, arrived: false, pose: 'ladle' })
    onMove(LADLE_SPOT.x, LADLE_SPOT.z)
  }

  function eat() {
    if (!visitor) return
    const seat = SEATS.reduce((best, candidate) =>
      Math.hypot(candidate.x - visitor.x, candidate.z - visitor.z) <
      Math.hypot(best.x - visitor.x, best.z - visitor.z)
        ? candidate
        : best,
    )
    setStage('idle')
    onSnack({ spot: seat, arrived: false, pose: 'eat' })
    onMove(seat.x, seat.z)
  }

  const eating = !!snack?.arrived && snack.pose === 'eat' && !snack.food
  useEffect(() => (eating ? playClip('eggCrack') : undefined), [eating])
  const busy = stage === 'walking' || stage === 'ladling' || stage === 'boiling'
  const showPanel = (near && !snack) || busy || eating || ate

  return (
    <>
      <TamagoWell stage={stage} />
      <EggBenches />
      {showPanel && (
        <Html
          position={
            eating || ate
              ? [
                  snack?.spot.x ?? EGG_BENCHES[0].x,
                  ONSEN_HEIGHT + 2.75,
                  snack?.spot.z ?? EGG_BENCHES[0].z,
                ]
              : [
                  TAMAGO_POSITION[0],
                  TAMAGO_POSITION[1] + 5.6,
                  TAMAGO_POSITION[2],
                ]
          }
          center
          calculatePosition={
            !eating && !ate && (stage === 'idle' || stage === 'ready')
              ? nearbyActionPosition
              : undefined
          }
          onOcclude={
            !eating && !ate && (stage === 'idle' || stage === 'ready')
              ? keepNearbyActionVisible
              : undefined
          }
          zIndexRange={[3, 0]}
        >
          <div className="tamago-panel">
            {eating ? (
              <p className="tamago-panel__note">호호 불어 가며 먹는 중…</p>
            ) : ate ? (
              <p className="tamago-panel__note">
                따끈하고 고소한 온천 달걀이었어요
              </p>
            ) : stage === 'walking' ? (
              <p className="tamago-panel__note">
                국자를 들러 우물 앞으로 가는 중…
              </p>
            ) : stage === 'ladling' ? (
              <p className="tamago-panel__note">
                긴 국자로 달걀을 살며시 넣는 중…
              </p>
            ) : stage === 'boiling' ? (
              <>
                <p className="tamago-panel__note">
                  온천수에 보글보글 삶는 중 ·{' '}
                  <span ref={seconds}>{BOIL_SECONDS}</span>초
                </p>
                <span className="tamago-panel__track">
                  <span ref={bar} className="tamago-panel__bar" />
                </span>
              </>
            ) : stage === 'ready' ? (
              <button
                type="button"
                className="zone-label nearby-action"
                onClick={eat}
              >
                <strong>꺼내서 먹기</strong>
                <span>옆 평상에 앉아 먹어요</span>
              </button>
            ) : (
              <button
                type="button"
                className="zone-label nearby-action"
                onClick={putEgg}
              >
                <strong>계란 넣기</strong>
                <span>온천수에 달걀을 삶아요</span>
              </button>
            )}
          </div>
        </Html>
      )}
    </>
  )
}
