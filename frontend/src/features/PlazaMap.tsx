import { DEMIZUYA, POND_CENTER } from '../scenes/plazaGardenLayout'
import { SLED_LAUNCH, SLED_SHELTER } from '../scenes/sledLayout'
import { CASTLE_ENTRY_Z, CASTLE_TOWER } from '../scenes/castleLayout'
import { ISLAND_BELL_APPROACH } from '../scenes/waterGardenLayout'
import { useRef, useState } from 'react'
import type { WorldPlayer } from '../services/world'
import {
  ENTRY_STALL_WALL_SHIFT,
  MAP_BOUNDS,
  ONSEN_ENTRY_APPROACH,
  TORII_Z,
  WEST_EXPERIENCE_APPROACH,
  ZONES,
} from '../scenes/terrain'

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
  sub: string
  photo?: string
  x: number
  z: number
  y?: number
  /** 지도에서 짚을 수 있는 반경(미터). */
  r: number
  /** 걸어갈 자리. 없으면 장소 바로 앞(반경만큼 남쪽)으로 간다. */
  walkTo?: { x: number; z: number } | null
}

/** 지도에서 짚을 수 있는 장소. 위치는 장면 배치와 같은 게임 좌표다. */
const PLACES: Place[] = [
  { name: '입구', sub: '정문', photo: 'entrance', x: 0, z: 46.5, r: 4.5 },
  {
    name: '노점 거리',
    sub: '먹거리 노점',
    photo: 'stalls',
    walkTo: null,
    x: -9.4,
    z: 34 + ENTRY_STALL_WALL_SHIFT,
    r: 5.5,
  },
  {
    name: '노점 거리',
    sub: '먹거리 노점',
    photo: 'stalls',
    walkTo: null,
    x: 9.4,
    z: 34 + ENTRY_STALL_WALL_SHIFT,
    r: 5.5,
  },
  {
    name: '노점 거리',
    sub: '온천 옆 노점',
    x: 47,
    z: 40,
    r: 5,
    walkTo: null,
  },
  {
    name: '물 마시기',
    sub: '샘물 수반',
    x: DEMIZUYA.x,
    z: DEMIZUYA.z,
    r: 3,
    walkTo: { x: DEMIZUYA.x - 4.2, z: DEMIZUYA.z },
  },
  {
    name: '도리이',
    sub: '계단 위 붉은 문',
    photo: 'torii',
    x: 0,
    z: TORII_Z,
    r: 5,
  },
  {
    name: '벚나무',
    sub: '광장 한가운데',
    photo: 'cherry',
    x: -7.8,
    z: 2.5,
    r: 9,
  },
  // 체험 건물 앞(입구 쪽)에서 멈춘다. 기본값(구역 남쪽)은 건물 뒤나 안쪽이 된다.
  {
    name: '운세뽑기',
    sub: '운세 수여소',
    photo: 'fortune',
    x: ZONES.fortune[0],
    z: ZONES.fortune[1],
    r: 5,
    walkTo: WEST_EXPERIENCE_APPROACH.fortune,
  },
  {
    name: '소원패',
    sub: '에마당',
    photo: 'wish',
    x: ZONES.wish[0],
    z: ZONES.wish[1],
    r: 5,
    // 에마당 앞(WISH_YAW 방향 앞쪽 약 5.8m).
    walkTo: WEST_EXPERIENCE_APPROACH.wish,
  },
  {
    name: '종울리기',
    sub: '종루',
    photo: 'bell',
    x: ZONES.bell[0],
    z: ZONES.bell[1],
    r: 5.5,
    walkTo: ISLAND_BELL_APPROACH,
  },
  {
    name: '온천',
    sub: '노천탕',
    photo: 'onsen',
    x: 68,
    z: -16,
    r: 7,
    // 온천은 높은 테라스 위라 돌계단 쪽 입구 앞으로 간다(App의 온천 가기와 같은 자리).
    walkTo: ONSEN_ENTRY_APPROACH,
  },
  {
    name: '온천 달걀',
    sub: '온천 달걀 찻집',
    photo: 'egg',
    x: 50,
    z: -27,
    r: 5.5,
    // 찻집 앞(서쪽, 팔각정 쪽)에서 멈춘다.
    walkTo: { x: 44.5, z: -24.5 },
  },
  {
    name: '성',
    sub: '천수각',
    photo: 'castle',
    x: CASTLE_TOWER[0],
    y: 18,
    z: CASTLE_TOWER[1],
    r: 12,
    walkTo: { x: CASTLE_TOWER[0], z: CASTLE_ENTRY_Z + 1.5 },
  },
  {
    name: '연못',
    sub: '잉어 연못',
    photo: 'koiWide',
    x: POND_CENTER[0],
    z: POND_CENTER[1],
    r: 7,
    walkTo: { x: POND_CENTER[0], z: POND_CENTER[1] - 8.5 },
  },
  {
    name: '썰매타기',
    sub: '썰매 보관소',
    photo: 'sled',
    x: SLED_SHELTER.x,
    z: SLED_SHELTER.z,
    r: 4.5,
    walkTo: { x: SLED_LAUNCH[0], z: SLED_LAUNCH[1] },
  },
  { name: '본전', sub: '신사 안쪽', photo: 'sanctuary', x: 18.4, z: -31, r: 9 },
]

/** 게임 좌표 → 지도 사진 위 위치(%). */
function project(x: number, y: number, z: number) {
  const m = OVERVIEW.matrix
  const cx = m[0] * x + m[4] * y + m[8] * z + m[12]
  const cy = m[1] * x + m[5] * y + m[9] * z + m[13]
  const cw = m[3] * x + m[7] * y + m[11] * z + m[15]
  return { left: ((cx / cw + 1) / 2) * 100, top: ((1 - cy / cw) / 2) * 100 }
}

function spotWidth(place: Place) {
  const a = project(place.x - place.r, place.y ?? 1, place.z)
  const b = project(place.x + place.r, place.y ?? 1, place.z)
  return Math.abs(b.left - a.left)
}

/** 지도 사진 폴더(public/map). 배포 경로가 바뀌어도 맞도록 BASE_URL을 붙인다. */
const MAP_URL = `${import.meta.env.BASE_URL}map/`

const SPOTS = PLACES.map((place) => ({
  place,
  at: project(place.x, place.y ?? 1, place.z),
  width: spotWidth(place),
}))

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
  onMove: (x: number, z: number) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [hovered, setHovered] = useState<number | null>(null)
  const [selected, setSelected] = useState<number | null>(null)
  const shown = hovered ?? selected
  const hideTimer = useRef<number | undefined>(undefined)

  // 장소에서 말풍선으로 마우스를 옮기는 동안 말풍선이 사라지지 않게 잠깐 기다린다.
  function hoverOn(index: number) {
    window.clearTimeout(hideTimer.current)
    setHovered(index)
  }

  function hoverOff() {
    window.clearTimeout(hideTimer.current)
    hideTimer.current = window.setTimeout(() => setHovered(null), 220)
  }
  const tip = shown === null ? null : SPOTS[shown]

  function show() {
    setOpen(true)
    dialog.current?.showModal()
  }

  function close() {
    dialog.current?.close()
    setOpen(false)
    setSelected(null)
    setHovered(null)
    trigger.current?.focus()
  }

  function walk(index: number) {
    const { place } = SPOTS[index]
    // 장소 바로 앞(입구 쪽)에 서도록 반경만큼 비켜서 걸어간다.
    const target = place.walkTo ?? { x: place.x, z: place.z + place.r + 1.5 }
    onMove(
      clamp(target.x, MAP_BOUNDS.minX, MAP_BOUNDS.maxX),
      clamp(target.z, MAP_BOUNDS.minZ, MAP_BOUNDS.maxZ),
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
        <div className="plaza-map__frame">
          {open && (
            <div className="plaza-map__stage">
              <img
                className="plaza-map__photo"
                src={`${MAP_URL}overview.jpg`}
                alt="광장 전체를 위에서 내려다본 모습"
                draggable={false}
              />
              {SPOTS.map(({ place, at, width }, index) => (
                <button
                  key={`${place.name}-${index}`}
                  type="button"
                  className={
                    selected === index
                      ? 'plaza-map__spot plaza-map__spot--on'
                      : 'plaza-map__spot'
                  }
                  aria-label={place.name}
                  style={{
                    left: `${at.left}%`,
                    top: `${at.top}%`,
                    width: `${width}%`,
                  }}
                  onMouseEnter={() => hoverOn(index)}
                  onMouseLeave={hoverOff}
                  onFocus={() => hoverOn(index)}
                  onBlur={hoverOff}
                  onClick={() => setSelected(index)}
                />
              ))}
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
              {tip && (
                <div
                  className="plaza-map__tip"
                  onMouseEnter={() => hoverOn(shown!)}
                  onMouseLeave={hoverOff}
                  style={{
                    left: `${tip.at.left}%`,
                    top: `${tip.at.top - tip.width * 0.6 * (OVERVIEW.width / OVERVIEW.height)}%`,
                  }}
                >
                  {tip.place.photo && (
                    <img src={`${MAP_URL}${tip.place.photo}.jpg`} alt="" />
                  )}
                  <div>
                    <strong>{tip.place.name}</strong>
                    <span>{tip.place.sub}</span>
                  </div>
                  {tip.place.walkTo !== null && (
                    <button
                      type="button"
                      className="plaza-map__walk"
                      onClick={() => walk(shown!)}
                      onFocus={() => hoverOn(shown!)}
                      onBlur={hoverOff}
                      disabled={!canMove}
                    >
                      여기로
                      <br />
                      걸어가기
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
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
          <span className="only-mouse">
            장소에 마우스를 올리거나 눌러서 이름을 보고, 그곳으로 걸어갈 수
            있어요
          </span>
          <span className="only-touch">
            장소를 누르면 이름이 보이고, 그곳으로 걸어갈 수 있어요
          </span>
        </div>
      </dialog>
    </>
  )
}
