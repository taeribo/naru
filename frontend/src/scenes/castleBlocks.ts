import { BoxGeometry, PlaneGeometry, Shape, ExtrudeGeometry } from 'three'
import type { BufferGeometry } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** 축 정렬 상자: (x0, z0)~(x1, z1)를 채우고 y0에서 height만큼 올린다. */
export function block(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y0: number,
  height: number,
) {
  const box = new BoxGeometry(
    Math.max(Math.abs(x1 - x0), 0.01),
    height,
    Math.max(Math.abs(z1 - z0), 0.01),
  )
  box.translate((x0 + x1) / 2, y0 + height / 2, (z0 + z1) / 2)
  return box
}

/** 폭 width, 높이 height의 평면. 중심 (cx, cy, cz)이고 +z를 향한다. */
export function panel(
  width: number,
  height: number,
  cx: number,
  cy: number,
  cz: number,
  repeatU = 1,
  repeatV = 1,
) {
  const plane = new PlaneGeometry(width, height)
  const uv = plane.attributes.uv
  for (let index = 0; index < uv.count; index += 1) {
    uv.setXY(index, uv.getX(index) * repeatU, uv.getY(index) * repeatV)
  }
  plane.translate(cx, cy, cz)
  return plane
}

/**
 * 박공 지붕: 능선이 x 방향이고, 단면은 두께가 있는 삼각형이다. halfD는 처마까지의 반 깊이.
 * 원점은 처마 높이의 중앙이다.
 */
export function gableRoof(
  width: number,
  halfD: number,
  ridge: number,
  thickness = 0.22,
) {
  const shape = new Shape()
  shape.moveTo(-halfD, 0)
  shape.lineTo(0, ridge)
  shape.lineTo(halfD, 0)
  shape.lineTo(halfD - thickness * 1.2, -thickness)
  shape.lineTo(0, ridge - thickness * 1.5)
  shape.lineTo(-halfD + thickness * 1.2, -thickness)
  shape.closePath()
  const geometry = new ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: false,
  })
  // 단면은 xy 평면, 압출은 z. 능선을 x로 눕힌다.
  geometry.rotateY(Math.PI / 2)
  geometry.translate(-width / 2, 0, 0)
  return geometry
}

export function merge(parts: BufferGeometry[]) {
  return mergeGeometries(parts)
}
