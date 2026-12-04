import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import type { Mesh } from 'three'
import { playClap, playCoin } from '../features/sfx'
import { SHRINE_OFFERING_BOX, SHRINE_PRAY_SPOT } from './NorthShrine'
import type { Snack } from './OnsenTamago'
import { PRAY_CLAPS, PRAY_COIN_LANDS, PRAY_SECONDS } from './VisitorModel'

/**
 * 광장 북쪽 작은 돌 사당 참배. 사당 앞(광장 끝)에 가면 "참배하기":
 * 새전을 던지고 두 번 절, 두 번 손뼉, 손 모아 기도, 한 번 절(二礼二拍手一礼).
 * 벤치 앉기처럼 내 화면에서만 보이고, 서버에는 사당 앞까지 걷는 것만 전해진다.
 */

type Visitor = { x: number; z: number; floor?: number }

const RANGE = 4.5
/** 새전이 손을 떠나는 순간(초). 땅에 닿는 순간은 PRAY_COIN_LANDS. */
const COIN_LEAVES = 0.55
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
}: {
  visitor?: Visitor
  snack: Snack | null
  onSnack: (snack: Snack | null) => void
  onMove: (x: number, z: number) => void
}) {
  const praying = snack?.pose === 'pray' && snack.arrived
  const walking = snack?.pose === 'pray' && !snack.arrived
  const [line, setLine] = useState<string | null>(null)
  const coin = useRef<Mesh>(null)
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
    const timer = window.setTimeout(() => setLine(null), 4200)
    return () => window.clearTimeout(timer)
  }, [line])

  // 새전: 오른손에서 새전함으로 포물선을 그리며 날아간다.
  useFrame(() => {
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
      {near && !snack && (
        <Html
          position={[SHRINE_PRAY_SPOT.x, 3.2, SHRINE_PRAY_SPOT.z - 0.6]}
          center
          zIndexRange={[3, 0]}
        >
          <button
            type="button"
            className="zone-label zone-label--nearby"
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
      {(praying || walking || line) && (
        <Html
          position={[SHRINE_PRAY_SPOT.x, 3.4, SHRINE_PRAY_SPOT.z]}
          center
          zIndexRange={[3, 0]}
        >
          <div className="tamago-panel">
            <p className="tamago-panel__note">
              {walking
                ? '사당 앞으로 가는 중…'
                : praying
                  ? '두 손 모아 마음을 전하는 중…'
                  : line}
            </p>
          </div>
        </Html>
      )}
    </>
  )
}
