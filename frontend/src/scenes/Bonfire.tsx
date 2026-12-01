import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Matrix4,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three'
import type { InstancedMesh, PerspectiveCamera, PointLight } from 'three'
import { IS_PHONE } from './device'
import { BONFIRES } from './bonfireLayout'

const VERTEX = `
uniform float uTime;
uniform float uHeight;
uniform float uRadius;
uniform float uSpeed;
uniform float uScale;
uniform float uSize;
attribute vec4 aSeed;
varying float vLife;
void main() {
  float life = fract(aSeed.z + uTime * uSpeed * (0.7 + 0.3 * aSeed.w));
  float narrow = 1.0 - life * 0.75;
  vec3 p = vec3(aSeed.x * uRadius * narrow, life * uHeight, aSeed.y * uRadius * narrow);
  // 불꽃이 위로 갈수록 바람에 일렁인다.
  p.x += sin(uTime * 3.1 + aSeed.z * 23.0) * 0.14 * life;
  p.z += cos(uTime * 2.7 + aSeed.x * 19.0) * 0.14 * life;
  vec4 view = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * view;
  gl_PointSize = uSize * (1.0 - 0.55 * life) * (0.7 + 0.6 * aSeed.w) * uScale / max(-view.z, 0.5);
  vLife = life;
}
`

const FRAGMENT = `
uniform float uOpacity;
uniform vec3 uHot;
uniform vec3 uCool;
varying float vLife;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float soft = 1.0 - smoothstep(0.0, 1.0, d);
  soft *= soft;
  float alpha = soft * smoothstep(0.0, 0.08, vLife) * (1.0 - smoothstep(0.35, 1.0, vLife));
  gl_FragColor = vec4(mix(uHot, uCool, vLife), alpha * uOpacity);
}
`

interface Particles {
  count: number
  seed: number
  radius: number
  height: number
  speed: number
  size: number
  opacity: number
  hot: [number, number, number]
  cool: [number, number, number]
}

/** 올라가며 식는 불꽃·불똥 입자. 셰이더 점 하나로 그려 부담이 작다(SteamPlume과 같은 방식, 가산 혼합). */
function FireParticles({
  count,
  seed,
  radius,
  height,
  speed,
  size,
  opacity,
  hot,
  cool,
}: Particles) {
  const geometry = useMemo(() => {
    let state = seed * 7919
    const random = () => {
      state = (state * 1664525 + 1013904223) % 4294967296
      return state / 4294967296
    }
    const seeds = new Float32Array(count * 4)
    for (let index = 0; index < count; index++) {
      const angle = random() * Math.PI * 2
      const distance = Math.sqrt(random())
      seeds[index * 4] = Math.cos(angle) * distance
      seeds[index * 4 + 1] = Math.sin(angle) * distance
      seeds[index * 4 + 2] = random()
      seeds[index * 4 + 3] = random()
    }
    const result = new BufferGeometry()
    result.setAttribute(
      'position',
      new BufferAttribute(new Float32Array(count * 3), 3),
    )
    result.setAttribute('aSeed', new BufferAttribute(seeds, 4))
    result.boundingSphere = null
    return result
  }, [count, seed])
  const material = useRef<ShaderMaterial>(null)
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uHeight: { value: height },
      uRadius: { value: radius },
      uSpeed: { value: speed },
      uScale: { value: 600 },
      uSize: { value: size },
      uOpacity: { value: opacity },
      uHot: { value: hot },
      uCool: { value: cool },
    }),
    [height, radius, speed, size, opacity, hot, cool],
  )

  useFrame(({ clock, camera, size: viewport, viewport: info }) => {
    const current = material.current
    if (!current) return
    current.uniforms.uTime.value = clock.elapsedTime
    const fov = (camera as PerspectiveCamera).fov ?? 60
    current.uniforms.uScale.value =
      (viewport.height * info.dpr) / (2 * Math.tan((fov * Math.PI) / 360))
  })

  return (
    <points geometry={geometry} frustumCulled={false} renderOrder={6}>
      <shaderMaterial
        ref={material}
        vertexShader={VERTEX}
        fragmentShader={FRAGMENT}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
      />
    </points>
  )
}

const FLAME_HOT: [number, number, number] = [1, 0.86, 0.38]
const FLAME_COOL: [number, number, number] = [0.95, 0.24, 0.05]
const EMBER_HOT: [number, number, number] = [1, 0.7, 0.25]
const EMBER_COOL: [number, number, number] = [0.9, 0.2, 0.05]

const STONES = 9
const STONE_RING = 1.05
const LOGS = 6

function placeStones(mesh: InstancedMesh) {
  const matrix = new Matrix4()
  const turn = new Quaternion()
  for (let index = 0; index < STONES; index++) {
    const angle = (index / STONES) * Math.PI * 2 + 0.3
    turn.setFromAxisAngle(new Vector3(0, 1, 0), angle * 1.7)
    const size = 0.27 + ((index * 37) % 5) * 0.025
    matrix.compose(
      new Vector3(
        Math.cos(angle) * STONE_RING,
        size * 0.55,
        Math.sin(angle) * STONE_RING,
      ),
      turn,
      new Vector3(size, size * 0.8, size),
    )
    mesh.setMatrixAt(index, matrix)
  }
  mesh.instanceMatrix.needsUpdate = true
}

/** 장작을 원뿔꼴로 기대 세운다. */
function placeLogs(mesh: InstancedMesh) {
  const matrix = new Matrix4()
  const turn = new Quaternion()
  const tilt = new Quaternion()
  const lean = 0.42
  for (let index = 0; index < LOGS; index++) {
    const angle = (index / LOGS) * Math.PI * 2
    turn.setFromAxisAngle(new Vector3(0, 1, 0), -angle)
    tilt.setFromAxisAngle(new Vector3(0, 0, 1), -lean)
    turn.multiply(tilt)
    matrix.compose(
      new Vector3(Math.cos(angle) * 0.2, 0.42, Math.sin(angle) * 0.2),
      turn,
      new Vector3(1, 1, 1),
    )
    mesh.setMatrixAt(index, matrix)
  }
  mesh.instanceMatrix.needsUpdate = true
}

function Fire({ x, z, lit }: { x: number; z: number; lit: boolean }) {
  const light = useRef<PointLight>(null)
  const phase = useMemo(() => x * 0.37 + z * 0.11, [x, z])
  useFrame(({ clock }) => {
    const current = light.current
    if (!current) return
    const t = clock.elapsedTime + phase
    // 두 박자의 사인을 겹쳐 불빛이 자연스럽게 일렁이게 한다.
    current.intensity =
      30 * (0.88 + 0.08 * Math.sin(t * 7.3) + 0.06 * Math.sin(t * 12.9 + 1.7))
  })
  return (
    <group position={[x, 0, z]}>
      <instancedMesh
        args={[undefined, undefined, STONES]}
        onUpdate={placeStones}
        castShadow={false}
      >
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#6e717a" roughness={1} />
      </instancedMesh>
      <instancedMesh
        args={[undefined, undefined, LOGS]}
        onUpdate={placeLogs}
        castShadow={false}
      >
        <cylinderGeometry args={[0.1, 0.12, 1.1, 6]} />
        <meshStandardMaterial color="#2c1c14" roughness={1} />
      </instancedMesh>
      <mesh position-y={0.16} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.55, 14]} />
        <meshBasicMaterial color="#ff7a2a" />
      </mesh>
      <FireParticles
        count={IS_PHONE ? 28 : 44}
        seed={x + 5}
        radius={0.38}
        height={2.4}
        speed={0.75}
        size={1.15}
        opacity={0.8}
        hot={FLAME_HOT}
        cool={FLAME_COOL}
      />
      {!IS_PHONE && (
        <group position-y={0.4}>
          <FireParticles
            count={14}
            seed={z + 9}
            radius={0.5}
            height={3.6}
            speed={0.28}
            size={0.16}
            opacity={0.95}
            hot={EMBER_HOT}
            cool={EMBER_COOL}
          />
        </group>
      )}
      {lit && (
        <pointLight
          ref={light}
          position={[0, 1.2, 0]}
          color="#ff8a3a"
          intensity={30}
          distance={11}
        />
      )}
    </group>
  )
}

/**
 * 하츠모데의 화톳불: 돌로 두른 장작불. 불꽃과 불똥은 셰이더 입자고, 점광원은 일렁이게 한다.
 * 휴대폰에서는 첫 번째 불만 점광원을 쓰고 불똥 입자를 줄인다.
 */
export function Bonfires() {
  return (
    <group>
      {BONFIRES.map(({ x, z }, index) => (
        <Fire key={index} x={x} z={z} lit={!IS_PHONE || index === 0} />
      ))}
    </group>
  )
}
