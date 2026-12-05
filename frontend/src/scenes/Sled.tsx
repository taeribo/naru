import {
  keepNearbyActionVisible,
  nearbyActionPosition,
} from './nearbyActionPosition'
import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import {
  AdditiveBlending,
  CanvasTexture,
  CatmullRomCurve3,
  Matrix4,
  Quaternion,
  SRGBColorSpace,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from 'three'
import type { BufferGeometry, Group, InstancedMesh } from 'three'
import type { WorldPlayer } from '../services/world'
import { box, mergeAll, post, templeRoof } from './hallKit'
import { HallMeshes, TiledRoof } from './ExperienceHalls'
import type { Slots } from './ExperienceHalls'
import type { Part } from './waterGardenKit'
import { SLED_LAUNCH, SLED_SHELTER } from './sledLayout'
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

/** 가로로 긴 캔버스 글씨 텍스처(노렌·입간판 공용). */
function textTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (ctx) draw(ctx)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

/** 검은 바탕에 금테 가로 현판: 「そり」(썰매). 운세 수여소 「御神籤」 현판과 같은 꼴이다. */
let plaqueTexture: CanvasTexture | null = null
function getPlaqueTexture() {
  plaqueTexture ??= textTexture(512, 192, (ctx) => {
    ctx.fillStyle = '#18161a'
    ctx.fillRect(0, 0, 512, 192)
    ctx.strokeStyle = '#c9a463'
    ctx.lineWidth = 10
    ctx.strokeRect(10, 10, 492, 172)
    ctx.fillStyle = '#f2d9a0'
    ctx.font =
      '700 112px "Yu Mincho", "Hiragino Mincho ProN", "Noto Serif JP", serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('そり', 256, 100)
  })
  return plaqueTexture
}

/** 초롱 아래 눈 위에 번지는 따뜻한 빛. */
let glowTexture: CanvasTexture | null = null
function getGlowTexture() {
  glowTexture ??= textTexture(128, 128, (ctx) => {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    gradient.addColorStop(0, 'rgba(255, 196, 120, 0.8)')
    gradient.addColorStop(0.4, 'rgba(255, 170, 90, 0.28)')
    gradient.addColorStop(1, 'rgba(255, 150, 70, 0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 128, 128)
  })
  return glowTexture
}

/** 쉼터 앞 밟혀 다져진 눈(가운데가 살짝 회푸르고 가장자리는 눈밭에 스민다). */
let trampleTexture: CanvasTexture | null = null
function getTrampleTexture() {
  trampleTexture ??= textTexture(128, 128, (ctx) => {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    gradient.addColorStop(0, 'rgba(150, 168, 190, 0.32)')
    gradient.addColorStop(0.6, 'rgba(160, 176, 198, 0.18)')
    gradient.addColorStop(1, 'rgba(170, 184, 204, 0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 128, 128)
  })
  return trampleTexture
}

/**
 * 썰매 오두막 크기(안쪽 좌표 m, 앞이 +z = 눈밭 쪽). 광장의 다른 체험 건물과 같은 말씨로 짓는다:
 * 돌 굽돌 위 짙은 나무 기둥과 보, 아래 판벽에 위 회벽, 옆창 창살, 앞 개구부 위 붉은·흰 휘장과 금테 현판,
 * 처마 밑 서까래 끝, 눈 얹힌 기와지붕과 처마 초롱.
 * 뒤(광장 쪽)는 허리 판벽 위를 창살로만 막는다: 광장에서 걸어와 썰매를 타면 카메라가 오두막 뒤에 오므로
 * 캐릭터가 창살 사이로 보이게 한다.
 */
const HUT = { halfW: 4.3, front: 1.4, back: -1.4, wall: 3.3, sill: 0.16 }
/** 지붕이 벽 밖으로 내미는 길이(좌우). */
const EAVE_OUT = 0.85
/** 뒤 창살·옆창 높이(허리 판벽 위부터 창 위 띠벽 아래까지)와 지붕 높이. 처마 높이에 맞춰 함께 올라간다. */
const LATTICE = { bottom: 1.08, top: HUT.wall - 0.55 }
const ROOF_RISE = 1.7
/** 옆창(오른쪽 옆벽) 위아래와 가운데, 처마 초롱 높이. */
const WINDOW = {
  bottom: 1.3,
  top: HUT.wall - 0.75,
  mid: (1.3 + HUT.wall - 0.75) / 2,
}
const LANTERN_Y = HUT.wall - 0.6
const HUT_Z = (HUT.front + HUT.back) / 2
/** 뒤벽 썰매 걸이: 썰매를 앞머리가 위로 오게 기대 세우는 가로대 높이와 자리. */
const RACK = { y: 0.95, z: HUT.back + 0.14, sleds: 9, x: -0.5, length: 6.6 }

function hutParts(): Partial<Record<Slots, Part[]>> {
  const { halfW, front, back, wall, sill } = HUT
  // 앞뒤 기둥: 가운데 칸이 조금 넓은 세 칸
  const columnsX = [-halfW, -halfW * 0.34, halfW * 0.34, halfW]
  const stone: Part[] = [
    // 뒤·옆 벽 밑 굽돌과 기둥 주춧돌
    box([halfW * 2 + 0.3, sill, 0.34], [0, sill / 2, back]),
    ...[-1, 1].map((side) =>
      box([0.34, sill, front - back], [side * halfW, sill / 2, HUT_Z]),
    ),
    ...columnsX.map((x) => box([0.36, sill, 0.36], [x, sill / 2, front])),
  ]
  const timber: Part[] = [
    ...columnsX.flatMap((x) =>
      [front, back].map((z) => post(x, z, sill, wall - sill + 0.08, 0.13)),
    ),
    // 머리 보(앞·뒤)와 옆 보
    box([halfW * 2 + 0.5, 0.22, 0.24], [0, wall, front]),
    box([halfW * 2 + 0.5, 0.22, 0.24], [0, wall, back]),
    box([0.24, 0.22, front - back], [-halfW, wall, HUT_Z]),
    box([0.24, 0.22, front - back], [halfW, wall, HUT_Z]),
    // 뒤 창살: 허리 판벽 위로 가는 세로 살과 위아래 틀
    box([halfW * 2, 0.07, 0.08], [0, LATTICE.bottom, back]),
    box([halfW * 2, 0.07, 0.08], [0, LATTICE.top, back]),
    ...Array.from(
      { length: Math.floor((halfW * 2 - 0.6) / 0.27) + 1 },
      (_, index) =>
        box(
          [0.045, LATTICE.top - LATTICE.bottom, 0.045],
          [
            -halfW + 0.3 + index * 0.27,
            (LATTICE.top + LATTICE.bottom) / 2,
            back,
          ],
        ),
    ),
    // 옆벽 창살 창(오른쪽만)
    box([0.06, 0.06, 1.5], [halfW - 0.02, WINDOW.bottom, HUT_Z]),
    box([0.06, 0.06, 1.5], [halfW - 0.02, WINDOW.top, HUT_Z]),
    ...[-0.55, -0.2, 0.15, 0.5].map((dz) =>
      box(
        [0.05, WINDOW.top - WINDOW.bottom, 0.05],
        [halfW - 0.02, WINDOW.mid, HUT_Z + dz],
      ),
    ),
    // 썰매 걸이 가로대와 받침 기둥
    box([RACK.length, 0.08, 0.08], [RACK.x, RACK.y, RACK.z]),
    ...[-1, 0, 1]
      .map((side) => RACK.x + side * (RACK.length / 2 - 0.1))
      .map((x) => box([0.08, RACK.y, 0.08], [x, RACK.y / 2, RACK.z])),
    // 꼬챙이 통(앞 오른쪽 기둥 곁)
    box([0.38, 0.52, 0.38], [halfW - 0.55, sill + 0.26, front - 0.45]),
    // 처마 밑 서까래 끝
    ...Array.from(
      { length: Math.floor(((halfW + EAVE_OUT) * 2 - 0.2) / 0.52) + 1 },
      (_, index) =>
        box(
          [0.08, 0.08, 0.7],
          [-(halfW + EAVE_OUT) + 0.1 + index * 0.52, wall + 0.04, front + 0.5],
        ),
    ),
  ]
  const boards: Part[] = [
    // 뒤 허리 판벽
    box(
      [halfW * 2, 1.0 - sill, 0.06],
      [0, sill + (1.0 - sill) / 2, back + 0.02],
    ),
    // 옆벽 아래 판벽
    ...[-1, 1].map((side) =>
      box(
        [0.06, 0.9, front - back],
        [side * (halfW - 0.04), sill + 0.45, HUT_Z],
      ),
    ),
  ]
  const plaster: Part[] = [
    // 옆벽 위 회벽(오른쪽은 창 위아래 띠만)
    box(
      [0.1, wall - 1.18, front - back],
      [-(halfW - 0.05), 1.06 + (wall - 1.18) / 2, HUT_Z],
    ),
    box(
      [0.1, WINDOW.bottom - 1.06, front - back],
      [halfW - 0.05, (WINDOW.bottom + 1.06) / 2, HUT_Z],
    ),
    box(
      [0.1, wall - WINDOW.top - 0.12, front - back],
      [halfW - 0.05, (wall - 0.12 + WINDOW.top) / 2, HUT_Z],
    ),
    // 뒤 창살 위 띠벽
    box(
      [halfW * 2, wall - LATTICE.top - 0.14, 0.1],
      [0, (LATTICE.top + 0.04 + wall - 0.1) / 2, back],
    ),
    // 앞 개구부 위 띠벽
    box([halfW * 2, 0.32, 0.1], [0, wall - 0.27, front]),
  ]
  const ink: Part[] = [
    // 앞 처마 초롱 걸이
    ...[-1, 1].flatMap((side) => [
      box(
        [0.28, 0.05, 0.28],
        [side * (halfW + 0.3), LANTERN_Y + 0.31, front + 0.42],
      ),
      box(
        [0.28, 0.05, 0.28],
        [side * (halfW + 0.3), LANTERN_Y - 0.32, front + 0.42],
      ),
    ]),
  ]
  const glow: Part[] = [
    ...[-1, 1].map(
      (side): Part => ({
        geometry: new SphereGeometry(0.24, 14, 10),
        position: [side * (halfW + 0.3), LANTERN_Y, front + 0.42],
        scale: [1, 1.3, 1],
      }),
    ),
    // 안쪽 처마 밑 초롱 하나와 옆창 너머 불빛
    {
      geometry: new SphereGeometry(0.18, 12, 9),
      position: [0, wall - 0.4, HUT_Z],
      scale: [1, 1.3, 1],
    },
    box(
      [0.03, WINDOW.top - WINDOW.bottom - 0.04, 1.4],
      [halfW - 0.1, WINDOW.mid, HUT_Z],
    ),
  ]
  // 개구부 위 붉은·흰 휘장(세로 줄무늬)
  const red: Part[] = []
  const white: Part[] = []
  const stripes = Math.round(halfW * 2.4)
  for (let index = 0; index < stripes; index += 1) {
    const width = (halfW * 2) / stripes
    ;(index % 2 === 0 ? red : white).push(
      box(
        [width, 0.3, 0.02],
        [-halfW + width * (index + 0.5), wall - 0.6, front + 0.07],
      ),
    )
  }
  return { stone, timber, boards, plaster, ink, glow, red, white }
}

/** 뒤벽 걸이에 나란히 기대 세운 썰매 아홉: 앞머리가 위, 쇠날이 앞(눈밭 쪽)을 본다. */
const RACKED: {
  position: [number, number, number]
  rotation: [number, number, number]
}[] = Array.from({ length: RACK.sleds }, (_, index) => ({
  position: [
    RACK.x + (index - (RACK.sleds - 1) / 2) * 0.68,
    0.52,
    RACK.z + 0.32,
  ],
  rotation: [-1.12, Math.PI, ((index % 3) - 1) * 0.05],
}))

/** 오두막 앞 눈밭으로 뻗어 나간 썰매 자국(안쪽 좌표, 고정 장식). [시작 x, 휘는 정도, 길이] */
const OLD_TRACKS: [number, number, number][] = [
  [-0.6, -0.35, 7.5],
  [0.4, 0.15, 9.5],
  [1.3, 0.45, 6.5],
]

/**
 * 도리이 쪽 눈밭 가장자리의 썰매 오두막: 광장 체험 건물과 같은 꼴의 세 칸 오두막(판벽·회벽·창살·휘장·
 * 「そり」 현판·기와지붕·처마 초롱), 뒤벽 걸이에 기대 세운 썰매 아홉, 꼬챙이 통,
 * 앞 눈밭에 끈 달린 썰매 한 대, 눈 위 초롱 불빛, 다져진 눈과 썰매 자국.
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
  const geometry = useMemo(() => {
    const parts = hutParts()
    return Object.fromEntries(
      Object.entries(parts).map(([slot, list]) => [slot, mergeAll(list)]),
    ) as Partial<Record<Slots, BufferGeometry>>
  }, [])
  const sticks = useMemo(
    () =>
      mergeAll(
        [-0.08, 0, 0.08].map((dx, index) =>
          box(
            [0.03, 0.9, 0.03],
            [
              HUT.halfW - 0.55 + dx,
              HUT.sill + 0.75,
              HUT.front - 0.45 + (index - 1) * 0.05,
            ],
            [0, 0, dx * 1.5],
          ),
        ),
      ),
    [],
  )
  const roof = useMemo(
    () =>
      templeRoof({
        halfX: HUT.halfW + EAVE_OUT,
        halfZ: 2.15,
        ridgeHalf: HUT.halfW - 0.9,
        height: ROOF_RISE,
        lift: 0.4,
        thickness: 0.18,
      }),
    [],
  )
  const ridge = useMemo(
    () =>
      mergeAll([
        box(
          [(HUT.halfW - 0.9) * 2 + 0.3, 0.26, 0.36],
          [0, HUT.wall + ROOF_RISE + 0.08, HUT_Z],
        ),
      ]),
    [],
  )
  const tracks = useMemo(
    () =>
      OLD_TRACKS.flatMap(([x0, bend, length]) => {
        const steps = 14
        return [-0.19, 0.19].map((offset) => {
          const points: Vector3[] = []
          for (let step = 0; step <= steps; step += 1) {
            const t = step / steps
            points.push(
              new Vector3(
                x0 + offset + bend * length * t * t,
                0.032,
                2.6 + length * t,
              ),
            )
          }
          return new TubeGeometry(new CatmullRomCurve3(points), 28, 0.022, 3)
        })
      }),
    [],
  )
  const plaque = useMemo(getPlaqueTexture, [])
  const glow = useMemo(getGlowTexture, [])
  const trample = useMemo(getTrampleTexture, [])
  const near =
    !!visitor &&
    Math.hypot(visitor.x - SLED_SHELTER.x, visitor.z - SLED_SHELTER.z) < 9.5
  return (
    <group>
      <group
        position={[SLED_SHELTER.x, 0, SLED_SHELTER.z]}
        rotation-y={SLED_SHELTER.yaw}
      >
        <HallMeshes geometry={geometry} />
        <mesh geometry={sticks} castShadow>
          <meshStandardMaterial color="#a67b4a" roughness={0.9} />
        </mesh>
        <TiledRoof
          geometry={roof}
          position={[0, HUT.wall + 0.08, HUT_Z]}
          snow={0.14}
        />
        <mesh geometry={ridge} castShadow>
          <meshStandardMaterial color="#2d2e34" roughness={0.8} />
        </mesh>
        <mesh position={[0, HUT.wall - 0.24, HUT.front + 0.1]}>
          <planeGeometry args={[1.3, 0.48]} />
          <meshStandardMaterial map={plaque} roughness={0.7} />
        </mesh>
        {RACKED.map(({ position, rotation }, index) => (
          <group key={index} position={position} rotation={rotation}>
            <SledModel />
          </group>
        ))}
        {/* 앞 눈밭에 끈 달린 채 기다리는 썰매 한 대 */}
        <group position={[1.5, 0.03, 3.0]} rotation-y={Math.PI + 0.35}>
          <SledModel />
          <mesh position={[0, 0.12, -0.75]} rotation-x={Math.PI / 2}>
            <torusGeometry args={[0.22, 0.012, 4, 16, Math.PI]} />
            <meshStandardMaterial color="#cdb27a" roughness={1} />
          </mesh>
        </group>
        {/* 바닥 장식은 반투명이라 이동 충돌에 걸리지 않는다 */}
        {[-1, 1].map((side) => (
          <mesh
            key={side}
            rotation-x={-Math.PI / 2}
            position={[side * (HUT.halfW + 0.3), 0.034, HUT.front + 0.42]}
            scale={3.4}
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
        ))}
        <mesh
          rotation-x={-Math.PI / 2}
          position={[0, 0.031, HUT.front + 1.4]}
          scale={[HUT.halfW * 2 + 1.5, 4.2, 1]}
          renderOrder={1}
        >
          <planeGeometry />
          <meshBasicMaterial map={trample} transparent depthWrite={false} />
        </mesh>
        {tracks.map((trackGeometry, index) => (
          <mesh key={index} geometry={trackGeometry} renderOrder={2}>
            <meshStandardMaterial
              color="#b9c4d2"
              roughness={1}
              transparent
              opacity={0.6}
              depthWrite={false}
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
