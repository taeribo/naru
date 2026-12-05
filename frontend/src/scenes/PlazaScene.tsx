import type { ReactNode, RefObject } from 'react'
import type { Group, Mesh } from 'three'
import { Castle } from './Castle'
import {
  BALCONY_X,
  CASTLE_FLOOR_Y,
  CASTLE_TIER_BOXES,
  CASTLE_TOWER,
  CASTLE_UPPER_Y,
  DECK_OUT,
  INNER_1F,
  INNER_2F,
  TEAHOUSE_INNER,
} from './castleLayout'
import { CherryPetals } from './CherryPetals'
import { CameraFade } from './CameraFade'
import { PhoneFarCull } from './PhoneFarCull'
import { PhotoRig } from './PhotoRig'
import { photoMode } from '../features/photoState'
import { IS_PHONE } from './device'
import { registerMovementGeometry } from './movementCollision'
import { castleView } from './castleView'
import { teaView } from './teaView'
import { isPointBlocked } from './navigation'
import { isWalkable, ZONES } from './terrain'
import {
  BELL_SCALE,
  BELL_TOWER,
  BELL_YAW,
  FORTUNE_HALL,
  FORTUNE_SCALE,
  FORTUNE_STAND_Z,
  FORTUNE_YAW,
  insideFortuneFloor,
  zoneToWorld,
} from './hallLayout'
import { CherryFence } from './CherryFence'
import { CherryTree } from './CherryTree'
import { EntranceArchitecture } from './EntranceArchitecture'
import { CourtyardLandmarks } from './CourtyardLandmarks'
import { Avenue } from './Avenue'
import { Karesansui } from './Karesansui'
import { LaneStreet } from './LaneStreet'
import { Pagoda } from './Pagoda'
import { MarketLanterns } from './MarketLanterns'
import { OnsenCompound } from './OnsenCompound'
import { OnsenBamboo } from './BambooFence'
import { RockBath } from './RockBath'
import { FlowerBed, Ground } from './Landmarks'
import { Fuji } from './Fuji'
import { GardenTerrain } from './GardenTerrain'
import { Hills } from './Hills'
import { Japan } from './Japan'
import { PlazaBenches } from './PlazaBenches'
import { CHERRY_VIEW_BENCH, PLAZA_SEATS } from './benchLayout'
import { PICNIC_SEATS } from './seatingLayout'
import { AmbientCrowd } from './AmbientCrowd'
import { RearGarden } from './RearGarden'
import { Animals } from './Animals'
import { NorthShrine } from './NorthShrine'
import { ShrinePrayer } from './ShrinePrayer'
import { PlazaVisitors } from './PlazaVisitors'
import type { VisitorEmote } from './VisitorModel'
import { Sky } from './Sky'
import { FestivalRim } from './FestivalRim'
import { Forecourt } from './Forecourt'
import { PlazaGarden } from './PlazaGarden'
import { DrinkWater } from './DrinkWater'
import { KoiPond } from './KoiPond'
import { Mallards } from './Mallards'
import { RiverWildlife } from './RiverWildlife'
import { SledShelter, SledTrail } from './Sled'
import { sledView } from './sledLayout'
import { FortuneDraw } from './FortuneDraw'
import { OnsenApproach } from './OnsenApproach'
import { OnsenTamago } from './OnsenTamago'
import { HANG_SPOT, WishHang } from './WishHang'
import { BellRing } from './BellRing'
import { AmbientZones } from './AmbientZones'
import type { Snack } from './OnsenTamago'
import type { ShopKind } from './shopStyles'
import { PicnicSeating, StallFood } from './StallFood'
import { StallSeating } from './StallSeating'
import { StreetStalls } from './StreetStalls'
import { CHERRY_POSITION, ENTRY_SPAWN_Z } from './terrain'
import { preloadSurfaces } from './surfaces'
import { WaterGarden } from './WaterGarden'
import { ISLAND_BELL, ISLAND_TOP } from './waterGardenLayout'
import { Zones } from './Zones'
import { loadBrushFont } from '../features/brushFont'
import { markSceneReady } from '../features/sceneReady'
import type { ZoneId } from './Zones'
import type { WorldPlayer } from '../services/world'
import { OrbitControls } from '@react-three/drei'
import { dialogIsOpen, isShortcut } from '../features/shortcuts'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import {
  Suspense,
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { ShareMaterials } from './ShareMaterials'
import { LightPool, PooledLight } from './lightPool'
import { Box3, PerspectiveCamera, Ray, Vector3 } from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'

const PLAZA_TREE_SCALE = 1.9

const ENTRY_POSITION: [number, number, number] = [0, 0, ENTRY_SPAWN_Z]
const CAMERA_DISTANCE = 8.7
const MOBILE_CAMERA_PADDING = 2.8
const CAMERA_HEIGHT = 3.55
const CAMERA_MAX = 16
const CAMERA_MIN = 4.2
const CAMERA_FIRST_PERSON = 0.45
const CAMERA_INDOOR_MAX = 5.4
const CAMERA_INDOOR_DROP = 1.7
/** 썰매를 탈 때 카메라를 낮춰 눈밭에 가깝게, 속도감이 나게 한다. */
const CAMERA_SLED_DROP = 0.6
/** 사진 모드: 더 가까이(얼굴이 화면을 채울 만큼)·더 멀리 당기고, 조금 아래에서 올려다볼 수 있다. */
const PHOTO_MIN = 2.6
const PHOTO_MAX = 30
const PHOTO_POLAR = Math.PI * 0.6
const VIEW_POLAR = Math.PI * 0.53
/** 사진 모드에서 화면을 옮길(팬) 수 있는 범위: 내 캐릭터에서 수평 거리와 높이(m). */
const PHOTO_PAN_REACH = 12
const PHOTO_PAN_TOP = 14
/** 셀카: 캐릭터 앞 이만큼 떨어져 얼굴 높이에서 살짝 내려다본다(m). */
const SELFIE_DISTANCE = 4.6
const SELFIE_HEIGHT = 3.9
const SELFIE_GAZE = 3.0
const CAMERA_WALL_MARGIN = 0.25
const GROUND_CAMERA_BOUNDS = new Box3(
  new Vector3(
    INNER_1F.x0 + CAMERA_WALL_MARGIN,
    CASTLE_FLOOR_Y + CAMERA_WALL_MARGIN,
    INNER_1F.z0 + CAMERA_WALL_MARGIN,
  ),
  new Vector3(
    INNER_1F.x1 - CAMERA_WALL_MARGIN,
    CASTLE_TIER_BOXES[0].y1 - 0.65,
    INNER_1F.z1 - CAMERA_WALL_MARGIN,
  ),
)

/** 다실 안: 카메라를 방 안(벽·천장 안쪽)에 가둔다. */
const TEA_CAMERA_BOUNDS = new Box3(
  new Vector3(
    TEAHOUSE_INNER[0] + CAMERA_WALL_MARGIN,
    CASTLE_FLOOR_Y + CAMERA_WALL_MARGIN,
    TEAHOUSE_INNER[2] + CAMERA_WALL_MARGIN,
  ),
  new Vector3(
    TEAHOUSE_INNER[1] - CAMERA_WALL_MARGIN,
    CASTLE_FLOOR_Y + 5.6,
    TEAHOUSE_INNER[3] - CAMERA_WALL_MARGIN,
  ),
)

const UPPER_CAMERA_BOUNDS = new Box3(
  new Vector3(
    INNER_2F.x0 + CAMERA_WALL_MARGIN,
    CASTLE_UPPER_Y + CAMERA_WALL_MARGIN,
    INNER_2F.z0 + CAMERA_WALL_MARGIN,
  ),
  new Vector3(
    INNER_2F.x1 - CAMERA_WALL_MARGIN,
    CASTLE_TIER_BOXES[1].y1 - CAMERA_WALL_MARGIN,
    INNER_2F.z1 - CAMERA_WALL_MARGIN,
  ),
)
const BALCONY_CAMERA_BOUNDS = UPPER_CAMERA_BOUNDS.clone()
BALCONY_CAMERA_BOUNDS.min.x = CASTLE_TOWER[0] - BALCONY_X + CAMERA_WALL_MARGIN
BALCONY_CAMERA_BOUNDS.max.x = CASTLE_TOWER[0] + BALCONY_X - CAMERA_WALL_MARGIN
BALCONY_CAMERA_BOUNDS.max.z = INNER_2F.z1 + DECK_OUT - CAMERA_WALL_MARGIN

const PLAZA_CAMERA = {
  position: [0, CAMERA_HEIGHT, ENTRY_POSITION[2] + CAMERA_DISTANCE] as [
    number,
    number,
    number,
  ],
  fov: 67,
  near: 0.3,
  far: 800,
}
/**
 * 궤도 중심은 캐릭터 바로 위 수직선에 둔다. 예전에는 캐릭터 2.4m 앞이어서, 화면을 돌리면
 * 캐릭터가 중앙에서 옆으로 밀렸다(좁은 휴대폰 화면에서 특히 눈에 띔).
 * 높이는 처음 시선 방향(약 1.4° 아래)이 그대로 되도록 고른 값이라 첫 구도는 같다.
 */
const CAMERA_TARGET: [number, number, number] = [
  0,
  CAMERA_HEIGHT - 0.22,
  ENTRY_POSITION[2],
]

const FORTUNE_CAMERA_POSITION = zoneToWorld(
  ZONES.fortune,
  FORTUNE_YAW,
  FORTUNE_SCALE,
  0,
  FORTUNE_HALL.z + FORTUNE_HALL.halfD + 3.1,
)
const FORTUNE_CAMERA_TARGET = zoneToWorld(
  ZONES.fortune,
  FORTUNE_YAW,
  FORTUNE_SCALE,
  0,
  FORTUNE_STAND_Z,
)

function VisitorCamera({
  ownPose,
  ringing,
  hanging,
  drinkSeat,
  teaSeat,
  benchSeat,
  onBearing,
}: {
  ownPose: RefObject<Group | null>
  ringing: boolean
  hanging: boolean
  drinkSeat?: Snack['spot']
  teaSeat?: Snack['spot']
  benchSeat?: Snack['spot']
  onBearing: (bearing: number) => void
}) {
  const viewCamera = useThree((state) => state.camera)
  const compact = useThree((state) => state.size.width < 680)
  const orbitCamera = useMemo(() => viewCamera.clone(), [viewCamera])
  const controls = useRef<OrbitControlsImpl>(null)
  const followed = useRef<{ x: number; y: number; z: number } | null>(null)
  // 처음 시점(캐릭터에서 카메라까지의 거리·각도). R 키로 돌아온다.
  const homeOffset = useRef<Vector3 | null>(null)
  const lowered = useRef(0)
  const lastBenchSeat = useRef<Snack['spot'] | undefined>(undefined)
  const fortuneBlend = useRef(0)
  const fortuneCamera = useMemo(() => {
    const camera = viewCamera.clone()
    const floor = FORTUNE_HALL.floor * FORTUNE_SCALE
    camera.position.set(
      FORTUNE_CAMERA_POSITION.x,
      floor + 1.85,
      FORTUNE_CAMERA_POSITION.z,
    )
    camera.lookAt(
      FORTUNE_CAMERA_TARGET.x,
      floor + 2.55,
      FORTUNE_CAMERA_TARGET.z,
    )
    return camera
  }, [viewCamera])
  const wishBlend = useRef(0)
  const wishCamera = useMemo(() => {
    const camera = viewCamera.clone()
    const { x, y, z, yaw } = HANG_SPOT
    const distance = compact ? 8.4 : 7.6
    camera.position.set(
      x + Math.sin(yaw) * distance,
      y + 2.15,
      z + Math.cos(yaw) * distance,
    )
    camera.lookAt(x, y + 2.5, z)
    return camera
  }, [compact, viewCamera])
  const sipBlend = useRef(0)
  const sipFrame = useMemo(
    () => ({ camera: viewCamera.clone(), focus: new Vector3() }),
    [viewCamera],
  )
  const bellBlend = useRef(0)
  const bellCamera = useMemo(() => viewCamera.clone(), [viewCamera])
  /** 사진 모드에 들어갈 때 캐릭터 기준 시선(target) 위치. 나올 때 옮긴 화면을 여기로 되돌린다. */
  const photoTarget = useRef<Vector3 | null>(null)
  const photoShift = useMemo(() => new Vector3(), [])
  const selfieWas = useRef(false)
  /** 휴대폰에서 카메라를 조금 더 물려 두는 여유(사진 모드에서는 걷어 가까이 찍게 한다). */
  const padding = useRef(1)
  const mobileOffset = useMemo(() => new Vector3(), [])
  const wallClip = useMemo(
    () => ({
      bounds: GROUND_CAMERA_BOUNDS.clone(),
      ray: new Ray(),
      hit: new Vector3(),
      gaze: new Vector3(),
    }),
    [],
  )

  useFrame((_, delta) => {
    const camera = orbitCamera
    const tea = teaView.inside
    const mode = castleView.mode
    const orbit = controls.current
    const pose = ownPose.current?.position
    if (!pose || !orbit) return
    const anchor = (followed.current ??= {
      x: ENTRY_POSITION[0],
      y: ENTRY_POSITION[1],
      z: ENTRY_POSITION[2],
    })
    const blend = 1 - Math.exp(-8 * delta)
    // Follow the same interpolated position that is rendered for the avatar.
    const dx = pose.x - anchor.x
    const dz = pose.z - anchor.z
    const dy = pose.y - anchor.y
    anchor.y += dy
    anchor.x += dx
    anchor.z += dz
    camera.position.y += dy
    orbit.target.y += dy
    camera.position.x += dx
    camera.position.z += dz
    orbit.target.x += dx
    orbit.target.z += dz
    homeOffset.current ??= camera.position.clone().sub(orbit.target)
    const indoor = mode === 1 || mode === 2 || tea
    // 사진 모드: 화면 옮기기(팬)를 켜고, 나오면 옮긴 만큼 캐릭터 쪽으로 되돌린다.
    const photo = photoMode.active
    if (photo && !photoTarget.current) {
      photoTarget.current = orbit.target.clone().sub(pose)
      orbit.enablePan = true
      orbit.screenSpacePanning = true
    } else if (!photo && photoTarget.current) {
      photoShift.copy(pose).add(photoTarget.current).sub(orbit.target)
      orbit.target.add(photoShift)
      camera.position.add(photoShift)
      photoTarget.current = null
      orbit.enablePan = false
    }
    if (photo) {
      // 옮긴 시선이 캐릭터에서 너무 멀어지거나 땅 밑·하늘 높이 가지 않게 묶는다.
      photoShift.set(0, 0, 0)
      const offX = orbit.target.x - pose.x
      const offZ = orbit.target.z - pose.z
      const reach = Math.hypot(offX, offZ)
      if (reach > PHOTO_PAN_REACH) {
        const pull = (reach - PHOTO_PAN_REACH) / reach
        photoShift.x = -offX * pull
        photoShift.z = -offZ * pull
      }
      const height = orbit.target.y - pose.y
      if (height < 0.3) photoShift.y = 0.3 - height
      else if (height > PHOTO_PAN_TOP) photoShift.y = PHOTO_PAN_TOP - height
      orbit.target.add(photoShift)
      camera.position.add(photoShift)
      // 올려다보는 구도에서도 카메라가 땅 밑으로 들어가지 않게 한다.
      const floorY = pose.y + 0.45
      if (camera.position.y < floorY) camera.position.y = floorY
    }
    orbit.maxPolarAngle = photo && !indoor ? PHOTO_POLAR : VIEW_POLAR
    // 셀카: 카메라를 캐릭터 앞(바라보는 쪽)으로 옮겨 얼굴을 마주 보고, 끄면 다시 뒤로 돌린다.
    const selfie = photo && photoMode.selfie
    if (selfie !== selfieWas.current && ownPose.current) {
      selfieWas.current = selfie
      const yaw = ownPose.current.rotation.y
      const side = selfie ? 1 : -1
      const reach = selfie ? SELFIE_DISTANCE : CAMERA_DISTANCE
      orbit.target.set(
        pose.x,
        pose.y + (selfie ? SELFIE_GAZE : CAMERA_TARGET[1]),
        pose.z,
      )
      camera.position.set(
        pose.x - Math.sin(yaw) * reach * side,
        pose.y + (selfie ? SELFIE_HEIGHT : CAMERA_HEIGHT),
        pose.z - Math.cos(yaw) * reach * side,
      )
      if (photoTarget.current) photoTarget.current.copy(orbit.target).sub(pose)
      if (!selfie) photoTarget.current?.set(0, CAMERA_TARGET[1], 0)
    }
    const wanted = indoor
      ? -CAMERA_INDOOR_DROP
      : sledView.riding
        ? -CAMERA_SLED_DROP
        : 0
    const drop = (wanted - lowered.current) * blend
    lowered.current += drop
    camera.position.y += drop
    orbit.target.y += drop
    const limit = indoor ? CAMERA_INDOOR_MAX : photo ? PHOTO_MAX : CAMERA_MAX
    orbit.maxDistance = limit
    orbit.minDistance =
      mode !== 0 || tea ? CAMERA_FIRST_PERSON : photo ? PHOTO_MIN : CAMERA_MIN
    const distance = camera.position.distanceTo(orbit.target)
    if (distance > limit + 0.05) {
      const pull = (distance - limit) * blend
      camera.position.sub(orbit.target)
      camera.position.setLength(distance - pull)
      camera.position.add(orbit.target)
    }
    if (benchSeat !== lastBenchSeat.current) {
      lastBenchSeat.current = benchSeat
      if (benchSeat && !selfie) {
        const radius = camera.position.distanceTo(orbit.target)
        const yaw =
          benchSeat === CHERRY_VIEW_BENCH ? Math.PI - 0.31 : benchSeat.yaw
        // Start at the highest viewing angle allowed by the regular orbit.
        const pitch = Math.PI / 2 - VIEW_POLAR
        const horizontal = radius * Math.cos(pitch)
        camera.position
          .set(
            horizontal * Math.sin(yaw),
            radius * Math.sin(pitch),
            horizontal * Math.cos(yaw),
          )
          .add(orbit.target)
        camera.lookAt(orbit.target)
      }
    }
    viewCamera.position.copy(camera.position)
    viewCamera.quaternion.copy(camera.quaternion)
    if (benchSeat === CHERRY_VIEW_BENCH && !photo) {
      // Leave the seat and character on the left, keeping the orbit zoom intact.
      viewCamera.translateX(2.8)
    }
    padding.current += ((photo ? 0 : 1) - padding.current) * blend
    if (compact && mode === 0 && !tea && padding.current > 0.001) {
      mobileOffset
        .subVectors(camera.position, orbit.target)
        .setLength(MOBILE_CAMERA_PADDING * padding.current)
      viewCamera.position.add(mobileOffset)
    }
    if (mode !== 0 || tea) {
      const { bounds, ray, hit, gaze } = wallClip
      bounds.copy(
        mode === 0
          ? TEA_CAMERA_BOUNDS
          : mode === 1
            ? GROUND_CAMERA_BOUNDS
            : mode === 2
              ? UPPER_CAMERA_BOUNDS
              : BALCONY_CAMERA_BOUNDS,
      )
      if (mode === 1 && castleView.onStair)
        bounds.max.y = UPPER_CAMERA_BOUNDS.max.y
      if (mode === 3 && camera.position.z < INNER_2F.z1) {
        bounds.min.x = UPPER_CAMERA_BOUNDS.min.x
      }
      bounds.clampPoint(orbit.target, gaze)
      ray.origin.copy(gaze)
      ray.direction.subVectors(camera.position, gaze)
      const reach = ray.direction.length()
      if (reach > 0.001) {
        ray.direction.divideScalar(reach)
        const exit = ray.intersectBox(bounds, hit)
        const offset = Math.min(reach, exit ? gaze.distanceTo(exit) : 0, limit)
        viewCamera.position.copy(gaze).addScaledVector(ray.direction, offset)
        if (offset > 0.001) viewCamera.lookAt(gaze)
      } else {
        viewCamera.position.copy(gaze)
      }
      castleView.firstPerson =
        Math.hypot(
          viewCamera.position.x - anchor.x,
          viewCamera.position.z - anchor.z,
        ) < 1.15
    } else {
      castleView.firstPerson = false
    }

    // 수여소에 오르면 처마 아래에서 현판과 운세통을 정면으로 본다.
    const fortune = mode === 0 && !tea && insideFortuneFloor(pose.x, pose.z)
    const bell = compact && ringing && viewCamera instanceof PerspectiveCamera
    // 사진 모드에서는 체험용 고정 카메라도 풀어 어디서든 구도를 잡게 한다.
    const sipSeat = photo ? undefined : (teaSeat ?? drinkSeat)
    if (sipSeat) {
      const { x, y, z, yaw } = sipSeat
      const sin = Math.sin(yaw)
      const cos = Math.cos(yaw)
      const side = teaSeat ? (compact ? 3.4 : 2.85) : compact ? -5.0 : -4.4
      const ahead = teaSeat ? 0.65 : 0.9
      sipFrame.focus.set(
        x - ahead * sin,
        y + (teaSeat ? 0.8 : 1.2),
        z - ahead * cos,
      )
      sipFrame.camera.position.set(
        x + side * cos - 0.55 * sin,
        y + (teaSeat ? 2.0 : 2.5),
        z - side * sin - 0.55 * cos,
      )
      // 다실에서는 벽 안쪽까지만 이동해 손과 찻상이 가려지지 않게 한다.
      if (teaSeat)
        TEA_CAMERA_BOUNDS.clampPoint(
          sipFrame.camera.position,
          sipFrame.camera.position,
        )
      sipFrame.camera.lookAt(sipFrame.focus)
      castleView.firstPerson = false
    }
    const fixed = !photo && (fortune || bell || hanging || !!sipSeat)
    if (orbit.enabled === fixed) {
      orbit.enabled = !fixed
      onBearing(
        sipSeat
          ? Math.atan2(
              sipFrame.camera.position.x - sipFrame.focus.x,
              sipFrame.camera.position.z - sipFrame.focus.z,
            )
          : fortune
            ? FORTUNE_YAW
            : hanging
              ? HANG_SPOT.yaw
              : bell
                ? BELL_YAW
                : orbit.getAzimuthalAngle(),
      )
    }
    fortuneBlend.current += ((fortune ? 1 : 0) - fortuneBlend.current) * blend
    if (fortuneBlend.current > 0.001) {
      viewCamera.position.lerp(fortuneCamera.position, fortuneBlend.current)
      viewCamera.quaternion.slerp(
        fortuneCamera.quaternion,
        fortuneBlend.current,
      )
    }

    wishBlend.current += ((hanging ? 1 : 0) - wishBlend.current) * blend
    if (wishBlend.current > 0.001) {
      viewCamera.position.lerp(wishCamera.position, wishBlend.current)
      viewCamera.quaternion.slerp(wishCamera.quaternion, wishBlend.current)
    }

    sipBlend.current += ((sipSeat ? 1 : 0) - sipBlend.current) * blend
    if (!photo && sipBlend.current > 0.001) {
      viewCamera.position.lerp(sipFrame.camera.position, sipBlend.current)
      viewCamera.quaternion.slerp(sipFrame.camera.quaternion, sipBlend.current)
    }

    bellBlend.current += ((bell ? 1 : 0) - bellBlend.current) * blend
    if (bell) {
      // 좁은 세로 화면에서도 범종 왼쪽 끝부터 당줄을 잡은 캐릭터까지 들어온다.
      const center = zoneToWorld(
        ZONES.bell,
        BELL_YAW,
        BELL_SCALE,
        BELL_TOWER.standX * 0.41,
        0,
      )
      const floor = ISLAND_TOP + ISLAND_BELL.podium
      const halfWidth = BELL_TOWER.standX * BELL_SCALE * 0.82
      const horizontalTangent =
        Math.tan((viewCamera.fov * Math.PI) / 360) * viewCamera.aspect
      const setback = Math.max(20, halfWidth / horizontalTangent + 2)
      bellCamera.position.set(center.x, floor + 6.6, center.z + setback)
      bellCamera.lookAt(center.x, floor + 6, center.z)
    }
    if (bellBlend.current > 0.001) {
      viewCamera.position.lerp(bellCamera.position, bellBlend.current)
      viewCamera.quaternion.slerp(bellCamera.quaternion, bellBlend.current)
    }
  })

  // R 키: 야외에서 길을 잃었을 때 처음 시점으로 되돌린다.
  useEffect(() => {
    const reset = (event: KeyboardEvent) => {
      const orbit = controls.current
      const home = homeOffset.current
      if (!isShortcut(event, 'KeyR') || dialogIsOpen() || !orbit || !home)
        return
      if (castleView.mode !== 0 || teaView.inside) return
      // 드래그가 남긴 감속 관성을 먼저 비운 뒤 시점을 놓는다.
      orbit.enableDamping = false
      orbit.update()
      orbitCamera.position.copy(orbit.target).add(home)
      orbit.update()
      orbit.enableDamping = true
      onBearing(orbit.getAzimuthalAngle())
    }
    window.addEventListener('keydown', reset)
    return () => window.removeEventListener('keydown', reset)
  }, [orbitCamera, onBearing])

  return (
    <OrbitControls
      ref={controls}
      camera={orbitCamera}
      target={CAMERA_TARGET}
      onChange={(event) => {
        if (event?.target.enabled) onBearing(event.target.getAzimuthalAngle())
      }}
      enableDamping
      enablePan={false}
      maxDistance={CAMERA_MAX}
      maxPolarAngle={VIEW_POLAR}
    />
  )
}

/** 셰이더를 미리 컴파일할 때 기다리는 최대 시간(ms). 넘으면 그냥 그리기 시작한다. */
const WARM_UP_LIMIT = 2200

/**
 * 장면이 다 준비되면 셰이더를 백그라운드에서 병렬로 컴파일하고(KHR_parallel_shader_compile),
 * 끝난 뒤에 그리기를 시작한다. 첫 그리기에서 컴파일하느라 화면이 몇 초씩 멈추던 것을 줄인다.
 * 그동안 입장 화면은 멈추지 않고 등불을 칠 수 있다.
 */
function ShaderWarmUp({ onReady }: { onReady: () => void }) {
  const gl = useThree((state) => state.gl)
  const scene = useThree((state) => state.scene)
  const camera = useThree((state) => state.camera)
  useEffect(() => {
    let started = false
    const start = () => {
      if (started) return
      started = true
      onReady()
    }
    const limit = window.setTimeout(start, WARM_UP_LIMIT)
    gl.compileAsync(scene, camera).then(start, start)
    return () => {
      started = true
      window.clearTimeout(limit)
    }
  }, [camera, gl, scene, onReady])
  return null
}

/** 장면이 처음 그려지면, 첫 화면을 늦추지 않게 미뤄 둔 붓글씨 글꼴을 받는다. */
function AfterFirstFrame() {
  const done = useRef(false)
  useFrame(() => {
    if (done.current) return
    done.current = true
    markSceneReady()
    loadBrushFont()
  })
  return null
}

/** 해상도 배율 단계. 프레임이 떨어지면 한 단계씩 낮추고, 여유가 생기면 다시 올린다. */
const DPR_STEPS = [0.75, 0.9, 1, 1.15, 1.35, 1.6, 2]
/**
 * 화면별 최고 배율. 휴대폰은 2배(약 130만 픽셀)로 그리면 PBR 재질·안개 비용이 커서
 * 렉이 심했다. 1.6배(약 85만 픽셀)로 제한하고 프레임이 남으면 적응형이 올린다.
 */
const DPR_CEILING = { compact: 1.6, wide: 1.35 }

function topStep(ceiling: number) {
  let index = 0
  DPR_STEPS.forEach((value, i) => {
    if (value <= ceiling + 1e-3) index = i
  })
  return index
}

/**
 * Canvas는 다시 그려질 때마다 dpr 속성값으로 해상도를 되돌리므로,
 * 여기서 정한 값을 onDpr로 올려 Canvas의 dpr 속성 자체를 바꾼다.
 */
function ViewportSettings({ onDpr }: { onDpr: (dpr: number) => void }) {
  const compact = useThree((state) => state.size.width < 680)
  const camera = useThree((state) => state.camera)
  const ceiling = Math.min(
    window.devicePixelRatio,
    compact ? DPR_CEILING.compact : DPR_CEILING.wide,
  )
  const highest = topStep(ceiling)
  const [step, setStep] = useState(highest)
  // 처음 몇 초는 셰이더 준비 등으로 프레임이 들쭉날쭉해 판단하지 않는다.
  const frames = useRef({ count: 0, elapsed: 0, cooldown: 2 })
  /**
   * 해상도를 낮추고 올리는 기준(FPS). 휴대폰은 대부분 60Hz라 58을 넘기기 어렵고,
   * 목표도 안정적인 30FPS라서 기준을 따로 둔다. 그래야 선명한 배율을 지킨다.
   */
  const limits = compact ? { drop: 30, raise: 50 } : { drop: 45, raise: 58 }

  useEffect(() => {
    onDpr(Math.min(ceiling, DPR_STEPS[Math.min(step, highest)]))
    if (camera instanceof PerspectiveCamera) {
      camera.fov = compact ? 82 : PLAZA_CAMERA.fov
      camera.updateProjectionMatrix()
    }
  }, [camera, ceiling, compact, highest, onDpr, step])

  // 1.5초마다 평균 프레임을 보고 해상도를 조절한다.
  useFrame((_state, delta) => {
    const sample = frames.current
    sample.count += 1
    sample.elapsed += Math.min(delta, 0.25)
    if (sample.elapsed < 1.5) return
    const fps = sample.count / sample.elapsed
    sample.count = 0
    sample.elapsed = 0
    if (sample.cooldown > 0) {
      sample.cooldown -= 1
      return
    }
    if (fps < limits.drop && step > 0) {
      setStep(Math.min(step, highest) - 1)
      sample.cooldown = 1
    } else if (fps > limits.raise && step < highest) {
      setStep(step + 1)
      sample.cooldown = 2
    }
  })
  return null
}

/** 그림자 지도 갱신 간격(프레임). 광장 대부분이 멈춰 있어 매 프레임 다시 그릴 필요가 없다. */
const SHADOW_REFRESH_FRAMES = 12

function ThrottledShadows() {
  const gl = useThree((state) => state.gl)
  const frame = useRef(0)
  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    return () => {
      gl.shadowMap.autoUpdate = true
    }
  }, [gl])
  useFrame(() => {
    frame.current = (frame.current + 1) % SHADOW_REFRESH_FRAMES
    if (frame.current === 0) gl.shadowMap.needsUpdate = true
  })
  return null
}

/** 개발 전용: 콘솔에서 window.__naruStats()로 그리기 호출·삼각형·텍스처 수와 평균 FPS를 본다. */
function DevStats() {
  const gl = useThree((state) => state.gl)
  const scene = useThree((state) => state.scene)
  const sample = useRef({ count: 0, elapsed: 0 })
  useFrame((_state, delta) => {
    sample.current.count += 1
    sample.current.elapsed += delta
  })
  useEffect(() => {
    const read = () => {
      const { count, elapsed } = sample.current
      sample.current = { count: 0, elapsed: 0 }
      let meshes = 0
      let visible = 0
      let shadowCasters = 0
      scene.traverse((object) => {
        if ((object as Mesh).isMesh) {
          meshes += 1
          if (object.visible) visible += 1
          if (object.castShadow) shadowCasters += 1
        }
      })
      return {
        fps: elapsed ? count / elapsed : 0,
        calls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
        programs: gl.info.programs?.length,
        meshes,
        visible,
        shadowCasters,
        dpr: gl.getPixelRatio(),
      }
    }
    const top = (limit = 25) => {
      const rows: {
        tris: number
        count: number
        type: string
        at: string
        path: string
        shadow: boolean
      }[] = []
      scene.updateMatrixWorld()
      scene.traverse((object) => {
        const mesh = object as Mesh & { count?: number }
        if (!mesh.isMesh || !object.visible) return
        // 보이지 않는 부모 아래는 건너뛴다.
        for (let node = object.parent; node; node = node.parent)
          if (!node.visible) return
        const geometry = mesh.geometry
        const per = geometry.index
          ? geometry.index.count / 3
          : geometry.attributes.position.count / 3
        const instances = mesh.count ?? 1
        let path = ''
        for (
          let node: typeof object | null = object;
          node;
          node = node.parent
        ) {
          if (node.name) {
            path = node.name
            break
          }
        }
        const p = object.getWorldPosition(new Vector3())
        rows.push({
          tris: Math.round(per * instances),
          count: instances,
          type: mesh.type + (mesh.count ? '(inst)' : ''),
          at: [p.x, p.y, p.z].map((n) => n.toFixed(0)).join(','),
          path,
          shadow: mesh.castShadow,
        })
      })
      rows.sort((a, b) => b.tris - a.tris)
      return rows.slice(0, limit)
    }
    ;(window as unknown as { __naruTop?: typeof top }).__naruTop = top
    // 걷기 지도 그리기: # = 걷기 지도에서 막힘, S = 서버가 막음, . = 걸을 수 있음.
    const grid = (
      x0: number,
      x1: number,
      z0: number,
      z1: number,
      step = 0.5,
    ) => {
      const lines: string[] = []
      for (let z = z0; z <= z1; z += step) {
        let line = ''
        for (let x = x0; x <= x1; x += step)
          line += !isWalkable(x, z) ? 'S' : isPointBlocked(x, z) ? '#' : '.'
        lines.push(z.toFixed(1).padStart(6) + ' ' + line)
      }
      return lines.join('\n')
    }
    ;(window as unknown as { __naruGrid?: typeof grid }).__naruGrid = grid
    ;(window as unknown as { __naruStats?: () => unknown }).__naruStats = read
    return () => {
      delete (window as unknown as { __naruStats?: () => unknown }).__naruStats
      delete (window as unknown as { __naruTop?: unknown }).__naruTop
    }
  }, [gl, scene])
  return null
}

function supportsWebGl() {
  try {
    const context = document.createElement('canvas').getContext('webgl2')
    if (!context) return false
    context.getExtension('WEBGL_lose_context')?.loseContext()
    preloadSurfaces()
    return true
  } catch {
    return false
  }
}

// World snapshots update interactive objects, but fixed geometry and lighting stay mounted.
const StaticPlaza = memo(function StaticPlaza() {
  return (
    <>
      <fog attach="fog" args={['#ada3ad', 45, 258]} />
      <hemisphereLight color="#dde4ff" groundColor="#a7896e" intensity={0.76} />
      <directionalLight
        position={[30, 18, -38]}
        intensity={1.66}
        color="#ffc28b"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-43}
        shadow-camera-right={43}
        shadow-camera-top={43}
        shadow-camera-bottom={-43}
        shadow-normalBias={0.055}
        shadow-bias={-0.0005}
      />
      <directionalLight
        position={[-9, 10, 26]}
        color="#ffd4b5"
        intensity={0.36}
      />
      <LightPool />
      <PooledLight
        position={[-9, 2.8, 13.2]}
        color="#ffb46b"
        intensity={35}
        distance={13}
      />
      <PooledLight
        position={[10.4, 2.5, 10.6]}
        color="#ffc07c"
        intensity={36}
        distance={13}
      />
      <Sky />
      <GardenTerrain />
      <EntranceArchitecture />
      <StreetStalls />
      <StallSeating />
      <OnsenApproach />
      <Forecourt />
      <FestivalRim />
      <LaneStreet />
      <Pagoda />
      <MarketLanterns />
      <Karesansui />
      <Ground />
      <Avenue />
      <OnsenCompound />
      <OnsenBamboo />
      <RockBath />
      <CourtyardLandmarks />
      <PlazaGarden />
      <Fuji />
      <Hills />
      <Japan />
      <group position={CHERRY_POSITION}>
        <group scale={PLAZA_TREE_SCALE / 1.3}>
          <FlowerBed />
        </group>
        <CherryFence />
        <group scale={PLAZA_TREE_SCALE}>
          <CherryTree />
          <CherryPetals />
        </group>
      </group>
      <WaterGarden />
      <NorthShrine />
    </>
  )
})

function MovementGeometry({ children }: { children: ReactNode }) {
  const group = useRef<Group>(null)
  useLayoutEffect(() => {
    if (group.current) return registerMovementGeometry(group.current)
  }, [])
  return <group ref={group}>{children}</group>
}

export function PlazaScene({
  onOpenZone,
  onCameraBearing,
  world,
  emote,
  wishSignal = 0,
  bellSignal = 0,
  fortuneSignal = 0,
  onFortuneDrawn,
  sled = 'off',
  onRideSled,
  cancelSignal = 0,
}: {
  onOpenZone: (zone: ZoneId) => void
  onCameraBearing: (bearing: number) => void
  emote: VisitorEmote | null
  /** 소원패를 걸 때마다 늘어나는 값. 늘어나면 걸이 앞으로 가서 패를 건다. */
  wishSignal?: number
  /** 종 울리기를 누를 때마다 늘어나는 값. 늘어나면 종각으로 가서 종을 친다. */
  bellSignal?: number
  /** 운세뽑기를 고를 때마다 늘어나는 값. 늘어나면 수여소 안으로 들어가 운세통을 흔든다. */
  fortuneSignal?: number
  /** 운세통을 다 흔들었을 때(운세 한지를 열 때). */
  onFortuneDrawn?: () => void
  /** 눈밭 썰매 상태(App이 정한다). */
  sled?: 'off' | 'boarding' | 'riding'
  /** 썰매 쉼터에서 썰매 타기를 눌렀을 때. */
  onRideSled?: () => void
  /** 직접 움직일 때마다 늘어나는 값. 늘어나면 자동 이동 중이거나 하던 체험을 모두 취소한다. */
  cancelSignal?: number
  world: {
    players: WorldPlayer[]
    id: string | null
    move: (x: number, z: number) => void
    /** 의자·우물 앞처럼 정해진 자리까지 들어가는 이동(없으면 move). */
    arrive?: (x: number, z: number) => void
    stop: (x: number, z: number) => void
  }
}) {
  const [canRender] = useState(supportsWebGl)
  const [snack, setSnack] = useState<Snack | null>(null)
  useEffect(() => {
    if (cancelSignal > 0) setSnack(null)
  }, [cancelSignal])
  /** 노점에서 여러 개 담은 음식(쟁반). 피크닉 테이블에 앉으면 차례로 먹는다. */
  const [tray, setTray] = useState<ShopKind[]>([])
  // 셰이더를 미리 컴파일한 뒤에 그리기 시작한다(ShaderWarmUp). PC도 첫 그리기에서 컴파일하느라 멈추던 것을 피한다.
  const [drawing, setDrawing] = useState(false)
  const startDrawing = useCallback(() => setDrawing(true), [])
  const [dpr, setDpr] = useState(() =>
    Math.min(
      window.devicePixelRatio,
      window.innerWidth < 680 ? DPR_CEILING.compact : DPR_CEILING.wide,
    ),
  )
  const ownPose = useRef<Group>(null)
  const visitor = world.players.find((player) => player.id === world.id)
  if (!canRender) {
    return (
      <p className="world-fallback">3D 장면을 보려면 WebGL 2가 필요합니다.</p>
    )
  }

  return (
    <Canvas
      className="plaza-canvas"
      camera={PLAZA_CAMERA}
      dpr={dpr}
      gl={{ powerPreference: 'high-performance' }}
      frameloop={drawing ? 'always' : 'never'}
      shadows={
        window.matchMedia('(min-width: 680px) and (pointer: fine)').matches
      }
      fallback={
        <p className="world-fallback">3D 장면을 보려면 WebGL 2가 필요합니다.</p>
      }
    >
      <ViewportSettings onDpr={setDpr} />
      <ThrottledShadows />
      {import.meta.env.DEV && <DevStats />}
      <Suspense fallback={null}>
        <MovementGeometry>
          <StaticPlaza />
          <Zones onSelect={onOpenZone} visitor={snack ? undefined : visitor} />
          <Castle visitor={visitor} />
        </MovementGeometry>
        <AfterFirstFrame />
        <ShareMaterials />
        {!drawing && <ShaderWarmUp onReady={startDrawing} />}
        <AmbientZones visitor={visitor} />
        <BellRing
          signal={bellSignal}
          visitor={visitor}
          snack={snack}
          onSnack={setSnack}
          onMove={world.arrive ?? world.move}
        />
        <WishHang
          signal={wishSignal}
          visitor={visitor}
          snack={snack}
          onSnack={setSnack}
          onMove={world.arrive ?? world.move}
        />
        <FortuneDraw
          signal={fortuneSignal}
          visitor={visitor}
          snack={snack}
          onSnack={setSnack}
          onMove={world.arrive ?? world.move}
          onDrawn={() => onFortuneDrawn?.()}
        />
        <DrinkWater
          visitor={visitor}
          snack={snack}
          onSnack={setSnack}
          onMove={world.arrive ?? world.move}
        />
        <KoiPond visitor={visitor} snack={snack} onSnack={setSnack} />
        <MovementGeometry>
          <OnsenTamago
            visitor={visitor}
            onMove={world.arrive ?? world.move}
            snack={snack}
            onSnack={setSnack}
          />
        </MovementGeometry>
        <MovementGeometry>
          <RearGarden
            visitor={visitor}
            snack={snack}
            onSnack={setSnack}
            onMove={world.arrive ?? world.move}
          />
        </MovementGeometry>
        <PlazaBenches
          visitor={visitor}
          snack={snack}
          onSnack={setSnack}
          onStop={world.stop}
        />
        <PicnicSeating
          visitor={visitor}
          snack={snack}
          onSnack={setSnack}
          tray={tray}
          onTray={setTray}
          onMove={world.arrive ?? world.move}
        />
        <StallFood
          visitor={visitor}
          snack={snack}
          onSnack={setSnack}
          tray={tray}
          onTray={setTray}
          onMove={world.arrive ?? world.move}
        />
        <ShrinePrayer
          visitor={visitor}
          snack={snack}
          onSnack={setSnack}
          onMove={world.arrive ?? world.move}
          ownPose={ownPose}
        />
        <MovementGeometry>
          <SledShelter
            visitor={visitor}
            state={sled}
            onRide={() => onRideSled?.()}
          />
        </MovementGeometry>
        <SledTrail active={sled === 'riding'} pose={ownPose} />
        <PlazaVisitors
          players={world.players}
          ownId={world.id}
          emote={emote}
          ownPose={ownPose}
          onMove={world.move}
          snack={snack}
          tray={tray}
          sledding={sled === 'riding'}
        />
        <AmbientCrowd />
        <Animals />
        <Mallards />
        <RiverWildlife />
      </Suspense>
      <VisitorCamera
        ownPose={ownPose}
        ringing={snack?.pose === 'ring' && snack.arrived}
        hanging={snack?.pose === 'hang' && snack.arrived}
        drinkSeat={
          snack?.arrived && snack.pose === 'drink' ? snack.spot : undefined
        }
        teaSeat={
          snack?.arrived && (snack.pose === 'pour' || snack.pose === 'tea')
            ? snack.spot
            : undefined
        }
        benchSeat={
          snack?.arrived &&
          snack.pose === 'sit' &&
          (PLAZA_SEATS.includes(snack.spot) ||
            PICNIC_SEATS.some(({ seat }) => seat === snack.spot))
            ? snack.spot
            : undefined
        }
        onBearing={onCameraBearing}
      />
      <CameraFade visitor={visitor} />
      {IS_PHONE && <PhoneFarCull />}
      <PhotoRig />
    </Canvas>
  )
}
