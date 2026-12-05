import {
  keepNearbyActionVisible,
  nearbyActionPosition,
} from './nearbyActionPosition'
import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { Vector3 } from 'three'
import type { Group, Mesh } from 'three'
import { playClap, playCoin } from '../features/sfx'
import { SHRINE_OFFERING_BOX, SHRINE_PRAY_SPOT } from './NorthShrine'
import type { Snack } from './OnsenTamago'
import {
  PRAY_CLAPS,
  PRAY_COIN_LANDS,
  PRAY_SECONDS,
  VISITOR_SCALE,
} from './VisitorModel'

/**
 * 광장 북쪽 작은 돌 사당 참배. 사당 앞(광장 끝)에 가면 "참배하기":
 * 새전을 던지고 두 번 절, 두 번 손뼉, 손 모아 기도, 한 번 절(二礼二拍手一礼).
 * 벤치 앉기처럼 내 화면에서만 보이고, 서버에는 사당 앞까지 걷는 것만 전해진다.
 */

type Visitor = { x: number; z: number; floor?: number }

const RANGE = 4.5
/** 새전이 손을 떠나는 순간(초). 땅에 닿는 순간은 PRAY_COIN_LANDS. */
const COIN_LEAVES = 0.55
/**
 * 참배 뒤 머리 위 한마디는 app.css의 shrine-line 애니메이션(4.2초)이 끝나면 지운다.
 * 애니메이션이 끝났다는 알림을 못 받을 때(탭이 가려져 있는 등)를 위한 여유 시간(ms).
 */
const LINE_FALLBACK_MS = 6000
/** 한마디를 띄우는 높이: 이름표(1.72 × 배율) 바로 위. */
const LINE_Y = 1.72 * VISITOR_SCALE + 0.6
const AFTER_LINES = [
  '조용히 마음을 전했어요',
  '올해도 무사하기를 빌었어요',
  '마음이 한결 가벼워졌어요',
  '바람이 대답처럼 스쳐 갔어요',
]

export function ShrinePrayer({
  visitor,
  snack,
  onSnack,
  onMove,
  ownPose,
}: {
  visitor?: Visitor
  snack: Snack | null
  onSnack: (snack: Snack | null) => void
  onMove: (x: number, z: number) => void
  /** 내 캐릭터(화면에 그려지는 위치). 참배 한마디가 머리 위를 따라다닌다. */
  ownPose: RefObject<Group | null>
}) {
  const praying = snack?.pose === 'pray' && snack.arrived
  const walking = snack?.pose === 'pray' && !snack.arrived
  const [line, setLine] = useState<string | null>(null)
  const coin = useRef<Mesh>(null)
  const head = useRef<Group>(null)
  const at = useRef(new Vector3())
  const started = useRef(0)
  const near =
    !!visitor &&
    !visitor.floor &&
    Math.hypot(visitor.x - SHRINE_PRAY_SPOT.x, visitor.z - SHRINE_PRAY_SPOT.z) <
      RANGE

  useEffect(() => {
    if (!praying) return
    started.current = performance.now()
    const timers = [
      window.setTimeout(playCoin, PRAY_COIN_LANDS * 1000),
      ...PRAY_CLAPS.map((at) => window.setTimeout(playClap, at * 1000)),
      window.setTimeout(() => {
        onSnack(null)
        setLine(AFTER_LINES[Math.floor(Math.random() * AFTER_LINES.length)])
      }, PRAY_SECONDS * 1000),
    ]
    return () => timers.forEach((timer) => window.clearTimeout(timer))
    // 참배를 시작할 때 한 번만 건다(snack이 바뀌어도 다시 걸지 않는다).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [praying])

  useEffect(() => {
    if (!line) return
    const timer = window.setTimeout(() => setLine(null), LINE_FALLBACK_MS)
    return () => window.clearTimeout(timer)
  }, [line])

  // 새전: 오른손에서 새전함으로 포물선을 그리며 날아간다.
  useFrame(() => {
    // 한마디는 내 캐릭터 머리 위를 따라간다(걸어가도 그대로 붙어 있다가 흐려진다).
    if (head.current && ownPose.current) {
      ownPose.current.getWorldPosition(at.current)
      head.current.position.set(
        at.current.x,
        at.current.y + LINE_Y,
        at.current.z,
      )
    }
    const mesh = coin.current
    if (!mesh) return
    const time = praying ? (performance.now() - started.current) / 1000 : -1
    const t = (time - COIN_LEAVES) / (PRAY_COIN_LANDS - COIN_LEAVES)
    mesh.visible = t >= 0 && t <= 1
    if (!mesh.visible) return
    const from = {
      x: SHRINE_PRAY_SPOT.x + 0.35,
      y: 2.1,
      z: SHRINE_PRAY_SPOT.z - 0.5,
    }
    const to = SHRINE_OFFERING_BOX
    mesh.position.set(
      from.x + (to.x - from.x) * t,
      from.y + (to.y - from.y) * t + Math.sin(t * Math.PI) * 0.9,
      from.z + (to.z - from.z) * t,
    )
    mesh.rotation.x += 0.4
  })

  return (
    <>
      <mesh ref={coin} visible={false}>
        <cylinderGeometry args={[0.07, 0.07, 0.015, 12]} />
        <meshStandardMaterial
          color="#c9a447"
          metalness={0.8}
          roughness={0.35}
        />
      </mesh>
      {near && !snack && !line && (
        <Html
          position={[SHRINE_PRAY_SPOT.x, 3.2, SHRINE_PRAY_SPOT.z - 0.6]}
          calculatePosition={nearbyActionPosition}
          onOcclude={keepNearbyActionVisible}
          center
          zIndexRange={[3, 0]}
        >
          <button
            type="button"
            className="zone-label zone-label--nearby nearby-action"
            onClick={() => {
              setLine(null)
              onSnack({ spot: SHRINE_PRAY_SPOT, arrived: false, pose: 'pray' })
              onMove(SHRINE_PRAY_SPOT.x, SHRINE_PRAY_SPOT.z)
            }}
          >
            <strong>참배하기</strong>
            <span>두 번 절, 두 번 손뼉, 한 번 절</span>
          </button>
        </Html>
      )}
      <group ref={head}>
        {(praying || walking || line) && (
          <Html center zIndexRange={[3, 0]}>
            <div className="tamago-panel">
              <p
                key={line ?? 'praying'}
                className={
                  line && !praying && !walking
                    ? 'tamago-panel__note shrine-line'
                    : 'tamago-panel__note'
                }
                onAnimationEnd={() => setLine(null)}
              >
                {walking
                  ? '사당 앞으로 가는 중…'
                  : praying
                    ? '두 손 모아 마음을 전하는 중…'
                    : line}
              </p>
            </div>
          </Html>
        )}
      </group>
    </>
  )
}
