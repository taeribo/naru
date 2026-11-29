import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { DoubleSide, PlaneGeometry } from 'three'
import type { ShaderMaterial } from 'three'
import { ONSEN_STAIRS, ONSEN_TERRACE, WORLD_BOUNDS, inRect } from './terrain'

const START_X = -25
const END_X = 146
const WATER_Y = 0.12
const FOREST_EDGE_Z = -100
const [ONSEN_WEST, ONSEN_EAST, ONSEN_NORTH, ONSEN_SOUTH] = ONSEN_TERRACE

// Turn along the west and north edges of the terrace, outside its stair approach.
const SOUTH_BANK = [
  [START_X, WORLD_BOUNDS.minZ - 0.25],
  [WORLD_BOUNDS.maxX + 0.25, WORLD_BOUNDS.minZ - 0.25],
  [WORLD_BOUNDS.maxX + 1.8, ONSEN_STAIRS.z0 - 0.35],
  [ONSEN_WEST - 0.45, ONSEN_STAIRS.z0 - 0.35],
  [ONSEN_WEST - 0.25, ONSEN_NORTH - 0.25],
  [ONSEN_EAST + 0.25, ONSEN_NORTH - 0.25],
  [ONSEN_EAST + 2.2, ONSEN_SOUTH - 0.35],
  [END_X, ONSEN_SOUTH - 0.35],
] as const

function channel(x: number) {
  const edge = SOUTH_BANK.findIndex(([point]) => point >= x)
  if (edge <= 0) return { north: FOREST_EDGE_Z, south: SOUTH_BANK[0][1] }
  const [leftX, leftZ] = SOUTH_BANK[edge - 1]
  const [rightX, rightZ] = SOUTH_BANK[edge]
  const blend = (x - leftX) / (rightX - leftX)
  return { north: FOREST_EDGE_Z, south: leftZ + (rightZ - leftZ) * blend }
}

/** 물길이 지면에 묻히지 않게 강바닥과 둔덕을 연결한다. */
export function riverbedHeight(x: number, z: number, terrainY: number) {
  if (x < START_X || x > END_X || inRect(x, z, ONSEN_TERRACE)) return terrainY
  const banks = channel(x)
  if (z < banks.north || z > banks.south) return terrainY
  return WATER_Y - 0.3
}

export function CastleRiver() {
  const material = useRef<ShaderMaterial>(null)
  const uniforms = useMemo(() => ({ time: { value: 0 } }), [])
  const geometry = useMemo(() => {
    const samples = SOUTH_BANK.flatMap(([left], index) => {
      const right = SOUTH_BANK[index + 1]?.[0]
      if (right === undefined) return [left]
      const count = Math.max(1, Math.ceil((right - left) / 2))
      return Array.from(
        { length: count },
        (_, step) => left + (right - left) * (step / count),
      )
    })
    const shape = new PlaneGeometry(1, 1, samples.length - 1, 1)
    const uv = shape.attributes.uv
    const position = shape.attributes.position
    for (let i = 0; i < position.count; i += 1) {
      const x = samples[i % samples.length]
      uv.setX(i, (x - START_X) / (END_X - START_X))
      const { north, south } = channel(x)
      position.setXYZ(i, x, WATER_Y, north + uv.getY(i) * (south - north))
    }
    shape.computeBoundingSphere()
    return shape
  }, [])

  useFrame(({ clock }) => {
    if (material.current)
      material.current.uniforms.time.value = clock.elapsedTime
  })

  return (
    <mesh geometry={geometry}>
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        side={DoubleSide}
        vertexShader={`
          varying vec2 riverUv;
          void main() {
            riverUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `}
        fragmentShader={`
          uniform float time;
          varying vec2 riverUv;
          void main() {
            float flow = riverUv.x * 110.0 + time * 1.7;
            float band = sin(riverUv.y * 48.0 + sin(flow * 0.36) * 1.7);
            float ripples = sin(flow + riverUv.y * 12.0) * 0.5 + 0.5;
            float streak = smoothstep(0.62, 0.98, band) * ripples;
            float center = smoothstep(0.0, 0.18, riverUv.y)
              * smoothstep(0.0, 0.18, 1.0 - riverUv.y);
            vec3 water = mix(vec3(0.14, 0.22, 0.32), vec3(0.28, 0.42, 0.53), center);
            water += streak * vec3(0.09, 0.12, 0.15);
            water = mix(water, vec3(0.36, 0.34, 0.41), smoothstep(0.55, 1.0, riverUv.x) * 0.55);
            gl_FragColor = vec4(water, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `}
      />
    </mesh>
  )
}
