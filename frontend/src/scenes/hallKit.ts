import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Shape,
  ShapeGeometry,
} from 'three'
import { mergeParts } from './waterGardenKit'
import type { Part } from './waterGardenKit'

/**
 * 체험 건물(운세 수여소, 에마당, 종루, 온천 달걀 찻집)이 함께 쓰는 형태 도구.
 * 모두 코드로 만든 지오메트리이고 재질은 건물마다 몇 개로 나눠 합쳐 그린다.
 */

export interface RoofOptions {
  /** 처마 끝까지의 반폭(x)과 반깊이(z). */
  halfX: number
  halfZ: number
  /** 용마루 길이의 반(x 방향). 0이면 사모지붕, halfX와 같으면 맞배지붕. */
  ridgeHalf: number
  /** 처마에서 용마루까지 높이. */
  height: number
  /** 네 귀가 들리는 높이(처마 곡선). */
  lift: number
  /** 기와 지붕 두께(처마 끝 단면). */
  thickness?: number
  /** 경사면이 오목하게 휘는 정도. 1이면 평면. */
  curve?: number
  /** 격자 분할 수. 큰 지붕일수록 늘린다. */
  segments?: number
}

/** 지붕 윗면 높이(처마 높이 기준). u, v는 -1~1로 정규화한 x, z 위치. */
export function roofSurface(
  { halfX, ridgeHalf, height, lift, curve = 1.6 }: RoofOptions,
  u: number,
  v: number,
) {
  const ridgeU = Math.min(0.999, ridgeHalf / halfX)
  const gable = ridgeHalf >= halfX
  const across = Math.abs(v)
  const along = gable ? 0 : Math.max(0, (Math.abs(u) - ridgeU) / (1 - ridgeU))
  const edge = Math.min(1, Math.max(across, along))
  const corner = gable
    ? Math.abs(u) ** 4 * across
    : Math.min(across, Math.abs(u)) ** 3
  return height * Math.pow(1 - edge, curve) + lift * corner
}

/** 월드 좌표(x, z) 위치의 지붕 윗면 높이. */
export function roofHeightAt(options: RoofOptions, x: number, z: number) {
  return roofSurface(
    options,
    Math.max(-1, Math.min(1, x / options.halfX)),
    Math.max(-1, Math.min(1, z / options.halfZ)),
  )
}

/**
 * 처마가 휘어 오른 기와지붕. 윗면·밑면·처마 끝 띠를 한 지오메트리로 만든다.
 * 원점은 처마 높이의 중앙이다. 윗면만 위를 향하므로 SnowCap이 윗면에만 눈을 얹는다.
 */
export function templeRoof(options: RoofOptions) {
  const { halfX, halfZ, thickness = 0.24, segments = 18 } = options
  const positions: number[] = []
  const uvs: number[] = []
  const upperIndices: number[] = []
  const undersideIndices: number[] = []

  const surfaceY = (u: number, v: number) => roofSurface(options, u, v)

  const row = segments + 1
  // 0: 윗면, 1: 밑면
  for (const layer of [0, 1]) {
    for (let i = 0; i <= segments; i += 1) {
      for (let j = 0; j <= segments; j += 1) {
        const u = (i / segments) * 2 - 1
        const v = (j / segments) * 2 - 1
        const y = surfaceY(u, v) - layer * thickness
        positions.push(u * halfX, y, v * halfZ)
        uvs.push((u * 0.5 + 0.5) * halfX * 0.7, (v * 0.5 + 0.5) * halfZ * 0.7)
      }
    }
  }
  const lower = row * row
  for (let i = 0; i < segments; i += 1) {
    for (let j = 0; j < segments; j += 1) {
      const a = i * row + j
      const b = a + row
      upperIndices.push(a, a + 1, b, b, a + 1, b + 1)
      undersideIndices.push(lower + a, lower + b, lower + a + 1)
      undersideIndices.push(lower + b, lower + b + 1, lower + a + 1)
    }
  }
  // 처마 끝 띠: 테두리를 한 바퀴 돌며 윗면과 밑면을 잇는다.
  const ring: number[] = []
  for (let j = 0; j < segments; j += 1) ring.push(j)
  for (let i = 0; i < segments; i += 1) ring.push(i * row + segments)
  for (let j = segments; j > 0; j -= 1) ring.push(segments * row + j)
  for (let i = segments; i > 0; i -= 1) ring.push(i * row)
  ring.forEach((top, index) => {
    const next = ring[(index + 1) % ring.length]
    upperIndices.push(top, lower + top, next, next, lower + top, lower + next)
  })

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geometry.setIndex([...upperIndices, ...undersideIndices])
  geometry.addGroup(0, upperIndices.length, 0)
  geometry.addGroup(upperIndices.length, undersideIndices.length, 1)
  geometry.computeVertexNormals()
  return geometry
}

/** 맞배지붕 양끝의 박공 삼각 판(+z를 향함). 폭 width, 높이 height. */
export function gableEnd(width: number, height: number) {
  const shape = new Shape()
  shape.moveTo(-width / 2, 0)
  shape.lineTo(0, height)
  shape.lineTo(width / 2, 0)
  shape.closePath()
  return new ShapeGeometry(shape)
}

/** 중심과 크기로 놓는 상자 조각. */
export const box = (
  size: [number, number, number],
  position: [number, number, number],
  rotation?: [number, number, number],
): Part => ({
  geometry: new BoxGeometry(...size),
  position,
  rotation,
})

/** 바닥(y0)에서 높이 height만큼 선 둥근 기둥 조각. */
export const post = (
  x: number,
  z: number,
  y0: number,
  height: number,
  radius: number,
  tilt: [number, number] = [0, 0],
): Part => ({
  geometry: new CylinderGeometry(radius * 0.92, radius, height, 12),
  position: [x, y0 + height / 2, z],
  rotation: [tilt[0], 0, tilt[1]],
})

/** 조각들을 합친다. 비어 있으면 빈 지오메트리를 돌려준다. */
export function mergeAll(parts: Part[]) {
  if (!parts.length) return new BufferGeometry()
  return mergeParts(parts)
}
