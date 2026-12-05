import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import {
  CanvasTexture,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  Matrix4,
  Path,
  RepeatWrapping,
  Quaternion,
  Shape,
  ShapeGeometry,
  Vector2,
  Vector3,
} from 'three'
import { MeshStandardMaterial } from 'three'
import type { InstancedMesh, MeshPhysicalMaterial } from 'three'
import { SteamPlume } from './SteamPlume'
import { StoneSpout } from './StoneSpout'
import { projectSurfaceUvs, useSurface } from './surfaces'
import { PooledLight } from './lightPool'
import { ONSEN_BENCH_POSITION } from './benchLayout'

/** 탕 안쪽 반지름(가로, 세로). 로컬 좌표는 탕 한가운데가 원점이다. */
/** 눈 쌓인 바위·테두리에 얹는 부드러운 눈(점무늬 없는 단색). */
export const SOFT_SNOW = new MeshStandardMaterial({
  color: '#eef1f5',
  roughness: 1,
})

/** 탕 물높이. 키 큰 방문객이 가슴께까지 잠기도록 깊게 잡고 돌 테두리도 같이 높인다. */
export const BATH = { a: 8.4, b: 4.7, curb: 0.95, water: 0.82 }
const CURB_HEIGHT = 1.12

function random(seed: number) {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

/** 타원 윤곽이 각도마다 늘거나 주는 비율(자연석으로 둘러싼 듯한 일그러짐). */
export function wobble(angle: number) {
  return (
    1 +
    0.07 * Math.sin(3 * angle + 0.8) +
    0.05 * Math.sin(5 * angle + 2.1) +
    0.03 * Math.sin(2 * angle)
  )
}

/**
 * 탕 들어가는 돌계단(서쪽, 탈의 쉼터 옆). 로컬 x 구간마다 디딤돌 윗면 높이.
 * 바깥 3단으로 올라 테두리를 넘는 디딤판을 지나, 안쪽 2단으로 물속에 내려간다.
 */
export const ENTRY = {
  z: -1.0,
  halfWidth: 0.85,
  steps: [
    { from: -10.6, to: -10.1, top: 0.28 },
    { from: -10.1, to: -9.6, top: 0.56 },
    { from: -9.6, to: -9.1, top: 0.84 },
    { from: -9.1, to: -7.2, top: 1.14 },
    { from: -7.2, to: -6.7, top: 0.7 },
    { from: -6.7, to: -6.2, top: 0.36 },
  ],
}

/** 자연석으로 둘러싼 듯 살짝 일그러진 타원 윤곽. */
function outline(a: number, b: number, count = 56) {
  return Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2
    return new Vector2(
      Math.cos(angle) * a * wobble(angle),
      Math.sin(angle) * b * wobble(angle),
    )
  })
}

/** 돌계단: 납작한 자연석 디딤돌을 높이대로 쌓는다. */
export interface BathEntry {
  z: number
  halfWidth: number
  steps: { from: number; to: number; top: number }[]
}

export function EntrySteps({ entry = ENTRY }: { entry?: BathEntry }) {
  const stone = useSurface('stone')
  return (
    <group position-z={entry.z}>
      {entry.steps.map(({ from, to, top }, index) => (
        <mesh
          key={index}
          position={[(from + to) / 2, top / 2, 0]}
          rotation-y={(index % 2 ? -1 : 1) * 0.03}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[to - from + 0.04, top, entry.halfWidth * 2]} />
          <meshStandardMaterial
            {...stone}
            color={index === 3 ? '#a59fa6' : '#8f8994'}
            roughness={1}
          />
        </mesh>
      ))}
      {/* 계단 양옆 경계석 */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[
            (entry.steps[0].from + entry.steps[2].to) / 2,
            0.12,
            side * (entry.halfWidth + 0.14),
          ]}
          castShadow
        >
          <boxGeometry args={[1.6, 0.24, 0.22]} />
          <meshStandardMaterial {...stone} color="#7d7782" roughness={1} />
        </mesh>
      ))}
    </group>
  )
}

/** 잔물결 법선 맵: 이어 붙여도 티가 나지 않는 사인파 합성. */
function createRippleNormal() {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const image = ctx.createImageData(size, size)
  const tau = Math.PI * 2
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * tau
      const v = (y / size) * tau
      const dx =
        Math.cos(u * 2 + v) * 2 + Math.cos(u * 3 - v * 2) * 3 + Math.cos(u) * 1
      const dy =
        Math.cos(u * 2 + v) * 1 -
        Math.cos(u * 3 - v * 2) * 2 +
        Math.cos(v * 3) * 2
      const length = Math.hypot(dx * 0.05, dy * 0.05, 1)
      const index = (y * size + x) * 4
      image.data[index] = ((-dx * 0.05) / length) * 127 + 128
      image.data[index + 1] = ((-dy * 0.05) / length) * 127 + 128
      image.data[index + 2] = (1 / length) * 127 + 128
      image.data[index + 3] = 255
    }
  }
  ctx.putImageData(image, 0, 0)
  const texture = new CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.repeat.set(1 / 2.6, 1 / 2.6)
  return texture
}

/** 돌 테두리, 바위, 우윳빛 온천수. */
export function Pool({
  a = BATH.a,
  b = BATH.b,
  entry = ENTRY,
  waterColor = '#3fa2b4',
  waterGlow = '#1f7d8c',
  snow = 0.55,
}: {
  a?: number
  b?: number
  entry?: BathEntry
  waterColor?: string
  waterGlow?: string
  /** 바위·테두리에 눈이 쌓이는 비율(0~1). */
  snow?: number
}) {
  const stone = useSurface('stone')
  const { curb, rocks, ground, waterGeometry, ripples } = useMemo(() => {
    const inner = outline(a, b)
    const outer = outline(a + BATH.curb, b + BATH.curb)
    const shape = new Shape(outer)
    shape.holes.push(new Path(inner))
    const extruded = new ExtrudeGeometry(shape, {
      depth: CURB_HEIGHT,
      bevelEnabled: false,
      curveSegments: 1,
    })
    extruded.rotateX(-Math.PI / 2)
    projectSurfaceUvs(extruded)
    const water = new ShapeGeometry(new Shape(outline(a + 0.05, b + 0.05)))
    water.rotateX(-Math.PI / 2)
    const floor = new ShapeGeometry(new Shape(outline(a + 0.05, b + 0.05)))
    floor.rotateX(-Math.PI / 2)
    const rand = random(31)
    const rim = outline(a + BATH.curb + 0.15, b + BATH.curb + 0.15, 34)
    // 돌계단 자리의 바위는 치워 입구를 낸다.
    const opening = (x: number, z: number) =>
      x < 0 && Math.abs(z - entry.z) < entry.halfWidth + 1.2
    const stones = rim
      .filter((point) => !opening(point.x, -point.y))
      .map((point) => ({
        x: point.x,
        z: -point.y,
        size: 0.32 + rand() * 0.3,
        yaw: rand() * 6,
        lean: 0.7 + rand() * 0.5,
      }))
    return {
      curb: extruded,
      rocks: stones,
      ground: floor,
      waterGeometry: water,
      ripples: createRippleNormal(),
    }
  }, [a, b, entry])
  const water = useRef<MeshPhysicalMaterial>(null)
  const rockMesh = useRef<InstancedMesh>(null)

  useFrame(({ clock }) => {
    if (!water.current?.normalMap) return
    water.current.normalMap.offset.set(
      clock.elapsedTime * 0.012,
      clock.elapsedTime * 0.008,
    )
  })

  const matrices = useMemo(() => {
    const up = new Vector3(0, 1, 0)
    const make = (
      x: number,
      y: number,
      z: number,
      yaw: number,
      sx: number,
      sy: number,
      sz: number,
    ) =>
      new Matrix4().compose(
        new Vector3(x, y, z),
        new Quaternion().setFromAxisAngle(up, yaw),
        new Vector3(sx, sy, sz),
      )
    return {
      rockMatrices: rocks.map(({ x, z, size, yaw, lean }) =>
        make(x, 0.82, z, yaw, size * 1.2, size * 0.62 * lean, size),
      ),
      // 바위 윗면에 군데군데 얹힌 눈과, 돌 테두리 위의 얇은 눈 자락.
      capMatrices: rocks.flatMap(({ x, z, size, yaw, lean }, index) =>
        ((index * 37) % 100) / 100 < snow
          ? [
              make(
                x,
                0.82 + size * 0.62 * lean * 0.78,
                z,
                yaw,
                size * 1.0,
                size * 0.2 * lean,
                size * 0.82,
              ),
            ]
          : [],
      ),
      curbMatrices: outline(
        a + BATH.curb * 0.5,
        b + BATH.curb * 0.5,
        44,
      ).flatMap((point, index) =>
        ((index * 53) % 100) / 100 < snow * 0.4 &&
        !(point.x < 0 && Math.abs(-point.y - entry.z) < entry.halfWidth + 1.4)
          ? [
              make(
                point.x,
                CURB_HEIGHT + 0.01,
                -point.y,
                index * 1.7,
                0.55 + ((index * 29) % 10) / 14,
                0.05,
                0.28 + ((index * 17) % 10) / 40,
              ),
            ]
          : [],
      ),
    }
  }, [rocks, snow, a, b, entry])

  return (
    <group>
      <mesh geometry={ground} position-y={0.06}>
        <meshStandardMaterial color="#16444f" roughness={0.6} />
      </mesh>
      <mesh geometry={waterGeometry} position-y={BATH.water}>
        <meshPhysicalMaterial
          ref={water}
          color={waterColor}
          emissive={waterGlow}
          emissiveIntensity={0.55}
          transparent
          opacity={0.92}
          roughness={0.28}
          envMapIntensity={0.45}
          normalMap={ripples}
          normalScale={new Vector2(0.9, 0.9)}
        />
      </mesh>
      <mesh geometry={curb} castShadow receiveShadow>
        <meshStandardMaterial {...stone} color="#9a949c" roughness={1} />
      </mesh>
      <instancedMesh
        ref={rockMesh}
        args={[undefined, undefined, rocks.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
        onUpdate={(mesh) => {
          matrices.rockMatrices.forEach((m, index) =>
            mesh.setMatrixAt(index, m),
          )
          mesh.instanceMatrix.needsUpdate = true
        }}
      >
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial {...stone} color="#8b858f" roughness={1} />
      </instancedMesh>
      {[matrices.capMatrices, matrices.curbMatrices].map((list, kind) =>
        list.length ? (
          <instancedMesh
            key={kind}
            args={[undefined, undefined, list.length]}
            receiveShadow
            frustumCulled={false}
            material={SOFT_SNOW}
            onUpdate={(mesh) => {
              list.forEach((m, index) => mesh.setMatrixAt(index, m))
              mesh.instanceMatrix.needsUpdate = true
            }}
          >
            <sphereGeometry args={[1, 14, 8]} />
          </instancedMesh>
        ) : null,
      )}
    </group>
  )
}

/** 물 위에 뜬 나무통(오케). 안에 수건, 술상 등이 들어간다. */
function Oke({
  contents,
  scale = 1,
}: {
  contents?: 'towels' | 'empty'
  scale?: number
}) {
  const wood = useSurface('wood')
  return (
    <group scale={scale}>
      <mesh castShadow>
        <cylinderGeometry args={[0.62, 0.5, 0.46, 28, 1, true]} />
        <meshStandardMaterial
          {...wood}
          color="#efc58d"
          roughness={0.9}
          side={DoubleSide}
        />
      </mesh>
      <mesh position-y={-0.2} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.5, 24]} />
        <meshStandardMaterial {...wood} color="#a97a4c" />
      </mesh>
      {[0.13, -0.13].map((y) => (
        <mesh key={y} position-y={y} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.575 - y * 0.25, 0.017, 6, 28]} />
          <meshStandardMaterial
            color="#3a2c22"
            roughness={0.6}
            metalness={0.3}
          />
        </mesh>
      ))}
      {contents === 'towels' && (
        <group position-y={-0.1}>
          {[0, 1, 2].map((layer) => (
            <mesh
              key={layer}
              position={[0.02 * layer, 0.06 + layer * 0.115, 0]}
              rotation-y={0.2 + layer * 0.55}
              castShadow
            >
              <boxGeometry args={[0.5, 0.1, 0.3]} />
              <meshStandardMaterial
                color={layer === 1 ? '#e9d6b4' : '#f2ecde'}
                roughness={1}
              />
            </mesh>
          ))}
          <mesh position={[0.18, 0.4, 0.05]} rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.07, 0.07, 0.36, 12]} />
            <meshStandardMaterial color="#e0efe9" roughness={1} />
          </mesh>
        </group>
      )}
    </group>
  )
}

/** 물 위에 떠 있는 술상: 붉은 칠 쟁반에 도쿠리와 잔. */
function SakeTray() {
  return (
    <group>
      <mesh castShadow>
        <boxGeometry args={[0.78, 0.05, 0.46]} />
        <meshStandardMaterial color="#6f1f1a" roughness={0.35} />
      </mesh>
      <mesh position={[-0.2, 0.14, 0]} castShadow>
        <cylinderGeometry args={[0.065, 0.085, 0.2, 12]} />
        <meshStandardMaterial color="#ece7dd" roughness={0.3} />
      </mesh>
      <mesh position={[-0.2, 0.27, 0]}>
        <cylinderGeometry args={[0.028, 0.045, 0.08, 10]} />
        <meshStandardMaterial color="#ece7dd" roughness={0.3} />
      </mesh>
      {[0.12, 0.28].map((x) => (
        <mesh key={x} position={[x, 0.065, x === 0.12 ? 0.07 : -0.06]}>
          <cylinderGeometry args={[0.05, 0.035, 0.05, 12]} />
          <meshStandardMaterial color="#e6e1d6" roughness={0.3} />
        </mesh>
      ))}
    </group>
  )
}

/** 천천히 떠다니는 물건들. 탕 안쪽에서만 맴돈다. */
const FLOATERS: {
  kind: 'towels' | 'empty' | 'sake'
  rx: number
  rz: number
  speed: number
  phase: number
  scale?: number
}[] = [
  { kind: 'towels', rx: 4.8, rz: 2.3, speed: 0.07, phase: 0.4, scale: 1.25 },
  { kind: 'towels', rx: 3.2, rz: 1.6, speed: -0.05, phase: 2.6, scale: 1.1 },
  { kind: 'empty', rx: 5.6, rz: 2.8, speed: 0.045, phase: 4.1, scale: 1 },
  { kind: 'sake', rx: 4.2, rz: 2.0, speed: -0.06, phase: 1.5 },
]

function Floaters() {
  const group = useRef<Group>(null)
  useFrame(({ clock }) => {
    const time = clock.elapsedTime
    group.current?.children.forEach((child, index) => {
      const { rx, rz, speed, phase } = FLOATERS[index]
      const angle = phase + time * speed
      child.position.set(
        Math.cos(angle) * rx,
        BATH.water + 0.07 + Math.sin(time * 1.3 + phase * 3) * 0.012,
        Math.sin(angle) * rz,
      )
      child.rotation.y = phase + time * speed * 0.8
      child.rotation.z = Math.sin(time * 0.9 + phase) * 0.025
    })
  })
  return (
    <group ref={group}>
      {FLOATERS.map((item, index) => (
        <group key={index}>
          {item.kind === 'sake' ? (
            <SakeTray />
          ) : (
            <Oke contents={item.kind} scale={item.scale} />
          )}
        </group>
      ))}
    </group>
  )
}

/** 시시오도시: 물이 차면 기울어 대나무 소리를 내는 장치. */
function ShishiOdoshi() {
  const arm = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (!arm.current) return
    const phase = (clock.elapsedTime % 5) / 5
    // 천천히 차오르다(기울기 감소) 순식간에 뒤집히는 움직임.
    arm.current.rotation.z =
      phase < 0.82 ? 0.12 - phase * 0.1 : -0.1 + ((phase - 0.82) / 0.18) * 0.62
  })
  return (
    <group>
      {[-0.34, 0.34].map((x) => (
        <mesh key={x} position={[x, 0.55, 0]} castShadow>
          <boxGeometry args={[0.12, 1.1, 0.12]} />
          <meshStandardMaterial color="#4f3a2a" roughness={0.95} />
        </mesh>
      ))}
      <mesh position={[0, 1.0, 0]}>
        <boxGeometry args={[0.86, 0.09, 0.1]} />
        <meshStandardMaterial color="#4f3a2a" roughness={0.95} />
      </mesh>
      <group ref={arm} position={[0, 0.82, 0]}>
        <mesh
          rotation-z={Math.PI / 2 - 0.15}
          position={[0.12, 0, 0]}
          castShadow
        >
          <cylinderGeometry args={[0.07, 0.075, 0.66, 10]} />
          <meshStandardMaterial color="#b5bd77" roughness={0.55} />
        </mesh>
      </group>
      <mesh position={[0.34, 1.3, 0]} rotation-z={-0.9}>
        <cylinderGeometry args={[0.05, 0.05, 0.8, 8]} />
        <meshStandardMaterial color="#9aa660" roughness={0.6} />
      </mesh>
      <mesh position={[0.62, 0.95, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 0.55, 5]} />
        <meshBasicMaterial color="#cfe9f2" transparent opacity={0.65} />
      </mesh>
    </group>
  )
}

/** 탕 옆 벗어둔 곳: 낮은 벤치, 수건, 물통. */
function Datsuijo() {
  const wood = useSurface('wood')
  return (
    <group>
      <mesh position-y={0.42} castShadow receiveShadow>
        <boxGeometry args={[2.6, 0.1, 0.8]} />
        <meshStandardMaterial {...wood} color="#9b7248" roughness={0.95} />
      </mesh>
      {[-1.1, 1.1].map((x) => (
        <mesh key={x} position={[x, 0.2, 0]}>
          <boxGeometry args={[0.1, 0.4, 0.7]} />
          <meshStandardMaterial {...wood} color="#7a5638" />
        </mesh>
      ))}
      {[-0.7, -0.05, 0.6].map((x, index) => (
        <mesh key={x} position={[x, 0.52, 0]} rotation-y={index * 0.3}>
          <boxGeometry args={[0.55, 0.1, 0.34]} />
          <meshStandardMaterial
            color={['#f2ecde', '#d9e4ea', '#efe0c4'][index]}
            roughness={1}
          />
        </mesh>
      ))}
      <group position={[1.7, 0.2, 0.4]}>
        <Oke contents="empty" scale={0.62} />
      </group>
      <group position={[-1.7, 0.2, 0.2]} rotation-y={1}>
        <Oke contents="empty" scale={0.62} />
      </group>
    </group>
  )
}

export function OnsenBath() {
  return (
    <group>
      <Pool />
      <EntrySteps />
      <Floaters />
      <StoneSpout x={9.7} z={1.5} aim={Math.PI} />

      <group position={[9.4, 0, 6.6]} rotation-y={-0.4}>
        <ShishiOdoshi />
      </group>

      {/* 탈의 쉼터 */}
      <group position={ONSEN_BENCH_POSITION} rotation-y={Math.PI / 2}>
        <Datsuijo />
      </group>

      {/* 탕 위로 피어오르는 김 */}
      <SteamPlume
        position={[0, 1.05, 0]}
        radius={8.4}
        height={7.2}
        count={170}
        size={2.6}
        opacity={0.4}
        seed={3}
      />
      <SteamPlume
        position={[0.5, 1.05, 0.5]}
        radius={4.2}
        height={9}
        count={70}
        size={2.2}
        opacity={0.4}
        speed={0.07}
        seed={9}
      />

      <PooledLight
        position={[-9.6, 2.2, 6.2]}
        color="#ffb766"
        intensity={13}
        distance={9}
      />
      <PooledLight
        position={[10.6, 2.2, -6.4]}
        color="#ffb766"
        intensity={12}
        distance={9}
      />
      <PooledLight
        position={[0, 1.6, -3.2]}
        color="#7fd0d0"
        intensity={8}
        distance={9}
      />
    </group>
  )
}
