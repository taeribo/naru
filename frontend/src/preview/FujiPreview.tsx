import { Canvas, useThree } from '@react-three/fiber'
import { StrictMode, Suspense, useEffect, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import { BufferAttribute, Color, LatheGeometry, Vector2 } from 'three'
import { Fuji } from '../scenes/Fuji'
import { Hills } from '../scenes/Hills'
import { Sky } from '../scenes/Sky'

/**
 * 미리보기 전용: 후지산 기존/새 모양 비교. 게임에는 연결하지 않는다.
 * ?v=old 기존, 기본은 새 모양. ?view=plaza | onsen | tele 로 시점을 바꾼다.
 */
const params = new URLSearchParams(location.search)
const OLD = params.get('v') === 'old'
const VIEWS = {
  // 광장 입구 쪽에서 바라본 모습(게임 첫 화면과 비슷한 높이).
  plaza: { from: [6, 4, 30], at: [173, 60, -430], fov: 67 },
  // 온천 북쪽 앞마당 난간(후지산을 마주 보는 자리).
  onsen: { from: [70, 9, -36], at: [173, 50, -430], fov: 60 },
  // 망원으로 당겨 본 산 전체.
  tele: { from: [70, 9, -36], at: [173, 48, -430], fov: 22 },
} as const
const VIEW =
  VIEWS[(params.get('view') as keyof typeof VIEWS) ?? 'tele'] ?? VIEWS.tele

const OLD_HEIGHT = 52
const OLD_BASE_RADIUS = 105

/** 비교용: 이 브랜치 이전의 후지산(main 기준) 그대로. */
function createOldFujiGeometry() {
  // 부드럽게 오목한 후지산 단면(아래는 넓고 위는 가파르게 좁아진다).
  const profile = Array.from({ length: 36 }, (_, index) => {
    const t = index / 35
    return new Vector2(
      9 + (OLD_BASE_RADIUS - 9) * Math.pow(1 - t, 1.3),
      t * OLD_HEIGHT,
    )
  })
  const geometry = new LatheGeometry(profile, 64)
  const positions = geometry.getAttribute('position')
  const colors = new Float32Array(positions.count * 3)
  const rock = new Color('#555c78')
  const foot = new Color('#505972')
  const snow = new Color('#b9bdcd')
  const color = new Color()
  for (let index = 0; index < positions.count; index += 1) {
    const x = positions.getX(index)
    const y = positions.getY(index)
    const z = positions.getZ(index)
    const angle = Math.atan2(z, x)
    const t = y / OLD_HEIGHT
    const ridge =
      (Math.sin(angle * 9) + Math.sin(angle * 23 + t * 3) * 0.39) *
      1.9 *
      Math.sin(Math.PI * t)
    positions.setXYZ(
      index,
      x + Math.cos(angle) * ridge,
      y,
      z + Math.sin(angle) * ridge,
    )
    // 설선: 각도에 따라 들쭉날쭉하게 내려온다.
    const snowLine =
      0.6 + 0.05 * Math.sin(angle * 7) + 0.03 * Math.sin(angle * 17 + 1)
    color.copy(foot).lerp(rock, Math.min(1, t * 2.2))
    if (t > snowLine) color.lerp(snow, Math.min(1, (t - snowLine) * 12))
    // 왼쪽 위에서 빛이 오는 것처럼 한쪽 면을 살짝 어둡게.
    color.multiplyScalar(
      0.88 + 0.1 * Math.cos(angle - 2.4) + 0.035 * Math.sin(angle * 11 + t * 5),
    )
    colors.set([color.r, color.g, color.b], index * 3)
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3))
  return geometry
}

function OldFuji() {
  const geometry = useMemo(createOldFujiGeometry, [])
  return (
    <group position={[173, -2, -430]} scale={[2.6, 2.1, 2.6]}>
      <mesh geometry={geometry}>
        <meshBasicMaterial vertexColors fog={false} />
      </mesh>
    </group>
  )
}

function Aim() {
  const camera = useThree((state) => state.camera)
  useEffect(() => {
    camera.position.set(VIEW.from[0], VIEW.from[1], VIEW.from[2])
    camera.lookAt(VIEW.at[0], VIEW.at[1], VIEW.at[2])
  }, [camera])
  return null
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Canvas
      style={{ width: '100vw', height: '100vh' }}
      camera={{ fov: VIEW.fov, near: 0.5, far: 2000 }}
      gl={{ preserveDrawingBuffer: true }}
    >
      <Aim />
      <fog attach="fog" args={['#ada3ad', 45, 258]} />
      <Suspense fallback={null}>
        <Sky />
        <Hills />
        {OLD ? <OldFuji /> : <Fuji />}
      </Suspense>
    </Canvas>
    <p
      style={{
        position: 'fixed',
        top: 8,
        left: 12,
        margin: 0,
        color: '#fff',
        font: '600 14px system-ui',
        textShadow: '0 1px 3px #000',
      }}
    >
      {OLD ? '기존 후지산' : '새 후지산'}
    </p>
  </StrictMode>,
)
