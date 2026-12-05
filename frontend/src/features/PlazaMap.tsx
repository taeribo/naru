import {
  CASTLE_TOWER,
  CASTLE_UPPER_Y,
  DECK_OUT,
  INNER_2F,
} from '../scenes/castleLayout'
import { LADLE_SPOT, TAMAGO_POSITION } from '../scenes/OnsenTamago'
import { HALL_ACTION_APPROACH } from '../scenes/hallLayout'
import { DEMIZUYA, POND_CENTER } from '../scenes/plazaGardenLayout'
import { SHRINE_PRAY_SPOT } from '../scenes/NorthShrine'
import { SLED_LAUNCH, SLED_SHELTER } from '../scenes/sledLayout'
import { ISLAND_BELL_APPROACH } from '../scenes/waterGardenLayout'
import { useEffect, useRef, useState } from 'react'
import { dialogIsOpen, isShortcut } from './shortcuts'
import type { WorldPlayer } from '../services/world'
import { MAP_BOUNDS, ONSEN_ENTRY_APPROACH, ZONES } from '../scenes/terrain'

/**
 * 광장 지도 사진(public/map/overview.jpg)을 찍은 카메라의 투영 행렬.
 * 게임 좌표를 사진 위 위치로 바꿀 때 쓴다. 사진을 다시 찍으면(map-capture.html?overview)
 * 함께 저장되는 overview.json 값으로 바꿔 넣는다.
 */
const OVERVIEW = {
  width: 1400,
  height: 1150,
  matrix: [
    2.2568564516948686, 0, 0, 0, 0, 1.3733685249897072, -0.8663197326710717,
    -0.8661031798070118, 0, -2.379598929437612, -0.4999902457130185,
    -0.4998652637743325, -33.852846775423025, -49.97157751818982,
    191.40514787135362, 191.55727756817367,
  ],
}

type Place = {
  name: string
  photo?: string
  x: number
  z: number
  offset?: [number, number]
  y?: number
  action?: string
  floor?: 1
  walkTo: { x: number; z: number }
}

/** 지도에서 짚을 수 있는 장소. 위치는 장면 배치와 같은 게임 좌표다. */
const PLACES: Place[] = [
  {
    name: '물 마시기',
    x: DEMIZUYA.x,
    z: DEMIZUYA.z,
    walkTo: { x: DEMIZUYA.x - 5.6, z: DEMIZUYA.z },
  },
  {
    name: '운세뽑기',
    photo: 'fortune',
    x: ZONES.fortune[0],
    z: ZONES.fortune[1],
    walkTo: HALL_ACTION_APPROACH.fortune,
  },
  {
    name: '소원패',
    offset: [0, -4],
    photo: 'wish',
    x: ZONES.wish[0],
    z: ZONES.wish[1],
    walkTo: HALL_ACTION_APPROACH.wish,
  },
  {
    name: '종울리기',
    photo: 'bell',
    x: ZONES.bell[0],
    z: ZONES.bell[1],
    walkTo: ISLAND_BELL_APPROACH,
  },
  {
    name: '온천',
    offset: [4, 0],
    photo: 'onsen',
    x: 68,
    z: -16,
    // 온천은 높은 테라스 위라 돌계단 쪽 입구 앞으로 간다(App의 온천 가기와 같은 자리).
    walkTo: ONSEN_ENTRY_APPROACH,
  },
  {
    name: '온천 달걀',
    offset: [-7, -4],
    photo: 'egg',
    x: TAMAGO_POSITION[0],
    y: TAMAGO_POSITION[1],
    z: TAMAGO_POSITION[2],
    walkTo: LADLE_SPOT,
  },
  {
    name: '성',
    action: '전망대 가기',
    photo: 'castle',
    x: CASTLE_TOWER[0],
    y: CASTLE_UPPER_Y,
    z: CASTLE_TOWER[1],
    floor: 1,
    walkTo: { x: CASTLE_TOWER[0], z: INNER_2F.z1 + DECK_OUT / 2 },
  },
  {
    name: '잉어 먹이주기',
    photo: 'koiWide',
    x: POND_CENTER[0],
    z: POND_CENTER[1],
    walkTo: { x: POND_CENTER[0], z: POND_CENTER[1] - 7.5 },
  },
  {
    name: '사당 참배',
    // 바로 오른쪽 위 온천 달걀 표식과 겹치지 않게 아래로 내린다.
    offset: [-5, 6],
    action: '참배하러 가기',
    photo: 'shrine',
    x: 28.6,
    y: 1.5,
    z: -40,
    walkTo: { x: SHRINE_PRAY_SPOT.x, z: SHRINE_PRAY_SPOT.z },
  },
  {
    name: '노점 먹거리',
    action: '노점 앞으로 걸어가기',
    photo: 'market',
    x: 39.2,
    z: 43,
    // 남쪽 노점 줄 가운데 경단 노점 앞. 받기 버튼이 뜨는 자리다.
    walkTo: { x: 39.2, z: 37.4 },
  },
  {
    name: '썰매타기',
    photo: 'sled',
    x: SLED_SHELTER.x,
    z: SLED_SHELTER.z,
    walkTo: { x: SLED_LAUNCH[0], z: SLED_LAUNCH[1] },
  },
]

/** 게임 좌표 → 지도 사진 위 위치(%). */
function project(x: number, y: number, z: number) {
  const m = OVERVIEW.matrix
  const cx = m[0] * x + m[4] * y + m[8] * z + m[12]
  const cy = m[1] * x + m[5] * y + m[9] * z + m[13]
  const cw = m[3] * x + m[7] * y + m[11] * z + m[15]
  return { left: ((cx / cw + 1) / 2) * 100, top: ((1 - cy / cw) / 2) * 100 }
}

const MAP_URL = `${import.meta.env.BASE_URL}map/`
const SPOTS = PLACES.map((place) => {
  const at = project(place.x, place.y ?? 1, place.z)
  const [dx, dy] = place.offset ?? [0, 0]
  return { place, left: at.left + dx, top: at.top + dy }
})

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

export function PlazaMap({
  players,
  ownId,
  canMove,
  onMove,
}: {
  players: WorldPlayer[]
  ownId: string | null
  canMove: boolean
  onMove: (x: number, z: number, floor?: 1) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  function show() {
    setOpen(true)
    dialog.current?.showModal()
  }

  function close() {
    dialog.current?.close()
    setOpen(false)
    trigger.current?.focus()
  }

  // M 키로 지도를 열고 닫는다. 입장 화면(헤더가 숨겨진 동안)과 다른 모달 위에서는 쓰지 않는다.
  useEffect(() => {
    const toggle = (event: KeyboardEvent) => {
      if (!isShortcut(event, 'KeyM') || trigger.current?.closest('[hidden]'))
        return
      if (dialog.current?.open) close()
      else if (!dialogIsOpen()) show()
    }
    window.addEventListener('keydown', toggle)
    return () => window.removeEventListener('keydown', toggle)
  })

  function walk({ walkTo: target, floor }: Place) {
    if (!canMove) return
    onMove(
      clamp(target.x, MAP_BOUNDS.minX, MAP_BOUNDS.maxX),
      clamp(target.z, MAP_BOUNDS.minZ, MAP_BOUNDS.maxZ),
      floor,
    )
    close()
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="corner-button"
        aria-label="지도 열기"
        title="지도 (M)"
        aria-haspopup="dialog"
        onClick={show}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z" />
          <path d="M9 4v13.5M15 6.5V20" />
        </svg>
        <small>지도</small>
      </button>
      <dialog
        ref={dialog}
        className="plaza-map"
        aria-labelledby="plaza-map-title"
        onCancel={(event) => {
          event.preventDefault()
          close()
        }}
        onClick={(event) => {
          if (event.target === dialog.current) close()
        }}
      >
        <div className="plaza-map__head">
          <h2 id="plaza-map-title">새 해 지도</h2>
          <button
            type="button"
            className="plaza-map__close"
            aria-label="지도 닫기"
            onClick={close}
          >
            ×
          </button>
        </div>
        {open && (
          <div className="plaza-map__frame">
            <div className="plaza-map__stage">
              <img
                className="plaza-map__photo"
                src={`${MAP_URL}overview.jpg`}
                alt="광장 전체를 위에서 내려다본 모습"
                draggable={false}
              />
              {players.map((player) => {
                const at = project(player.x, 0, player.z)
                const own = player.id === ownId
                return (
                  <span
                    key={player.id}
                    className={own ? 'plaza-map__me' : 'plaza-map__other'}
                    style={{ left: `${at.left}%`, top: `${at.top}%` }}
                  >
                    {own && <b>현위치</b>}
                  </span>
                )
              })}
              {SPOTS.map(({ place, left, top }) => (
                <button
                  key={place.name}
                  type="button"
                  className="plaza-map__tip"
                  style={{
                    left: `clamp(46px, ${left}%, calc(100% - 46px))`,
                    top: `${top}%`,
                  }}
                  aria-label={place.action ?? `${place.name}(으)로 걸어가기`}
                  onClick={() => walk(place)}
                  disabled={!canMove}
                >
                  {place.photo && (
                    <img src={`${MAP_URL}${place.photo}.jpg`} alt="" />
                  )}
                  <span>
                    <strong>{place.name}</strong>
                    {place.action ?? '여기로 걸어가기'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="plaza-map__foot">
          <div className="plaza-map__legend">
            <span>
              <i className="plaza-map__key--me" />
              현위치
            </span>
            <span>
              <i className="plaza-map__key--other" />
              다른 방문자
            </span>
          </div>
        </div>
      </dialog>
    </>
  )
}
