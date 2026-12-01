import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { Material, Mesh, ShaderMaterial } from 'three'
import type { Object3D, Texture } from 'three'

/** 장면이 자리를 잡은 뒤(프레임) 한 번 재질을 합친다. 늦게 붙는 물체가 없는 시점이다. */
const MERGE_AT_FRAME = 20

/**
 * 프레임 중에 재질 값을 바꾸는 물체는 이 표시를 달아 합치기에서 뺀다.
 * (합치면 같은 모양의 다른 물체까지 함께 변한다.)
 */
export const UNIQUE_MATERIAL = { unique: true }

const TEXTURE_KEYS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'aoMap',
  'emissiveMap',
  'alphaMap',
  'bumpMap',
  'lightMap',
  'envMap',
] as const

type Loose = Record<string, unknown>

function textureId(value: unknown) {
  return value ? (value as Texture).uuid : ''
}

/** 화면에 같은 결과를 내는 재질끼리 같은 문자열이 되게 한다. 합칠 수 없으면 null. */
function signature(material: Material): string | null {
  if (
    material instanceof ShaderMaterial ||
    material.userData.unique ||
    material.onBeforeCompile !== Material.prototype.onBeforeCompile ||
    material.customProgramCacheKey !== Material.prototype.customProgramCacheKey
  ) {
    return null
  }
  const loose = material as unknown as Loose
  if (
    !/^Mesh(Standard|Physical|Basic|Lambert|Phong)Material$/.test(material.type)
  )
    return null
  const parts: unknown[] = [material.type]
  // 값으로 비교할 속성. 없는 속성은 undefined로 같게 취급된다.
  for (const key of [
    'roughness',
    'metalness',
    'opacity',
    'transparent',
    'side',
    'shadowSide',
    'flatShading',
    'vertexColors',
    'fog',
    'toneMapped',
    'depthWrite',
    'depthTest',
    'alphaTest',
    'alphaToCoverage',
    'blending',
    'wireframe',
    'envMapIntensity',
    'emissiveIntensity',
    'aoMapIntensity',
    'bumpScale',
    'clearcoat',
    'clearcoatRoughness',
    'transmission',
    'ior',
    'sheen',
    'polygonOffset',
    'polygonOffsetFactor',
    'polygonOffsetUnits',
    'dithering',
  ]) {
    parts.push(loose[key])
  }
  for (const key of ['color', 'emissive'] as const) {
    parts.push(
      (loose[key] as { getHex?: () => number } | undefined)?.getHex?.(),
    )
  }
  const normalScale = loose.normalScale as { x: number; y: number } | undefined
  parts.push(normalScale?.x, normalScale?.y)
  for (const key of TEXTURE_KEYS) parts.push(textureId(loose[key]))
  return parts.join('|')
}

function mergeMaterials(root: Object3D) {
  const shared = new Map<string, Material>()
  root.traverse((object) => {
    if (!(object instanceof Mesh) || Array.isArray(object.material)) return
    const key = signature(object.material)
    if (key === null) return
    const found = shared.get(key)
    if (!found) shared.set(key, object.material)
    else object.material = found
  })
}

/**
 * 장면에 같은 모양의 재질이 수백 개 따로 만들어져 있다(약 1000개 → 300개 안팎).
 * 재질이 바뀔 때마다 셰이더와 유니폼을 다시 설정하느라 CPU가 먼저 한계에 닿으므로,
 * 값이 완전히 같은 재질을 하나로 합친다. 화면은 달라지지 않는다.
 */
export function ShareMaterials() {
  const frame = useRef(0)
  useFrame(({ scene }) => {
    if (frame.current > MERGE_AT_FRAME) return
    frame.current += 1
    if (frame.current === MERGE_AT_FRAME) mergeMaterials(scene)
  })
  return null
}
