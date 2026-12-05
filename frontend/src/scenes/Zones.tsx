import { ContactShade } from './ContactShade'
import { Html } from '@react-three/drei'
import {
  keepNearbyActionVisible,
  nearbyActionPosition,
} from './nearbyActionPosition'
import type { ThreeEvent } from '@react-three/fiber'
import type { WorldPlayer } from '../services/world'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { dialogIsOpen, isShortcut } from '../features/shortcuts'
import { ISLAND_BELL, ISLAND_TOP } from './waterGardenLayout'
import { BellHall, EmaRack, OmikujiBox, OmikujiRack } from './Halls'
import { BellTower, EmaHall, FortuneHall } from './ExperienceHalls'
import {
  BELL_SCALE,
  BELL_YAW,
  FORTUNE_SCALE,
  FORTUNE_YAW,
  WISH_SCALE,
  BELL_COL_X,
  BELL_COL_Z,
  WISH_YAW,
  WISH_HALL_FOOTPRINT,
  FORTUNE_BOX_Z,
  FORTUNE_HALL,
} from './hallLayout'
import { OnsenBath } from './OnsenBath'
import { OnsenHouse } from './OnsenHouse'
import {
  ONSEN_BATH_YAW,
  ONSEN_HEIGHT,
  ONSEN_HOUSE,
  ONSEN_HOUSE_SCALE,
  ZONES,
} from './terrain'

export const ZONE_LABELS = {
  bell: '종울리기',
  wish: '소원패',
  fortune: '운세뽑기',
} as const

export type ZoneId = keyof typeof ZONE_LABELS

const FORTUNE_APPROACH_DISTANCE = 7
const WISH_APPROACH_DISTANCE = 6
const BELL_APPROACH_DISTANCE = 3.5
// Measure the front from the stone platform, where the two entrance steps begin.
const BELL_FRONT_EXTENSION = ISLAND_BELL.halfDepth / BELL_SCALE - BELL_COL_Z

function Zone({
  position,
  yaw = 0,
  label,
  visitor,
  scale = 1,
  accent,
  padColor,
  onSelect,
  bare = false,
  footprint,
  approachDistance,
  lift = 0.1,
  children,
}: {
  position: [number, number, number]
  yaw?: number
  label: string
  visitor: WorldPlayer | undefined
  scale?: number
  accent: string
  padColor: string
  onSelect: () => void
  /** 받침돌과 접지 그림자 없이 큰 구조물만 놓는 구역. */
  bare?: boolean
  footprint: { z: number; halfW: number; halfD: number }
  approachDistance: number
  /** 안쪽 부품을 띄우는 높이. 기단을 직접 깐 체험 건물은 0으로 땅에 앉힌다. */
  lift?: number
  children: ReactNode
}) {
  let nearby = false
  if (visitor?.floor === 0) {
    const dx = visitor.x - position[0]
    const dz = visitor.z - position[2]
    const localX = dx * Math.cos(yaw) - dz * Math.sin(yaw)
    const localZ = dx * Math.sin(yaw) + dz * Math.cos(yaw)
    const outsideX = Math.max(0, Math.abs(localX) - footprint.halfW * scale)
    const outsideZ = Math.max(
      0,
      Math.abs(localZ - footprint.z * scale) - footprint.halfD * scale,
    )
    nearby = Math.hypot(outsideX, outsideZ) <= approachDistance
  }

  const [hovered, setHovered] = useState(false)

  function select(event: ThreeEvent<MouseEvent>) {
    if (!nearby || event.delta > 5) return
    event.stopPropagation()
    onSelect()
  }

  // 가까이 서 있으면 E 키로 연다(마우스 없이도 체험에 들어갈 수 있다).
  useEffect(() => {
    if (!nearby) return
    const open = (event: KeyboardEvent) => {
      if (!isShortcut(event, 'KeyE') || dialogIsOpen()) return
      onSelect()
    }
    window.addEventListener('keydown', open)
    return () => window.removeEventListener('keydown', open)
  })

  // 열 수 있는 구역 위에서는 손가락 커서와 라벨 강조.
  const hot = nearby && hovered
  useEffect(() => {
    if (!hot) return
    document.body.style.cursor = 'pointer'
    return () => {
      document.body.style.cursor = ''
    }
  }, [hot])

  return (
    <group
      position={position}
      rotation-y={yaw}
      onClick={nearby ? select : undefined}
      onPointerOver={nearby ? () => setHovered(true) : undefined}
      onPointerOut={nearby ? () => setHovered(false) : undefined}
    >
      {!bare && (
        <>
          <ContactShade width={13.2} depth={11.6} height={0.054} />
          <mesh position-y={0.095}>
            <cylinderGeometry args={[4.18, 4.36, 0.22, 12]} />
            <meshStandardMaterial color={padColor} roughness={1} />
          </mesh>
        </>
      )}
      <group scale={scale} position-y={lift}>
        {children}
      </group>
      {!bare && (
        <mesh position={[0, 0.22, 4.25]}>
          <boxGeometry args={[1.9, 0.2, 0.37]} />
          <meshStandardMaterial color={accent} roughness={1} />
        </mesh>
      )}
      {nearby && (
        <Html
          center
          calculatePosition={nearbyActionPosition}
          onOcclude={keepNearbyActionVisible}
          zIndexRange={[12, 10]}
        >
          <button
            type="button"
            className="zone-label zone-label--nearby nearby-action"
            data-hot={hot}
            onClick={onSelect}
          >
            {label}
            <span className="zone-key">E 키로 열기</span>
          </button>
        </Html>
      )}
    </group>
  )
}

export function Zones({
  onSelect,
  visitor,
}: {
  onSelect: (zone: ZoneId) => void
  visitor: WorldPlayer | undefined
}) {
  return (
    <>
      {/* 탕은 클릭을 가로채지 않아, 물속도 바닥처럼 눌러 걸어 들어갈 수 있다. */}
      <group
        position={[ZONES.rest[0], ONSEN_HEIGHT, ZONES.rest[1]]}
        rotation-y={ONSEN_BATH_YAW}
      >
        <OnsenBath />
      </group>
      <Zone
        position={[ZONES.fortune[0], 0, ZONES.fortune[1]]}
        yaw={FORTUNE_YAW}
        label={ZONE_LABELS.fortune}
        visitor={visitor}
        scale={FORTUNE_SCALE}
        footprint={FORTUNE_HALL}
        approachDistance={FORTUNE_APPROACH_DISTANCE}
        accent="#837d89"
        padColor="#686477"
        bare
        lift={0}
        onSelect={() => onSelect('fortune')}
      >
        <FortuneHall />
        <group position={[0, FORTUNE_HALL.floor, FORTUNE_BOX_Z]}>
          <OmikujiBox />
        </group>
        <group position={[5.9, 0, 1.0]} rotation-y={-0.6}>
          <OmikujiRack />
        </group>
      </Zone>
      <Zone
        position={[ZONES.wish[0], 0, ZONES.wish[1]]}
        yaw={WISH_YAW}
        label={ZONE_LABELS.wish}
        visitor={visitor}
        scale={WISH_SCALE}
        footprint={WISH_HALL_FOOTPRINT}
        approachDistance={WISH_APPROACH_DISTANCE}
        accent="#987d62"
        padColor="#78665b"
        bare
        lift={0}
        onSelect={() => onSelect('wish')}
      >
        <EmaHall />
        <EmaRack roof={false} />
      </Zone>
      <Zone
        position={[ZONES.bell[0], ISLAND_TOP, ZONES.bell[1]]}
        yaw={BELL_YAW}
        label={ZONE_LABELS.bell}
        footprint={{
          z: BELL_FRONT_EXTENSION / 2,
          halfW: BELL_COL_X,
          halfD: BELL_COL_Z + BELL_FRONT_EXTENSION / 2,
        }}
        approachDistance={BELL_APPROACH_DISTANCE}
        visitor={visitor}
        scale={BELL_SCALE}
        accent="#a49171"
        padColor="#77706c"
        bare
        lift={0}
        onSelect={() => onSelect('bell')}
      >
        <BellTower />
        <BellHall />
      </Zone>
      <group
        position={[ONSEN_HOUSE.x, ONSEN_HEIGHT + 0.1, ONSEN_HOUSE.z]}
        rotation-y={ONSEN_HOUSE.yaw}
        scale={ONSEN_HOUSE_SCALE}
      >
        <OnsenHouse />
      </group>
    </>
  )
}
