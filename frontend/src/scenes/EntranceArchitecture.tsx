import { useGLTF } from '@react-three/drei'
import { useEffect, useMemo } from 'react'
import {
  Color,
  ConeGeometry,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  Vector2,
} from 'three'
import type { BufferGeometry } from 'three'
import { createSnowCap, snowMaterial } from './snow'
import { SnowCap } from './SnowCap'
import { projectSurfaceUvs, useSurface } from './surfaces'
import { Torii } from './Torii'
import { TORII_Z } from './terrain'

type Model = 'shrine-hall' | 'tea-house' | 'stone-lantern' | 'mossy-boulders'
type Position = [number, number, number]

export function Architecture({
  model,
  position,
  scale = 1,
  yaw = 0,
}: {
  model: Model
  position: Position
  scale?: number
  yaw?: number
}) {
  const { scene } = useGLTF(`/models/shrine-preview/${model}.glb`)
  const wood = useSurface('wood')
  const stone = useSurface('stone')
  const roof = useSurface('roof')
  const object = useMemo(() => {
    const copy = scene.clone()
    const materials = new Map<MeshStandardMaterial, MeshStandardMaterial>()
    const geometries = new Map<BufferGeometry, BufferGeometry>()
    const caps: { source: Mesh; cap: Mesh }[] = []
    copy.traverse((child) => {
      if (!(child instanceof Mesh)) return
      const convert = (original: MeshStandardMaterial) => {
        const cached = materials.get(original)
        if (cached) return cached
        const material = original.clone()
        const surface =
          original.name === 'stone'
            ? stone
            : original.name === 'tile'
              ? roof
              : wood
        if (
          ['stone', 'tile', 'wood', 'timber', 'vermilion'].includes(
            original.name,
          )
        ) {
          if (original.name !== 'vermilion') {
            material.map = surface.map
            material.color.lerp(new Color('#e7d8c8'), 0.52)
          }
          material.normalMap = surface.normalMap
          material.roughnessMap = surface.roughnessMap
          material.normalScale.setScalar(
            original.name === 'vermilion' ? 0.24 : 0.5,
          )
          material.roughness = 0.94
        }
        if (original.name === 'vermilion') material.color.set('#b04c36')
        if (original.name === 'plaster') material.color.set('#c7b496')
        if (original.name === 'paper') {
          material.color.set('#e1bc88')
          material.emissive.set('#ff9d40')
          material.emissiveIntensity = model === 'stone-lantern' ? 1.06 : 0.76
        }
        materials.set(original, material)
        return material
      }
      if (!child.geometry.hasAttribute('uv')) {
        const source = child.geometry
        let geometry = geometries.get(source)
        if (!geometry) {
          geometry = projectSurfaceUvs(source.clone())
          geometries.set(source, geometry)
        }
        child.geometry = geometry
      }
      const original = Array.isArray(child.material)
        ? child.material[0]
        : child.material
      const roofOrStone =
        original.name === 'tile' ||
        (model === 'mossy-boulders' && original.name === 'concrete') ||
        (model === 'stone-lantern' && original.name === 'stone')
      if (roofOrStone) {
        child.geometry.computeBoundingBox()
        const bounds = child.geometry.boundingBox!
        const range = bounds.max.y - bounds.min.y
        const capGeometry = createSnowCap(
          child.geometry,
          model === 'mossy-boulders' ? 0.12 : 0.1,
          roofOrStone && original.name === 'tile'
            ? -Infinity
            : bounds.min.y + range * 0.42,
        )
        if (capGeometry.attributes.position.count) {
          const cap = new Mesh(capGeometry, snowMaterial)
          cap.receiveShadow = true
          caps.push({ source: child, cap })
        } else capGeometry.dispose()
      }
      child.material = Array.isArray(child.material)
        ? child.material.map(convert)
        : convert(child.material)
      child.castShadow = model !== 'stone-lantern'
      child.receiveShadow = true
    })
    for (const { source, cap } of caps) source.add(cap)
    return { copy, materials, geometries, caps }
  }, [model, roof, scene, stone, wood])

  useEffect(
    () => () => {
      object.materials.forEach((material) => material.dispose())
      object.geometries.forEach((geometry) => geometry.dispose())
      object.caps.forEach(({ cap }) => cap.geometry.dispose())
    },
    [object],
  )
  return (
    <primitive
      object={object.copy}
      position={position}
      scale={scale}
      rotation-y={yaw}
    />
  )
}

const BAMBOO_STALKS = [
  {
    x: -0.27,
    z: 0.08,
    height: 1.65,
    radius: 0.13,
    tilt: 0.11,
    color: '#52643b',
  },
  {
    x: 0.01,
    z: -0.16,
    height: 2.25,
    radius: 0.15,
    tilt: -0.035,
    color: '#647649',
  },
  { x: 0.27, z: 0.1, height: 1.93, radius: 0.12, tilt: -0.1, color: '#71834c' },
] as const

function bambooGeometry(height: number, radius: number) {
  const profile = [new Vector2(0, 0), new Vector2(radius * 1.08, 0)]
  for (let y = 0.34; y < height - 0.28; y += 0.37) {
    const width = radius * (1.08 - 0.15 * (y / height))
    profile.push(
      new Vector2(width, y - 0.018),
      new Vector2(width * 1.09, y),
      new Vector2(width, y + 0.026),
    )
  }
  profile.push(
    new Vector2(radius * 0.92, height),
    new Vector2(radius * 0.7, height),
    new Vector2(radius * 0.69, height - 0.24),
    new Vector2(0, height - 0.24),
  )
  const segments = 20
  const geometry = new LatheGeometry(profile, segments)
  const position = geometry.attributes.position
  for (let index = 0; index < position.count; index++) {
    if (position.getY(index) >= height - 0.0001) {
      position.setY(index, height + position.getX(index) * 0.7)
    }
  }
  geometry.computeVertexNormals()

  // Lathe indices are ordered by slice. Give the cut lip and the hollow separate finishes.
  const edges = profile.length - 1
  const indices = geometry.getIndex()!.array
  const skin: number[] = []
  const lip: number[] = []
  const hollow: number[] = []
  for (let slice = 0; slice < segments; slice++) {
    const start = slice * edges * 6
    const cut = start + (edges - 3) * 6
    skin.push(...indices.slice(start, cut))
    lip.push(...indices.slice(cut, cut + 6))
    hollow.push(...indices.slice(cut + 6, start + edges * 6))
  }
  geometry.setIndex([...skin, ...lip, ...hollow])
  geometry.addGroup(0, skin.length, 0)
  geometry.addGroup(skin.length, lip.length, 1)
  geometry.addGroup(skin.length + lip.length, hollow.length, 2)
  return geometry
}

function Kadomatsu({ x, z, yaw }: { x: number; z: number; yaw: number }) {
  const wood = useSurface('wood')
  const stalks = useMemo(
    () =>
      BAMBOO_STALKS.map(({ height, radius }) => bambooGeometry(height, radius)),
    [],
  )
  return (
    <group position={[x, 0, z]} rotation-y={yaw}>
      <mesh position-y={0.29} castShadow receiveShadow>
        <cylinderGeometry args={[0.51, 0.59, 0.58, 24]} />
        <meshStandardMaterial {...wood} color="#8e7350" roughness={0.96} />
      </mesh>
      {[0.17, 0.21, 0.44, 0.48].map((height) => (
        <mesh key={height} position-y={height} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.59 - height * 0.14, 0.014, 5, 28]} />
          <meshStandardMaterial color="#c0a574" roughness={1} />
        </mesh>
      ))}
      {BAMBOO_STALKS.map(({ x, z, tilt, color }, index) => (
        <mesh
          key={x}
          geometry={stalks[index]}
          position={[x, 0.44, z]}
          rotation-z={tilt}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            attach="material-0"
            color={color}
            roughness={0.74}
          />
          <meshStandardMaterial
            attach="material-1"
            color="#d6bd81"
            roughness={0.94}
          />
          <meshStandardMaterial
            attach="material-2"
            color="#65553b"
            roughness={1}
          />
        </mesh>
      ))}
    </group>
  )
}

function FestivalLantern({ position }: { position: Position }) {
  const wood = useSurface('wood')
  const lanternRoof = useMemo(() => new ConeGeometry(0.46, 0.35, 4), [])
  return (
    <group position={position}>
      <mesh position-y={1.14} castShadow>
        <boxGeometry args={[0.13, 2.28, 0.13]} />
        <meshStandardMaterial {...wood} color="#97705a" roughness={0.91} />
      </mesh>
      <mesh position-y={2.48} castShadow>
        <boxGeometry args={[0.48, 0.61, 0.47]} />
        <meshStandardMaterial
          color="#ffe2a0"
          emissive="#ff9f48"
          emissiveIntensity={1.55}
          roughness={1}
        />
      </mesh>
      <mesh
        geometry={lanternRoof}
        position-y={2.93}
        rotation-y={Math.PI / 4}
        castShadow
      >
        <meshStandardMaterial {...wood} color="#634232" roughness={0.9} />
        <SnowCap source={lanternRoof} thickness={0.065} />
      </mesh>
      {[-1, 1].flatMap((x) =>
        [-1, 1].map((z) => (
          <mesh key={x + ':' + z} position={[x * 0.245, 2.47, z * 0.24]}>
            <boxGeometry args={[0.04, 0.71, 0.04]} />
            <meshStandardMaterial color="#553926" roughness={0.94} />
          </mesh>
        )),
      )}
    </group>
  )
}

export function EntranceArchitecture() {
  return (
    <group>
      <Torii />
      <Kadomatsu x={-5.7} z={TORII_Z + 1.15} yaw={-0.24} />
      <Kadomatsu x={5.7} z={TORII_Z + 1.15} yaw={0.31} />
      <FestivalLantern position={[-11.2, 0, 17.2]} />
      <FestivalLantern position={[12.4, 0, 16.1]} />
      <FestivalLantern position={[-8.4, 0, 3.7]} />
      <FestivalLantern position={[9.8, 0, 1.15]} />
    </group>
  )
}
