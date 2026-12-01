import { useMemo } from 'react'
import {
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  LatheGeometry,
  Vector2,
  Euler,
  Matrix4,
  Quaternion,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three'
import type { BufferGeometry } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { ContactShade } from './ContactShade'
import { SnowCap } from './SnowCap'
import { SteamPlume } from './SteamPlume'
import { box, gableEnd, mergeAll, post, templeRoof } from './hallKit'
import { FORTUNE_HALL, PAVILION, PODIUM_TOP } from './hallLayout'
import type { Part } from './waterGardenKit'
import { roofSnow, snowProgramKey } from './snow'
import { useSurface } from './surfaces'
import { getEmaTexture } from './textures'

/**
 * 체험 건물 네 채의 뼈대: 운세 수여소, 에마당, 종루, 온천 달걀 찻집.
 * 각 구역(Zones.tsx, OnsenTamago.tsx)의 안쪽 좌표로 만들고, 범종·당목·소원패 걸이·
 * 운세통·달걀 우물처럼 움직이거나 체험에 쓰이는 부품은 기존 자리 그대로 둔다.
 */

type Slots =
  | 'stone'
  | 'boards'
  | 'drawer'
  | 'timber'
  | 'vermilion'
  | 'plaster'
  | 'ink'
  | 'glow'
  | 'gold'
  | 'red'
  | 'white'
  | 'navy'

type Build = Partial<Record<Slots, Part[]>>

const lantern = (x: number, y: number, z: number, size = 0.26): Part => ({
  geometry: new SphereGeometry(size, 14, 10),
  position: [x, y, z],
  scale: [1, 1.3, 1],
})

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
  texture.anisotropy = 4
  return texture
}

const JP_SERIF =
  '"Yu Mincho", "Hiragino Mincho ProN", "Noto Serif JP", "MS Mincho", serif'

let plaqueTexture: CanvasTexture | null = null
/** 검은 바탕에 금테, 세로로 쓴 현판 글씨 대신 가로 현판. */
function getPlaqueTexture() {
  return (plaqueTexture ??= textTexture(512, 192, (ctx) => {
    ctx.fillStyle = '#18161a'
    ctx.fillRect(0, 0, 512, 192)
    ctx.strokeStyle = '#c9a463'
    ctx.lineWidth = 10
    ctx.strokeRect(10, 10, 492, 172)
    ctx.fillStyle = '#f2d9a0'
    ctx.font = `700 112px ${JP_SERIF}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('御神籤', 256, 102)
  }))
}

let norenTexture: CanvasTexture | null = null
/** 남색 노렌 한 폭: 아래가 갈라진 천에 흰 '♨'. */
function getNorenTexture() {
  return (norenTexture ??= textTexture(256, 256, (ctx) => {
    ctx.fillStyle = '#26324d'
    ctx.fillRect(0, 0, 256, 256)
    ctx.fillStyle = '#1d2740'
    ctx.fillRect(0, 0, 256, 18)
    ctx.fillStyle = '#f3efe6'
    ctx.font = `700 120px ${JP_SERIF}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('♨', 128, 128)
  }))
}

function useBuild(build: () => Build) {
  return useMemo(() => {
    const parts = build()
    return Object.fromEntries(
      Object.entries(parts).map(([slot, list]) => [slot, mergeAll(list)]),
    ) as Partial<Record<Slots, BufferGeometry>>
  }, [build])
}

/** 재질 슬롯마다 합친 지오메트리를 한 번씩 그린다. */
function HallMeshes({
  geometry,
}: {
  geometry: Partial<Record<Slots, BufferGeometry>>
}) {
  const wood = useSurface('wood')
  const stone = useSurface('stone')
  return (
    <>
      {geometry.stone && (
        <mesh geometry={geometry.stone} castShadow receiveShadow>
          <meshStandardMaterial {...stone} color="#c9c1b7" roughness={0.95} />
        </mesh>
      )}
      {geometry.boards && (
        <mesh geometry={geometry.boards} receiveShadow>
          <meshStandardMaterial {...wood} color="#c79a70" roughness={0.95} />
        </mesh>
      )}
      {geometry.drawer && (
        <mesh geometry={geometry.drawer}>
          <meshStandardMaterial
            normalMap={wood.normalMap}
            roughnessMap={wood.roughnessMap}
            color="#7a4b2e"
            roughness={0.8}
          />
        </mesh>
      )}
      {geometry.timber && (
        <mesh geometry={geometry.timber} castShadow receiveShadow>
          <meshStandardMaterial
            normalMap={wood.normalMap}
            roughnessMap={wood.roughnessMap}
            color="#4b2d20"
            roughness={0.9}
          />
        </mesh>
      )}
      {geometry.vermilion && (
        <mesh geometry={geometry.vermilion} castShadow receiveShadow>
          <meshStandardMaterial
            normalMap={wood.normalMap}
            roughnessMap={wood.roughnessMap}
            color="#b5402f"
            roughness={0.75}
          />
        </mesh>
      )}
      {geometry.plaster && (
        <mesh geometry={geometry.plaster} receiveShadow>
          <meshStandardMaterial color="#ebe2d2" roughness={1} />
        </mesh>
      )}
      {geometry.ink && (
        <mesh geometry={geometry.ink} castShadow>
          <meshStandardMaterial color="#2d2e34" roughness={0.8} />
        </mesh>
      )}
      {geometry.glow && (
        <mesh geometry={geometry.glow}>
          <meshStandardMaterial
            color="#ffdcaa"
            emissive="#ff9c48"
            emissiveIntensity={1.5}
            roughness={1}
          />
        </mesh>
      )}
      {geometry.gold && (
        <mesh geometry={geometry.gold}>
          <meshStandardMaterial
            color="#c9a24a"
            metalness={0.4}
            roughness={0.45}
          />
        </mesh>
      )}
      {geometry.red && (
        <mesh geometry={geometry.red}>
          <meshStandardMaterial
            color="#b3262a"
            roughness={1}
            side={DoubleSide}
          />
        </mesh>
      )}
      {geometry.white && (
        <mesh geometry={geometry.white}>
          <meshStandardMaterial
            color="#f3efe6"
            roughness={1}
            side={DoubleSide}
          />
        </mesh>
      )}
    </>
  )
}

/** 눈이 얹힌 기와지붕. y는 처마 높이. */
function TiledRoof({
  geometry,
  position,
  snow = 0.16,
}: {
  geometry: BufferGeometry
  position: [number, number, number]
  snow?: number
}) {
  const tiles = useSurface('roof')
  return (
    <mesh geometry={geometry} position={position} castShadow receiveShadow>
      <meshStandardMaterial
        {...tiles}
        color="#7f848e"
        roughness={0.8}
        side={DoubleSide}
        onBeforeCompile={roofSnow}
        customProgramCacheKey={snowProgramKey}
      />
      <SnowCap source={geometry} thickness={snow} />
    </mesh>
  )
}

/* ───────────────────────── ① 운세 수여소 ───────────────────────── */

const FORTUNE = FORTUNE_HALL
const FORTUNE_ROOF_Y = FORTUNE.floor + FORTUNE.wall

/**
 * 운세 수여소: 앞이 트인 세 칸 건물. 마루로 올라서면 안쪽 운세통(Zones.tsx)과
 * 뒷벽 가득한 운세 서랍장이 보인다. 위쪽에는 붉은·흰 휘장과 「御神籤」 현판.
 */
function fortuneParts(): Build {
  const { z, halfW, halfD, floor, wall } = FORTUNE
  const front = z + halfD
  const back = z - halfD
  const columnsX = [-halfW, -1.5, 1.5, halfW]
  const stone: Part[] = [
    box([halfW * 2 + 1, floor, halfD * 2 + 0.8], [0, floor / 2, z]),
    box([3.8, 0.15, 0.7], [0, 0.075, front + 0.75]),
  ]
  // 마루 널: 기단 위에 얇게 깐다.
  const boards: Part[] = [
    box([halfW * 2 - 0.1, 0.04, halfD * 2 - 0.1], [0, floor + 0.02, z]),
  ]
  const timber: Part[] = [
    ...columnsX.flatMap((x) =>
      [front, back].map((cz) => post(x, cz, floor, wall + 0.1, 0.17)),
    ),
    // 머리 보(앞·뒤)와 옆 보
    box([halfW * 2 + 0.6, 0.24, 0.26], [0, floor + wall, front]),
    box([halfW * 2 + 0.6, 0.24, 0.26], [0, floor + wall, back]),
    box([0.26, 0.24, halfD * 2], [-halfW, floor + wall, z]),
    box([0.26, 0.24, halfD * 2], [halfW, floor + wall, z]),
    // 옆벽 창살 틀
    ...[-1, 1].flatMap((side) => [
      ...[-0.9, -0.3, 0.3, 0.9].map((dz) =>
        box([0.05, 1.1, 0.05], [side * (halfW - 0.02), floor + 1.75, z + dz]),
      ),
      box([0.06, 0.06, 2.1], [side * (halfW - 0.02), floor + 1.2, z]),
      box([0.06, 0.06, 2.1], [side * (halfW - 0.02), floor + 2.3, z]),
    ]),
    // 운세 서랍장 몸체
    box([5.8, 2.35, 0.5], [0, floor + 1.175, back + 0.33]),
    // 처마 밑 서까래 끝
    ...Array.from({ length: 21 }, (_, index) =>
      box(
        [0.09, 0.09, 0.9],
        [-5.2 + index * 0.52, FORTUNE_ROOF_Y - 0.08, front + 0.75],
      ),
    ),
  ]
  // 서랍 앞판 10×6과 손잡이
  const drawer: Part[] = []
  const gold: Part[] = []
  for (let row = 0; row < 6; row += 1) {
    for (let column = 0; column < 10; column += 1) {
      const x = -2.52 + column * 0.56
      const y = floor + 0.32 + row * 0.36
      drawer.push(box([0.5, 0.3, 0.03], [x, y, back + 0.6]))
      gold.push(box([0.08, 0.03, 0.03], [x, y - 0.02, back + 0.625]))
    }
  }
  const plaster: Part[] = [
    box([halfW * 2, wall, 0.12], [0, floor + wall / 2, back + 0.05]),
    // 옆벽: 아래 판벽 높이까지와 창 위 띠
    ...[-1, 1].flatMap((side) => [
      box([0.12, 1.2, halfD * 2], [side * (halfW - 0.05), floor + 0.6, z]),
      box(
        [0.12, 0.6, halfD * 2],
        [side * (halfW - 0.05), floor + wall - 0.3, z],
      ),
    ]),
    // 앞 개구부 위 띠벽
    box([halfW * 2, 0.5, 0.12], [0, floor + wall - 0.37, front]),
  ]
  // 안쪽 초롱과 옆창 너머 불빛, 앞 처마 초롱
  const glow: Part[] = [
    lantern(-2.2, floor + 2.25, z + 0.2, 0.22),
    lantern(2.2, floor + 2.25, z + 0.2, 0.22),
    ...[-1, 1].map((side) =>
      box([0.03, 1.1, 2.0], [side * (halfW - 0.12), floor + 1.75, z]),
    ),
    lantern(-halfW - 0.35, floor + 2.35, front + 0.45),
    lantern(halfW + 0.35, floor + 2.35, front + 0.45),
  ]
  const ink: Part[] = [
    box([6.6, 0.3, 0.42], [0, FORTUNE_ROOF_Y + 2.15, z]),
    box([0.42, 0.6, 0.5], [-3.3, FORTUNE_ROOF_Y + 2.2, z]),
    box([0.42, 0.6, 0.5], [3.3, FORTUNE_ROOF_Y + 2.2, z]),
    ...[-1, 1].flatMap((side) => [
      box(
        [0.3, 0.06, 0.3],
        [side * (halfW + 0.35), floor + 2.71, front + 0.45],
      ),
      box(
        [0.3, 0.06, 0.3],
        [side * (halfW + 0.35), floor + 1.99, front + 0.45],
      ),
      box([0.24, 0.05, 0.24], [side * 2.2, floor + 2.55, z + 0.2]),
    ]),
  ]
  // 개구부 위 붉은·흰 휘장(막): 세로 줄무늬
  const red: Part[] = []
  const white: Part[] = []
  const stripes = 18
  for (let index = 0; index < stripes; index += 1) {
    const width = (halfW * 2) / stripes
    const part = box(
      [width, 0.34, 0.02],
      [-halfW + width * (index + 0.5), floor + wall - 0.78, front + 0.09],
    )
    ;(index % 2 === 0 ? red : white).push(part)
  }
  return { stone, boards, timber, drawer, gold, plaster, glow, ink, red, white }
}

export function FortuneHall() {
  const geometry = useBuild(fortuneParts)
  const roof = useMemo(
    () =>
      templeRoof({
        halfX: 5.9,
        halfZ: 3.2,
        ridgeHalf: 3.2,
        height: 2.0,
        lift: 0.5,
        thickness: 0.26,
      }),
    [],
  )
  const plaque = useMemo(getPlaqueTexture, [])
  return (
    <group>
      <group position-z={FORTUNE.z}>
        <ContactShade width={13} depth={8} opacity={0.36} />
      </group>
      <HallMeshes geometry={geometry} />
      <TiledRoof geometry={roof} position={[0, FORTUNE_ROOF_Y, FORTUNE.z]} />
      <mesh
        position={[
          0,
          FORTUNE.floor + FORTUNE.wall - 0.22,
          FORTUNE.z + FORTUNE.halfD + 0.16,
        ]}
      >
        <planeGeometry args={[1.5, 0.55]} />
        <meshStandardMaterial map={plaque} roughness={0.7} />
      </mesh>
    </group>
  )
}

/* ───────────────────────── ② 에마당 ───────────────────────── */

const EMA = {
  halfW: 3.4,
  back: -2.0,
  front: 1.6,
  wall: 3.0,
}
const EMA_FLOOR = PODIUM_TOP

function emaParts(): Build {
  const { halfW, back, front, wall } = EMA
  const y0 = EMA_FLOOR
  const midZ = (back + front) / 2
  const stone: Part[] = [
    box([halfW * 2 + 1.2, y0, front - back + 1.2], [0, y0 / 2, midZ]),
  ]
  const vermilion: Part[] = [
    ...[-halfW, halfW].flatMap((x) =>
      [back, front].map((z) => post(x, z, y0, wall, 0.16)),
    ),
    post(0, back, y0, wall, 0.14),
    box([halfW * 2 + 0.7, 0.26, 0.26], [0, y0 + wall, front]),
    box([halfW * 2 + 0.7, 0.26, 0.26], [0, y0 + wall, back]),
    box([0.26, 0.26, front - back + 0.4], [-halfW, y0 + wall, midZ]),
    box([0.26, 0.26, front - back + 0.4], [halfW, y0 + wall, midZ]),
    // 앞 보 아래 얇은 두 번째 보
    box([halfW * 2, 0.12, 0.14], [0, y0 + wall - 0.42, front]),
  ]
  const timber: Part[] = [
    // 뒷벽 판벽과 소원패 걸이 가로대
    box([halfW * 2, wall - 0.1, 0.1], [0, y0 + (wall - 0.1) / 2, back - 0.02]),
    ...[1.05, 1.55, 2.05, 2.55].map((y) =>
      box([halfW * 2 - 0.3, 0.06, 0.06], [0, y0 + y, back + 0.1]),
    ),
    // 옆 걸이(서쪽 벽만, 동쪽은 열어 둔다)
    ...[1.15, 1.65, 2.15].map((y) =>
      box([0.06, 0.06, 2.6], [-halfW + 0.1, y0 + y, back + 1.5]),
    ),
    // 박공 판
    {
      geometry: gableEnd(5.6, 1.7),
      position: [-halfW - 0.4, y0 + wall + 0.12, midZ],
      rotation: [0, -Math.PI / 2, 0],
    },
    {
      geometry: gableEnd(5.6, 1.7),
      position: [halfW + 0.4, y0 + wall + 0.12, midZ],
      rotation: [0, Math.PI / 2, 0],
    },
  ]
  const ink: Part[] = [box([9.4, 0.28, 0.4], [0, y0 + wall + 1.95, midZ])]
  // 앞 처마 아래 초롱 줄
  const glow: Part[] = Array.from({ length: 7 }, (_, index) => {
    const t = index / 6
    const x = -halfW + 0.5 + t * (halfW * 2 - 1)
    const sag = Math.sin(t * Math.PI) * 0.22
    return lantern(x, y0 + wall - 0.62 - sag, front + 0.18, 0.15)
  })
  const gold: Part[] = [
    ...[-halfW, halfW].map((x) =>
      box([0.42, 0.12, 0.42], [x, y0 + 0.06, front]),
    ),
    ...[-halfW, halfW].map((x) =>
      box([0.42, 0.12, 0.42], [x, y0 + 0.06, back]),
    ),
  ]
  return { stone, vermilion, timber, ink, glow, gold }
}

/** 벽에 촘촘히 걸린 소원패: 뒷벽 네 줄과 서쪽 벽 세 줄. */
function emaPlaques() {
  const { halfW, back } = EMA
  const random = (() => {
    let state = 17
    return () => {
      state = (state * 1664525 + 1013904223) % 4294967296
      return state / 4294967296
    }
  })()
  const matrices: Matrix4[] = []
  const quaternion = new Quaternion()
  const one = new Vector3(1, 1, 1)
  for (const y of [1.05, 1.55, 2.05, 2.55]) {
    for (let index = 0; index < 15; index += 1) {
      const x = -halfW + 0.42 + index * 0.43
      // 가운데(기존 걸이 뒤)는 조금 비워 겹쳐 보이지 않게 한다.
      quaternion.setFromEuler(new Euler(0.05, (random() - 0.5) * 0.4, 0))
      matrices.push(
        new Matrix4().compose(
          new Vector3(x, EMA_FLOOR + y - 0.27, back + 0.14),
          quaternion,
          one,
        ),
      )
    }
  }
  for (const y of [1.15, 1.65, 2.15]) {
    for (let index = 0; index < 6; index += 1) {
      quaternion.setFromEuler(
        new Euler(0, Math.PI / 2 + (random() - 0.5) * 0.4, 0),
      )
      matrices.push(
        new Matrix4().compose(
          new Vector3(
            -halfW + 0.15,
            EMA_FLOOR + y - 0.27,
            back + 0.4 + index * 0.43,
          ),
          quaternion,
          one,
        ),
      )
    }
  }
  return matrices
}

export function EmaHall() {
  const geometry = useBuild(emaParts)
  const roof = useMemo(
    () =>
      templeRoof({
        halfX: 4.5,
        halfZ: 3.05,
        ridgeHalf: 4.5,
        height: 1.9,
        lift: 0.3,
        thickness: 0.24,
      }),
    [],
  )
  const plaques = useMemo(emaPlaques, [])
  const ema = useMemo(getEmaTexture, [])
  const midZ = (EMA.back + EMA.front) / 2
  return (
    <group>
      <group position-z={midZ}>
        <ContactShade width={10} depth={7.5} opacity={0.34} />
      </group>
      <HallMeshes geometry={geometry} />
      <TiledRoof
        geometry={roof}
        position={[0, EMA_FLOOR + EMA.wall + 0.1, midZ]}
      />
      <instancedMesh
        args={[undefined, undefined, plaques.length]}
        ref={(mesh) => {
          if (!mesh) return
          plaques.forEach((matrix, index) => mesh.setMatrixAt(index, matrix))
          mesh.instanceMatrix.needsUpdate = true
          mesh.computeBoundingSphere()
        }}
      >
        <planeGeometry args={[0.4, 0.4]} />
        <meshStandardMaterial
          map={ema}
          alphaTest={0.5}
          side={DoubleSide}
          roughness={0.85}
        />
      </instancedMesh>
      {/* 앞 보 가운데 큰 에마 */}
      <mesh position={[0, EMA_FLOOR + EMA.wall - 0.75, EMA.front + 0.2]}>
        <planeGeometry args={[1.15, 1.15]} />
        <meshStandardMaterial
          map={ema}
          alphaTest={0.5}
          side={DoubleSide}
          emissive="#ffb66a"
          emissiveIntensity={0.25}
          emissiveMap={ema}
          roughness={0.8}
        />
      </mesh>
    </group>
  )
}

/* ───────────────────────── ③ 종루 ───────────────────────── */

const BELL_FLOOR = PODIUM_TOP
/** 기둥 밑동 위치(반). 위로 갈수록 안쪽으로 살짝 기운다. */
const BELL_FOOT = 2.45
const BELL_TILT = 0.045
const BELL_PLINTH = 0.38
const BELL_POST = 3.75
const BELL_ROOF_Y = BELL_PLINTH + BELL_POST + 0.12

function bellParts(): Build {
  const top = BELL_FOOT - Math.sin(BELL_TILT) * BELL_POST
  const corners = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => [sx, sz]))
  const stone: Part[] = [
    box([7.2, BELL_FLOOR, 7.2], [0, BELL_FLOOR / 2, 0]),
    box([7.9, BELL_FLOOR * 0.55, 7.9], [0, (BELL_FLOOR * 0.55) / 2, 0]),
    ...corners.map(([sx, sz]) =>
      box(
        [0.78, BELL_PLINTH, 0.78],
        [sx * BELL_FOOT, BELL_PLINTH / 2, sz * BELL_FOOT],
      ),
    ),
  ]
  const vermilion: Part[] = [
    ...corners.map(([sx, sz]) =>
      post(
        sx * (BELL_FOOT + top) * 0.5,
        sz * (BELL_FOOT + top) * 0.5,
        BELL_PLINTH,
        BELL_POST,
        0.2,
        [-BELL_TILT * sz, BELL_TILT * sx],
      ),
    ),
    // 위쪽 테두리 보
    box([top * 2 + 0.7, 0.3, 0.3], [0, BELL_ROOF_Y - 0.28, top]),
    box([top * 2 + 0.7, 0.3, 0.3], [0, BELL_ROOF_Y - 0.28, -top]),
    box([0.3, 0.3, top * 2 + 0.7], [top, BELL_ROOF_Y - 0.28, 0]),
    box([0.3, 0.3, top * 2 + 0.7], [-top, BELL_ROOF_Y - 0.28, 0]),
    // 아래 꿰뚫은 보(뒤·옆만, 앞은 당목 줄 쪽이라 비운다)
    box([BELL_FOOT * 2, 0.18, 0.18], [0, 1.25, -BELL_FOOT + 0.05]),
    box([0.18, 0.18, BELL_FOOT * 2], [-BELL_FOOT + 0.05, 1.25, 0]),
    box([0.18, 0.18, BELL_FOOT * 2], [BELL_FOOT - 0.05, 1.25, 0]),
  ]
  // 기둥 머리의 공포(두공)
  const timber: Part[] = [
    ...corners.map(([sx, sz]) =>
      box([0.62, 0.26, 0.62], [sx * top, BELL_ROOF_Y - 0.05, sz * top]),
    ),
    ...Array.from({ length: 4 }, (_, side) => {
      const along = side < 2
      const sign = side % 2 === 0 ? 1 : -1
      return box(
        along ? [top * 2 + 1.2, 0.12, 0.42] : [0.42, 0.12, top * 2 + 1.2],
        along
          ? [0, BELL_ROOF_Y + 0.08, sign * top]
          : [sign * top, BELL_ROOF_Y + 0.08, 0],
      )
    }),
  ]
  const ink: Part[] = [
    box([2.7, 0.3, 0.36], [0, BELL_ROOF_Y + 2.4, 0]),
    box([0.42, 0.6, 0.46], [-1.35, BELL_ROOF_Y + 2.45, 0]),
    box([0.42, 0.6, 0.46], [1.35, BELL_ROOF_Y + 2.45, 0]),
    ...[-1, 1].flatMap((side) => [
      box([0.26, 0.05, 0.26], [side * (top + 0.42), 3.35, top + 0.42]),
      box([0.26, 0.05, 0.26], [side * (top + 0.42), 2.72, top + 0.42]),
    ]),
  ]
  const glow: Part[] = [
    lantern(-(top + 0.42), 3.03, top + 0.42, 0.23),
    lantern(top + 0.42, 3.03, top + 0.42, 0.23),
  ]
  const gold: Part[] = corners.map(([sx, sz]) =>
    box([0.5, 0.1, 0.5], [sx * BELL_FOOT, BELL_PLINTH + 0.05, sz * BELL_FOOT]),
  )
  return { stone, vermilion, timber, ink, glow, gold }
}

/** 종루 뼈대. 범종과 당목은 Halls.tsx의 BellHall이 같은 자리에 매단다. */
export function BellTower() {
  const geometry = useBuild(bellParts)
  const roof = useMemo(
    () =>
      templeRoof({
        halfX: 4.0,
        halfZ: 4.0,
        ridgeHalf: 1.3,
        height: 2.3,
        lift: 0.8,
        thickness: 0.3,
      }),
    [],
  )
  return (
    <group>
      <ContactShade width={9.5} depth={9.5} opacity={0.34} />
      <HallMeshes geometry={geometry} />
      <TiledRoof
        geometry={roof}
        position={[0, BELL_ROOF_Y + 0.15, 0]}
        snow={0.18}
      />
    </group>
  )
}

/* ───────────────────────── ④ 온천 달걀 찻집 ───────────────────────── */

/** 찻집 반폭과 앞뒤(우물 구역 안쪽 좌표, 구역 배율 1.8). 참배로가 지나가도록 앞뒤를 연다. */
const TEA = { halfW: 2.7, back: -1.55, front: 1.25, eave: 2.6 }

function teaParts(): Build {
  const { halfW, back, front, eave } = TEA
  const midZ = (back + front) / 2
  const timber: Part[] = [
    ...[-halfW, -1.45, 1.45, halfW].flatMap((x) =>
      [back, front].map((z) => post(x, z, 0, eave, 0.09)),
    ),
    // 국자를 거는 기둥(기존 국자 자리)
    post(1.35, 0.6, 0, 1.95, 0.05),
    box([halfW * 2 + 0.4, 0.16, 0.16], [0, eave - 0.05, front]),
    box([halfW * 2 + 0.4, 0.16, 0.16], [0, eave - 0.05, back]),
    box([0.16, 0.16, front - back + 0.3], [-halfW, eave - 0.05, midZ]),
    box([0.16, 0.16, front - back + 0.3], [halfW, eave - 0.05, midZ]),
    // 옆벽 허리 판과 창살
    ...[-1, 1].flatMap((side) => [
      box([0.07, 0.95, front - back], [side * halfW, 0.48, midZ]),
      ...[-0.9, -0.3, 0.3, 0.9].map((dz) =>
        box([0.04, 1.1, 0.04], [side * halfW, 1.55, midZ + dz]),
      ),
      box([0.05, 0.05, front - back], [side * halfW, 2.1, midZ]),
    ]),
    // 김 빠짐 지붕 받침
    box([1.5, 0.42, 0.9], [0, eave + 1.38, midZ]),
  ]
  const ink: Part[] = [
    box([3.1, 0.18, 0.28], [0, eave + 1.32, midZ]),
    ...[-1, 1].flatMap((side) => [
      box([0.18, 0.04, 0.18], [side * (halfW + 0.28), 2.12, front + 0.2]),
      box([0.18, 0.04, 0.18], [side * (halfW + 0.28), 1.64, front + 0.2]),
    ]),
  ]
  const glow: Part[] = [
    lantern(-(halfW + 0.28), 1.88, front + 0.2, 0.16),
    lantern(halfW + 0.28, 1.88, front + 0.2, 0.16),
  ]
  return { timber, ink, glow }
}

export function TamagoTeahouse() {
  const geometry = useBuild(teaParts)
  const roof = useMemo(
    () =>
      templeRoof({
        halfX: 3.55,
        halfZ: 2.25,
        ridgeHalf: 1.6,
        height: 1.35,
        lift: 0.38,
        thickness: 0.18,
      }),
    [],
  )
  const vent = useMemo(
    () =>
      templeRoof({
        halfX: 1.05,
        halfZ: 0.72,
        ridgeHalf: 0.6,
        height: 0.32,
        lift: 0.08,
        thickness: 0.08,
      }),
    [],
  )
  const noren = useMemo(getNorenTexture, [])
  const midZ = (TEA.back + TEA.front) / 2
  return (
    <group>
      <HallMeshes geometry={geometry} />
      <TiledRoof geometry={roof} position={[0, TEA.eave, midZ]} snow={0.12} />
      <TiledRoof
        geometry={vent}
        position={[0, TEA.eave + 1.6, midZ]}
        snow={0.06}
      />
      <SteamPlume
        position={[0, TEA.eave + 1.75, midZ]}
        radius={0.35}
        height={2.4}
        count={10}
        size={0.7}
        opacity={0.28}
        speed={0.1}
        color={[0.94, 0.95, 0.98]}
        seed={31}
      />
      {/* 앞뒤 양옆 칸의 노렌. 가운데 칸은 지나다닐 수 있게 비운다. */}
      {[TEA.front + 0.1, TEA.back - 0.1].flatMap((z) =>
        [-1, 1].map((side) => (
          <mesh
            key={`${z}:${side}`}
            position={[side * ((TEA.halfW + 1.45) / 2), TEA.eave - 0.48, z]}
            rotation-y={z < 0 ? Math.PI : 0}
          >
            <planeGeometry args={[TEA.halfW - 1.5, 0.7]} />
            <meshStandardMaterial map={noren} roughness={1} side={DoubleSide} />
          </mesh>
        )),
      )}
    </group>
  )
}

/* ───────────────────────── ⑤ 팔각정 ───────────────────────── */

/** 팔각정 기둥·벤치가 놓이는 각도: 각도 a에서 (sin a, cos a) 방향(LatheGeometry와 같은 기준). */
const SIDE = Math.PI / 4
/** 기둥은 변과 변 사이(π/8 어긋남), 동쪽(a = π/2) 변은 계단으로 연다. */
const PILLAR_ANGLES = Array.from(
  { length: 8 },
  (_, k) => Math.PI / 8 + k * SIDE,
)
const OPEN_SIDE = Math.PI / 2
/** 벤치가 있는 변(가운데 각도). 입구 양옆 변은 난간만 둔다. */
export const PAVILION_BENCH_SIDES = [
  0,
  (3 * Math.PI) / 4,
  Math.PI,
  (5 * Math.PI) / 4,
  (3 * Math.PI) / 2,
  (7 * Math.PI) / 4,
]
/** 벤치 앉는 면 높이(마루 위)와 벤치 중심 반지름. */
export const PAVILION_SEAT_HEIGHT = 0.42
export const PAVILION_SEAT_RADIUS = 1.78

function pavilionParts(): Build {
  const { radius, floor } = PAVILION
  const pillarR = radius - 0.15
  const at = (angle: number, r: number) =>
    [Math.sin(angle) * r, Math.cos(angle) * r] as const
  const sideLength = 2 * pillarR * Math.sin(Math.PI / 8)
  const stone: Part[] = [
    {
      geometry: new CylinderGeometry(
        radius + 0.18,
        radius + 0.3,
        floor - 0.05,
        8,
      ),
      position: [0, (floor - 0.05) / 2, 0],
      rotation: [0, Math.PI / 8, 0],
    },
    // 동쪽 돌계단 세 단
    ...[0, 1, 2].map((step) => {
      const height = (floor / 3) * (3 - step)
      return box(
        [0.3, height, 1.6],
        [radius + 0.15 + step * 0.3, height / 2, 0],
      )
    }),
  ]
  const boards: Part[] = [
    {
      geometry: new CylinderGeometry(radius + 0.05, radius + 0.05, 0.06, 8),
      position: [0, floor - 0.02, 0],
      rotation: [0, Math.PI / 8, 0],
    },
  ]
  const vermilion: Part[] = PILLAR_ANGLES.map((angle) => {
    const [x, z] = at(angle, pillarR)
    return post(x, z, floor, 2.55, 0.11)
  })
  const timber: Part[] = []
  const red: Part[] = []
  for (let k = 0; k < 8; k += 1) {
    const mid = k * SIDE
    const [x, z] = at(mid, pillarR * Math.cos(Math.PI / 8))
    // 기둥 머리를 잇는 테 보
    timber.push(
      box([sideLength + 0.2, 0.18, 0.18], [x, floor + 2.5, z], [0, mid, 0]),
    )
    if (Math.abs(mid - OPEN_SIDE) < 0.01) continue
    // 낮은 난간
    timber.push(box([sideLength, 0.07, 0.1], [x, floor + 0.62, z], [0, mid, 0]))
    timber.push(box([sideLength, 0.05, 0.06], [x, floor + 0.3, z], [0, mid, 0]))
    if (PAVILION_BENCH_SIDES.some((side) => Math.abs(side - mid) < 0.01)) {
      const [bx, bz] = at(mid, PAVILION_SEAT_RADIUS + 0.05)
      timber.push(
        box(
          [sideLength - 0.25, 0.07, 0.46],
          [bx, floor + PAVILION_SEAT_HEIGHT - 0.04, bz],
          [0, mid, 0],
        ),
      )
      timber.push(
        box(
          [sideLength - 0.5, PAVILION_SEAT_HEIGHT - 0.08, 0.3],
          [bx, floor + (PAVILION_SEAT_HEIGHT - 0.08) / 2, bz],
          [0, mid, 0],
        ),
      )
      // 붉은 모전
      red.push(
        box(
          [sideLength - 0.3, 0.02, 0.42],
          [bx, floor + PAVILION_SEAT_HEIGHT + 0.005, bz],
          [0, mid, 0],
        ),
      )
    }
  }
  const ink: Part[] = [
    {
      geometry: new CylinderGeometry(
        radius + 1.05,
        radius + 1.05,
        0.16,
        8,
        1,
        true,
      ),
      position: [0, floor + 2.6, 0],
      rotation: [0, Math.PI / 8, 0],
    },
    box([0.1, 0.35, 0.1], [0, floor + 2.25, 0]),
  ]
  const glow: Part[] = [lantern(0, floor + 1.95, 0, 0.24)]
  const gold: Part[] = [
    {
      geometry: new SphereGeometry(0.16, 12, 10),
      position: [0, floor + 4.95, 0],
    },
    {
      geometry: new CylinderGeometry(0.05, 0.09, 0.35, 8),
      position: [0, floor + 4.7, 0],
    },
  ]
  return { stone, boards, vermilion, timber, red, ink, glow, gold }
}

/** 팔각 기와지붕: 처마에서 꼭대기까지 오목하게 오르는 회전면(8면). */
function pavilionRoof() {
  const profile: [number, number][] = [
    [PAVILION.radius + 1.15, 0.2],
    [PAVILION.radius + 0.75, 0.1],
    [PAVILION.radius + 0.2, 0.28],
    [2.1, 0.62],
    [1.45, 1.08],
    [0.8, 1.6],
    [0.25, 1.98],
    [0.01, 2.08],
  ]
  const top = new LatheGeometry(
    profile.map(([r, y]) => new Vector2(r, y)),
    8,
    Math.PI / 8,
  )
  // 밑면: 같은 곡면을 조금 내려 거꾸로 감아 아래를 향하게 한다(처마 밑이 막힌 곳으로 읽히지 않게).
  const under = new LatheGeometry(
    [...profile].reverse().map(([r, y]) => new Vector2(r, y - 0.14)),
    8,
    Math.PI / 8,
  )
  const geometry = mergeGeometries([top, under])
  top.dispose()
  under.dispose()
  geometry.computeVertexNormals()
  return geometry
}

/** 온천 달걀 찻집 옆 팔각정: 돌 기단, 붉은 기둥 여덟, 붉은 모전 깐 벤치, 동쪽 돌계단. */
export function OctagonPavilion() {
  const geometry = useBuild(pavilionParts)
  const roof = useMemo(pavilionRoof, [])
  return (
    <group position={[PAVILION.x, 0, PAVILION.z]} rotation-y={PAVILION.yaw}>
      <ContactShade width={8} depth={8} opacity={0.32} />
      <HallMeshes geometry={geometry} />
      <TiledRoof
        geometry={roof}
        position={[0, PAVILION.floor + 2.55, 0]}
        snow={0.12}
      />
    </group>
  )
}
