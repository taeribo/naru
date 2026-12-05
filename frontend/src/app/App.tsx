import { useEffect, useRef, useState } from 'react'
import { BellGauge } from '../features/BellGauge'
import { PhotoButton, PhotoMode } from '../features/PhotoMode'
import { usePhotoMode } from '../features/photoState'
import { EmotePicker } from '../features/EmotePicker'
import type { VisitorEmote } from '../scenes/VisitorModel'
import { BellPanel } from '../features/BellPanel'
import { FortunePanel } from '../features/FortunePanel'
import { useWorld } from '../services/world'
import { DonationDialog } from '../features/DonationDialog'
import { PlazaMap } from '../features/PlazaMap'
import { SoundToggle } from '../features/SoundToggle'
import { ViewSettings } from '../features/ViewSettings'
import { WishPanel } from '../features/WishPanel'
import { PlazaMovement } from '../scenes/PlazaMovement'
import type { PlazaVector } from '../scenes/PlazaMovement'
import { PlazaScene } from '../scenes/PlazaScene'
import { movementHitsScene } from '../scenes/movementCollision'
import {
  canWalkStraight,
  loadWalkableMap,
  planRoute,
  planBalconyRoute,
  setSceneCollision,
} from '../scenes/navigation'
import { CASTLE_FLOORS, MAP_BOUNDS, inRect } from '../scenes/terrain'
import { ZONE_LABELS } from '../scenes/Zones'
import type { ZoneId } from '../scenes/Zones'
import { loadBrushFont } from '../features/brushFont'
import { EntryScreen } from '../features/EntryScreen'
import { useVisitorProfile } from '../features/visitorProfile'
import { SceneCover } from '../features/SceneCover'
import { ArrivalScreen } from '../features/ArrivalScreen'
import { useSceneReady } from '../features/sceneReady'
import { IS_PHONE } from '../scenes/device'
import { SLED_LAUNCH, insideSledField, sledView } from '../scenes/sledLayout'

/** 손을 뗀 뒤 같은 방향으로 더 미끄러지는 거리(m). */
const SLED_GLIDE = 1.4
/** 썰매에서 내린 뒤 잠깐 보이는 한마디. */
const SLED_FAREWELLS = [
  '볼이 빨개지도록 신나게 달렸어요',
  '눈밭에 두 줄 썰매 자국을 남겼어요',
  '찬바람 덕분에 마음까지 시원해졌어요',
]
import './app.css'

export function App() {
  const [panel, setPanel] = useState<ZoneId | null>(null)
  const [closingFortune, setClosingFortune] = useState(false)
  const closeTimer = useRef<number | undefined>(undefined)
  const profile = useVisitorProfile()
  const sceneReady = useSceneReady()
  const entered = profile !== null
  const world = useWorld(entered)
  const [emote, setEmote] = useState<VisitorEmote | null>(null)
  const emoteTimer = useRef<number | undefined>(undefined)
  const [wishNotice, setWishNotice] = useState(0)
  const [wishHangs, setWishHangs] = useState(0)
  const [manualMoves, setManualMoves] = useState(0)
  const [bellRings, setBellRings] = useState(0)
  const [fortuneDraws, setFortuneDraws] = useState(0)
  // 눈밭 썰매: 쉼터 앞으로 걸어가는 중(boarding) → 타는 중(riding). 타는 중이면 서버로 알려 다른 방문자에게도 보인다.
  const [sled, setSled] = useState<'off' | 'boarding' | 'riding'>('off')
  const [sledNotice, setSledNotice] = useState('')
  const glide = useRef<number | undefined>(undefined)
  const dialog = useRef<HTMLDialogElement>(null)
  const cameraBearing = useRef(0)
  const ownPlayer = world.players.find((player) => player.id === world.id)
  const photo = usePhotoMode()
  // 길을 따라 걷는 중일 때 남은 경유지. 서버는 경유지 사이를 곧장 걷는다.
  const route = useRef<{ x: number; z: number }[]>([])
  const heading = useRef<{ x: number; z: number } | null>(null)
  // 지도·바닥 누르기·체험으로 시작한 자동 이동 중인지. 직접 움직이면 끝난다.
  const autoWalking = useRef(false)

  function selectEmote(next: VisitorEmote) {
    if (!ownPlayer) return
    route.current = []
    heading.current = null
    world.move(ownPlayer.x, ownPlayer.z)
    window.clearTimeout(emoteTimer.current)
    setEmote(next)
    emoteTimer.current = window.setTimeout(
      () => setEmote(null),
      next === 'wave' ? 2300 : 2700,
    )
  }

  useEffect(() => () => window.clearTimeout(emoteTimer.current), [])

  function sendMove(x: number, z: number) {
    const goal = { x, z }
    if (ownPlayer && movementHitsScene(ownPlayer, goal)) return false
    if (emote) {
      window.clearTimeout(emoteTimer.current)
      setEmote(null)
    }
    heading.current = goal
    world.move(x, z)
    return true
  }

  useEffect(() => {
    // 길을 곧게 펼 때 장면 물체에 부딪히는 구간은 펴지 않는다(sendMove가 거절하는 구간).
    setSceneCollision(movementHitsScene)
    loadWalkableMap()
  }, [])
  // 장면이 뜨지 못하는 기기에서도 붓글씨 글꼴은 조금 뒤에 받는다.
  useEffect(() => {
    const later = window.setTimeout(loadBrushFont, 8000)
    return () => window.clearTimeout(later)
  }, [])

  /** 건물·노점·나무를 피해 길로만 걸어간다. exact면 의자·우물 앞 같은 정해진 자리까지 들어간다. */
  function walkTo(x: number, z: number, exact = false, floor?: 1) {
    autoWalking.current = true
    if (!ownPlayer) {
      sendMove(x, z)
      return
    }
    const planned =
      floor === 1
        ? planBalconyRoute(ownPlayer, { x, z })
        : planRoute(ownPlayer, { x, z }, exact)
    const points = planned.filter((point, index) => {
      const previous = planned[index - 1] ?? ownPlayer
      return Math.hypot(previous.x - point.x, previous.z - point.z) > 0.01
    })
    const first = points.shift()
    route.current = points
    if (first && !sendMove(first.x, first.z)) route.current = []
  }

  // 경유지에 닿으면 다음 경유지로 간다.
  useEffect(() => {
    const next = route.current[0]
    const current = heading.current
    if (!ownPlayer || !current || !next) return
    const castle = CASTLE_FLOORS
    const onStair = castle && inRect(current.x, current.z, castle.stair)
    const distance = Math.hypot(
      ownPlayer.x - current.x,
      ownPlayer.z - current.z,
    )
    if (distance > (onStair ? 0.05 : 0.3)) return
    // 아직 모서리에 도착하기 전이라면 장애물을 가로지르는 지름길을 보내지 않는다.
    if (distance > 0.05 && !canWalkStraight(ownPlayer, next)) return
    if (sendMove(next.x, next.z)) route.current = route.current.slice(1)
    else if (distance <= 0.05) route.current = []
  })

  useEffect(() => {
    if (panel && !dialog.current?.open) dialog.current?.showModal()
    if (!panel && dialog.current?.open) dialog.current.close()
  }, [panel])

  useEffect(() => {
    if (!wishNotice) return
    const timer = window.setTimeout(() => setWishNotice(0), 2_700)
    return () => window.clearTimeout(timer)
  }, [wishNotice])

  useEffect(() => () => window.clearTimeout(closeTimer.current), [])

  function openPanel(zone: ZoneId) {
    if (zone === 'wish') {
      route.current = []
      heading.current = null
      if (ownPlayer) world.move(ownPlayer.x, ownPlayer.z)
    }
    // 종은 창을 거치지 않고 한 번 누르면 바로 당줄 앞으로 걸어가 게이지를 연다(PlazaScene의 BellRing).
    if (zone === 'bell' && world.status === 'joined' && ownPlayer) {
      setBellRings((count) => count + 1)
      return
    }
    // 운세는 수여소 안으로 걸어 들어가 운세통을 흔든 뒤에 한지를 연다(PlazaScene의 FortuneDraw).
    if (zone === 'fortune' && world.status === 'joined' && ownPlayer) {
      setFortuneDraws((count) => count + 1)
      return
    }
    setPanel(zone)
  }

  function closePanel() {
    if (
      panel !== 'fortune' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setPanel(null)
      return
    }
    if (closeTimer.current !== undefined) return
    setClosingFortune(true)
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = undefined
      setPanel(null)
      setClosingFortune(false)
    }, 200)
  }

  function hangWish() {
    setWishNotice((count) => count + 1)
    setWishHangs((count) => count + 1)
    setPanel((current) => (current === 'wish' ? null : current))
  }

  function startSled() {
    if (world.status !== 'joined' || !ownPlayer) return
    setSled('boarding')
    walkTo(SLED_LAUNCH[0], SLED_LAUNCH[1], true)
  }

  function stopSled(farewell: boolean) {
    window.clearTimeout(glide.current)
    setSled('off')
    if (farewell)
      setSledNotice(
        SLED_FAREWELLS[Math.floor(Math.random() * SLED_FAREWELLS.length)],
      )
  }

  const { sled: sendSled } = world
  useEffect(() => {
    sledView.riding = sled === 'riding'
    sendSled(sled === 'riding')
  }, [sled, sendSled])

  // 쉼터 앞 자리에 닿으면 썰매에 앉는다. 너무 오래 걸리면(다른 곳으로 갔으면) 그만둔다.
  useEffect(() => {
    if (sled !== 'boarding' || !ownPlayer) return
    const away = Math.hypot(
      ownPlayer.x - SLED_LAUNCH[0],
      ownPlayer.z - SLED_LAUNCH[1],
    )
    if (away < 0.35) setSled('riding')
  }, [sled, ownPlayer])

  useEffect(() => {
    if (sled !== 'boarding') return
    const timer = window.setTimeout(() => setSled('off'), 30000)
    return () => window.clearTimeout(timer)
  }, [sled])

  // 썰매를 탄 채 지도나 바닥 누르기로 눈밭 밖까지 걸어가 버렸을 때만 썰매에서 내린다.
  // 조이스틱으로는 눈밭 끝에서 멈추므로 여기에 닿지 않는다.
  useEffect(() => {
    if (sled !== 'riding' || !ownPlayer) return
    if (!insideSledField(ownPlayer.x, ownPlayer.z)) stopSled(true)
  })

  useEffect(() => {
    if (!sledNotice) return
    const timer = window.setTimeout(() => setSledNotice(''), 3200)
    return () => window.clearTimeout(timer)
  }, [sledNotice])

  useEffect(() => () => window.clearTimeout(glide.current), [])

  function moveInDirection(vector: PlazaVector) {
    if (world.status !== 'joined' || !ownPlayer || panel) return
    setManualMoves((count) => count + 1)
    // 자동 이동 중이면 남은 길과 서버의 목적지를 지우고 그 자리에서 멈춘 뒤 방향대로 움직인다.
    if (autoWalking.current) {
      autoWalking.current = false
      route.current = []
      heading.current = null
      world.move(ownPlayer.x, ownPlayer.z)
    }
    if (sled === 'riding') {
      rideInDirection(vector)
      return
    }
    // 화면 아래쪽(y+)이 카메라 쪽, 위쪽이 카메라가 바라보는 쪽이다.
    const angle = cameraBearing.current + Math.atan2(vector.x, vector.y)
    const reach = 0.7 + 0.9 * Math.min(1, Math.hypot(vector.x, vector.y))
    const clampX = (x: number) =>
      Math.max(MAP_BOUNDS.minX, Math.min(MAP_BOUNDS.maxX, x))
    const clampZ = (z: number) =>
      Math.max(MAP_BOUNDS.minZ, Math.min(MAP_BOUNDS.maxZ, z))
    const dx = Math.sin(angle) * reach
    const dz = Math.cos(angle) * reach
    // 막힌 곳으로는 들어가지 않고, 벽에 비스듬히 부딪히면 벽을 따라 미끄러진다.
    const tries = [
      { x: dx, z: dz },
      { x: dx * 0.5, z: dz * 0.5 },
      { x: dx, z: 0 },
      { x: 0, z: dz },
      { x: dx * 0.2, z: dz * 0.2 },
      { x: dx * 0.2, z: 0 },
      { x: 0, z: dz * 0.2 },
    ]
    route.current = []
    for (const step of tries) {
      if (Math.hypot(step.x, step.z) < 0.1) continue
      const target = {
        x: clampX(ownPlayer.x + step.x),
        z: clampZ(ownPlayer.z + step.z),
      }
      if (canWalkStraight(ownPlayer, target) && sendMove(target.x, target.z))
        return
    }
  }

  /**
   * 썰매로 미끄러지기: 걷기보다 조금 멀리 밀고, 손을 떼면 같은 방향으로 한 번 더 미끄러진다.
   * 서버에는 보통 이동으로 보내므로 속도는 걷기와 같다.
   */
  function rideInDirection(vector: PlazaVector) {
    if (!ownPlayer) return
    const angle = cameraBearing.current + Math.atan2(vector.x, vector.y)
    const reach = 1.2 + 1.0 * Math.min(1, Math.hypot(vector.x, vector.y))
    const from = ownPlayer
    const step = (distance: number) => ({
      x: from.x + Math.sin(angle) * distance,
      z: from.z + Math.cos(angle) * distance,
    })
    route.current = []
    // 눈밭 끝(순환길 판석, 벚나무 마당)에 닿으면 더 나아가지 않고 멈춘다. 내리기는 버튼으로만.
    for (const distance of [reach, reach * 0.5, reach * 0.25]) {
      const target = step(distance)
      if (
        canWalkStraight(from, target) &&
        insideSledField(target.x, target.z)
      ) {
        sendMove(target.x, target.z)
        break
      }
    }
    window.clearTimeout(glide.current)
    glide.current = window.setTimeout(() => {
      const target = step(reach + SLED_GLIDE)
      if (canWalkStraight(from, target) && insideSledField(target.x, target.z))
        sendMove(target.x, target.z)
    }, 220)
  }

  const routedWorld = {
    ...world,
    move: (x: number, z: number) => walkTo(x, z),
    arrive: (x: number, z: number) => walkTo(x, z, true),
    stop: (x: number, z: number) => {
      route.current = []
      heading.current = null
      world.move(x, z)
    },
  }

  return (
    <main className={photo ? 'plaza plaza--photo' : 'plaza'}>
      <PlazaScene
        world={routedWorld}
        emote={emote}
        wishSignal={wishHangs}
        bellSignal={bellRings}
        fortuneSignal={fortuneDraws}
        onFortuneDrawn={() => setPanel('fortune')}
        sled={sled}
        onRideSled={startSled}
        cancelSignal={manualMoves}
        onOpenZone={openPanel}
        onCameraBearing={(bearing) => {
          cameraBearing.current = bearing
        }}
      />
      {IS_PHONE && <SceneCover />}
      {!entered && <EntryScreen />}
      {profile && (
        <ArrivalScreen
          nickname={profile.nickname}
          done={
            sceneReady &&
            ((world.status === 'joined' && !!ownPlayer) ||
              world.status === 'waiting' ||
              world.status === 'offline')
          }
        />
      )}
      <header className="plaza-header" hidden={!entered}>
        <h1>새 해</h1>
        <div className="corner-tools">
          <PlazaMap
            players={world.players}
            ownId={world.id}
            canMove={world.status === 'joined' && !!ownPlayer}
            onMove={(x, z, floor) => walkTo(x, z, false, floor)}
          />
          <PhotoButton
            disabled={world.status !== 'joined' || !ownPlayer}
            onOpen={() => setPanel(null)}
          />
          <SoundToggle />
          <ViewSettings />
        </div>
        <DonationDialog />
      </header>
      {entered && !photo && (
        <PlazaMovement
          disabled={world.status !== 'joined' || !ownPlayer || panel !== null}
          onMove={moveInDirection}
        />
      )}
      {entered &&
        world.status === 'joined' &&
        ownPlayer &&
        !panel &&
        sled === 'off' && <EmotePicker onSelect={selectEmote} />}
      {world.status === 'waiting' && (
        <p className="world-help" role="status">
          입장 대기 {world.queuePosition}번째 · 자리가 나면 자동으로 들어가요
        </p>
      )}
      {world.status === 'offline' && (
        <p className="world-help" role="status">
          연결이 끊겼어요. 다시 연결하는 중…
        </p>
      )}
      <p className="world-status" role="status">
        {wishNotice > 0 ? '소원패를 걸었어요.' : sledNotice}
      </p>
      {sled === 'riding' && (
        <button
          type="button"
          className="plaza-button sled-off"
          onClick={() => stopSled(true)}
        >
          썰매에서 내리기
        </button>
      )}
      <BellGauge />
      {entered && (
        <p className="key-hint" aria-label="PC 조작 안내">
          <span>
            <kbd>W</kbd>
            <kbd>A</kbd>
            <kbd>S</kbd>
            <kbd>D</kbd> 이동
          </span>
          <span>클릭 걷기</span>
          <span>드래그 시점</span>
          <span>
            <kbd>M</kbd> 지도
          </span>
          <span>
            <kbd>E</kbd> 열기
          </span>
          <span>
            <kbd>R</kbd> 시점 초기화
          </span>
        </p>
      )}
      <PhotoMode />
      <dialog
        ref={dialog}
        className={
          panel === 'fortune'
            ? 'plaza-panel fortune-dialog'
            : panel === 'wish'
              ? 'plaza-panel wish-dialog'
              : 'plaza-panel'
        }
        data-closing={closingFortune}
        aria-labelledby="panel-title"
        onCancel={(event) => {
          event.preventDefault()
          closePanel()
        }}
      >
        <div className="panel-heading">
          <h2 id="panel-title">{panel ? ZONE_LABELS[panel] : ''}</h2>
          <button className="plaza-button" onClick={closePanel}>
            닫기
          </button>
        </div>
        {panel === 'fortune' && <FortunePanel />}
        {panel === 'bell' && (
          <BellPanel
            disabled={world.status !== 'joined' || !ownPlayer}
            onRing={() => {
              setBellRings((count) => count + 1)
              setPanel(null)
            }}
          />
        )}
        <div hidden={panel !== 'wish'}>
          <WishPanel
            open={panel === 'wish'}
            onHang={hangWish}
            roomToken={world.roomToken}
          />
        </div>
      </dialog>
    </main>
  )
}
