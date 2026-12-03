import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { CanvasTexture, DoubleSide, RepeatWrapping } from 'three'
import type { Mesh } from 'three'

/** 세로로 흐르는 물줄기 무늬(밝고 어두운 줄). 아래로 계속 미끄러지게 스크롤한다. */
function streakTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = 'rgba(190,225,238,0.78)'
  ctx.fillRect(0, 0, 64, 128)
  let seed = 11
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
  for (let k = 0; k < 26; k += 1) {
    const x = rand() * 64
    const y = rand() * 128
    const length = 20 + rand() * 60
    ctx.fillStyle = `rgba(255,255,255,${0.35 + rand() * 0.5})`
    ctx.fillRect(x, y, 2 + rand() * 4, length)
    // 이음매에서 끊기지 않게 위아래로 한 번 더 그린다.
    ctx.fillRect(x, y - 128, 2 + rand() * 0, length)
  }
  const texture = new CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = RepeatWrapping
  return texture
}

/**
 * 위에서 아래로 떨어지는 굵은 물줄기 하나와 떨어진 자리에 번지는 물보라.
 * position은 줄기 맨 아래(물 닿는 곳)이고, 위로 height만큼 이어진다.
 */
export function WaterFall({
  position,
  height,
  radius = 0.16,
  speed = 1.6,
  splash: showSplash = true,
}: {
  position: [number, number, number]
  height: number
  radius?: number
  speed?: number
  /** 물보라 고리를 그릴지(물에 닿지 않는 줄기는 끈다). */
  splash?: boolean
}) {
  const texture = useMemo(streakTexture, [])
  const splash = useRef<Mesh>(null)
  useFrame(({ clock }, delta) => {
    texture.offset.y -= delta * speed
    const t = clock.elapsedTime
    const ring = splash.current
    if (ring) {
      const pulse = 1 + Math.sin(t * 7) * 0.12
      ring.scale.set(pulse, pulse, pulse)
    }
  })
  return (
    <group position={position}>
      <mesh position-y={height / 2}>
        <cylinderGeometry args={[radius * 0.85, radius, height, 12, 1, true]} />
        <meshBasicMaterial
          map={texture}
          transparent
          opacity={0.85}
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>
      {showSplash && (
        <mesh ref={splash} position-y={0.02} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[radius * 1.2, radius * 3.2, 20]} />
          <meshBasicMaterial
            color="#eaf6fa"
            transparent
            opacity={0.6}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  )
}
