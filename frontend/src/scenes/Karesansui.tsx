import { useMemo } from 'react'
import {
  BoxGeometry,
  CanvasTexture,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three'
import { CASTLE_FLOOR_Y } from './castleLayout'
import { Architecture } from './EntranceArchitecture'
import {
  LOCAL_CENTER,
  PLACEMENT,
  ROCK_CLUSTERS,
  SAND,
} from './karesansuiLayout'
import { SnowCap } from './SnowCap'
import { projectSurfaceUvs, useSurface } from './surfaces'

const PX_PER_M = 80
const SAND_COLOR = '#c9c3b0'
const RAKE_DARK = '#a29b87'
const RAKE_LIGHT = '#e2ddcd'
const RING_GAP = 0.2

/** 갈퀴 자국이 난 모래: 가로 결과 바위를 감싸는 동심원을 한 장의 캔버스에 그린다. */
function buildSandTexture() {
  const width = (SAND.x1 - SAND.x0) * PX_PER_M
  const height = (SAND.z1 - SAND.z0) * PX_PER_M
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const g = canvas.getContext('2d')
  if (!g) return null
  g.fillStyle = SAND_COLOR
  g.fillRect(0, 0, width, height)
  const gap = RING_GAP * PX_PER_M
  const line = (path: () => void, dark: boolean) => {
    g.strokeStyle = dark ? RAKE_DARK : RAKE_LIGHT
    g.lineWidth = dark ? 4 : 2
    g.beginPath()
    path()
    g.stroke()
  }
  const rocks = ROCK_CLUSTERS.map((rock) => ({
    x: (rock.x - SAND.x0) * PX_PER_M,
    y: (rock.z - SAND.z0) * PX_PER_M,
    r: rock.radius * PX_PER_M,
  }))
  const ringsOf = (r: number) => 5 + Math.round(r / (0.25 * PX_PER_M))
  // 가로 결: 바위 둘레 동심원 안쪽은 비워 둔다.
  for (let y = gap / 2; y < height; y += gap) {
    let spans: [number, number][] = [[0, width]]
    rocks.forEach((rock) => {
      const reach = rock.r + ringsOf(rock.r) * gap
      const dy = Math.abs(y - rock.y)
      if (dy >= reach) return
      const half = Math.sqrt(reach * reach - dy * dy)
      const from = rock.x - half
      const to = rock.x + half
      spans = spans.flatMap(([a, b]): [number, number][] => {
        if (to <= a || from >= b) return [[a, b]]
        const kept: [number, number][] = []
        if (from > a) kept.push([a, from])
        if (to < b) kept.push([to, b])
        return kept
      })
    })
    spans.forEach(([a, b]) => {
      line(() => {
        g.moveTo(a, y)
        g.lineTo(b, y)
      }, true)
      line(() => {
        g.moveTo(a, y + 3)
        g.lineTo(b, y + 3)
      }, false)
    })
  }
  rocks.forEach((rock) => {
    for (let ring = 1; ring <= ringsOf(rock.r); ring += 1) {
      const radius = rock.r + ring * gap
      line(() => g.arc(rock.x, rock.y, radius, 0, Math.PI * 2), true)
      line(() => g.arc(rock.x, rock.y, radius + 3, 0, Math.PI * 2), false)
    }
  })
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.anisotropy = 4
  return texture
}

const WALL_LENGTH = SAND.x1 - SAND.x0
const WALL_Z = SAND.z0 - 0.35
const SAND_DEPTH = SAND.z1 - SAND.z0

/** 마른 정원: 토벽 앞의 갈퀴질한 모래, 돌 테두리, 이끼 바위 세 군, 앞쪽의 낮은 마루. */
export function Karesansui() {
  const stone = useSurface('stone')
  const wood = useSurface('wood')
  const sand = useMemo(buildSandTexture, [])
  const centerX = (SAND.x0 + SAND.x1) / 2
  const centerZ = (SAND.z0 + SAND.z1) / 2
  const capGeometry = useMemo(
    () => projectSurfaceUvs(new BoxGeometry(WALL_LENGTH + 0.5, 0.22, 0.95)),
    [],
  )
  const deckGeometry = useMemo(
    () => projectSurfaceUvs(new BoxGeometry(WALL_LENGTH, 0.24, 2)),
    [],
  )
  const edgeGeometry = useMemo(
    () => projectSurfaceUvs(new BoxGeometry(WALL_LENGTH, 0.16, 0.3)),
    [],
  )
  const sideGeometry = useMemo(
    () => projectSurfaceUvs(new BoxGeometry(0.3, 0.16, SAND_DEPTH)),
    [],
  )
  return (
    <group
      name="karesansui"
      position={[PLACEMENT.x, CASTLE_FLOOR_Y, PLACEMENT.z]}
      rotation-y={PLACEMENT.yaw}
    >
      <group position={[-LOCAL_CENTER[0], 0, -LOCAL_CENTER[1]]}>
        {/* 모래 */}
        <mesh
          position={[centerX, 0.06, centerZ]}
          rotation-x={-Math.PI / 2}
          receiveShadow
        >
          <planeGeometry args={[WALL_LENGTH, SAND_DEPTH]} />
          <meshStandardMaterial
            map={sand}
            bumpMap={sand}
            bumpScale={1.6}
            roughness={1}
          />
        </mesh>
        {/* 돌 테두리: 북쪽은 토벽이 맡고, 동·서·남쪽만 두른다. */}
        {[SAND.x0 - 0.15, SAND.x1 + 0.15].map((x) => (
          <mesh
            key={x}
            geometry={sideGeometry}
            position={[x, 0.08, centerZ]}
            receiveShadow
          >
            <meshStandardMaterial {...stone} color="#85838a" roughness={1} />
          </mesh>
        ))}
        <mesh
          geometry={edgeGeometry}
          position={[centerX, 0.08, SAND.z1 + 0.15]}
          receiveShadow
        >
          <meshStandardMaterial {...stone} color="#85838a" roughness={1} />
        </mesh>
        {/* 토벽과 기와 지붕 */}
        <mesh position={[centerX, 0.95, WALL_Z]} castShadow receiveShadow>
          <boxGeometry args={[WALL_LENGTH, 1.9, 0.55]} />
          <meshStandardMaterial color="#d9d1bf" roughness={1} />
        </mesh>
        <mesh position={[centerX, 0.22, WALL_Z]}>
          <boxGeometry args={[WALL_LENGTH + 0.02, 0.44, 0.57]} />
          <meshStandardMaterial color="#6f6558" roughness={1} />
        </mesh>
        <mesh
          geometry={capGeometry}
          position={[centerX, 2.0, WALL_Z]}
          castShadow
        >
          <meshStandardMaterial color="#3b322d" roughness={0.9} />
          <SnowCap source={capGeometry} thickness={0.12} />
        </mesh>
        {/* 엔가와: 낮은 마루. 올라서지 않고 바라보는 자리다. */}
        <mesh
          geometry={deckGeometry}
          position={[centerX, 0.12, SAND.z1 + 1.3]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial {...wood} color="#8a6548" roughness={0.9} />
        </mesh>
        {ROCK_CLUSTERS.map(({ x, z, scale }, index) => (
          <Architecture
            key={index}
            model="mossy-boulders"
            position={[x, 0.04, z]}
            scale={scale * 1.3}
            yaw={index * 1.9 + 0.4}
          />
        ))}
      </group>
    </group>
  )
}
