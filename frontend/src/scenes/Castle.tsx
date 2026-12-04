import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Ref } from 'react'
import {
  BackSide,
  BoxGeometry,
  BufferAttribute,
  CylinderGeometry,
  DoubleSide,
  MeshStandardMaterial,
  Vector2,
} from 'three'
import type { BufferGeometry, Group, Mesh } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { CastleApproach } from './CastleApproach'
import { CastleInterior, CastleInteriorLights } from './CastleInterior'
import { CastleUpper, CastleUpperLights } from './CastleUpper'
import {
  CASTLE_BASE_CENTER,
  CASTLE_FLOOR_Y,
  CASTLE_SCALE,
  CASTLE_TIER_BOXES,
  CASTLE_TOP_Y,
  CASTLE_TOWER,
  DOOR_AREA,
  DOOR_HEIGHT,
  DOOR_WIDTH,
  EXIT_DOOR,
  INNER_1F,
  INNER_2F,
  INNER_STAIR,
  NOH,
  WALL_1F,
  WALL_2F,
} from './castleLayout'
import type { TierBox } from './castleLayout'
import { castleView } from './castleView'
import { setNohProximity } from '../features/nohMusic'
import { roofGeometry } from './shapes'
import { roofSnow, snowProgramKey } from './snow'
import { useSurface } from './surfaces'
import { inRect } from './terrain'
import type { WorldPlayer } from '../services/world'
import {
  getCastleGlowTexture,
  getCastleSignTexture,
  getCastleWallTexture,
} from './textures'

/** 기단 중심. 광장 쪽 앞면이 참배길 끝에 닿는다. 정면은 +z(광장) 쪽이다. */
export const CASTLE_POSITION: [number, number] = [
  CASTLE_BASE_CENTER[0],
  CASTLE_BASE_CENTER[1],
]

const GOLD = '#e8b84a'
const ROOF_TINT = '#90949b'
/** 원래 모델 단위로 잡은 돌담(이시가키) 높이. 월드 높이가 CASTLE_FLOOR_Y가 된다. */
const STONE_BASE = CASTLE_FLOOR_Y / CASTLE_SCALE
/** 돌담 돌 결 한 장의 크기(원래 모델 단위). 앞마당 난간·계단과 비슷한 돌 크기가 되게 맞춘다. */
const STONE_TILE = 1.8 / CASTLE_SCALE

/**
 * 돌담(이시가키): 아래가 넓은 네모 뿔대. 네 면을 각진 면으로 나누고(면마다 그늘이 따로 지게)
 * 면을 따라 가로(u)·경사 방향(v)으로 돌 결을 깔아 앞마당 돌과 같은 돌로 보이게 한다.
 */
function stoneBaseGeometry() {
  const geometry = new CylinderGeometry(31, 41, STONE_BASE, 4)
  geometry.rotateY(Math.PI / 4)
  const flat = geometry.toNonIndexed()
  geometry.dispose()
  flat.computeVertexNormals()
  const position = flat.attributes.position
  const normal = flat.attributes.normal
  const uv = new Float32Array(position.count * 2)
  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index)
    const y = position.getY(index)
    const z = position.getZ(index)
    const nx = normal.getX(index)
    const ny = normal.getY(index)
    const nz = normal.getZ(index)
    if (Math.abs(ny) > 0.95) {
      uv[index * 2] = x / STONE_TILE
      uv[index * 2 + 1] = z / STONE_TILE
      continue
    }
    // 면 가로 방향(수평 법선에 수직)과 경사 길이 방향.
    const across = Math.hypot(nx, nz)
    uv[index * 2] = (x * -nz + z * nx) / across / STONE_TILE
    uv[index * 2 + 1] = y / across / STONE_TILE
  }
  flat.setAttribute('uv', new BufferAttribute(uv, 2))
  return flat
}

/** 이 거리 안에 있을 때만 1층 실내를 그린다(m). */
const INTERIOR_DRAW_RANGE = 75
const INTERIOR_PREPARE_RANGE = 95

const [TX, TZ] = CASTLE_TOWER

/**
 * 벽 상자 하나. 텍스처는 벽 전체 면 기준으로 이어지게 UV를 다시 계산한다
 * (벽을 여러 조각으로 나눠도 창 무늬가 어긋나지 않는다).
 */
function wallBlock(
  box: TierBox,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y0: number,
  y1: number,
) {
  const geometry = new BoxGeometry(x1 - x0, y1 - y0, z1 - z0)
  geometry.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
  const position = geometry.attributes.position
  const normal = geometry.attributes.normal
  const uv = geometry.attributes.uv
  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index)
    const y = position.getY(index)
    const z = position.getZ(index)
    const v = (y - box.y0) / (box.y1 - box.y0)
    if (Math.abs(normal.getZ(index)) > 0.5) {
      uv.setXY(index, (x - box.x0) / box.width, v)
    } else if (Math.abs(normal.getX(index)) > 0.5) {
      uv.setXY(index, (z - box.z0) / box.depth, v)
    } else {
      uv.setXY(index, (x - box.x0) / box.width, (z - box.z0) / box.depth)
    }
  }
  return geometry
}

/** 1층 벽: 현관 문 자리가 뚫려 있다. */
function groundWalls() {
  const box = CASTLE_TIER_BOXES[0]
  const doorLeft = TX - DOOR_WIDTH / 2
  const doorRight = TX + DOOR_WIDTH / 2
  const front = box.z1 - WALL_1F
  const parts: BufferGeometry[] = [
    // 북쪽 벽: 정원으로 나가는 큰 출구(EXIT_DOOR)가 뚫려 있다.
    wallBlock(
      box,
      box.x0,
      box.z0,
      EXIT_DOOR.x0,
      box.z0 + WALL_1F,
      box.y0,
      box.y1,
    ),
    wallBlock(
      box,
      EXIT_DOOR.x1,
      box.z0,
      box.x1,
      box.z0 + WALL_1F,
      box.y0,
      box.y1,
    ),
    wallBlock(
      box,
      EXIT_DOOR.x0,
      box.z0,
      EXIT_DOOR.x1,
      box.z0 + WALL_1F,
      box.y0 + EXIT_DOOR.height,
      box.y1,
    ),
    wallBlock(box, box.x0, front, doorLeft, box.z1, box.y0, box.y1),
    wallBlock(box, doorRight, front, box.x1, box.z1, box.y0, box.y1),
    wallBlock(
      box,
      doorLeft,
      front,
      doorRight,
      box.z1,
      box.y0 + DOOR_HEIGHT,
      box.y1,
    ),
    wallBlock(
      box,
      box.x0,
      box.z0 + WALL_1F,
      box.x0 + WALL_1F,
      front,
      box.y0,
      box.y1,
    ),
    wallBlock(
      box,
      box.x1 - WALL_1F,
      box.z0 + WALL_1F,
      box.x1,
      front,
      box.y0,
      box.y1,
    ),
  ]
  return mergeGeometries(parts)
}

/** 2층 벽: 북·서쪽 고정 외벽. */
function upperWalls() {
  const box = CASTLE_TIER_BOXES[1]
  return mergeGeometries([
    wallBlock(box, box.x0, box.z0, box.x1, box.z0 + WALL_2F, box.y0, box.y1),
    wallBlock(
      box,
      box.x0,
      box.z0 + WALL_2F,
      box.x0 + WALL_2F,
      box.z1 - WALL_2F,
      box.y0,
      box.y1,
    ),
  ])
}

/** 남·동쪽은 전망층에 오르면 열리는 외벽이다. */
function upperFacade() {
  const box = CASTLE_TIER_BOXES[1]
  return mergeGeometries([
    wallBlock(box, box.x0, box.z1 - WALL_2F, box.x1, box.z1, box.y0, box.y1),
    wallBlock(
      box,
      box.x1 - WALL_2F,
      box.z0 + WALL_2F,
      box.x1,
      box.z1 - WALL_2F,
      box.y0,
      box.y1,
    ),
  ])
}

function upperCorners() {
  const box = CASTLE_TIER_BOXES[1]
  const s = WALL_2F
  // Project the trim past the wall planes so their faces do not coincide.
  const trim = 0.02
  const post = (x: number, z: number) => {
    const geometry = new BoxGeometry(s + trim, box.y1 - box.y0 + trim, s + trim)
    geometry.translate(x, (box.y0 + box.y1) / 2, z)
    return geometry
  }
  return mergeGeometries([
    post(box.x1 - s / 2, box.z1 - s / 2),
    post(box.x1 - s / 2, box.z0 + s / 2),
    post(box.x0 + s / 2, box.z1 - s / 2),
  ])
}

/** 노 무대 중심(성 중심 기준). 악사 소리의 거리 계산에 쓴다. */
const NOH_CENTER = [
  (NOH.stage[0] + NOH.stage[1]) / 2,
  (NOH.stage[2] + NOH.stage[3]) / 2,
] as const

function viewModeOf(visitor: WorldPlayer | undefined): 0 | 1 | 2 | 3 {
  if (!visitor) return 0
  if (visitor.floor > 0) {
    // 계단 위는 방 안, 2층 방 바깥(남·동쪽 회랑)은 전망 모드다.
    if (inRect(visitor.x, visitor.z, INNER_STAIR)) return 2
    const room = inRect(visitor.x, visitor.z, [
      INNER_2F.x0 - 0.1,
      INNER_2F.x1 + 0.1,
      INNER_2F.z0 - 0.1,
      INNER_2F.z1 + 0.1,
    ])
    return room ? 2 : 3
  }
  const inside = inRect(visitor.x, visitor.z, [
    INNER_1F.x0 - 0.2,
    INNER_1F.x1 + 0.2,
    INNER_1F.z0 - 0.1,
    INNER_1F.z1 + 0.05,
  ])
  return inside || inRect(visitor.x, visitor.z, DOOR_AREA) ? 1 : 0
}

/**
 * 흰 회반죽 벽, 검은 기와, 금 장식의 일본 성(천수각). 1층 대청과 2층 전망층은 걸어 들어갈 수 있다.
 * visitor가 성 안에 있으면 안쪽에서만 보이는 벽과 위층 숨김(절개)으로 카메라가 막히지 않게 한다.
 */
export function Castle({ visitor }: { visitor?: WorldPlayer }) {
  const wall = useMemo(getCastleWallTexture, [])
  const glow = useMemo(getCastleGlowTexture, [])
  const roofSurface = useSurface('roof')
  const stone = useSurface('stone')
  const stoneBase = useMemo(stoneBaseGeometry, [])
  const stoneRelief = useMemo(() => new Vector2(0.6, 0.6), [])
  const sign = useMemo(getCastleSignTexture, [])

  const insideWall = useMemo(() => ({ value: false }), [])
  const wallMaterial = useMemo(() => {
    const material = new MeshStandardMaterial({
      map: wall,
      emissiveMap: glow,
      emissive: '#ffffff',
      emissiveIntensity: 1.1,
      roughness: 1,
      side: DoubleSide,
    })
    // Use the same shader on both sides of the doorway.
    material.onBeforeCompile = (shader) => {
      shader.uniforms.insideWall = insideWall
      shader.fragmentShader =
        'uniform bool insideWall;\n' +
        shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          '#include <clipping_planes_fragment>\nif (gl_FrontFacing == insideWall) discard;',
        )
    }
    return material
  }, [wall, glow, insideWall])
  const solidMaterial = useMemo(
    () =>
      new MeshStandardMaterial({
        map: wall,
        emissiveMap: glow,
        emissive: '#ffffff',
        emissiveIntensity: 1.1,
        roughness: 1,
      }),
    [wall, glow],
  )
  const walls0 = useMemo(groundWalls, [])
  const walls1 = useMemo(upperWalls, [])
  const facade1 = useMemo(upperFacade, [])
  const corners1 = useMemo(upperCorners, [])
  const roofs = useMemo(
    () =>
      CASTLE_TIER_BOXES.map((box) => {
        const roof = roofGeometry(
          box.roofHalfWidth / CASTLE_SCALE,
          box.roofHalfDepth / CASTLE_SCALE,
          3.2,
          0.9,
        )
        // The top and underside render opposite faces of the same roof.
        const count = roof.getIndex()!.count
        roof.addGroup(0, count, 0)
        roof.addGroup(0, count, 1)
        return roof
      }),
    [],
  )

  const lowerRoof = useRef<Group>(null)
  const roof1 = useRef<Mesh>(null)
  const facade = useRef<Mesh>(null)
  const crown = useRef<Group>(null)
  const interior = useRef<Group>(null)
  const nearInterior =
    visitor !== undefined &&
    Math.hypot(visitor.x - CASTLE_POSITION[0], visitor.z - CASTLE_POSITION[1]) <
      INTERIOR_PREPARE_RANGE
  const [interiorPrepared, setInteriorPrepared] = useState(false)
  useEffect(() => {
    if (nearInterior) setInteriorPrepared(true)
  }, [nearInterior])
  const visitorRef = useRef(visitor)
  visitorRef.current = visitor

  useFrame(() => {
    const mode = viewModeOf(visitorRef.current)
    castleView.mode = mode
    const heard = visitorRef.current
    setNohProximity(
      mode === 1 && heard
        ? Math.hypot(
            heard.x - (CASTLE_TOWER[0] + NOH_CENTER[0]),
            heard.z - (CASTLE_TOWER[1] + NOH_CENTER[1]),
          )
        : null,
    )
    // 멀리서는 열린 현관 틈으로만 보이는 1층 실내를 그리지 않는다.
    const v = visitorRef.current
    const onStair = v !== undefined && inRect(v.x, v.z, INNER_STAIR)
    castleView.onStair = onStair
    const near =
      !v ||
      Math.hypot(v.x - CASTLE_POSITION[0], v.z - CASTLE_POSITION[1]) <
        INTERIOR_DRAW_RANGE
    if (interior.current) interior.current.visible = mode > 0 || near
    // The first roof crosses the upper floor and stair opening in the cutaway.
    if (lowerRoof.current) lowerRoof.current.visible = mode === 0
    if (facade.current) facade.current.visible = mode < 2
    if (roof1.current) roof1.current.visible = mode === 0
    if (crown.current) crown.current.visible = mode === 0
    // 2층 전망에서는 카메라가 회랑을 자유롭게 돌 수 있다.
    wallMaterial.emissiveIntensity = mode === 0 ? 1.1 : 0.32
    insideWall.value = mode >= 2
  }, -2)

  const [t0, t1, t2, t3] = CASTLE_TIER_BOXES
  const roofMaterial = (
    <meshStandardMaterial
      onBeforeCompile={roofSnow}
      customProgramCacheKey={snowProgramKey}
      {...roofSurface}
      color={ROOF_TINT}
      roughness={0.7}
      attach="material-0"
    />
  )
  const beam = (box: TierBox) => (
    <mesh
      position={[TX, box.y1 + 0.05 * CASTLE_SCALE, TZ]}
      scale={CASTLE_SCALE}
    >
      <boxGeometry
        args={[
          box.width / CASTLE_SCALE + 0.5,
          0.22,
          box.depth / CASTLE_SCALE + 0.5,
        ]}
      />
      <meshStandardMaterial color="#23232c" />
    </mesh>
  )
  const solidTier = (box: TierBox) => (
    <mesh position={[TX, (box.y0 + box.y1) / 2, TZ]}>
      <boxGeometry args={[box.width, box.y1 - box.y0, box.depth]} />
      <primitive object={solidMaterial} attach="material" />
    </mesh>
  )
  const roofAt = (box: TierBox, index: number, ref?: Ref<Mesh>) => (
    <mesh
      ref={ref}
      geometry={roofs[index]}
      position={[TX, box.y1 - 0.1 * CASTLE_SCALE, TZ]}
      scale={CASTLE_SCALE}
    >
      {roofMaterial}
      <meshStandardMaterial
        attach="material-1"
        side={BackSide}
        color="#38281f"
        roughness={1}
        envMapIntensity={0.25}
      />
    </mesh>
  )
  const topY = CASTLE_TOP_Y

  return (
    <group>
      {/* 돌담(이시가키): 아래가 넓은 사각뿔대 */}
      <group
        position={[CASTLE_POSITION[0], 0, CASTLE_POSITION[1]]}
        scale={CASTLE_SCALE}
      >
        <mesh geometry={stoneBase} position-y={STONE_BASE / 2} receiveShadow>
          <meshStandardMaterial
            {...stone}
            color="#8c8790"
            roughness={1}
            normalScale={stoneRelief}
          />
        </mesh>
      </group>
      <CastleApproach />
      {/* Keep the scene's light count stable when the floor meshes are hidden. */}
      <CastleInteriorLights />
      <CastleUpperLights />

      {/* 1층: 속이 빈 벽과 현관 */}
      <mesh geometry={walls0}>
        <primitive object={wallMaterial} attach="material" />
      </mesh>
      <group ref={lowerRoof}>
        {roofAt(t0, 0)}
        {beam(t0)}
      </group>
      {(interiorPrepared || nearInterior) && (
        <group ref={interior}>
          <CastleInterior />
        </group>
      )}
      {/* 현관 위 편액 */}
      <mesh position={[TX, t0.y0 + DOOR_HEIGHT + 1.15, t0.z1 + 0.04]}>
        <boxGeometry args={[5.2, 1.6, 0.12]} />
        <meshStandardMaterial color="#1a1416" />
      </mesh>
      <mesh position={[TX, t0.y0 + DOOR_HEIGHT + 1.15, t0.z1 + 0.11]}>
        <planeGeometry args={[4.9, 1.4]} />
        <meshBasicMaterial map={sign} toneMapped={false} />
      </mesh>
      {/* 현관 문틀 */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[
            TX + side * (DOOR_WIDTH / 2 + 0.105),
            t0.y0 + DOOR_HEIGHT / 2,
            t0.z1 - WALL_1F / 2,
          ]}
        >
          {/* The inner jamb projects past the masonry reveal to avoid coincident faces. */}
          <boxGeometry args={[0.23, DOOR_HEIGHT, WALL_1F + 0.1]} />
          <meshStandardMaterial
            color="#8a4a30"
            roughness={1}
            envMapIntensity={0.2}
          />
        </mesh>
      ))}

      {/* 2층: 전망층 */}
      <group>
        <mesh geometry={walls1}>
          <primitive object={wallMaterial} attach="material" />
        </mesh>
        <mesh ref={facade} geometry={facade1}>
          <primitive object={wallMaterial} attach="material" />
        </mesh>
        <mesh geometry={corners1}>
          <meshStandardMaterial color="#c99f66" roughness={0.75} />
        </mesh>
        <CastleUpper />
        {roofAt(t1, 1, roof1)}
        {beam(t1)}
      </group>

      {/* 3·4층과 꼭대기 장식(속이 빈 방은 없다) */}
      <group ref={crown}>
        {solidTier(t2)}
        {roofAt(t2, 2)}
        {beam(t2)}
        {solidTier(t3)}
        {roofAt(t3, 3)}
        {beam(t3)}
        <mesh position={[TX, topY + 0.4 * CASTLE_SCALE, TZ]}>
          <coneGeometry args={[0.35, 1.8, 8]} />
          <meshStandardMaterial
            color={GOLD}
            emissive={GOLD}
            emissiveIntensity={0.7}
          />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh
            key={side}
            position={[
              TX + side * 6.9 * CASTLE_SCALE,
              topY - 1.5 * CASTLE_SCALE,
              TZ,
            ]}
            rotation-z={-side * 0.5}
          >
            <coneGeometry args={[0.35, 1.6, 6]} />
            <meshStandardMaterial
              color={GOLD}
              emissive={GOLD}
              emissiveIntensity={0.6}
            />
          </mesh>
        ))}
      </group>
    </group>
  )
}
