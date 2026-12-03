import {
  BoxGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  Matrix4,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three'
import type { BufferGeometry } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** 작은 동물·물고기처럼 도형을 꼭짓점 색으로 칠해 한 덩어리로 굽는 도구. */
export type Vec3 = [number, number, number]
export interface Part {
  geometry: BufferGeometry
  color: string
  position?: Vec3
  scale?: Vec3
  rotation?: Vec3
}

export const SPHERE = new SphereGeometry(1, 10, 8)
export const CONE = new ConeGeometry(1, 1, 7, 1)
export const CYLINDER = new CylinderGeometry(1, 1, 1, 8, 1)
export const BOX = new BoxGeometry(1, 1, 1)

export function bake(parts: Part[]) {
  const matrix = new Matrix4()
  const quaternion = new Quaternion()
  const euler = new Euler()
  const baked = parts.map(
    ({
      geometry,
      color,
      position = [0, 0, 0],
      scale = [1, 1, 1],
      rotation = [0, 0, 0],
    }) => {
      const copy = geometry.clone()
      matrix.compose(
        new Vector3(...position),
        quaternion.setFromEuler(euler.set(...rotation)),
        new Vector3(...scale),
      )
      copy.applyMatrix4(matrix)
      const tint = new Color(color)
      const colors = new Float32Array(copy.attributes.position.count * 3)
      for (let index = 0; index < colors.length; index += 3) {
        colors[index] = tint.r
        colors[index + 1] = tint.g
        colors[index + 2] = tint.b
      }
      copy.setAttribute('color', new Float32BufferAttribute(colors, 3))
      return copy
    },
  )
  const merged = mergeGeometries(baked)
  baked.forEach((geometry) => geometry.dispose())
  return merged
}

export const once = <T,>(make: () => T) => {
  let value: T | undefined
  return () => (value ??= make())
}

