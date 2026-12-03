import { pineSnow, propSnow, snowProgramKey } from './snow'
import { useMemo } from 'react'
import { CylinderGeometry, DoubleSide } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { ContactShade } from './ContactShade'
import { createShrubGeometry } from './shrubGeometry'
import { useSurface } from './surfaces'
import { STAIRS } from './terrain'

const GARDEN_GROUPS = [
  [-13.9, STAIRS.bottomZ + 6.6],
  [13.9, STAIRS.bottomZ + 6.6],
] as const

function buildGarden() {
  const stone = GARDEN_GROUPS.map(([x, z]) =>
    new CylinderGeometry(1.72, 1.92, 0.38, 9).translate(x, 0.19, z),
  )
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
  const layers = {
    stone: mergeGeometries(stone),
    plants: mergeGeometries(plants),
  }
  for (const geometry of [...stone, ...plants]) geometry.dispose()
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
    </>
  )
}
