import { useMemo } from 'react'
import {
  BoxGeometry,
  CylinderGeometry,
  Matrix4,
  Quaternion,
  TorusGeometry,
  Vector3,
} from 'three'
import type { InstancedMesh } from 'three'
import { PAGODA } from './pagodaLayout'
import { elevation } from './terrain'
import { SnowCap } from './SnowCap'
import { projectSurfaceUvs, useSurface } from './surfaces'

/**
 * 눈 덮인 오층탑. 다섯 층의 흰 벽과 깊은 처마, 맨 위의 상륜(청동 첨탑)으로 이루어진다.
 * 멀리서 실루엣이 먼저 읽히도록 층마다 폭을 줄이고, 창과 처마 끝 등롱만 따뜻하게 밝힌다.
 * 벽·띠·창·등롱은 인스턴스 메시로 묶어 그린다.
 */
const PLATFORM = { half: 4.5, height: 0.8 }
const GROUND_Y = elevation(PAGODA.x, PAGODA.z)
const FOUNDATION_DEPTH = 1.2
const EAVE_RISE = 0.12
const ROOF_HEIGHT = 1.15
const TIERS = 5

interface Tier {
  w: number
  wallY: number
  wallH: number
  roofHalf: number
  roofTop: number
  roofY: number
  base: number
}

function layout() {
  const tiers: Tier[] = []
  let base = PLATFORM.height
  for (let i = 0; i < TIERS; i += 1) {
    const w = 2.5 - 0.3 * i
    const wallH = i === 0 ? 2.6 : 2.0 - i * 0.05
    const roofBottom = base + wallH - EAVE_RISE
    tiers.push({
      w,
      wallY: base + wallH / 2,
      wallH,
      roofHalf: w + 2.0 - 0.12 * i,
      roofTop: i < TIERS - 1 ? 2.5 - 0.3 * (i + 1) + 0.25 : 0.35,
      roofY: roofBottom + ROOF_HEIGHT / 2,
      base,
    })
    base = roofBottom + ROOF_HEIGHT - 0.05
  }
  return { tiers, top: base }
}

const { tiers: TIER_DATA, top: TOP } = layout()
const NO_TURN = new Quaternion()
const yawOf = (yaw: number) =>
  new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw)

interface Item {
  position: Vector3
  scale: Vector3
  turn?: Quaternion
}

function instances(items: Item[]) {
  return (mesh: InstancedMesh) => {
    const matrix = new Matrix4()
    items.forEach(({ position, scale, turn }, index) => {
      matrix.compose(position, turn ?? NO_TURN, scale)
      mesh.setMatrixAt(index, matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  }
}

function RoofTier({ tier }: { tier: Tier }) {
  const roof = useSurface('roof')
  const geometry = useMemo(() => {
    const shape = new CylinderGeometry(
      tier.roofTop * Math.SQRT2,
      tier.roofHalf * Math.SQRT2,
      ROOF_HEIGHT,
      4,
      1,
    )
    shape.rotateY(Math.PI / 4)
    return projectSurfaceUvs(shape)
  }, [tier])
  return (
    <mesh geometry={geometry} position-y={tier.roofY}>
      <meshStandardMaterial {...roof} color="#57514d" roughness={0.95} />
      <SnowCap source={geometry} thickness={0.2} />
    </mesh>
  )
}

export function Pagoda() {
  const stone = useSurface('stone')
  const platform = useMemo(
    () =>
      projectSurfaceUvs(
        new BoxGeometry(PLATFORM.half * 2, PLATFORM.height, PLATFORM.half * 2),
      ),
    [],
  )
  const parts = useMemo(() => {
    const walls: Item[] = TIER_DATA.map(({ w, wallY, wallH }) => ({
      position: new Vector3(0, wallY, 0),
      scale: new Vector3(w * 2, wallH, w * 2),
    }))
    const bands: Item[] = TIER_DATA.flatMap(({ w, base, wallH }) => [
      {
        position: new Vector3(0, base + 0.12, 0),
        scale: new Vector3(w * 2 + 0.16, 0.24, w * 2 + 0.16),
      },
      {
        position: new Vector3(0, base + wallH - 0.28, 0),
        scale: new Vector3(w * 2 + 0.22, 0.32, w * 2 + 0.22),
      },
    ])
    const posts: Item[] = TIER_DATA.flatMap(({ w, base, wallH }) =>
      [-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => ({
          position: new Vector3(sx * w, base + wallH / 2, sz * w),
          scale: new Vector3(0.26, wallH, 0.26),
        })),
      ),
    )
    const frames: Item[] = []
    const glass: Item[] = []
    TIER_DATA.forEach(({ w, base, wallH }) => {
      for (let face = 0; face < 4; face += 1) {
        const yaw = (face * Math.PI) / 2
        const turn = yawOf(yaw)
        const y = base + wallH * 0.5
        frames.push({
          position: new Vector3(
            Math.sin(yaw) * (w + 0.02),
            y,
            Math.cos(yaw) * (w + 0.02),
          ),
          scale: new Vector3(1.05, 1.4, 1),
          turn,
        })
        glass.push({
          position: new Vector3(
            Math.sin(yaw) * (w + 0.05),
            y,
            Math.cos(yaw) * (w + 0.05),
          ),
          scale: new Vector3(0.82, 1.14, 1),
          turn,
        })
      }
    })
    const lanterns: Item[] = TIER_DATA.flatMap(({ roofHalf, base, wallH }) =>
      [-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => ({
          position: new Vector3(
            sx * roofHalf * 0.94,
            base + wallH - EAVE_RISE - 0.38,
            sz * roofHalf * 0.94,
          ),
          scale: new Vector3(0.16, 0.22, 0.16),
        })),
      ),
    )
    return { walls, bands, posts, frames, glass, lanterns }
  }, [])

  const rings = useMemo(() => new TorusGeometry(0.42, 0.06, 6, 14), [])

  return (
    <group
      position={[PAGODA.x, GROUND_Y, PAGODA.z]}
      rotation-y={PAGODA.yaw}
      scale={PAGODA.scale}
    >
      <mesh
        geometry={platform}
        position-y={(PLATFORM.height - FOUNDATION_DEPTH) / 2}
        scale-y={1 + FOUNDATION_DEPTH / PLATFORM.height}
        receiveShadow
      >
        <meshStandardMaterial {...stone} color="#9a948a" roughness={0.95} />
      </mesh>
      <instancedMesh
        args={[undefined, undefined, parts.walls.length]}
        frustumCulled={false}
        onUpdate={instances(parts.walls)}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#e6dac3" roughness={0.95} />
      </instancedMesh>
      <instancedMesh
        args={[undefined, undefined, parts.bands.length]}
        frustumCulled={false}
        onUpdate={instances(parts.bands)}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#3a2418" roughness={0.9} />
      </instancedMesh>
      <instancedMesh
        args={[undefined, undefined, parts.posts.length]}
        frustumCulled={false}
        onUpdate={instances(parts.posts)}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#4a2c1c" roughness={0.9} />
      </instancedMesh>
      <instancedMesh
        args={[undefined, undefined, parts.frames.length]}
        frustumCulled={false}
        onUpdate={instances(parts.frames)}
      >
        <planeGeometry args={[1, 1]} />
        <meshStandardMaterial color="#3a2418" roughness={0.9} />
      </instancedMesh>
      <instancedMesh
        args={[undefined, undefined, parts.glass.length]}
        frustumCulled={false}
        onUpdate={instances(parts.glass)}
      >
        <planeGeometry args={[1, 1]} />
        <meshStandardMaterial
          color="#ffd9a0"
          emissive="#ffae4a"
          emissiveIntensity={1.5}
        />
      </instancedMesh>
      <instancedMesh
        args={[undefined, undefined, parts.lanterns.length]}
        frustumCulled={false}
        onUpdate={instances(parts.lanterns)}
      >
        <sphereGeometry args={[1, 8, 6]} />
        <meshStandardMaterial
          color="#ffd27a"
          emissive="#ff9c3a"
          emissiveIntensity={1.9}
        />
      </instancedMesh>
      {TIER_DATA.map((tier, index) => (
        <RoofTier key={index} tier={tier} />
      ))}
      {/* 상륜: 심주와 구륜, 보주 */}
      <mesh position-y={TOP + 1.6}>
        <cylinderGeometry args={[0.1, 0.16, 4.4, 8]} />
        <meshStandardMaterial color="#8a6a32" metalness={0.5} roughness={0.5} />
      </mesh>
      {[0.3, 0.95, 1.6, 2.25, 2.9].map((rise, index) => (
        <mesh
          key={rise}
          geometry={rings}
          position-y={TOP + rise + 0.2}
          rotation-x={Math.PI / 2}
          scale={1 - index * 0.1}
        >
          <meshStandardMaterial
            color="#b08a3e"
            metalness={0.55}
            roughness={0.45}
            emissive="#7a5418"
            emissiveIntensity={0.35}
          />
        </mesh>
      ))}
      <mesh position-y={TOP + 3.95}>
        <sphereGeometry args={[0.24, 10, 8]} />
        <meshStandardMaterial
          color="#c99a45"
          metalness={0.5}
          roughness={0.4}
          emissive="#8a5f1c"
          emissiveIntensity={0.5}
        />
      </mesh>
    </group>
  )
}
