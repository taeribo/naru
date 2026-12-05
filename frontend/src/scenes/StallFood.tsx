import {
  keepNearbyActionVisible,
  nearbyActionPosition,
} from './nearbyActionPosition'
import { Html } from '@react-three/drei'
import { useEffect, useRef, useState } from 'react'
import { FOOD_NAMES, TRAY_CAPACITY } from './FoodProp'
import type { Snack } from './OnsenTamago'
import type { ShopKind } from './shopStyles'
import {
  PICNIC_HALF,
  PICNIC_SEAT_RANGE,
  PICNIC_SEATS,
  SEATING_SCALE,
  SEATING_SETS,
  nearestPicnicSeat,
} from './seatingLayout'
import type { PicnicSeat } from './seatingLayout'
import { BENCH_INTERACTION_RANGE, distanceToSeatFootprint } from './benchLayout'
import { ALL_STALLS, standSpot } from './stallLayout'

/**
 * 노점 음식과 피크닉 테이블.
 * - 노점 앞에 가면 두 가지:
 *   - "○○ 먹기": 노점 앞에 서서 건네받아 그 자리에서 선 채로 먹는다.
 *   - "담기": 건네받아 쟁반에 담는다(최대 4개). 여러 노점을 돌며 더 담을 수 있고,
 *     "테이블에서 먹기"를 누르면 가장 가까운 피크닉 테이블로 가서 앉아 차례로 먹는다.
 * - 피크닉 테이블 가까이에서는 "앉기"/"일어나기"(쟁반이 있으면 "앉아서 먹기").
 * 모두 내 화면에서만 보이고 서버에는 보통 걷기로 전해진다(벤치 앉기와 같다).
 */

type Visitor = { x: number; z: number; floor?: number }
type Spot = Snack['spot']

/** 노점 앞 서는 자리에서 이만큼 안이면 버튼이 뜬다. */
const STALL_RANGE = 3.6
/** 건네받는 동작 길이(초, VisitorModel의 receive 동작과 맞춘다). */
const RECEIVE_SECONDS = 1.8
/** 음식 하나를 먹는 시간(초). 쟁반에 여럿 담아 왔으면 하나씩 이만큼 먹는다. */
const EAT_SECONDS = 7
/** "잘 먹었어요" 문구가 머무는 시간(초). */
const ATE_SECONDS = 4.2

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

/** 음식 이름 목록(“타코야키 · 경단”). */
const foodList = (items: ShopKind[]) =>
  items.map((kind) => FOOD_NAMES[kind]).join(' · ')

/** 쟁반에 담아 온 음식을 피크닉 테이블 자리에서 먹기 시작하는 상태. */
function eatAtSeat(
  seat: PicnicSeat,
  tray: ShopKind[],
  settling = false,
): Snack {
  return {
    spot: seat.seat,
    arrived: true,
    pose: 'eat',
    food: tray[0],
    queue: tray.slice(1),
    range: PICNIC_SEAT_RANGE,
    ...(settling ? { settling: true } : {}),
  }
}

export function StallFood({
  visitor,
  snack,
  onSnack,
  onMove,
  tray,
  onTray,
}: {
  visitor?: Visitor
  snack: Snack | null
  onSnack: (snack: Snack | null) => void
  onMove: (x: number, z: number) => void
  tray: ShopKind[]
  onTray: (tray: ShopKind[]) => void
}) {
  const seatRef = useRef<PicnicSeat | null>(null)
  /** 건네받은 뒤 할 일: 그 자리에서 먹기, 또는 쟁반에 담기. */
  const afterReceive = useRef<'eat' | 'tray'>('eat')
  const [ate, setAte] = useState<{ food: ShopKind; spot: Spot } | null>(null)
  const visitorRef = useRef(visitor)
  visitorRef.current = visitor
  const trayRef = useRef(tray)
  trayRef.current = tray
  // onMove·onTray는 화면이 다시 그려질 때마다 새로 만들어진다. 타이머가 계속 다시 걸리지 않게 참조로 쓴다.
  const moveRef = useRef(onMove)
  moveRef.current = onMove
  const trayChange = useRef(onTray)
  trayChange.current = onTray
  const outdoors = !!visitor && !visitor.floor
  const stall = outdoors && !snack ? nearestStall(visitor) : null
  const full = tray.length >= TRAY_CAPACITY

  function receive(target: NonNullable<typeof stall>, then: 'eat' | 'tray') {
    seatRef.current = null
    afterReceive.current = then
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

  // 쟁반을 들고 가장 가까운 테이블 자리 바깥쪽까지 걸어간다(앉아서 먹기 시작할 때 쟁반을 비운다).
  function goToTable() {
    if (!visitor || !tray.length) return
    const seat = nearestPicnicSeat(visitor.x, visitor.z)
    seatRef.current = seat
    setAte(null)
    onSnack({
      spot: {
        x: seat.approach.x,
        y: 0,
        z: seat.approach.z,
        yaw: seat.seat.yaw,
      },
      arrived: false,
      pose: 'stand',
      food: tray[0],
    })
    onMove(seat.approach.x, seat.approach.z)
  }

  // 건네받고 나면: 먹기는 그 자리에서 선 채로 먹고, 담기는 쟁반에 올리고 다시 자유롭게 움직인다.
  useEffect(() => {
    if (snack?.pose !== 'receive' || !snack.arrived || !snack.food) return
    const food = snack.food
    const timer = window.setTimeout(() => {
      if (afterReceive.current === 'tray') {
        trayChange.current([...trayRef.current, food].slice(0, TRAY_CAPACITY))
        onSnack(null)
        return
      }
      onSnack({ ...snack, pose: 'nibble', food })
    }, RECEIVE_SECONDS * 1000)
    return () => window.clearTimeout(timer)
  }, [snack, onSnack])

  // 선 채로 다 먹으면 다시 자유롭게 움직인다.
  useEffect(() => {
    if (snack?.pose !== 'nibble' || !snack.food) return
    const food = snack.food
    const spot = snack.spot
    const timer = window.setTimeout(() => {
      onSnack(null)
      setAte({ food, spot })
    }, EAT_SECONDS * 1000)
    return () => window.clearTimeout(timer)
  }, [snack, onSnack])

  // 테이블 옆에 닿으면 그 자리에 바로 앉아 쟁반 음식을 먹기 시작한다(테이블 둘레는 길찾기가 막는다).
  useEffect(() => {
    const seat = seatRef.current
    if (!seat || !snack?.food || snack.pose !== 'stand' || !snack.arrived)
      return
    seatRef.current = null
    const items = trayRef.current.length ? trayRef.current : [snack.food]
    // 의자 위는 물체에 막혀 걸어 들어갈 수 없으니, 서버 위치는 바깥쪽에 둔 채 바로 앉는다.
    onSnack(eatAtSeat(seat, items))
    trayChange.current([])
  }, [snack, onSnack])

  // 하나를 다 먹으면 쟁반의 다음 음식을, 다 먹으면 음식을 내려놓고 앉아 쉰다.
  useEffect(() => {
    if (snack?.pose !== 'eat' || !snack.food || !isPicnicSeat(snack)) return
    const food = snack.food
    const timer = window.setTimeout(() => {
      const [next, ...rest] = snack.queue ?? []
      if (next) {
        onSnack({ ...snack, food: next, queue: rest })
        return
      }
      onSnack({ ...snack, pose: 'sit', food: undefined, queue: undefined })
      setAte({ food, spot: snack.spot })
    }, EAT_SECONDS * 1000)
    return () => window.clearTimeout(timer)
  }, [snack, onSnack])

  // 먹다가 일어나 자리를 뜨면 아직 안 먹은 음식은 쟁반에 되돌린다.
  const lastSnack = useRef(snack)
  useEffect(() => {
    const previous = lastSnack.current
    lastSnack.current = snack
    if (
      !snack &&
      previous?.pose === 'eat' &&
      previous.queue?.length &&
      isPicnicSeat(previous)
    ) {
      trayChange.current(previous.queue)
    }
  }, [snack])

  useEffect(() => {
    if (!ate) return
    const timer = window.setTimeout(() => setAte(null), ATE_SECONDS * 1000)
    return () => window.clearTimeout(timer)
  }, [ate])

  const eating =
    (snack?.pose === 'eat' && isPicnicSeat(snack)) || snack?.pose === 'nibble'
      ? snack.food
      : undefined
  const carrying =
    !!snack?.food &&
    !snack.arrived &&
    (snack.pose === 'stand' || snack.pose === 'receive')
  const receiving = snack?.pose === 'receive' && snack.arrived
  const showTray = !!tray.length && !snack && outdoors && !stall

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
          <div className="stall-actions">
            <button
              type="button"
              className="zone-label zone-label--nearby nearby-action"
              onClick={() => receive(stall, 'eat')}
            >
              <strong>{FOOD_NAMES[stall.stall.kind]} 먹기</strong>
              <span>노점 앞에서 바로 먹어요</span>
            </button>
            <button
              type="button"
              className="zone-label zone-label--nearby nearby-action"
              disabled={full}
              onClick={() => receive(stall, 'tray')}
            >
              <strong>
                {full
                  ? '쟁반이 가득 찼어요'
                  : `담기 ${tray.length}/${TRAY_CAPACITY}`}
              </strong>
              <span>여러 개 담아 테이블에서 먹어요</span>
            </button>
            {!!tray.length && (
              <button
                type="button"
                className="zone-label zone-label--nearby nearby-action"
                onClick={goToTable}
              >
                <strong>테이블에서 먹기</strong>
                <span>{foodList(tray)}</span>
              </button>
            )}
          </div>
        </Html>
      )}
      {showTray && visitor && (
        <Html
          position={[visitor.x, 3.4, visitor.z]}
          center
          zIndexRange={[3, 0]}
        >
          <div className="tamago-panel">
            <p className="tamago-panel__note">쟁반: {foodList(tray)}</p>
            <button
              type="button"
              className="zone-label zone-label--nearby nearby-action"
              onClick={goToTable}
            >
              <strong>테이블에서 먹기</strong>
            </button>
          </div>
        </Html>
      )}
      {(carrying || receiving) && snack && (
        <Html
          position={[snack.spot.x, 3.4, snack.spot.z]}
          center
          zIndexRange={[3, 0]}
        >
          <div className="tamago-panel">
            <p className="tamago-panel__note">
              {snack.pose === 'receive'
                ? afterReceive.current === 'tray'
                  ? `${FOOD_NAMES[snack.food!]} 쟁반에 담는 중…`
                  : `${FOOD_NAMES[snack.food!]} 건네받는 중…`
                : '테이블로 가는 중…'}
            </p>
          </div>
        </Html>
      )}
      {(eating || ate) && (
        <Html
          position={
            eating && snack
              ? [snack.spot.x, snack.spot.y + 2.6, snack.spot.z]
              : [ate!.spot.x, ate!.spot.y + 2.6, ate!.spot.z]
          }
          center
          zIndexRange={[3, 0]}
        >
          <div className="tamago-panel">
            <p className="tamago-panel__note">
              {eating
                ? `${FOOD_NAMES[eating]} 먹는 중…` +
                  (snack?.queue?.length
                    ? ` (남은 음식 ${snack.queue.length}개)`
                    : '')
                : `${FOOD_NAMES[ate!.food]}, 잘 먹었어요`}
            </p>
          </div>
        </Html>
      )}
    </>
  )
}

/**
 * 피크닉 테이블 앉기·일어나기. 가까운 테이블에서 가장 가까운 빈 쪽 자리에 바로 앉는다.
 * 쟁반에 음식이 있으면 앉자마자 차례로 먹는다.
 */
export function PicnicSeating({
  visitor,
  snack,
  onSnack,
  onMove,
  tray,
  onTray,
}: {
  visitor?: Visitor
  snack: Snack | null
  onSnack: (snack: Snack | null) => void
  onMove: (x: number, z: number) => void
  tray: ShopKind[]
  onTray: (tray: ShopKind[]) => void
}) {
  const atTable = isPicnicSeat(snack) && snack?.arrived
  const seated = atTable && (snack?.pose === 'sit' || snack?.pose === 'eat')
  return SEATING_SETS.map((set, table) => {
    const near =
      !!visitor &&
      !visitor.floor &&
      distanceToSeatFootprint(
        visitor.x,
        visitor.z,
        set,
        PICNIC_HALF.along * SEATING_SCALE,
        PICNIC_HALF.across * SEATING_SCALE,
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
            if (tray.length) {
              onSnack(eatAtSeat(seat, tray, true))
              onTray([])
            } else {
              onSnack({
                spot: seat.seat,
                arrived: true,
                pose: 'sit',
                settling: true,
                range: PICNIC_SEAT_RANGE,
              })
            }
            onMove(seat.approach.x, seat.approach.z)
          }}
        >
          {here ? '일어나기' : tray.length ? '앉아서 먹기' : '앉기'}
        </button>
      </Html>
    )
  })
}
