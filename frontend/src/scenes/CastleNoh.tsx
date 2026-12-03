import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { ConeGeometry, MeshStandardMaterial, PlaneGeometry } from 'three'
import type { Group } from 'three'
import { block, merge } from './castleBlocks'
import { NOH } from './castleLayout'
import type { useCastleMaterials } from './castleWalls'
import { VisitorModel, lookFor } from './VisitorModel'
import type { VisitorLook } from './VisitorModel'

/**
 * 성 1층 북쪽 상단의 노 무대. 좌표는 성 중심 기준이고 y 0이 1층 바닥이다(CastleInterior 안에 놓인다).
 * 본무대·아토자·지우타이자·하시가카리, 기둥과 지붕, 소나무 판(가가미이타), 오색 아게마쿠, 자갈과 작은 소나무.
 * 걷지 못하는 영역은 castleLayout.ts의 NOH_BLOCKS다.
 */
const TOP = NOH.top
const STAGE_CENTER_X = (NOH.stage[0] + NOH.stage[1]) / 2
const STAGE_CENTER_Z = (NOH.stage[2] + NOH.stage[3]) / 2

type Mats = ReturnType<typeof useCastleMaterials>

const pick = ([x0, x1, z0, z1]: readonly [number, number, number, number]) =>
  [x0, z0, x1, z1] as const

function useNohParts() {
  return useMemo(() => {
    const [sx0, sx1, sz0, sz1] = NOH.stage
    const [bx0, bx1, bz0, bz1] = NOH.bridge
    const wood = [
      block(sx0, sz0, sx1, sz1, 0, TOP),
      block(...pick(NOH.atoza), 0, TOP),
      block(...pick(NOH.jiutai), 0, TOP),
      block(bx0, bz0, bx1, bz1, 0, TOP),
      // 무대 앞 계단 두 단
      block(-4, sz1, -2, sz1 + 0.4, 0, 0.6),
      block(-4, sz1 + 0.4, -2, sz1 + 0.75, 0, 0.3),
    ]
    const dark: ReturnType<typeof block>[] = []
    // 네 기둥과 지붕 아래 보
    for (const x of [sx0, sx1]) {
      for (const z of [sz0, sz1]) {
        dark.push(block(x - 0.14, z - 0.14, x + 0.14, z + 0.14, TOP, 3.55))
      }
    }
    dark.push(
      block(sx0 - 0.4, sz0 - 0.4, sx1 + 0.4, sz0 - 0.15, 4.2, 0.28),
      block(sx0 - 0.4, sz1 + 0.15, sx1 + 0.4, sz1 + 0.4, 4.2, 0.28),
      block(sx0 - 0.4, sz0 - 0.4, sx0 - 0.15, sz1 + 0.4, 4.2, 0.28),
      block(sx1 + 0.15, sz0 - 0.4, sx1 + 0.4, sz1 + 0.4, 4.2, 0.28),
    )
    // 하시가카리 난간과 기둥, 지붕
    dark.push(
      block(bx0, bz1 + 0.04, bx1, bz1 + 0.12, TOP + 0.62, 0.07),
      block(bx0, bz1 + 0.04, bx1, bz1 + 0.12, TOP + 0.22, 0.07),
    )
    for (const x of [-14.6, -12.2, -9.8, -7.4]) {
      dark.push(block(x - 0.05, bz1 + 0.04, x + 0.05, bz1 + 0.12, TOP, 0.72))
    }
    for (const x of [bx0 + 0.1, sx0 - 0.4]) {
      for (const z of [bz0 + 0.1, bz1 - 0.1]) {
        dark.push(block(x - 0.1, z - 0.1, x + 0.1, z + 0.1, TOP, 2.5))
      }
    }
    dark.push(block(bx0 - 0.2, bz0 - 0.25, sx0 - 0.4, bz1 + 0.25, 3.4, 0.14))
    // 가가미이타 틀
    dark.push(
      block(sx0, sz0 - 0.85, sx1, sz0 - 0.75, 4.12, 0.14),
      block(sx0, sz0 - 0.85, sx1, sz0 - 0.75, TOP, 0.14),
    )
    return {
      wood: merge(wood),
      dark: merge(dark),
      roofBase: new ConeGeometry(4.95, 1.4, 4),
    }
  }, [])
}

/** 아게마쿠: 초록·노랑·빨강·흰색·보라 다섯 줄 커튼. */
const CURTAIN = ['#3f7a52', '#e2b643', '#c4382b', '#f1ece0', '#5b3d86']

function SmallPine({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0.04, z]}>
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.05, 0.08, 0.5, 6]} />
        <meshStandardMaterial color="#4a3a30" roughness={1} />
      </mesh>
      {[0.6, 0.95, 1.25].map((y, index) => (
        <mesh key={y} position={[0.06 * index, y, 0]} scale={[1, 0.45, 1]}>
          <sphereGeometry args={[0.45 - index * 0.1, 10, 8]} />
          <meshStandardMaterial color="#2c4a3a" roughness={1} />
        </mesh>
      ))}
    </group>
  )
}

export function NohStage({ mats }: { mats: Mats }) {
  const parts = useNohParts()
  const material = useMemo(
    () => ({
      wood: new MeshStandardMaterial({ color: '#dcc08e', roughness: 0.55 }),
      dark: new MeshStandardMaterial({ color: '#3a2a21', roughness: 0.6 }),
      roof: new MeshStandardMaterial({ color: '#30333a', roughness: 0.55 }),
      gravel: new MeshStandardMaterial({ color: '#d6d6cf', roughness: 1 }),
      lamp: new MeshStandardMaterial({
        color: '#fff1d6',
        emissive: '#ffb25c',
        emissiveIntensity: 1.1,
        roughness: 1,
      }),
    }),
    [],
  )
  const gravel = useMemo(
    () => [new PlaneGeometry(10.5, 5.8), new PlaneGeometry(7.8, 1.4)],
    [],
  )
  const [sx0, sx1, sz0] = NOH.stage

  return (
    <group>
      <mesh geometry={parts.wood} material={material.wood} />
      <mesh geometry={parts.dark} material={material.dark} />
      {/* 본무대 지붕 */}
      <mesh
        geometry={parts.roofBase}
        material={material.roof}
        position={[STAGE_CENTER_X, 4.34 + 0.7, STAGE_CENTER_Z]}
        rotation-y={Math.PI / 4}
        scale={[1, 1, 1]}
      />
      {/* 소나무 판(가가미이타) */}
      <mesh position={[STAGE_CENTER_X, TOP + 1.6, sz0 - 0.8]}>
        <planeGeometry args={[sx1 - sx0 - 0.4, 3.1]} />
        <primitive object={mats.arts.pine} attach="material" />
      </mesh>
      {/* 아게마쿠 */}
      {CURTAIN.map((color, index) => (
        <mesh
          key={color}
          position={[
            NOH.bridge[0] + 0.05,
            TOP + 1.25,
            NOH.bridge[2] + 0.17 + index * 0.32,
          ]}
          rotation-y={Math.PI / 2}
        >
          <planeGeometry args={[0.32, 2.5]} />
          <meshStandardMaterial color={color} roughness={0.9} />
        </mesh>
      ))}
      {/* 무대 앞과 하시가카리 앞의 자갈 */}
      <mesh
        geometry={gravel[0]}
        material={material.gravel}
        position={[-11.3, 0.035, -4.1]}
        rotation-x={-Math.PI / 2}
      />
      <mesh
        geometry={gravel[1]}
        material={material.gravel}
        position={[-2.1, 0.035, -1.9]}
        rotation-x={-Math.PI / 2}
      />
      {[-8.6, -10.8, -13].map((x) => (
        <SmallPine key={x} x={x} z={-6.3} />
      ))}
      {/* 안도(종이 등) */}
      {[
        [-6.6, -1.2],
        [0.8, -1.2],
        [-13.6, 3],
        [-13.6, 8],
      ].map(([x, z]) => (
        <mesh
          key={`${x},${z}`}
          position={[x, 0.55, z]}
          material={material.lamp}
        >
          <boxGeometry args={[0.36, 1, 0.36]} />
        </mesh>
      ))}
    </group>
  )
}

/* ---------------------------- 공연자와 관객 ---------------------------- */

const hakama = (
  haori: string,
  skirt: string,
  makeup?: VisitorLook['makeup'],
): VisitorLook => ({
  outfit: 'hakama',
  haori,
  hakama: skirt,
  stripe: skirt,
  hair: '#15131a',
  makeup,
})

const LOOKS = {
  // 시테: 한냐 가면의 주역. 붉은 가죽 겉옷에 금빛 하카마.
  shite: hakama('#b4372a', '#d9a548', 'hannya'),
  waki: hakama('#4b3a2c', '#2b2118', 'noh'),
  koken: hakama('#15151a', '#15151a'),
  hayashi: hakama('#26263c', '#15151a'),
  chorus: hakama('#4a4f5c', '#2b2e36'),
}

/** 츠레: 시테를 따라 나오는 여인 역(고오모테 가면). 흰 비단에 분홍 문양. */
const TSURE_LOOK: VisitorLook = {
  outfit: 'kimono',
  robe: '#f1e9de',
  pattern: '#e7a2b4',
  obi: '#c08a2a',
  cord: '#c93a5a',
  hair: '#15131a',
  flower: '#e64d68',
  makeup: 'noh',
}

/** 가부키 구마도리 화장을 한 인물(관객으로 서 있다). */
const KABUKI_LOOK: VisitorLook = {
  ...hakama('#d0652a', '#15110f', 'kabuki'),
  hair: '#0e0c0f',
}
const BLUE_KABUKI_LOOK: VisitorLook = {
  ...hakama('#2d5aa0', '#15110f', 'kabuki-blue'),
  hair: '#0e0c0f',
}
/** 게이샤 두 명. */
const GEISHA_LOOKS: VisitorLook[] = [
  {
    outfit: 'kimono',
    robe: '#e8b7c0',
    pattern: '#fff3f5',
    obi: '#7a1f3a',
    cord: '#f1d38a',
    hair: '#15131a',
    flower: '#d6304c',
    makeup: 'geisha',
  },
  {
    outfit: 'kimono',
    robe: '#cfe0d8',
    pattern: '#ffffff',
    obi: '#c08a2a',
    cord: '#c93a5a',
    hair: '#15131a',
    flower: '#f4a9ae',
    makeup: 'geisha',
  },
]

/** 앉은 자리(성 중심 기준 x, z)와 바라보는 방향. 북쪽이 -z, yaw π는 남쪽(관객)을 본다. */
const SOUTH = Math.PI
const WEST = Math.PI / 2
const EAST = -Math.PI / 2

type Instrument = 'fue' | 'kotsuzumi' | 'otsuzumi' | 'taiko' | 'fan'

const SEATED: {
  key: string
  look: VisitorLook
  x: number
  z: number
  yaw: number
  y?: number
  instrument?: Instrument
}[] = [
  {
    key: 'fue',
    look: LOOKS.hayashi,
    x: -5,
    z: -9.55,
    yaw: SOUTH,
    y: TOP,
    instrument: 'fue',
  },
  {
    key: 'kotsuzumi',
    look: LOOKS.hayashi,
    x: -3.7,
    z: -9.55,
    yaw: SOUTH,
    y: TOP,
    instrument: 'kotsuzumi',
  },
  {
    key: 'otsuzumi',
    look: LOOKS.hayashi,
    x: -2.3,
    z: -9.55,
    yaw: SOUTH,
    y: TOP,
    instrument: 'otsuzumi',
  },
  {
    key: 'taiko',
    look: LOOKS.hayashi,
    x: -0.9,
    z: -9.5,
    yaw: SOUTH,
    y: TOP,
    instrument: 'taiko',
  },
  {
    key: 'koken',
    look: LOOKS.koken,
    x: -5.3,
    z: -8.2,
    yaw: SOUTH,
    y: TOP,
    instrument: 'fan',
  },
  {
    key: 'waki',
    look: LOOKS.waki,
    x: -0.9,
    z: -4.2,
    yaw: 2.3,
    y: TOP,
    instrument: 'fan',
  },
  ...[-8.6, -7.4, -6.2, -5].map((z, index) => ({
    key: `chorus-${index}`,
    look: LOOKS.chorus,
    x: 0.8,
    z,
    yaw: WEST,
    y: TOP,
    instrument: 'fan' as const,
  })),
]

/** 다다미 위 관객 좌석. 모두 가부키 구마도리 분장을 하고 있다. */
const AUDIENCE: [number, number, number][] = [
  [-10.5, 1.5, 0],
  [-8.2, 2.4, 0.5],
  [-5.8, 1.4, SOUTH],
  [-3.2, 2.6, 0],
  [-0.6, 1.6, -0.6],
  [2, 2.4, SOUTH + 0.4],
  [-9.5, 5.6, 0],
  [-6.5, 4.8, SOUTH],
  [-2.5, 5.2, 0.3],
  [1, 5, WEST],
]

/* 악기: 앉은 악사의 앞(바라보는 방향이 -z)에 놓이고, 두 팔을 들어 잡는다. */

const LACQUER = new MeshStandardMaterial({ color: '#2a1a12', roughness: 0.45 })
const SKIN = new MeshStandardMaterial({ color: '#efe6cf', roughness: 0.9 })
const CORD = new MeshStandardMaterial({ color: '#b4372a', roughness: 0.8 })
const BAMBOO = new MeshStandardMaterial({ color: '#9a7440', roughness: 0.7 })
const GOLD = new MeshStandardMaterial({
  color: '#c9a24a',
  roughness: 0.4,
  metalness: 0.5,
})
const FAN = new MeshStandardMaterial({ color: '#e6d8b0', roughness: 0.9 })

/** 장구(츠즈미): 허리가 잘록한 두 개의 통과 양쪽 가죽, 붉은 조임 끈. */
function Tsuzumi({ length, radius }: { length: number; radius: number }) {
  return (
    <group>
      {[1, -1].map((side) => (
        <group key={side}>
          <mesh material={LACQUER} position-y={side * length * 0.25}>
            <cylinderGeometry
              args={[
                side > 0 ? radius : radius * 0.32,
                side > 0 ? radius * 0.32 : radius,
                length / 2,
                14,
              ]}
            />
          </mesh>
          <mesh material={SKIN} position-y={side * length * 0.5}>
            <cylinderGeometry
              args={[radius * 1.15, radius * 1.15, 0.015, 16]}
            />
          </mesh>
        </group>
      ))}
      {[-0.3, -0.12, 0.12, 0.3].map((t) => (
        <mesh key={t} material={CORD} position-y={t * length * 0.9}>
          <torusGeometry
            args={[radius * (0.34 + Math.abs(t) * 1.4), 0.012, 6, 14]}
          />
        </mesh>
      ))}
    </group>
  )
}

function InstrumentProp({ kind }: { kind: Instrument }) {
  if (kind === 'fue')
    return (
      // 노칸(가로 피리): 입 앞에서 가로로 든다.
      <group position={[0, 1.0, -0.74]}>
        <mesh material={BAMBOO} rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[0.04, 0.04, 1.0, 8]} />
        </mesh>
        {[-0.3, -0.15, 0, 0.15, 0.3].map((x) => (
          <mesh
            key={x}
            material={LACQUER}
            position-x={x}
            rotation-z={Math.PI / 2}
          >
            <cylinderGeometry args={[0.044, 0.044, 0.045, 8]} />
          </mesh>
        ))}
      </group>
    )
  if (kind === 'kotsuzumi')
    return (
      <group position={[0.3, 0.64, -0.78]} rotation={[0.25, 0, 0.35]}>
        <Tsuzumi length={0.5} radius={0.15} />
      </group>
    )
  if (kind === 'otsuzumi')
    return (
      <group position={[0.3, 0.55, -0.8]} rotation={[0.3, 0, 0.5]}>
        <Tsuzumi length={0.58} radius={0.18} />
      </group>
    )
  if (kind === 'taiko')
    return (
      <group position={[0, 0, -0.74]}>
        {/* 낮은 받침 위에 올린 평평한 북 */}
        {[-0.22, 0.22].map((x) => (
          <mesh key={x} material={LACQUER} position={[x, 0.12, 0]}>
            <boxGeometry args={[0.06, 0.24, 0.5]} />
          </mesh>
        ))}
        <mesh material={LACQUER} position-y={0.3}>
          <cylinderGeometry args={[0.42, 0.42, 0.26, 20]} />
        </mesh>
        <mesh material={SKIN} position-y={0.415}>
          <cylinderGeometry args={[0.41, 0.41, 0.015, 20]} />
        </mesh>
        <mesh material={GOLD} position-y={0.405} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.415, 0.022, 6, 24]} />
        </mesh>
        {[-0.18, 0.18].map((x) => (
          <mesh
            key={x}
            material={BAMBOO}
            position={[x, 0.55, 0.04]}
            rotation={[1.0, 0, x > 0 ? -0.25 : 0.25]}
          >
            <cylinderGeometry args={[0.018, 0.018, 0.5, 6]} />
          </mesh>
        ))}
      </group>
    )
  return (
    // 접은 부채(쥬가): 무릎 앞에 놓는다.
    <mesh
      material={FAN}
      position={[0.25, 0.34, -0.62]}
      rotation={[0.2, 0.5, 1.4]}
    >
      <boxGeometry args={[0.04, 0.36, 0.1]} />
    </mesh>
  )
}

/** 악기별로 두 팔을 드는 각도와 오른팔이 두드리는 폭. */
const PLAY: Record<Instrument, { angle: number; tap: number }> = {
  fue: { angle: 1.95, tap: 0 },
  kotsuzumi: { angle: 1.5, tap: 0.28 },
  otsuzumi: { angle: 1.35, tap: 0.3 },
  taiko: { angle: 1.0, tap: 0.35 },
  fan: { angle: 0.45, tap: 0 },
}

function Seated({
  look,
  x,
  y = 0,
  z,
  yaw,
  instrument,
}: {
  look: VisitorLook
  x: number
  y?: number
  z: number
  yaw: number
  instrument?: Instrument
}) {
  const play = instrument && instrument !== 'fan' ? PLAY[instrument] : undefined
  return (
    <group
      position={[x, y, z]}
      rotation-y={yaw}
      userData={{ keepOpaque: true }}
    >
      <VisitorModel
        look={look}
        pose={play ? 'play' : 'sit'}
        playAngle={play?.angle}
        tap={play?.tap}
      />
      {instrument && <InstrumentProp kind={instrument} />}
    </group>
  )
}

function Standing({
  look,
  x,
  z,
  yaw,
}: {
  look: VisitorLook
  x: number
  z: number
  yaw: number
}) {
  return (
    <group
      position={[x, 0.02, z]}
      rotation-y={yaw}
      userData={{ keepOpaque: true }}
    >
      <VisitorModel look={look} />
    </group>
  )
}

/**
 * 시테(주역)와 츠레는 아게마쿠에서 나와 하시가카리를 천천히 걸어 본무대로 들어오고,
 * 무대 위에서 서로 반대 방향으로 한 바퀴씩 천천히 돌며 춤춘 뒤 돌아간다. 한 바퀴는 CYCLE초이고 커튼 뒤에서 쉬는 동안은 숨는다.
 */
const CYCLE = 64
const WALK_IN = 22
const STAY = 14
const WALK_OUT = 22

const BRIDGE_Z = (NOH.bridge[2] + NOH.bridge[3]) / 2
const CURTAIN_X = NOH.bridge[0] + 0.9
const STAGE_EDGE_X = NOH.stage[0] + 0.5

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t))
  return c * c * (3 - 2 * c)
}

interface ActorPlan {
  look: VisitorLook
  /** 시작을 미루는 시간(초). 츠레는 시테를 뒤따른다. */
  delay: number
  /** 춤 원의 중심과 돌아가는 방향(+1/−1). */
  center: [number, number]
  direction: 1 | -1
}

const DANCE_RADIUS = 0.75
const ACTORS: ActorPlan[] = [
  { look: LOOKS.shite, delay: 0, center: [-3.9, -6.3], direction: 1 },
  { look: TSURE_LOOK, delay: 5, center: [-2.0, -6.0], direction: -1 },
]

function Actor({ look, delay, center, direction }: ActorPlan) {
  const group = useRef<Group>(null)
  const motion = useRef(0)
  const clock = useRef(0)
  const yaw = useRef(EAST)
  // 춤은 원의 서쪽 끝에서 시작하므로 무대로 들어서는 자리도 그곳이다.
  const spot: [number, number] = [center[0] - DANCE_RADIUS, center[1]]

  useFrame((_state, delta) => {
    const body = group.current
    if (!body) return
    clock.current += Math.min(delta, 0.1)
    const time = (((clock.current - delay) % CYCLE) + CYCLE) % CYCLE
    let x = CURTAIN_X
    let z = BRIDGE_Z
    let walking = 0
    let turn = EAST
    if (time < WALK_IN) {
      const t = time / WALK_IN
      const onBridge = smooth(Math.min(1, t / 0.8))
      x = CURTAIN_X + (STAGE_EDGE_X - CURTAIN_X) * onBridge
      const inside = smooth((t - 0.8) / 0.2)
      x += (spot[0] - STAGE_EDGE_X) * inside
      z = BRIDGE_Z + (spot[1] - BRIDGE_Z) * inside
      walking = 1
      turn = EAST
    } else if (time < WALK_IN + STAY) {
      // 한 바퀴를 천천히 돌며 걷는다.
      const s = (time - WALK_IN) / STAY
      const angle = Math.PI + direction * s * Math.PI * 2
      x = center[0] + Math.cos(angle) * DANCE_RADIUS
      z = center[1] + Math.sin(angle) * DANCE_RADIUS
      const dx = -Math.sin(angle) * direction
      const dz = Math.cos(angle) * direction
      walking = 0.8
      turn = Math.atan2(-dx, -dz)
    } else if (time < WALK_IN + STAY + WALK_OUT) {
      const t = (time - WALK_IN - STAY) / WALK_OUT
      const inside = 1 - smooth(Math.min(1, t / 0.2))
      const onBridge = 1 - smooth((t - 0.2) / 0.8)
      x = CURTAIN_X + (STAGE_EDGE_X - CURTAIN_X) * onBridge
      x += (spot[0] - STAGE_EDGE_X) * inside
      z = BRIDGE_Z + (spot[1] - BRIDGE_Z) * inside
      walking = 1
      turn = WEST
    }
    body.visible = time < WALK_IN + STAY + WALK_OUT - 0.5
    motion.current = walking * 0.35
    const diff = Math.atan2(
      Math.sin(turn - yaw.current),
      Math.cos(turn - yaw.current),
    )
    yaw.current += diff * (1 - Math.exp(-3 * delta))
    body.position.set(x, TOP, z)
    body.rotation.y = yaw.current
  })

  return (
    <group ref={group} userData={{ keepOpaque: true }}>
      <VisitorModel look={look} motion={motion} />
    </group>
  )
}

export function NohPerformers() {
  const audience = useMemo(
    () =>
      AUDIENCE.map(
        (_, index): VisitorLook => ({
          ...lookFor(`noh-audience-${index}`),
          makeup: index % 3 === 1 ? 'kabuki-blue' : 'kabuki',
        }),
      ),
    [],
  )
  return (
    <group name="noh-performers">
      {ACTORS.map((actor) => (
        <Actor key={actor.delay} {...actor} />
      ))}
      {SEATED.map(({ key, ...seat }) => (
        <Seated key={key} {...seat} />
      ))}
      {AUDIENCE.map(([x, z, yaw], index) => (
        <Seated
          key={index}
          look={audience[index]}
          x={x}
          y={0.04}
          z={z}
          yaw={yaw}
        />
      ))}
      {/* 게이샤 두 명이 통로에서 마주 보고 담소하고, 가부키 화장 인물이 한쪽에서 공연을 본다. */}
      <Standing look={GEISHA_LOOKS[0]} x={-9.6} z={7.6} yaw={EAST + 0.3} />
      <Standing look={GEISHA_LOOKS[1]} x={-8.1} z={7.6} yaw={WEST - 0.3} />
      <Standing look={KABUKI_LOOK} x={6.2} z={4.4} yaw={0.45} />
      <Standing look={BLUE_KABUKI_LOOK} x={-4.6} z={8.4} yaw={SOUTH - 0.25} />
      <Standing look={KABUKI_LOOK} x={-2.2} z={8.8} yaw={SOUTH + 0.3} />
    </group>
  )
}
