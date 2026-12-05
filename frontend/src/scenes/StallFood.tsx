import {
  keepNearbyActionVisible,
  nearbyActionPosition,
} from './nearbyActionPosition'
import { Html } from '@react-three/drei'
import { useEffect, useRef, useState } from 'react'
import { FOOD_NAMES } from './FoodProp'
import type { Snack } from './OnsenTamago'
import type { ShopKind } from './shopStyles'
import {
  PICNIC_SEAT_RANGE,
  PICNIC_SEATS,
  SEATING_SCALE,
  SEATING_SETS,
  nearestPicnicSeat,
} from './seatingLayout'
import type { PicnicSeat } from './seatingLayout'
import { BENCH_INTERACTION_RANGE, distanceToSeatFootprint } from './benchLayout'
import { ALL_STALLS, standSpot } from './stallLayout'
import { playClip } from '../features/sounds'

/**
 * 노점 음식과 피크닉 테이블.
 * - 노점 앞에 가면 "○○ 받기": 노점 앞에 서서 음식을 건네받고, 손에 든 채 가장 가까운
 *   피크닉 테이블 자리로 걸어가 앉아 먹는다. 다 먹으면 그대로 앉아 쉰다.
 * - 피크닉 테이블 가까이에서는 "앉기"/"일어나기".
 * 모두 내 화면에서만 보이고 서버에는 보통 걷기로 전해진다(벤치 앉기와 같다).
 */

type Visitor = { x: number; z: number; floor?: number }

/** 노점 앞 서는 자리에서 이만큼 안이면 받기 버튼이 뜬다. */
const STALL_RANGE = 3.6
/** 건네받는 동작 길이(초, VisitorModel의 receive 동작과 맞춘다). */
const RECEIVE_SECONDS = 1.8
/** 앉아서 먹는 시간(초). */
const EAT_SECONDS = 8

const STALL_SPOTS = ALL_STALLS.map((stall) => ({
  stall,
  stand: standSpot(stall),
}))

function nearestStall(visitor: Visitor) {
  let best: (typeof STALL_SPOTS)[number] | null = null
  let bestDistance = STALL_RANGE
  for (const spot of STALL_SPOTS) {
    const distance = Math.hypot(
      visitor.x - spot.stand.x,
      visitor.z - spot.stand.z,
    )
    if (distance < bestDistance) {
      best = spot
      bestDistance = distance
    }
  }
  return best
}

const isPicnicSeat = (snack: Snack | null) =>
  !!snack && PICNIC_SEATS.some(({ seat }) => seat === snack.spot)

export function StallFood({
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
  const seatRef = useRef<PicnicSeat | null>(null)
  const [ate, setAte] = useState<ShopKind | null>(null)
  const visitorRef = useRef(visitor)
  visitorRef.current = visitor
  // onMove는 화면이 다시 그려질 때마다 새로 만들어진다. 타이머가 계속 다시 걸리지 않게 참조로 쓴다.
  const moveRef = useRef(onMove)
  moveRef.current = onMove
  const outdoors = !!visitor && !visitor.floor
  const stall = outdoors && !snack ? nearestStall(visitor) : null

  function receive(target: NonNullable<typeof stall>) {
    seatRef.current = null
    setAte(null)
    onSnack({
      spot: {
        x: target.stand.x,
        y: 0,
        z: target.stand.z,
        yaw: target.stand.yaw,
      },
      arrived: false,
      pose: 'receive',
      food: target.stall.kind,
    })
    onMove(target.stand.x, target.stand.z)
  }

  // 건네받고 나면 가장 가까운 테이블 자리 바깥쪽까지 걸어간다.
  useEffect(() => {
    if (snack?.pose !== 'receive' || !snack.arrived || !snack.food) return
    const food = snack.food
    const timer = window.setTimeout(() => {
      const at = visitorRef.current ?? snack.spot
      const seat = nearestPicnicSeat(at.x, at.z)
      seatRef.current = seat
      onSnack({
        spot: {
          x: seat.approach.x,
          y: 0,
          z: seat.approach.z,
          yaw: seat.seat.yaw,
        },
        arrived: false,
        pose: 'stand',
        food,
      })
      moveRef.current(seat.approach.x, seat.approach.z)
    }, RECEIVE_SECONDS * 1000)
    return () => window.clearTimeout(timer)
  }, [snack, onSnack])

  // 테이블 옆에 닿으면 그 자리에 바로 앉아 먹기 시작한다(테이블 둘레는 길찾기가 막는다).
  useEffect(() => {
    const seat = seatRef.current
    if (!seat || !snack?.food || snack.pose !== 'stand' || !snack.arrived)
      return
    // 의자 위는 물체에 막혀 걸어 들어갈 수 없으니, 서버 위치는 바깥쪽에 둔 채 바로 앉는다.
    onSnack({
      spot: seat.seat,
      arrived: true,
      pose: 'eat',
      food: snack.food,
      range: PICNIC_SEAT_RANGE,
    })
  }, [snack, onSnack])

  // 다 먹으면 음식을 내려놓고 앉아 쉰다.
  useEffect(() => {
    if (snack?.pose !== 'eat' || !snack.food || !isPicnicSeat(snack)) return
    const food = snack.food
    const timer = window.setTimeout(() => {
      onSnack({ ...snack, pose: 'sit', food: undefined })
      setAte(food)
    }, EAT_SECONDS * 1000)
    return () => window.clearTimeout(timer)
  }, [snack, onSnack])

  useEffect(() => {
    if (!ate) return
    const timer = window.setTimeout(() => setAte(null), 4200)
    return () => window.clearTimeout(timer)
  }, [ate])

  const eating =
    snack?.pose === 'eat' && !!snack.food && isPicnicSeat(snack) && snack.food

  // 먹는 동안 먹는 소리. 도중에 일어나면 멈춘다.
  const isEating = !!eating
  const isDrinking = eating === 'izakaya'
  useEffect(
    () => (isEating ? playClip(isDrinking ? 'slurp' : 'eat') : undefined),
    [isEating, isDrinking],
  )
  const carrying =
    !!snack?.food && (snack.pose === 'stand' || snack.pose === 'receive')
  const seatedAfter = ate && isPicnicSeat(snack) && snack?.pose === 'sit'

  return (
    <>
      {stall && (
        <Html
          position={[
            stall.stand.x - Math.sin(stall.stall.yaw) * 1.2,
            3.6,
            stall.stand.z - Math.cos(stall.stall.yaw) * 1.2,
          ]}
          center
          calculatePosition={nearbyActionPosition}
          onOcclude={keepNearbyActionVisible}
          zIndexRange={[3, 0]}
        >
          <button
            type="button"
            className="zone-label zone-label--nearby nearby-action"
            onClick={() => receive(stall)}
          >
            <strong>{FOOD_NAMES[stall.stall.kind]} 받기</strong>
            <span>받아서 테이블에 앉아 먹어요</span>
          </button>
        </Html>
      )}
      {carrying && snack && (
        <Html
          position={[snack.spot.x, 3.4, snack.spot.z]}
          center
          zIndexRange={[3, 0]}
        >
          <div className="tamago-panel">
            <p className="tamago-panel__note">
              {snack.pose === 'receive'
                ? `${FOOD_NAMES[snack.food!]} 건네받는 중…`
                : '자리로 가는 중…'}
            </p>
          </div>
        </Html>
      )}
      {(eating || seatedAfter) && snack && (
        <Html
          position={[snack.spot.x, snack.spot.y + 2.6, snack.spot.z]}
          center
          zIndexRange={[3, 0]}
        >
          <div className="tamago-panel">
            <p className="tamago-panel__note">
              {eating
                ? `${FOOD_NAMES[eating]} 먹는 중…`
                : `${FOOD_NAMES[ate!]}, 잘 먹었어요`}
            </p>
          </div>
        </Html>
      )}
    </>
  )
}

/** 피크닉 테이블 앉기·일어나기. 가까운 테이블에서 가장 가까운 빈 쪽 자리에 바로 앉는다. */
export function PicnicSeating({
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
  const seated = isPicnicSeat(snack) && snack?.arrived && snack.pose === 'sit'
  return SEATING_SETS.map((set, table) => {
    const near =
      !!visitor &&
      !visitor.floor &&
      distanceToSeatFootprint(
        visitor.x,
        visitor.z,
        set,
        0.85 * SEATING_SCALE,
        0.78 * SEATING_SCALE,
      ) <= BENCH_INTERACTION_RANGE
    const here =
      seated &&
      PICNIC_SEATS.find(({ seat }) => seat === snack!.spot)?.table === table
    if (!(near && !snack) && !here) return null
    return (
      <Html
        key={`${set.x}:${set.z}`}
        position={[set.x, 2.6, set.z]}
        center
        calculatePosition={nearbyActionPosition}
        onOcclude={keepNearbyActionVisible}
        zIndexRange={[9, 7]}
      >
        <button
          type="button"
          className="zone-label zone-label--nearby nearby-action"
          onClick={() => {
            if (here) {
              onSnack(null)
              return
            }
            const choices = PICNIC_SEATS.filter((seat) => seat.table === table)
            const seat = choices.reduce((best, candidate) =>
              Math.hypot(
                candidate.approach.x - visitor!.x,
                candidate.approach.z - visitor!.z,
              ) <
              Math.hypot(
                best.approach.x - visitor!.x,
                best.approach.z - visitor!.z,
              )
                ? candidate
                : best,
            )
            // 벤치처럼 그 자리에서 바로 앉고, 서버 위치는 의자 바깥쪽 서는 자리로 따라온다.
            onSnack({
              spot: seat.seat,
              arrived: true,
              pose: 'sit',
              settling: true,
              range: PICNIC_SEAT_RANGE,
            })
            onMove(seat.approach.x, seat.approach.z)
          }}
        >
          {here ? '일어나기' : '앉기'}
        </button>
      </Html>
    )
  })
}
