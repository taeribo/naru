import { useMemo } from 'react'
import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  Matrix4,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three'
import type { BufferGeometry } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Architecture } from './EntranceArchitecture'
import { snowMaterial } from './snow'
import { KOMAINU, SANDO_LANTERNS } from './plazaGardenLayout'
import { projectSurfaceUvs, useSurface } from './surfaces'

type Triple = [number, number, number]

function part(
  geometry: BufferGeometry,
  position: Triple,
  scale: Triple = [1, 1, 1],
  rotation: Triple = [0, 0, 0],
) {
  const piece = geometry.clone()
  piece.applyMatrix4(
    new Matrix4().compose(
      new Vector3(...position),
      new Quaternion().setFromEuler(new Euler(...rotation)),
      new Vector3(...scale),
    ),
  )
  return piece
}

const MANE_CURLS = 9

/**
 * 웅크려 앉은 사자개 석상 하나를 지오메트리 하나로 합친다. 정면은 +z.
 * 받침 위에 뒷다리로 앉고 앞다리를 세우며, 갈기는 머리를 두른 원뿔 고리로 표현한다.
 * open이면 아래턱을 벌린다(아), 아니면 입을 다문다(훔).
 */
function buildKomainu(open: boolean) {
  const body = new SphereGeometry(1, 12, 9)
  const leg = new CylinderGeometry(0.085, 0.1, 1, 8)
  const ear = new ConeGeometry(0.1, 0.3, 6)
  const pieces: BufferGeometry[] = [
    // 받침
    part(new BoxGeometry(1.05, 0.42, 1.35), [0, 0.21, 0]),
    part(new BoxGeometry(0.88, 0.1, 1.2), [0, 0.47, 0]),
    // 뒷다리와 엉덩이, 가슴, 앞다리
    part(body, [0, 0.9, -0.27], [0.43, 0.42, 0.5]),
    part(body, [0, 1.12, 0.02], [0.34, 0.5, 0.34]),
    part(leg, [-0.17, 0.98, 0.3], [1, 1, 1], [0.08, 0, 0]),
    part(leg, [0.17, 0.98, 0.3], [1, 1, 1], [0.08, 0, 0]),
    part(body, [-0.17, 0.52, 0.36], [0.12, 0.07, 0.17]),
    part(body, [0.17, 0.52, 0.36], [0.12, 0.07, 0.17]),
    // 머리와 주둥이, 귀
    part(body, [0, 1.62, 0.17], [0.3, 0.29, 0.28]),
    part(new BoxGeometry(0.3, 0.15, 0.24), [0, 1.52, 0.42]),
    part(ear, [-0.19, 1.9, 0.12], [0.8, 0.9, 0.8], [0, 0, 0.45]),
    part(ear, [0.19, 1.9, 0.12], [0.8, 0.9, 0.8], [0, 0, -0.45]),
    // 꼬리: 등 뒤에서 말려 올라간다.
    part(
      new TorusGeometry(0.24, 0.07, 6, 14, Math.PI * 1.35),
      [0, 1.05, -0.66],
      [1, 1, 1],
      [0, Math.PI / 2, 0.2],
    ),
  ]
  // 갈기: 머리 뒤쪽을 감싸는 곱슬한 덩어리 두 겹(얼굴 앞은 비워 표정이 보이게 한다).
  for (let index = 0; index < MANE_CURLS; index += 1) {
    const angle = Math.PI * 0.15 + (index / (MANE_CURLS - 1)) * Math.PI * 1.7
    const radius = 0.37
    pieces.push(
      part(
        body,
        [Math.cos(angle) * radius, 1.62 + Math.sin(angle) * radius, 0.0],
        [0.13, 0.13, 0.16],
      ),
      part(
        body,
        [
          Math.cos(angle) * radius * 0.7,
          1.62 + Math.sin(angle) * radius * 0.7,
          -0.14,
        ],
        [0.15, 0.15, 0.17],
      ),
    )
  }
  // 아래턱: 벌리면 앞으로 내려가고, 다물면 주둥이에 붙는다.
  pieces.push(
    open
      ? part(
          new BoxGeometry(0.26, 0.07, 0.2),
          [0, 1.33, 0.45],
          [1, 1, 1],
          [0.5, 0, 0],
        )
      : part(new BoxGeometry(0.28, 0.07, 0.22), [0, 1.42, 0.42]),
  )
  const merged = mergeGeometries(pieces, false)
  pieces.forEach((piece) => piece.dispose())
  return projectSurfaceUvs(merged)
}

/** 머리·등·받침 윗면에 얹힌 눈. 얇게 눌린 덩어리 몇 개로 줄무늬 없이 표현한다. */
function buildSnow() {
  const lump = new SphereGeometry(1, 10, 6)
  const pieces = [
    part(lump, [0, 1.9, 0.14], [0.2, 0.05, 0.2]),
    part(lump, [0, 1.36, -0.27], [0.3, 0.06, 0.36]),
    part(lump, [0, 1.62, -0.26], [0.18, 0.05, 0.12]),
    part(lump, [0, 0.505, 0.0], [0.4, 0.04, 0.55]),
    part(lump, [0.36, 1.98, 0.0], [0.1, 0.04, 0.1]),
    part(lump, [-0.36, 1.98, 0.0], [0.1, 0.04, 0.1]),
  ]
  const merged = mergeGeometries(pieces, false)
  pieces.forEach((piece) => piece.dispose())
  return merged
}

const SCALE = 1.3

/** 도리이 안쪽에서 길을 지키는 코마이누 한 쌍과, 참배로 양옆의 석등 열. */
export function SandoGuardians() {
  const stone = useSurface('stone')
  const statues = useMemo(() => [buildKomainu(true), buildKomainu(false)], [])
  const snow = useMemo(buildSnow, [])
  return (
    <group>
      {KOMAINU.map(({ x, z, yaw, open }) => {
        const geometry = statues[open ? 0 : 1]
        return (
          <mesh
            key={`${x}:${z}`}
            geometry={geometry}
            position={[x, 0, z]}
            rotation-y={yaw}
            scale={SCALE}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial
              {...stone}
              color="#aaa8ae"
              emissive="#2e2a36"
              emissiveIntensity={0.7}
              roughness={1}
            />
            <mesh geometry={snow} material={snowMaterial} receiveShadow />
          </mesh>
        )
      })}
      {SANDO_LANTERNS.map(({ x, z, yaw }) => (
        <Architecture
          key={`${x}:${z}`}
          model="stone-lantern"
          position={[x, 0, z]}
          scale={1.0}
          yaw={yaw}
        />
      ))}
    </group>
  )
}
