import { useTexture } from '@react-three/drei'
import { useMemo } from 'react'
import type { BufferGeometry } from 'three'
import { IS_PHONE } from './device'
import {
  BufferAttribute,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three'

const SURFACES = ['stone', 'wood', 'bark', 'roof'] as const
type Surface = (typeof SURFACES)[number]
const FILES = Object.fromEntries(
  SURFACES.map((surface) => [
    surface,
    ['base', 'normal', 'roughness'].map(
      (channel) => `/textures/courtyard/${surface}-${channel}.jpg`,
    ),
  ]),
) as Record<Surface, string[]>

export function preloadSurfaces() {
  for (const surface of SURFACES) useTexture.preload(FILES[surface])
}

export function useSurface(surface: Surface) {
  const [map, normalMap, roughnessMap] = useTexture(FILES[surface])
  return useMemo(() => {
    map.colorSpace = SRGBColorSpace
    normalMap.colorSpace = roughnessMap.colorSpace = NoColorSpace
    for (const texture of [map, normalMap, roughnessMap]) {
      texture.wrapS = texture.wrapT = RepeatWrapping
      // 휴대폰은 2배 해상도에서 비스듬한 바닥·지붕 결이 흐려 보이지 않게 더 높인다.
      texture.anisotropy = IS_PHONE ? 8 : 4
      texture.needsUpdate = true
    }
    return { map, normalMap, roughnessMap }
  }, [map, normalMap, roughnessMap])
}

/** tile: 텍스처 한 장이 덮는 길이(도형 좌표). 작은 소품은 더 작게 잡아 결이 너무 커 보이지 않게 한다. */
export function projectSurfaceUvs(geometry: BufferGeometry, tile = 1.8) {
  const position = geometry.attributes.position
  const normal = geometry.attributes.normal
  const uv = new Float32Array(position.count * 2)
  for (let index = 0; index < position.count; index++) {
    const x = Math.abs(normal.getX(index))
    const y = Math.abs(normal.getY(index))
    const z = Math.abs(normal.getZ(index))
    uv[index * 2] =
      (x > y && x > z ? position.getZ(index) : position.getX(index)) / tile
    uv[index * 2 + 1] =
      (y >= x && y >= z ? position.getZ(index) : position.getY(index)) / tile
  }
  geometry.setAttribute('uv', new BufferAttribute(uv, 2))
  return geometry
}
