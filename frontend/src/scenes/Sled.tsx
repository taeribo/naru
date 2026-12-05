import {
  keepNearbyActionVisible,
  nearbyActionPosition,
} from './nearbyActionPosition'
import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import {
  CanvasTexture,
  DoubleSide,
  Matrix4,
  Quaternion,
  SRGBColorSpace,
  Vector3,
} from 'three'
import type { Group, InstancedMesh } from 'three'
import type { WorldPlayer } from '../services/world'
import { SnowCap } from './SnowCap'
import { box, mergeAll, post, templeRoof } from './hallKit'
import type { Part } from './waterGardenKit'
import { SLED_LAUNCH, SLED_SHELTER } from './sledLayout'
import { roofSnow, snowProgramKey } from './snow'
import { useSurface } from './surfaces'

/**
 * 앉은뱅이 얼음썰매(안쪽 좌표, 앞이 -Z): 판자 세 장, 받침목 둘, 그 아래 녹슨 쇠날 두 줄.
 * 원점은 눈 바닥, 판자 윗면이 SLED_SEAT_HEIGHT쯤 온다.
 */
function sledParts() {
  const wood: Part[] = [
    // 판자 세 장(사이에 아주 좁은 틈)
    ...[-0.2, 0, 0.2].map((x) => box([0.19, 0.04, 0.92], [x, 0.18, 0])),
    // 받침목
    ...[-0.3, 0.3].map((z) => box([0.6, 0.06, 0.11], [0, 0.13, z])),
  ]
  const iron: Part[] = [
    // 쇠날: 받침목 아래로 길게, 앞쪽은 위로 말려 올라간다.
    ...[-0.19, 0.19].flatMap((x) => [
      box([0.024, 0.03, 1.02], [x, 0.03, 0.02]),
      box([0.024, 0.03, 0.16], [x, 0.08, -0.54], [-0.75, 0, 0]),
      box([0.03, 0.08, 0.06], [x, 0.07, -0.3]),
      box([0.03, 0.08, 0.06], [x, 0.07, 0.3]),
    ]),
  ]
  return { wood: mergeAll(wood), iron: mergeAll(iron) }
}

export function SledModel() {
  const parts = useMemo(sledParts, [])
  const timber = useSurface('wood')
  return (
    <group>
      <mesh geometry={parts.wood} castShadow>
        <meshStandardMaterial
          normalMap={timber.normalMap}
          roughnessMap={timber.roughnessMap}
          color="#b38a5e"
          roughness={0.9}
        />
      </mesh>
      <mesh geometry={parts.iron} castShadow>
        <meshStandardMaterial
          color="#6e4228"
          metalness={0.45}
          roughness={0.7}
        />
      </mesh>
    </group>
  )
}

let signTexture: CanvasTexture | null = null
function getSignTexture() {
  if (signTexture) return signTexture
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#e8d6b4'
    ctx.fillRect(0, 0, 128, 256)
    ctx.strokeStyle = '#6b4a2e'
    ctx.lineWidth = 8
    ctx.strokeRect(6, 6, 116, 244)
    ctx.fillStyle = '#7a2a1e'
    ctx.font = '700 72px "Nanum Myeongjo", "AppleMyungjo", serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('썰', 64, 82)
    ctx.fillText('매', 64, 172)
  }
  signTexture = new CanvasTexture(canvas)
  signTexture.colorSpace = SRGBColorSpace
  return signTexture
}

/** 썰매 쉼터 뼈대(안쪽 좌표, 앞이 +z): 기둥 넷, 뒤 가로대, 꼬챙이 통. */
function shelterParts() {
  const timber: Part[] = [
    ...[-2.1, 2.1].flatMap((x) =>
      [-0.7, 0.9].map((z) => post(x, z, 0, 2.15, 0.08)),
    ),
    box([4.5, 0.14, 0.14], [0, 2.12, 0.9]),
    box([4.5, 0.14, 0.14], [0, 2.12, -0.7]),
    box([0.12, 0.12, 1.7], [-2.1, 2.12, 0.1]),
    box([0.12, 0.12, 1.7], [2.1, 2.12, 0.1]),
    // 썰매를 기대 세우는 뒤 가로대
    box([4.2, 0.08, 0.08], [0, 0.95, -0.66]),
    // 꼬챙이 통
    box([0.36, 0.5, 0.36], [1.6, 0.25, 0.35]),
  ]
  const sticks: Part[] = [-0.08, 0, 0.08].map((dx, index) =>
    box(
      [0.03, 0.85, 0.03],
      [1.6 + dx, 0.72, 0.35 + (index - 1) * 0.05],
      [0, 0, dx * 1.5],
    ),
  )
  const lanterns: [number, number, number][] = [
    [-2.1, 1.7, 1.15],
    [2.1, 1.7, 1.15],
  ]
  return { timber: mergeAll(timber), sticks: mergeAll(sticks), lanterns }
}

/**
 * 도리이 쪽 눈밭 가장자리의 썰매 쉼터: 세워 둔 썰매 다섯, 꼬챙이 통, 「썰매」 팻말, 처마 초롱.
 * 가까이 가면 썰매 타기 버튼이 뜬다.
 */
export function SledShelter({
  visitor,
  state,
  onRide,
}: {
  visitor: WorldPlayer | undefined
  state: 'off' | 'boarding' | 'riding'
  onRide: () => void
}) {
  const parts = useMemo(shelterParts, [])
  const roof = useMemo(
    () =>
      templeRoof({
        halfX: 2.65,
        halfZ: 1.35,
        ridgeHalf: 2.65,
        height: 0.85,
        lift: 0.12,
        thickness: 0.14,
      }),
    [],
  )
  const tiles = useSurface('roof')
  const timber = useSurface('wood')
  const sign = useMemo(getSignTexture, [])
  const near =
    !!visitor &&
    Math.hypot(visitor.x - SLED_SHELTER.x, visitor.z - SLED_SHELTER.z) < 5.5
  return (
    <group>
      <group
        position={[SLED_SHELTER.x, 0, SLED_SHELTER.z]}
        rotation-y={SLED_SHELTER.yaw}
      >
        <mesh geometry={parts.timber} castShadow receiveShadow>
          <meshStandardMaterial
            normalMap={timber.normalMap}
            roughnessMap={timber.roughnessMap}
            color="#5a3a26"
            roughness={0.9}
          />
        </mesh>
        <mesh geometry={parts.sticks} castShadow>
          <meshStandardMaterial color="#a67b4a" roughness={0.9} />
        </mesh>
        <mesh geometry={roof} position={[0, 2.2, 0.1]} castShadow>
          <meshStandardMaterial
            {...tiles}
            color="#7f848e"
            roughness={0.8}
            side={DoubleSide}
            onBeforeCompile={roofSnow}
            customProgramCacheKey={snowProgramKey}
          />
          <SnowCap source={roof} thickness={0.14} />
        </mesh>
        {/* 뒤 가로대에 기대 세운 썰매 다섯 */}
        {[-1.75, -1.1, -0.45, 0.2, 0.85].map((x, index) => (
          <group
            key={x}
            position={[x, 0.55, -0.48]}
            rotation={[-1.32, 0, (index - 2) * 0.05]}
          >
            <SledModel />
          </group>
        ))}
        <mesh position={[-1.85, 1.15, 0.97]}>
          <planeGeometry args={[0.32, 0.64]} />
          <meshStandardMaterial map={sign} roughness={0.9} />
        </mesh>
        {parts.lanterns.map((position) => (
          <mesh key={position[0]} position={position} scale={[1, 1.3, 1]}>
            <sphereGeometry args={[0.16, 14, 10]} />
            <meshStandardMaterial
              color="#ffdcaa"
              emissive="#ff9c48"
              emissiveIntensity={1.5}
              roughness={1}
            />
          </mesh>
        ))}
      </group>
      {(state === 'boarding' || (near && state === 'off')) && (
        <Html
          position={[SLED_SHELTER.x, 3.4, SLED_SHELTER.z]}
          calculatePosition={state === 'off' ? nearbyActionPosition : undefined}
          onOcclude={state === 'off' ? keepNearbyActionVisible : undefined}
          center
          zIndexRange={[3, 0]}
        >
          <div className="tamago-panel">
            {state === 'boarding' ? (
              <p className="tamago-panel__note">썰매를 눈밭에 내려놓는 중…</p>
            ) : (
              <button
                type="button"
                className="zone-label nearby-action"
                onClick={onRide}
              >
                <strong>썰매 타기</strong>
                <span>꼬챙이로 밀며 눈밭을 달려요</span>
              </button>
            )}
          </div>
        </Html>
      )}
      {/* 쉼터 앞, 썰매를 내려놓는 자리 표시 */}
      {state === 'boarding' && (
        <mesh
          rotation-x={-Math.PI / 2}
          position={[SLED_LAUNCH[0], 0.04, SLED_LAUNCH[1]]}
        >
          <ringGeometry args={[0.4, 0.48, 22]} />
          <meshBasicMaterial color="#ffe2a2" />
        </mesh>
      )}
    </group>
  )
}

/** 썰매 자국: 두 줄 쇠날 자국을 일정 거리마다 찍고, 몇 초에 걸쳐 가늘어지며 사라진다. */
const TRAIL_MARKS = 180
const TRAIL_SPACING = 0.3
const TRAIL_LIFE = 7

export function SledTrail({
  active,
  pose,
}: {
  active: boolean
  pose: RefObject<Group | null>
}) {
  const left = useRef<InstancedMesh>(null)
  const right = useRef<InstancedMesh>(null)
  const marks = useRef(
    Array.from({ length: TRAIL_MARKS }, () => ({
      x: 0,
      z: 0,
      yaw: 0,
      born: -Infinity,
    })),
  )
  const next = useRef(0)
  const last = useRef<{ x: number; z: number } | null>(null)
  const helpers = useMemo(
    () => ({
      matrix: new Matrix4(),
      quaternion: new Quaternion(),
      position: new Vector3(),
      scale: new Vector3(),
      up: new Vector3(0, 1, 0),
    }),
    [],
  )

  useFrame(({ clock }) => {
    const now = clock.elapsedTime
    const here = pose.current?.position
    if (active && here) {
      const previous = last.current
      if (!previous) last.current = { x: here.x, z: here.z }
      else {
        const dx = here.x - previous.x
        const dz = here.z - previous.z
        const moved = Math.hypot(dx, dz)
        if (moved >= TRAIL_SPACING) {
          const mark = marks.current[next.current]
          mark.x = (here.x + previous.x) / 2
          mark.z = (here.z + previous.z) / 2
          mark.yaw = Math.atan2(dx, dz)
          mark.born = now
          next.current = (next.current + 1) % TRAIL_MARKS
          last.current = { x: here.x, z: here.z }
        }
      }
    } else last.current = null
    const { matrix, quaternion, position, scale, up } = helpers
    for (const [mesh, side] of [
      [left.current, -1],
      [right.current, 1],
    ] as const) {
      if (!mesh) continue
      marks.current.forEach((mark, index) => {
        const age = now - mark.born
        const fade = age < TRAIL_LIFE ? 1 - age / TRAIL_LIFE : 0
        quaternion.setFromAxisAngle(up, mark.yaw)
        position.set(
          mark.x + Math.cos(mark.yaw) * 0.19 * side,
          0.045,
          mark.z - Math.sin(mark.yaw) * 0.19 * side,
        )
        scale.set(fade, 1, fade > 0 ? 1 : 0)
        mesh.setMatrixAt(index, matrix.compose(position, quaternion, scale))
      })
      mesh.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <>
      {[left, right].map((ref, index) => (
        <instancedMesh
          key={index}
          ref={ref}
          args={[undefined, undefined, TRAIL_MARKS]}
          frustumCulled={false}
          renderOrder={2}
        >
          <boxGeometry args={[0.05, 0.004, TRAIL_SPACING + 0.04]} />
          <meshStandardMaterial
            color="#b9c4d2"
            roughness={1}
            transparent
            opacity={0.75}
            depthWrite={false}
          />
        </instancedMesh>
      ))}
    </>
  )
}
