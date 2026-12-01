import { useMemo } from 'react'
import {
  BoxGeometry,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Matrix4,
  Shape,
  ShapeGeometry,
  Vector3,
} from 'three'
import type { BufferGeometry, InstancedMesh } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Architecture } from './EntranceArchitecture'
import { GardenPines } from './GardenPines'
import type { PinePlacement } from './GardenPines'
import { CherryTree } from './CherryTree'
import { ContactShade } from './ContactShade'
import { SnowCap } from './SnowCap'
import { PathLights } from './PathLights'
import { createShrubGeometry } from './shrubGeometry'
import { pineSnow, propSnow, snowProgramKey } from './snow'
import { projectSurfaceUvs, useSurface } from './surfaces'
import {
  BRANCH_PATHS,
  COURT_BENCHES,
  COURT_LANTERNS,
  DEMIZUYA,
  EDGE_CHERRIES,
  EDGE_CHERRY_FLOWERS,
  HOKORA,
  MAIN_PATH,
  MAIN_PATH_WIDTH,
  POND_CENTER,
  POND_CONTROLS,
  POND_LANTERN,
  ROCK_GROUPS,
  SCREEN_PINES,
} from './plazaGardenLayout'
import type { PineSpot } from './plazaGardenLayout'

/** 소나무 아래 관목과 돌: 군식마다 둘레에 몇 개씩 둔다. */
interface Plant {
  position: [number, number, number]
  scale: [number, number, number]
  yaw: number
  color: Color
}
const SHRUB_TONES = ['#eef4d7', '#fff4d9', '#d8e8cb'].map(
  (tone) => new Color(tone),
)
const ROCK_TONE = new Color('#817e7c')

function undergrowth(spots: PineSpot[]) {
  const shrubs: Plant[] = []
  const rocks: Plant[] = []
  spots.forEach(([x, z, scale], index) => {
    for (let n = 0; n < 3; n += 1) {
      const angle = index * 1.7 + n * 2.3
      const distance = 1.5 + (n % 2) * 0.7
      shrubs.push({
        position: [
          x + Math.cos(angle) * distance,
          0.26,
          z + Math.sin(angle) * distance,
        ],
        scale: [scale * 0.94, scale * 0.56, scale * 0.76],
        yaw: index + n * 2.4,
        color: SHRUB_TONES[(index + n) % SHRUB_TONES.length],
      })
    }
    const side = index % 2 ? -1 : 1
    rocks.push({
      position: [x + side * 2.1, 0.2, z + 0.9],
      scale: [scale * 0.82, scale * 0.46, scale * 0.7],
      yaw: index * 2.4,
      color: ROCK_TONE,
    })
  })
  return { shrubs, rocks }
}

function setup(mesh: InstancedMesh | null, items: Plant[]) {
  if (!mesh) return
  const matrix = new Matrix4()
  const scale = new Vector3()
  items.forEach((item, index) => {
    matrix
      .makeRotationY(item.yaw)
      .scale(scale.fromArray(item.scale))
      .setPosition(...item.position)
    mesh.setMatrixAt(index, matrix)
    mesh.setColorAt(index, item.color)
  })
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  mesh.computeBoundingSphere()
}

const pinePlacement = ([x, z, scale]: PineSpot): PinePlacement => [
  [x, 0, z],
  scale,
]

const box = (
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
) => new BoxGeometry(w, h, d).translate(x, y, z)

/** 데미즈야: 참배 전에 손을 씻는 지붕 아래 돌물통. 기둥 넷과 들린 처마. */
function buildDemizuya() {
  const wood: BufferGeometry[] = []
  const stone: BufferGeometry[] = []
  stone.push(box(3.4, 0.16, 2.6, 0, 0.08, 0))
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      stone.push(box(0.36, 0.14, 0.36, sx * 1.2, 0.23, sz * 0.9))
      wood.push(box(0.17, 2.2, 0.17, sx * 1.2, 1.4, sz * 0.9))
    }
  }
  for (const sz of [-1, 1]) wood.push(box(2.7, 0.17, 0.15, 0, 2.42, sz * 0.9))
  for (const sx of [-1, 1]) wood.push(box(0.15, 0.17, 1.95, sx * 1.2, 2.42, 0))
  // 물통 받침과 물통.
  stone.push(box(0.95, 0.36, 0.95, 0, 0.34, 0))
  stone.push(new CylinderGeometry(0.46, 0.5, 0.34, 12).translate(0, 0.69, 0))
  const merge = (parts: BufferGeometry[]) => {
    const merged = mergeGeometries(parts, false)
    parts.forEach((part) => part.dispose())
    return projectSurfaceUvs(merged)
  }
  return {
    wood: merge(wood),
    stone: merge(stone),
    // 사각뿔 지붕과 얇은 처마판: 속이 차 있어 어느 각도에서도 기와가 보인다.
    roof: projectSurfaceUvs(
      mergeGeometries(
        [
          new ConeGeometry(1, 0.78, 4, 1)
            .rotateY(Math.PI / 4)
            .scale(2.9, 1, 2.3)
            .translate(0, 0.39 + 0.1, 0),
          box(4.1, 0.14, 3.2, 0, 0.07, 0),
        ],
        false,
      ),
    ),
  }
}

function Demizuya({ x, z, yaw }: { x: number; z: number; yaw: number }) {
  const wood = useSurface('wood')
  const stone = useSurface('stone')
  const roofSurface = useSurface('roof')
  const parts = useMemo(buildDemizuya, [])
  return (
    <group position={[x, 0, z]} rotation-y={yaw}>
      <ContactShade width={5.2} depth={4.2} />
      <mesh geometry={parts.stone} castShadow receiveShadow>
        <meshStandardMaterial
          {...stone}
          color="#c4b9ad"
          roughness={0.95}
          onBeforeCompile={propSnow}
          customProgramCacheKey={snowProgramKey}
        />
      </mesh>
      <mesh geometry={parts.wood} castShadow receiveShadow>
        <meshStandardMaterial {...wood} color="#a98568" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.865, 0]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.36, 16]} />
        <meshStandardMaterial
          color="#27384a"
          roughness={0.12}
          metalness={0.1}
        />
      </mesh>
      <group position={[0.05, 0.92, 0.06]} rotation-y={0.5}>
        <mesh rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[0.02, 0.02, 1.05, 6]} />
          <meshStandardMaterial color="#c8b678" roughness={0.8} />
        </mesh>
        <mesh position={[-0.5, -0.03, 0]}>
          <cylinderGeometry args={[0.07, 0.06, 0.1, 8]} />
          <meshStandardMaterial color="#c8b678" roughness={0.8} />
        </mesh>
      </group>
      <group position-y={2.5}>
        <mesh geometry={parts.roof} castShadow receiveShadow>
          <meshStandardMaterial
            {...roofSurface}
            color="#8b8d97"
            roughness={0.9}
            side={DoubleSide}
          />
        </mesh>
        <SnowCap source={parts.roof} thickness={0.16} />
      </group>
    </group>
  )
}

/** 호코라: 숲 가장자리에 홀로 선 작은 사당. 돌 단과 석등 한 쌍, 눈 덮인 바위로 자리를 만든다. */
function HokoraSite({
  x,
  z,
  yaw,
  pines,
}: {
  x: number
  z: number
  yaw: number
  pines: PineSpot[]
}) {
  const stone = useSurface('stone')
  const forward: [number, number] = [Math.sin(yaw), Math.cos(yaw)]
  const side: [number, number] = [forward[1], -forward[0]]
  const at = (ahead: number, across: number): [number, number, number] => [
    x + forward[0] * ahead + side[0] * across,
    0,
    z + forward[1] * ahead + side[1] * across,
  ]
  return (
    <group>
      <ContactShade width={7.2} depth={7.2} opacity={0.38} />
      <mesh position={[x, 0.07, z]} receiveShadow>
        <cylinderGeometry args={[2.9, 3.1, 0.14, 10]} />
        <meshStandardMaterial
          {...stone}
          color="#b9afa4"
          roughness={1}
          onBeforeCompile={propSnow}
          customProgramCacheKey={snowProgramKey}
        />
      </mesh>
      <Architecture
        model="shrine-hall"
        position={[x, 0.1, z]}
        scale={0.5}
        yaw={yaw}
      />
      <Architecture
        model="stone-lantern"
        position={at(2.3, -1.7)}
        scale={0.8}
        yaw={yaw}
      />
      <Architecture
        model="stone-lantern"
        position={at(2.3, 1.7)}
        scale={0.8}
        yaw={yaw}
      />
      <Architecture
        model="mossy-boulders"
        position={at(-1.6, 2.6)}
        scale={0.5}
        yaw={yaw + 1.2}
      />
      <Architecture
        model="mossy-boulders"
        position={at(-0.4, -2.9)}
        scale={0.42}
        yaw={yaw + 3}
      />
      <GardenPines placements={pines.map(pinePlacement)} />
      <Undergrowth spots={pines} />
    </group>
  )
}

function Undergrowth({ spots }: { spots: PineSpot[] }) {
  const shrubGeometry = useMemo(createShrubGeometry, [])
  const { shrubs, rocks } = useMemo(() => undergrowth(spots), [spots])
  return (
    <>
      <instancedMesh
        args={[shrubGeometry, undefined, shrubs.length]}
        ref={(mesh) => setup(mesh, shrubs)}
      >
        <meshStandardMaterial
          vertexColors
          side={DoubleSide}
          roughness={0.87}
          onBeforeCompile={pineSnow}
          customProgramCacheKey={snowProgramKey}
        />
      </instancedMesh>
      <instancedMesh
        args={[undefined, undefined, rocks.length]}
        ref={(mesh) => setup(mesh, rocks)}
      >
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial
          roughness={0.96}
          onBeforeCompile={propSnow}
          customProgramCacheKey={snowProgramKey}
        />
      </instancedMesh>
    </>
  )
}

/** 벚나무 마당 둘레의 낮은 벤치: 돌 다리 두 개에 나무 판, 위에 눈. */
function buildBench() {
  const wood = box(2.1, 0.1, 0.56, 0, 0.5, 0)
  const legs = mergeGeometries([
    box(0.22, 0.44, 0.5, -0.78, 0.22, 0),
    box(0.22, 0.44, 0.5, 0.78, 0.22, 0),
  ])
  const snow = box(1.84, 0.05, 0.4, 0.05, 0.585, 0.02)
  return { wood: projectSurfaceUvs(wood), legs: projectSurfaceUvs(legs), snow }
}

function CourtBenches() {
  const wood = useSurface('wood')
  const stone = useSurface('stone')
  const bench = useMemo(buildBench, [])
  return (
    <>
      {COURT_BENCHES.map(({ x, z, yaw }) => (
        <group key={`${x}:${z}`} position={[x, 0.05, z]} rotation-y={yaw}>
          <mesh geometry={bench.legs} castShadow receiveShadow>
            <meshStandardMaterial {...stone} color="#b2a89d" roughness={1} />
          </mesh>
          <mesh geometry={bench.wood} castShadow receiveShadow>
            <meshStandardMaterial {...wood} color="#9c7b60" roughness={0.9} />
          </mesh>
          <mesh geometry={bench.snow} receiveShadow>
            <meshStandardMaterial color="#eef2f6" roughness={0.97} />
          </mesh>
        </group>
      ))}
      {COURT_LANTERNS.map(({ x, z }) => (
        <Architecture
          key={`${x}:${z}`}
          model="stone-lantern"
          position={[x, 0, z]}
          scale={0.95}
        />
      ))}
    </>
  )
}

function createRandom(seed: number) {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

const STONE_TONES = ['#8c8884', '#7f7b78', '#99948e'].map(
  (tone) => new Color(tone),
)

/** 정원석 군: 길 안쪽 굽이마다 크기가 다른 돌 셋과 관목 하나. 윗면에 눈이 얹힌다. */
function RockGroups() {
  const shrubGeometry = useMemo(createShrubGeometry, [])
  const { rocks, shrubs } = useMemo(() => {
    const random = createRandom(23)
    const stones: Plant[] = []
    const plants: Plant[] = []
    ROCK_GROUPS.forEach(([x, z], group) => {
      ;[1, 0.68, 0.46].forEach((size, n) => {
        const angle = group * 1.9 + n * 2.2
        const distance = n === 0 ? 0 : 1.05 + n * 0.35
        stones.push({
          position: [
            x + Math.cos(angle) * distance,
            0.22,
            z + Math.sin(angle) * distance,
          ],
          scale: [
            size * (0.95 + random() * 0.3),
            size * (0.62 + random() * 0.16),
            size * (0.8 + random() * 0.25),
          ],
          yaw: random() * Math.PI,
          color: STONE_TONES[(group + n) % STONE_TONES.length],
        })
      })
      plants.push({
        position: [x - 1.1, 0.3, z + 0.9],
        scale: [0.85, 0.52, 0.7],
        yaw: group * 2.1,
        color: SHRUB_TONES[group % SHRUB_TONES.length],
      })
    })
    return { rocks: stones, shrubs: plants }
  }, [])
  return (
    <>
      <instancedMesh
        args={[undefined, undefined, rocks.length]}
        ref={(mesh) => setup(mesh, rocks)}
        castShadow
      >
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial
          roughness={0.96}
          onBeforeCompile={propSnow}
          customProgramCacheKey={snowProgramKey}
        />
      </instancedMesh>
      <instancedMesh
        args={[shrubGeometry, undefined, shrubs.length]}
        ref={(mesh) => setup(mesh, shrubs)}
      >
        <meshStandardMaterial
          vertexColors
          side={DoubleSide}
          roughness={0.87}
          onBeforeCompile={pineSnow}
          customProgramCacheKey={snowProgramKey}
        />
      </instancedMesh>
    </>
  )
}

/**
 * 광장 동쪽의 얼어 가는 연못: 어두운 물 위로 살얼음이 덮이고, 둘레를 눈 얹은 돌이 두른다.
 * 둘레 돌은 걷기 지도에서 막히는 높이(0.5m 넘게)로 쌓는다.
 */
function PlazaPond() {
  const { water, ice, rocks } = useMemo(() => {
    const curve = new CatmullRomCurve3(
      POND_CONTROLS.map(([x, z]) => new Vector3(x, 0, z)),
      true,
      'centripetal',
    )
    const outline = curve.getSpacedPoints(72)
    const shapeOf = (grow: number) => {
      const shape = new Shape()
      outline.forEach((point, index) => {
        const dx = point.x - POND_CENTER[0]
        const dz = point.z - POND_CENTER[1]
        const length = Math.hypot(dx, dz) || 1
        const x = point.x + (dx / length) * grow
        const z = point.z + (dz / length) * grow
        if (index === 0) shape.moveTo(x, -z)
        else shape.lineTo(x, -z)
      })
      return shape
    }
    const random = createRandom(61)
    const stones: Plant[] = []
    curve.getSpacedPoints(34).forEach((point, index) => {
      const dx = point.x - POND_CENTER[0]
      const dz = point.z - POND_CENTER[1]
      const length = Math.hypot(dx, dz) || 1
      const out = 0.35 + random() * 0.45
      const size = 0.7 + random() * 0.55
      stones.push({
        position: [
          point.x + (dx / length) * out,
          0.2,
          point.z + (dz / length) * out,
        ],
        scale: [size * 1.05, size * (0.62 + random() * 0.22), size * 0.9],
        yaw: random() * Math.PI,
        color: STONE_TONES[index % STONE_TONES.length],
      })
    })
    return {
      water: new ShapeGeometry(shapeOf(0), 36),
      ice: new ShapeGeometry(shapeOf(-0.9), 36),
      rocks: stones,
    }
  }, [])
  return (
    <group>
      <mesh geometry={water} rotation-x={-Math.PI / 2} position-y={0.075}>
        <meshStandardMaterial
          color="#2c4962"
          roughness={0.1}
          metalness={0.15}
        />
      </mesh>
      <mesh geometry={ice} rotation-x={-Math.PI / 2} position-y={0.095}>
        <meshStandardMaterial
          color="#b8cddd"
          roughness={0.35}
          transparent
          opacity={0.52}
          depthWrite={false}
        />
      </mesh>
      <instancedMesh
        args={[undefined, undefined, rocks.length]}
        ref={(mesh) => setup(mesh, rocks)}
        castShadow
      >
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial
          roughness={0.96}
          onBeforeCompile={propSnow}
          customProgramCacheKey={snowProgramKey}
        />
      </instancedMesh>
      <Architecture
        model="stone-lantern"
        position={[POND_LANTERN[0], 0, POND_LANTERN[1]]}
        scale={0.95}
      />
    </group>
  )
}

/** 길 가장자리에 불규칙하게 쌓인 눈더미. 아주 낮아(0.14m) 걷기에 방해되지 않는다. */
function PathSnow() {
  const drifts = useMemo(() => {
    const random = createRandom(5)
    const items: Plant[] = []
    const lines = [
      { points: MAIN_PATH, width: MAIN_PATH_WIDTH },
      ...BRANCH_PATHS,
    ]
    for (const { points, width } of lines) {
      const curve = new CatmullRomCurve3(
        points.map(([x, z]) => new Vector3(x, 0, z)),
        false,
        'centripetal',
      )
      const count = Math.round(curve.getLength() / 1.7)
      for (let index = 0; index <= count; index += 1) {
        const at = curve.getPointAt(index / count)
        const tangent = curve.getTangentAt(index / count)
        for (const side of [1, -1]) {
          if (random() < 0.28) continue
          const offset = width / 2 + 0.15 + random() * 0.55
          items.push({
            position: [
              at.x - tangent.z * side * offset,
              0.05,
              at.z + tangent.x * side * offset,
            ],
            scale: [0.55 + random() * 0.7, 0.14, 0.34 + random() * 0.36],
            yaw: Math.atan2(tangent.x, tangent.z) + (random() - 0.5) * 0.6,
            color: new Color('#f1f4f8'),
          })
        }
      }
    }
    return items
  }, [])
  return (
    <instancedMesh
      args={[undefined, undefined, drifts.length]}
      ref={(mesh) => setup(mesh, drifts)}
      receiveShadow
    >
      <sphereGeometry args={[1, 8, 6]} />
      <meshStandardMaterial roughness={0.97} />
    </instancedMesh>
  )
}

/** 광장 가장자리 벚나무: 꽃을 줄이고 신목 장식과 조명을 끈 가벼운 나무. */
function EdgeCherries() {
  return (
    <>
      {EDGE_CHERRIES.map(({ x, z, scale }, index) => (
        <group
          key={`${x}:${z}`}
          position={[x, 0, z]}
          rotation-y={index * 2.1}
          scale={scale}
        >
          <CherryTree flowerCount={EDGE_CHERRY_FLOWERS} shrine={false} />
        </group>
      ))}
    </>
  )
}

/**
 * 광장 안쪽 회유 정원: 도리이에서 벚나무를 가리는 소나무 군식, 데미즈야, 호코라 두 곳,
 * 벚나무 마당의 벤치와 석등. 배치 값은 plazaGardenLayout.ts에 있다.
 */
export function PlazaGarden() {
  const screenPlacements = useMemo(() => SCREEN_PINES.map(pinePlacement), [])
  return (
    <group name="plaza-garden">
      <GardenPines placements={screenPlacements} />
      <Undergrowth spots={SCREEN_PINES} />
      <Demizuya {...DEMIZUYA} />
      {HOKORA.map((site) => (
        <HokoraSite key={`${site.x}:${site.z}`} {...site} />
      ))}
      <CourtBenches />
      <RockGroups />
      <PlazaPond />
      <PathSnow />
      <PathLights />
      <EdgeCherries />
    </group>
  )
}
