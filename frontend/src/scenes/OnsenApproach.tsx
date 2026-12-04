import { useMemo } from 'react'
import {
  BoxGeometry,
  CanvasTexture,
  CylinderGeometry,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three'
import type { BufferGeometry } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { useSurface } from './surfaces'
import { ONSEN_HEIGHT, ONSEN_STAIRS, ONSEN_WALL_X } from './terrain'

const PATH_Z = (ONSEN_STAIRS.z0 + ONSEN_STAIRS.z1) / 2
/** 기둥 높이(m). 계단을 올라와 처음 보는 문이라 사람 키의 1.5배쯤으로 높게 세운다. */
const POST_HEIGHT = 5.1
/** 기둥 사이 반폭. */
const HALF = 2.7
/** 노렌 아랫단 높이. 방문자(키 약 3.4m)가 걸리지 않게 머리 위로 띄운다. */
const NOREN_BOTTOM = 3.75
const NOREN_TOP = 4.72

/** 문 노렌: 남색 무명에 '湯', 네 폭으로 갈라진 모양. */
let gateNoren: CanvasTexture | null = null
function getGateNoren() {
  if (gateNoren) return gateNoren
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#212c57'
  ctx.fillRect(0, 0, 640, 128)
  ctx.fillStyle = 'rgba(255,255,255,0.06)'
  for (let y = 0; y < 128; y += 5) ctx.fillRect(0, y, 640, 1)
  // 폭 사이 갈라진 틈
  ctx.fillStyle = '#0b0f26'
  ;[160, 480].forEach((x) => ctx.fillRect(x - 2, 30, 4, 98))
  ctx.fillStyle = '#f2e8d2'
  ctx.fillRect(0, 0, 640, 10)
  ctx.font = 'bold 84px "Noto Serif JP", "Yu Mincho", serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('湯', 320, 70)
  gateNoren = new CanvasTexture(canvas)
  gateNoren.colorSpace = SRGBColorSpace
  gateNoren.anisotropy = 4
  return gateNoren
}

/** 제등: 붉은 주황 한지에 검은 살, 앞뒤로 '温泉'. 원통에 감아 어느 쪽에서도 글자가 보인다. */
let lanternPaper: CanvasTexture | null = null
function getLanternPaper() {
  if (lanternPaper) return lanternPaper
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const glow = ctx.createLinearGradient(0, 0, 0, 256)
  glow.addColorStop(0, '#d9783c')
  glow.addColorStop(0.5, '#f4a35a')
  glow.addColorStop(1, '#d9783c')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 512, 256)
  ctx.fillStyle = 'rgba(90,40,20,0.35)'
  for (let y = 14; y < 256; y += 22) ctx.fillRect(0, y, 512, 2)
  ctx.fillStyle = '#2a1712'
  ctx.font = 'bold 74px "Noto Serif JP", "Yu Mincho", serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ;[128, 384].forEach((x) => {
    ctx.fillText('温', x, 82)
    ctx.fillText('泉', x, 172)
  })
  lanternPaper = new CanvasTexture(canvas)
  lanternPaper.colorSpace = SRGBColorSpace
  return lanternPaper
}

function piece(geometry: BufferGeometry, x: number, y: number, z: number) {
  geometry.translate(x, y, z)
  return geometry
}

/** 노렌 문: 높은 기둥 둘, 위 가로보와 노렌 거는 꿸대, 기둥 앞에 매단 제등 한 쌍. */
function NorenGate() {
  const wood = useSurface('wood')
  const noren = getGateNoren()
  const paper = getLanternPaper()
  const beams = useMemo(
    () =>
      mergeGeometries([
        // 가로보(위)와 노렌 꿸대
        piece(
          new BoxGeometry(0.36, 0.34, HALF * 2 + 1.3),
          0,
          POST_HEIGHT + 0.1,
          0,
        ),
        piece(
          new BoxGeometry(0.16, 0.16, HALF * 2 + 0.5),
          0,
          NOREN_TOP + 0.1,
          0,
        ),
        // 제등을 거는 팔
        ...[-HALF, HALF].map((z) =>
          piece(new BoxGeometry(0.75, 0.1, 0.1), -0.45, 3.55, z),
        ),
      ]),
    [],
  )
  const caps = useMemo(
    () =>
      mergeGeometries(
        [-HALF, HALF].flatMap((z) => [
          piece(new CylinderGeometry(0.27, 0.3, 0.1, 14), -0.75, 3.33, z),
          piece(new CylinderGeometry(0.3, 0.27, 0.1, 14), -0.75, 2.27, z),
          piece(new CylinderGeometry(0.02, 0.02, 0.2, 6), -0.75, 3.45, z),
        ]),
      ),
    [],
  )
  const width = HALF * 2 - 0.5
  const height = NOREN_TOP - NOREN_BOTTOM
  return (
    <group>
      {[-HALF, HALF].map((z) => (
        <group key={z} position={[0, 0, z]}>
          <mesh position-y={POST_HEIGHT / 2} castShadow>
            <cylinderGeometry args={[0.2, 0.26, POST_HEIGHT, 10]} />
            <meshStandardMaterial {...wood} color="#8a4a30" roughness={0.9} />
          </mesh>
          <mesh position-y={0.22}>
            <cylinderGeometry args={[0.36, 0.42, 0.44, 10]} />
            <meshStandardMaterial color="#6f6a72" roughness={1} />
          </mesh>
          {/* 제등 몸통 */}
          <mesh position={[-0.75, 2.8, 0]}>
            <cylinderGeometry args={[0.36, 0.36, 1.0, 18, 1, true]} />
            <meshStandardMaterial
              map={paper}
              emissiveMap={paper}
              emissive="#ffffff"
              emissiveIntensity={0.9}
              roughness={0.85}
            />
          </mesh>
        </group>
      ))}
      <mesh geometry={beams} castShadow>
        <meshStandardMaterial {...wood} color="#3e2a20" roughness={0.9} />
      </mesh>
      <mesh geometry={caps}>
        <meshStandardMaterial color="#1c1512" roughness={0.8} />
      </mesh>
      {/* 노렌: 앞뒤 두 장을 붙여 양쪽에서 글자가 바로 읽히게 한다. */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * 0.012, (NOREN_TOP + NOREN_BOTTOM) / 2, 0]}
          rotation-y={(side * Math.PI) / 2}
        >
          <planeGeometry args={[width, height]} />
          <meshStandardMaterial
            map={noren}
            emissiveMap={noren}
            emissive="#ffffff"
            emissiveIntensity={0.18}
            roughness={1}
          />
        </mesh>
      ))}
    </group>
  )
}

/** 대나무 등롱 하나가 서는 자리(날개벽 윗면). 계단 한 칸 걸러 양옆에 둔다. */
function bambooSpots() {
  const { x0, x1, z0, z1, steps } = ONSEN_STAIRS
  const run = (x1 - x0) / steps
  const spots: { x: number; y: number; z: number; facing: 1 | -1 }[] = []
  for (let index = 0; index < steps; index += 2) {
    const x = x0 + run * (index + 0.5)
    const y = (ONSEN_HEIGHT * (index + 1)) / steps + 0.5
    spots.push(
      { x, y, z: z0 - 0.2, facing: 1 },
      { x, y, z: z1 + 0.2, facing: -1 },
    )
  }
  return spots
}

/**
 * 계단 양옆 날개벽 위의 대나무 등롱(竹灯籠): 마른 대나무 통에 계단 쪽으로 뚫린 창이 따뜻하게 빛난다.
 * 실제 조명은 늘리지 않고(휴대폰 부담) 창만 발광시킨다. 통·마디·창을 각각 하나로 합쳐 그린다.
 */
function BambooLanterns() {
  const parts = useMemo(() => {
    const tubes: BufferGeometry[] = []
    const nodes: BufferGeometry[] = []
    const windows: BufferGeometry[] = []
    bambooSpots().forEach(({ x, y, z, facing }, index) => {
      const height = 0.78 + (index % 3) * 0.08
      tubes.push(
        piece(
          new CylinderGeometry(0.13, 0.14, height, 12),
          x,
          y + height / 2,
          z,
        ),
      )
      nodes.push(
        piece(
          new CylinderGeometry(0.145, 0.145, 0.035, 12),
          x,
          y + height * 0.32,
          z,
        ),
        // 비스듬히 자른 윗면 대신 짙은 속을 보이는 뚜껑
        piece(
          new CylinderGeometry(0.115, 0.115, 0.02, 12),
          x,
          y + height + 0.005,
          z,
        ),
      )
      const window = new PlaneGeometry(0.11, 0.3)
      if (facing === -1) window.rotateY(Math.PI)
      windows.push(piece(window, x, y + height * 0.62, z + facing * 0.142))
    })
    return {
      tubes: mergeGeometries(tubes),
      nodes: mergeGeometries(nodes),
      windows: mergeGeometries(windows),
    }
  }, [])
  return (
    <group>
      <mesh geometry={parts.tubes} castShadow>
        <meshStandardMaterial color="#b8ad72" roughness={0.7} />
      </mesh>
      <mesh geometry={parts.nodes}>
        <meshStandardMaterial color="#6f6a3d" roughness={0.8} />
      </mesh>
      <mesh geometry={parts.windows}>
        <meshStandardMaterial
          color="#ffcf8a"
          emissive="#ffb15c"
          emissiveIntensity={2.2}
          roughness={1}
        />
      </mesh>
    </group>
  )
}

/** 온천 참배길: 계단 위 노렌 문과 계단 양옆 대나무 등롱. */
export function OnsenApproach() {
  return (
    <>
      <group position={[ONSEN_WALL_X, ONSEN_HEIGHT, PATH_Z]}>
        <NorenGate />
      </group>
      <BambooLanterns />
    </>
  )
}
