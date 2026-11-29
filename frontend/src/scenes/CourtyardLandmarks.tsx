import { pineSnow, propSnow, snowProgramKey } from './snow'
import { useMemo } from 'react'
import { BoxGeometry, ConeGeometry, CylinderGeometry, DoubleSide } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { ContactShade } from './ContactShade'
import { createShrubGeometry } from './shrubGeometry'
import { useSurface } from './surfaces'
import { STAIRS, ZONES } from './terrain'

const GARDEN_GROUPS = [
  [-8.6, STAIRS.bottomZ + 6.6],
  [8.6, STAIRS.bottomZ + 6.6],
  [-10.1, 20.8],
  [10.8, 19.5],
  [ZONES.fortune[0] - 4.2, ZONES.fortune[1] + 3.2],
] as const

function buildGarden() {
  const stone = GARDEN_GROUPS.flatMap(([x, z]) => [
    new CylinderGeometry(1.72, 1.92, 0.38, 9).translate(x, 0.19, z),
    new BoxGeometry(0.41, 0.5, 0.41).translate(x - 0.57, 0.55, z + 0.62),
    new ConeGeometry(0.43, 0.21, 4)
      .rotateY(Math.PI / 4)
      .translate(x - 0.57, 1.14, z + 0.62),
  ])
  const shrub = createShrubGeometry()
  const plants = GARDEN_GROUPS.flatMap(([x, z]) => [
    shrub
      .clone()
      .scale(0.94, 0.54, 0.86)
      .translate(x + 0.61, 0.48, z + 0.15),
    shrub
      .clone()
      .scale(0.85, 0.48, 0.67)
      .translate(x - 0.57, 0.52, z - 0.4),
  ])
  shrub.dispose()
  const paper = GARDEN_GROUPS.map(([x, z]) =>
    new BoxGeometry(0.41, 0.3, 0.41).translate(x - 0.57, 0.93, z + 0.62),
  )
  const layers = {
    stone: mergeGeometries(stone),
    plants: mergeGeometries(plants),
    paper: mergeGeometries(paper),
  }
  for (const geometry of [...stone, ...plants, ...paper]) geometry.dispose()
  return layers
}

export function CourtyardLandmarks() {
  const stone = useSurface('stone')
  const garden = useMemo(buildGarden, [])

  return (
    <>
      {GARDEN_GROUPS.map(([x, z]) => (
        <group key={x} position={[x, 0, z]}>
          <ContactShade width={5} depth={4.1} />
        </group>
      ))}
      <mesh geometry={garden.stone}>
        <meshStandardMaterial
          {...stone}
          color="#aa9c8f"
          roughness={1}
          onBeforeCompile={propSnow}
          customProgramCacheKey={snowProgramKey}
        />
      </mesh>
      <mesh geometry={garden.plants}>
        <meshStandardMaterial
          vertexColors
          side={DoubleSide}
          roughness={0.87}
          onBeforeCompile={pineSnow}
          customProgramCacheKey={snowProgramKey}
        />
      </mesh>
      <mesh geometry={garden.paper}>
        <meshStandardMaterial
          color="#ffe2b0"
          emissive="#efaa58"
          emissiveIntensity={0.65}
        />
      </mesh>
    </>
  )
}
