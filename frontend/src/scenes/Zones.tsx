import { ContactShade } from './ContactShade'
import { Html } from '@react-three/drei'
import type { ThreeEvent } from '@react-three/fiber'
import type { WorldPlayer } from '../services/world'
import type { ReactNode } from 'react'
import { ISLAND_BELL_APPROACH, ISLAND_TOP } from './waterGardenLayout'
import { BellHall, EmaRack, OmikujiBox, OmikujiRack } from './Halls'
import { BellTower, EmaHall, FortuneHall } from './ExperienceHalls'
import {
  BELL_SCALE,
  BELL_YAW,
  FORTUNE_SCALE,
  FORTUNE_YAW,
  WISH_SCALE,
  WISH_YAW,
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
  rest: '온천',
} as const

export type ZoneId = keyof typeof ZONE_LABELS

const INTERACTION_DISTANCE = 4.5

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
  labelAt = [0, 1.1, 4.35],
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
  labelAt?: [number, number, number]
  /** 안쪽 부품을 띄우는 높이. 기단을 직접 깐 체험 건물은 0으로 땅에 앉힌다. */
  lift?: number
  children: ReactNode
}) {
  // Measure from the entrance marker, including its offset on rotated structures.
  const [offsetX, , offsetZ] = labelAt
  const entranceX =
    position[0] + offsetX * Math.cos(yaw) + offsetZ * Math.sin(yaw)
  const entranceZ =
    position[2] - offsetX * Math.sin(yaw) + offsetZ * Math.cos(yaw)
  const nearby =
    visitor !== undefined &&
    visitor.floor === 0 &&
    Math.hypot(visitor.x - entranceX, visitor.z - entranceZ) <=
      INTERACTION_DISTANCE

  function select(event: ThreeEvent<MouseEvent>) {
    if (!nearby || event.delta > 5) return
    event.stopPropagation()
    onSelect()
  }

  return (
    <group
      position={position}
      rotation-y={yaw}
      onClick={nearby ? select : undefined}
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
        <Html position={labelAt} center zIndexRange={[2, 0]}>
          <button
            type="button"
            className="zone-label zone-label--nearby"
            onClick={onSelect}
          >
            {label}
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
        labelAt={[0, 1.1, ISLAND_BELL_APPROACH.z - ZONES.bell[1]]}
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
      <Zone
        position={[ZONES.rest[0], ONSEN_HEIGHT, ZONES.rest[1]]}
        label={ZONE_LABELS.rest}
        visitor={visitor}
        accent="#738879"
        padColor="#6b756a"
        bare
        labelAt={[0, 1.6, 11]}
        onSelect={() => onSelect('rest')}
      >
        <group
          position={[
            ONSEN_HOUSE.x - ZONES.rest[0],
            0,
            ONSEN_HOUSE.z - ZONES.rest[1],
          ]}
          rotation-y={ONSEN_HOUSE.yaw}
          scale={ONSEN_HOUSE_SCALE}
        >
          <OnsenHouse />
        </group>
      </Zone>
    </>
  )
}
