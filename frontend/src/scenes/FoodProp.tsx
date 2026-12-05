import { useMemo } from 'react'
import type { Ref } from 'react'
import type { Mesh } from 'three'
import { BoxGeometry, CylinderGeometry, SphereGeometry } from 'three'
import { bake } from './bakedParts'
import type { Part } from './bakedParts'
import type { ShopKind } from './shopStyles'

/**
 * 노점에서 건네받은 음식(손 안쪽 좌표: 손이 원점, 팔이 −y로 뻗고 앞이 −z).
 * 이자카야 노점은 축제에서 흔한 따뜻한 감주(아마자케) 한 잔으로 한다.
 */

const STICK = new CylinderGeometry(0.006, 0.006, 1, 6)
const BALL = new SphereGeometry(1, 10, 8)
const DISC = new CylinderGeometry(1, 1, 1, 14)
const BOX = new BoxGeometry(1, 1, 1)

const part = (
  geometry: Part['geometry'],
  color: string,
  position: [number, number, number],
  scale: [number, number, number],
): Part => ({ geometry, color, position, scale })

/** 위로 세워 드는 꼬치(경단·사과사탕). 손에서 위로 뻗는다. */
function skewer(top: Part[]): Part[] {
  return [part(STICK, '#d8c19a', [0, 0.09, 0], [1, 0.2, 1]), ...top]
}

function foodParts(kind: ShopKind): Part[] {
  switch (kind) {
    case 'dango':
      return skewer([
        part(BALL, '#f3a7b8', [0, 0.06, 0], [0.024, 0.024, 0.024]),
        part(BALL, '#f7f1e3', [0, 0.105, 0], [0.024, 0.024, 0.024]),
        part(BALL, '#8fbf6e', [0, 0.15, 0], [0.024, 0.024, 0.024]),
      ])
    case 'fruit':
      return skewer([
        part(BALL, '#c4172b', [0, 0.16, 0], [0.042, 0.04, 0.042]),
        part(BALL, '#e8505f', [-0.012, 0.172, -0.02], [0.012, 0.012, 0.012]),
      ])
    case 'takoyaki': {
      const balls: Part[] = []
      for (let index = 0; index < 6; index += 1) {
        const x = ((index % 3) - 1) * 0.03
        const z = (Math.floor(index / 3) - 0.5) * 0.03
        balls.push(part(BALL, '#b5783c', [x, 0.022, z], [0.016, 0.014, 0.016]))
        balls.push(part(BALL, '#3b2414', [x, 0.03, z], [0.011, 0.006, 0.011]))
      }
      return [
        part(BOX, '#e9dcc0', [0, 0.008, 0], [0.11, 0.016, 0.07]),
        ...balls,
      ]
    }
    case 'yakisoba':
      return [
        part(BOX, '#f2efe8', [0, 0.01, 0], [0.12, 0.02, 0.085]),
        part(BOX, '#9c6a33', [0, 0.024, 0], [0.105, 0.014, 0.07]),
        part(BOX, '#d83a3a', [0.025, 0.033, 0.01], [0.02, 0.006, 0.014]),
        part(BOX, '#3f6b2a', [-0.02, 0.033, -0.012], [0.018, 0.006, 0.012]),
      ]
    case 'okonomiyaki':
      return [
        part(DISC, '#f2efe8', [0, 0.005, 0], [0.065, 0.01, 0.065]),
        part(DISC, '#a8743e', [0, 0.018, 0], [0.052, 0.018, 0.052]),
        part(DISC, '#3a2414', [0, 0.028, 0], [0.046, 0.004, 0.046]),
        part(BOX, '#f6efd9', [0, 0.031, 0], [0.07, 0.003, 0.006]),
      ]
    case 'izakaya':
      return [
        part(DISC, '#f4efe4', [0, 0.03, 0], [0.034, 0.06, 0.034]),
        part(DISC, '#efe6cf', [0, 0.059, 0], [0.03, 0.004, 0.03]),
      ]
  }
}

/** 음식을 쥐는 방식: 꼬치는 세워 들고, 접시는 손바닥에 얹고, 잔은 세워 쥔다. */
export type FoodGrip = 'skewer' | 'plate' | 'cup'
export const foodGrip = (kind: ShopKind): FoodGrip =>
  kind === 'dango' || kind === 'fruit'
    ? 'skewer'
    : kind === 'izakaya'
      ? 'cup'
      : 'plate'

/**
 * 손에 든 음식. 접시는 손바닥 위에 수평으로, 꼬치는 위로 세워 든다.
 * 먹는 동안 VisitorModel이 ref로 팔 각도에 맞춰 기울기(rotation.x)를 매 프레임 바꾼다.
 */
export function FoodProp({ kind, ref }: { kind: ShopKind; ref?: Ref<Mesh> }) {
  const geometry = useMemo(() => bake(foodParts(kind)), [kind])
  const grip = foodGrip(kind)
  const upright = grip === 'skewer'
  return (
    <mesh
      ref={ref}
      geometry={geometry}
      // 꼬치는 손에 세워 쥐고, 잔은 손안에 쥐어 입술에 대기 좋게, 접시는 손바닥 위에 얹는다.
      position={
        upright
          ? [0, -0.4, -0.04]
          : grip === 'cup'
            ? [0, -0.37, -0.03]
            : [0, -0.43, -0.07]
      }
      // 팔이 앞으로 들려도 음식이 대체로 수평으로 보이게, 팔 각도와 반대로 조금 눕힌다.
      rotation-x={upright ? -0.3 : -0.9}
    >
      <meshStandardMaterial vertexColors roughness={0.7} />
    </mesh>
  )
}

/** 접시 음식을 집어 먹는 나무젓가락 한 벌과 끝에 집은 한 입(손 안쪽 좌표, 손에서 +y로 뻗는다). */
function chopstickParts(): Part[] {
  return [
    part(STICK, '#e2cfa4', [-0.008, 0.09, 0], [1.4, 0.18, 1.4]),
    part(STICK, '#e2cfa4', [0.008, 0.09, 0.004], [1.4, 0.18, 1.4]),
    part(BALL, '#b5783c', [0, 0.18, 0.002], [0.016, 0.013, 0.016]),
  ]
}

export function Chopsticks({ ref }: { ref?: Ref<Mesh> }) {
  const geometry = useMemo(() => bake(chopstickParts()), [])
  return (
    <mesh ref={ref} geometry={geometry} position={[0, -0.4, -0.03]}>
      <meshStandardMaterial vertexColors roughness={0.7} />
    </mesh>
  )
}

/** 쟁반 위에 올린 음식 하나(쟁반 윗면이 원점, 수평으로 놓는다). */
function TrayItem({
  kind,
  position,
}: {
  kind: ShopKind
  position: [number, number, number]
}) {
  const geometry = useMemo(() => bake(foodParts(kind)), [kind])
  return (
    <mesh geometry={geometry} position={position}>
      <meshStandardMaterial vertexColors roughness={0.7} />
    </mesh>
  )
}

/** 쟁반 칸(최대 4개): 앞뒤 두 줄로 나눠 놓는다. */
const TRAY_SLOTS: [number, number, number][] = [
  [-0.075, 0.012, 0.035],
  [0.075, 0.012, 0.035],
  [-0.075, 0.012, -0.045],
  [0.075, 0.012, -0.045],
]
export const TRAY_CAPACITY = TRAY_SLOTS.length

/** 여러 개 담은 음식을 두 손으로 받쳐 드는 나무 쟁반(오본). 원점은 쟁반 바닥 가운데. */
export function FoodTray({ items }: { items: ShopKind[] }) {
  return (
    <group>
      <mesh position-y={0.006}>
        <boxGeometry args={[0.34, 0.012, 0.22]} />
        <meshStandardMaterial color="#7a4a2a" roughness={0.6} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[0, 0.018, side * 0.106]}>
          <boxGeometry args={[0.34, 0.024, 0.01]} />
          <meshStandardMaterial color="#5e3820" roughness={0.6} />
        </mesh>
      ))}
      {items.slice(0, TRAY_CAPACITY).map((kind, index) => (
        <TrayItem key={index} kind={kind} position={TRAY_SLOTS[index]} />
      ))}
    </group>
  )
}

/** 음식 이름(버튼과 안내 문구에 쓴다). */
export const FOOD_NAMES: Record<ShopKind, string> = {
  takoyaki: '타코야키',
  yakisoba: '야키소바',
  okonomiyaki: '오코노미야키',
  dango: '경단',
  fruit: '사과사탕',
  izakaya: '따뜻한 감주',
}
