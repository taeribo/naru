import { DEMIZUYA } from '../scenes/plazaGardenLayout'
import { WaterGarden } from '../scenes/WaterGarden'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Suspense, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { Avenue } from '../scenes/Avenue'
import {
  CASTLE_TOWER,
  CASTLE_UPPER_Y,
  DECK_OUT,
  INNER_2F,
} from '../scenes/castleLayout'
import { Castle } from '../scenes/Castle'
import { RearGarden } from '../scenes/RearGarden'
import type { WorldPlayer } from '../services/world'
import { MarketLanterns } from '../scenes/MarketLanterns'
import { CherryFence } from '../scenes/CherryFence'
import { Karesansui } from '../scenes/Karesansui'
import { AmbientCrowd } from '../scenes/AmbientCrowd'
import { KoiPond } from '../scenes/KoiPond'
import { Mallards } from '../scenes/Mallards'
import { RiverWildlife } from '../scenes/RiverWildlife'
import { Animals } from '../scenes/Animals'
import { CherryTree } from '../scenes/CherryTree'
import { CourtyardLandmarks } from '../scenes/CourtyardLandmarks'
import { EntranceArchitecture } from '../scenes/EntranceArchitecture'
import { FestivalRim } from '../scenes/FestivalRim'
import { Forecourt } from '../scenes/Forecourt'
import { LaneStreet } from '../scenes/LaneStreet'
import { Pagoda } from '../scenes/Pagoda'
import { Fuji } from '../scenes/Fuji'
import { GardenTerrain } from '../scenes/GardenTerrain'
import { Hills } from '../scenes/Hills'
import { Japan } from '../scenes/Japan'
import { FlowerBed, Ground } from '../scenes/Landmarks'
import { OnsenApproach } from '../scenes/OnsenApproach'
import { OnsenCompound } from '../scenes/OnsenCompound'
import { OnsenBamboo } from '../scenes/BambooFence'
import { RockBath } from '../scenes/RockBath'
import { OnsenTamago } from '../scenes/OnsenTamago'
import { PlazaGarden } from '../scenes/PlazaGarden'
import { Sky } from '../scenes/Sky'
import { NorthShrine } from '../scenes/NorthShrine'
import { StallSeating } from '../scenes/StallSeating'
import { StreetStalls } from '../scenes/StreetStalls'
import {
  CHERRY_POSITION,
  STAIRS,
  STAIRS_END_Z,
  TORII_Z,
  WORLD_BOUNDS,
  ZONES,
} from '../scenes/terrain'
import { DoubleSide, MeshBasicMaterial, OrthographicCamera } from 'three'
import type { Material, Object3D } from 'three'
import { preloadSurfaces } from '../scenes/surfaces'
import { Zones } from '../scenes/Zones'
import { SledShelter } from '../scenes/Sled'

/**
 * 개발용: 지도에 넣을 장소 사진을 찍는 화면. ?place=fortune 처럼 장소를 고르면
 * 그 장소를 비추는 고정 카메라로 광장을 그린다. 게임에는 연결하지 않는다.
 */
const VIEWS: Record<
  string,
  { from: [number, number, number]; at: [number, number, number] }
> = {
  entrance: { from: [0, 3.4, 53], at: [0, 3, 32] },
  stalls: { from: [0, 3.6, 44], at: [9.4, 2, 37] },
  market: { from: [38, 7.4, 25], at: [49, 2.5, 39] },
  // 동남쪽 노점 쉼터(피크닉 테이블 둘)를 위에서, 그리고 걷는 눈높이 가까이에서.
  seatingTop: { from: [39, 34, 44], at: [39, 0, 26] },
  // 순환길 위에서 남쪽 노점 줄을 바라보는 시점(게임 화면과 비슷하게).
  seating: { from: [37, 9, 12], at: [40, 0, 32] },
  // 노점 마당과 남쪽·동쪽 노점 뒤 공간을 바로 위에서.
  marketTop: { from: [36, 40, 16], at: [42, 0, 38] },
  // 노점 마당 앞쪽(순환길·온천 담장 쪽)까지 넓게.
  marketWide: { from: [30, 48, -4], at: [38, 0, 30] },
  // 순환길에서 노점 마당 연등 줄을 올려다보는 걷는 눈높이 시점.
  marketWalk: { from: [31, 4.4, 13], at: [40, 3.4, 33] },
  bench: { from: [19, 4, 17], at: [19, 1, 25.5] },
  // 광장 북쪽 물가의 작은 돌 사당: 광장에서 바라본 모습과 가까이.
  shrine: { from: [26.7, 4.2, -29.3], at: [28.6, 1.6, -40] },
  shrineNear: { from: [30.5, 3.2, -33.5], at: [28.6, 1.8, -40] },
  torii: { from: [0, 3.4, 40], at: [0, 4.4, TORII_Z] },
  // 도리이를 막 지나 광장 쪽을 보는 시점(양옆 조명 확인용).
  pastTorii: { from: [0, 5, TORII_Z - 1], at: [0, 1.5, TORII_Z - 14] },
  // 벚나무 마당 남쪽에서 벚나무를 바라보는 걷는 눈높이 시점.
  courtSouth: { from: [-7.8, 4.2, 20], at: [-7.8, 2.4, 2.5] },
  cherry: { from: [6, 6.5, 25], at: [-7.8, 4.6, 2.5] },
  fortune: {
    from: [ZONES.fortune[0] + 12, 4.6, ZONES.fortune[1] + 2],
    at: [ZONES.fortune[0] - 2, 2.8, ZONES.fortune[1]],
  },
  fortuneWide: {
    from: [ZONES.fortune[0] + 20, 6, ZONES.fortune[1] + 6],
    at: [ZONES.fortune[0] - 2, 2.4, ZONES.fortune[1]],
  },
  // 운세 수여소 왼쪽(북쪽) 옆 소나무까지 보이게.
  fortuneSide: {
    from: [ZONES.fortune[0] + 22, 7, ZONES.fortune[1] + 20],
    at: [ZONES.fortune[0] - 1, 2.4, ZONES.fortune[1] + 6],
  },
  wishWide: {
    from: [ZONES.wish[0] + 18, 5.5, ZONES.wish[1] + 6],
    at: [ZONES.wish[0], 2.2, ZONES.wish[1]],
  },
  wish: {
    from: [ZONES.wish[0] + 12, 4.2, ZONES.wish[1] + 2],
    at: [ZONES.wish[0], 2.2, ZONES.wish[1]],
  },
  bell: { from: [1.5, 12, -12], at: [ZONES.bell[0], 9, ZONES.bell[1]] },
  bellClose: { from: [24, 3, -58], at: [8, 7, -68] },
  bellFront: {
    from: [-6, 4, -50],
    at: [ZONES.bell[0] + 2, 4.5, ZONES.bell[1]],
  },
  bellIsland: { from: [52, 26, -34], at: [ZONES.bell[0], 4, ZONES.bell[1]] },
  onsen: { from: [46, 9, 2], at: [74, 5.5, -16] },
  egg: { from: [69, 9, -19.5], at: [69, 4.4, -32] },
  eggTop: { from: [69, 34, -22], at: [69, 0, -31] },
  spoutMain: { from: [75, 7.5, -20], at: [69.5, 4.4, -24.4] },
  spoutRock: { from: [72, 7.5, 16], at: [75.6, 4.4, 11.2] },
  fortuneInside: { from: [-21.2, 3.2, 2.6], at: [-26.6, 1.4, 8.4] },
  castle: { from: [-48, 12, -20], at: [-48, 10, -76] },
  gate: { from: [-48, 3.2, -40], at: [-48, 7, -60] },
  sanctuary: { from: [18.4, 6, -12], at: [18.4, 4, -31] },
  demizuya: {
    from: [DEMIZUYA.x - 8, 5, DEMIZUYA.z - 5],
    at: [DEMIZUYA.x, 1.4, DEMIZUYA.z],
  },
  sled: { from: [20, 4.5, 2], at: [14.6, 1.4, 11.6] },
  hokoraEast: { from: [31, 3.5, -8], at: [40, 1.8, -14] },
  hokoraWest: { from: [-33, 3.5, 16], at: [-41, 1.8, 22] },
  screen: { from: [0, 3.4, 33], at: [-6, 4, 8] },
  pond: { from: [26, 4.2, -2], at: [26, 0.4, -18] },
  koi: { from: [-30, 5.5, 26], at: [-30, 0.8, 37.5] },
  otter: { from: [24, 3.2, -35.5], at: [22.5, 0.4, -40.8] },
  wildlife: { from: [18, 1.3, -36.6], at: [18, 0.3, -39.5] },
  wildlifeW: { from: [2, 5, -30], at: [2, 0, -42] },
  wildlifeE: { from: [44, 5, -30], at: [44, 0, -42] },
  stepEntrance: { from: [9.2, 3, -35], at: [9.2, 0, -42] },
  koiWide: { from: [-33, 5, 28], at: [-33, 0.2, 35.5] },
  koiFountain: { from: [-17, 4.2, 28], at: [-19, 1.2, 35.5] },
  koiWheel: { from: [-41.5, 4.5, 29], at: [-41.5, 1.4, 38] },
  forecourt: { from: [-44, 7.2, -44], at: [-59.6, 5.4, -50] },
  crowd: { from: [2.5, 2.4, 43], at: [0, 1.1, 28] },
  cat: { from: [-17.2, 2.4, -11.4], at: [-12.9, 1.2, -5.4] },
  farSide: { from: [40, 5, 30], at: [110, 8, 10] },
  benches: { from: [-4, 3, 33], at: [-13, 1, 26.5] },
  eggBamboo: { from: [76, 7, -26], at: [76, 6, -45] },
  onsenHouse: { from: [58, 14, 16], at: [92, 6, -10] },
  rockBath: { from: [62, 9, 0], at: [72, 2, 12] },
  rockBathSide: { from: [66, 3.5, 11], at: [77.1, 2, 11.2] },
  spout1: { from: [69.5, 3.5, -15], at: [69.5, 2, -25.7] },
  spoutPond: { from: [-48, 5, 33], at: [-42, 2.5, 39] },
  onsenSouth: { from: [76, 8, 6], at: [76, 6, 26] },
  eggOnsen: { from: [72, 8.2, -23], at: [69, 5.2, -35.4] },
  nohStage: { from: [-46, 7.1, -58], at: [-51, 6.1, -72] },
  nohAudience: { from: [-52, 7.4, -60], at: [-48, 6.2, -74] },
  nohFromDoor: { from: [-48, 7.0, -56.2], at: [-43, 6.4, -80] },
  nohSide: { from: [-40, 7.6, -57], at: [-57, 6, -72] },
  nohBand: { from: [-51, 7.0, -69.5], at: [-51, 6.0, -75.4] },
  nohFaces: { from: [-53, 7.4, -70], at: [-53, 6.2, -61] },
  gardenDoor: { from: [-43, 7.0, -75], at: [-46, 5.8, -96] },
  gardenHigh: { from: [-30, 17, -78], at: [-50, 5, -94] },
  gardenSand: { from: [-49, 7.2, -83], at: [-62, 5.2, -82.5] },
  teaDoor: { from: [-34.6, 6.9, -90.5], at: [-34.6, 5.9, -101] },
  teaSide: { from: [-52, 7.5, -92], at: [-35, 6.2, -100] },
  gardenWater: { from: [-54, 12, -85], at: [-54, 4.5, -96] },
  gardenPond: { from: [-46, 7.4, -84], at: [-55, 5.0, -95.5] },
  teaIn: { from: [-31, 6.5, -103.5], at: [-40, 5.8, -97.5] },
  teaInPond: { from: [-31, 6.3, -102], at: [-52, 5.4, -94] },
  stairEye: { from: [-43, 6.7, -66], at: [-37, 7.2, -58] },
  stairUser: { from: [-53, 7.0, -64.5], at: [-37, 7.9, -64.5] },
  stairShaft: { from: [-37, 6.6, -58.5], at: [-37, 13, -65] },
  up2a: { from: [-44, 15.4, -62], at: [-44, 15, -75] },
  stairSky: { from: [-41, 6.2, -58], at: [-38.8, 9.5, -68] },
  gardenTea: { from: [-47, 7, -88], at: [-33, 6.5, -100] },
  balcony: {
    from: [CASTLE_TOWER[0], CASTLE_UPPER_Y + 1.7, INNER_2F.z1 + DECK_OUT - 0.4],
    at: [-4, 0, 4],
  },
}

/** ?hall: 성 1층 안에 방문자가 있는 것으로 그려 실내(무대·출구)를 촬영한다. */
const HALL = new URLSearchParams(location.search).has('hall')
const HALL_VISITOR = {
  id: 'capture',
  x: -48,
  z: -60,
  floor: 0,
} as unknown as WorldPlayer

/** 촬영한 사진을 받아 저장하는 로컬 개발용 주소. */
const SAVE_URL = 'http://localhost:5181/'
const params = new URLSearchParams(location.search)
const only = params.get('only')
const PLACES = only ? only.split(',') : Object.keys(VIEWS)

/**
 * ?overview: 광장 전체를 비스듬히 내려다보는 지도용 큰 사진.
 * 사진과 함께 카메라 투영 행렬을 저장해, 지도에서 게임 좌표를 사진 위 위치로 바꿀 수 있게 한다.
 */
const OVERVIEW = params.has('overview')
const OVERVIEW_SIZE = { width: 1400, height: 1150 }
const OVERVIEW_VIEW = {
  from: [15, 175, 80] as const,
  at: [15, 0, -21] as const,
}

/**
 * ?walkable: 걸을 수 있는 곳 지도(public/map/walkable.png). 흰 칸이 막힌 곳이다.
 * 두 가지를 합친다.
 * 1) 위에서 내려다보며 사람 몸높이 띠(0.5~1.7m)에 걸리는 면이 있으면 막힘(매대, 바위, 난간).
 * 2) 몸 한가운데(1m)에서 위를 올려다볼 때 가장 가까운 면이 뒷면이면 물체 속이라 막힘(건물, 기둥).
 * 계단 구역은 계단 자체가 막히지 않도록 계단 위 높이에서 같은 검사를 한다.
 * 한 칸은 0.125m로 찍고, 게임에서 0.25m 칸으로 묶어 쓴다.
 */
const WALKABLE = params.has('walkable')
const CELL = 0.125
const GRID = {
  width: (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX) / CELL,
  height: (WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ) / CELL,
}
const CENTER_Z = (WORLD_BOUNDS.minZ + WORLD_BOUNDS.maxZ) / 2

function hidden(object: Object3D) {
  if ('isPoints' in object || 'isSprite' in object || 'isLine' in object)
    return true
  const material = (object as Object3D & { material?: Material | Material[] })
    .material
  const list = Array.isArray(material) ? material : material ? [material] : []
  return list.some((item) => item.transparent || !item.visible)
}

/** 앞면은 검정, 뒷면은 흰색으로 칠한다. */
function facingMaterial(backOnly: boolean) {
  const material = new MeshBasicMaterial({ side: DoubleSide })
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      /}\s*$/,
      backOnly
        ? 'gl_FragColor = gl_FrontFacing ? vec4(0.0, 0.0, 0.0, 1.0) : vec4(1.0);\n}'
        : 'gl_FragColor = vec4(1.0);\n}',
    )
  }
  material.customProgramCacheKey = () => (backOnly ? 'facing' : 'solid')
  return material
}

function WalkablePhotographer() {
  const gl = useThree((state) => state.gl)
  const scene = useThree((state) => state.scene)
  const frames = useRef(0)
  useFrame(() => {
    if (frames.current < 0) return
    frames.current += 1
    if (frames.current < 120) return
    frames.current = -1
    const halfDepth = (WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ) / 2
    const camera = new OrthographicCamera(
      WORLD_BOUNDS.minX,
      WORLD_BOUNDS.maxX,
      halfDepth,
      -halfDepth,
      0,
      1,
    )
    scene.traverse((object) => {
      if (hidden(object)) object.visible = false
    })
    scene.background = null
    scene.fog = null
    gl.setClearColor('#000000', 1)
    const solid = facingMaterial(false)
    const facing = facingMaterial(true)

    const result = document.createElement('canvas')
    result.width = GRID.width
    result.height = GRID.height
    const out = result.getContext('2d')!
    out.globalCompositeOperation = 'lighten'

    /** 한 번 찍어 결과에 겹친다(흰 칸끼리 합집합). 올려다볼 때는 위아래가 뒤집혀 다시 뒤집는다. */
    function pass(
      from: number,
      depth: number,
      lookingUp: boolean,
      clip?: { left: number; top: number; width: number; height: number },
    ) {
      scene.overrideMaterial = lookingUp ? facing : solid
      camera.up.set(0, 0, lookingUp ? 1 : -1)
      camera.position.set(0, from, CENTER_Z)
      camera.lookAt(0, lookingUp ? from + 1 : from - 1, CENTER_Z)
      camera.near = 0
      camera.far = depth
      camera.updateProjectionMatrix()
      gl.render(scene, camera)
      out.save()
      if (clip) {
        out.beginPath()
        out.rect(clip.left, clip.top, clip.width, clip.height)
        out.clip()
      }
      if (lookingUp) {
        out.translate(0, GRID.height)
        out.scale(1, -1)
      }
      out.drawImage(gl.domElement, 0, 0)
      out.restore()
    }

    const stairs = {
      left: (-STAIRS.halfWidth - WORLD_BOUNDS.minX) / CELL,
      top: (STAIRS_END_Z - WORLD_BOUNDS.minZ) / CELL,
      width: (STAIRS.halfWidth * 2) / CELL,
      height: (STAIRS.bottomZ - STAIRS_END_Z) / CELL,
    }
    // 지면 기준
    pass(1.7, 1.2, false)
    pass(1.0, 2.5, true)
    // 계단 구역은 지면 기준 결과를 지우고 계단 위 기준으로 다시 찍는다.
    out.globalCompositeOperation = 'source-over'
    out.fillStyle = '#000000'
    out.fillRect(stairs.left, stairs.top, stairs.width, stairs.height)
    out.globalCompositeOperation = 'lighten'
    pass(2.9, 1.5, false, stairs)
    pass(2.2, 1.5, true, stairs)

    void fetch(SAVE_URL + 'walkable', {
      method: 'POST',
      body: result.toDataURL('image/png'),
    }).then(() => {
      document.title = '촬영 완료'
    })
  })
  return null
}

function OverviewPhotographer() {
  const camera = useThree((state) => state.camera)
  const gl = useThree((state) => state.gl)
  const frames = useRef(0)
  useFrame(() => {
    if (frames.current < 0) return
    camera.position.set(...OVERVIEW_VIEW.from)
    camera.lookAt(...OVERVIEW_VIEW.at)
    camera.updateMatrixWorld()
    frames.current += 1
    if (frames.current < 150) return
    frames.current = -1
    const image = gl.domElement.toDataURL('image/jpeg', 0.88)
    const projection = camera.projectionMatrix
      .clone()
      .multiply(camera.matrixWorldInverse)
    const meta = JSON.stringify({
      ...OVERVIEW_SIZE,
      matrix: projection.elements,
    })
    void Promise.all([
      fetch(SAVE_URL + 'overview', { method: 'POST', body: image }),
      fetch(SAVE_URL + 'overview-json', { method: 'POST', body: meta }),
    ]).then(() => {
      document.title = '촬영 완료'
    })
  })
  return null
}

/** 장소마다 카메라를 옮기고, 텍스처가 다 그려질 시간을 둔 뒤 한 장씩 찍어 보낸다. */
function Photographer() {
  const camera = useThree((state) => state.camera)
  const gl = useThree((state) => state.gl)
  const state = useRef({ index: 0, frames: 0, busy: false })
  useFrame(() => {
    const step = state.current
    if (step.busy || step.index >= PLACES.length) return
    const name = PLACES[step.index]
    const view = VIEWS[name]
    camera.position.set(...view.from)
    camera.lookAt(...view.at)
    step.frames += 1
    if (step.frames < 90) return
    step.busy = true
    const image = gl.domElement.toDataURL('image/jpeg', 0.86)
    void fetch(SAVE_URL + name, { method: 'POST', body: image }).finally(() => {
      step.index += 1
      step.frames = 0
      step.busy = false
      document.title = `촬영 ${step.index}/${PLACES.length}`
    })
  })
  return null
}

preloadSurfaces()

createRoot(document.getElementById('root')!).render(
  <Canvas
    camera={{ fov: OVERVIEW ? 40 : 50, near: 0.1, far: 800 }}
    dpr={1}
    shadows={OVERVIEW}
    gl={{ preserveDrawingBuffer: true }}
    style={WALKABLE ? GRID : OVERVIEW ? OVERVIEW_SIZE : undefined}
  >
    {WALKABLE ? (
      <WalkablePhotographer />
    ) : OVERVIEW ? (
      <OverviewPhotographer />
    ) : (
      <Photographer />
    )}
    <Suspense fallback={null}>
      {!OVERVIEW && <fog attach="fog" args={['#ada3ad', 45, 258]} />}
      <hemisphereLight
        color={OVERVIEW ? '#fff1dc' : '#dde4ff'}
        groundColor="#a7896e"
        intensity={OVERVIEW ? 1.9 : 0.76}
      />
      <directionalLight
        position={[30, 18, -38]}
        intensity={OVERVIEW ? 2.6 : 1.66}
        color="#ffc28b"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-60}
        shadow-camera-right={60}
        shadow-camera-top={60}
        shadow-camera-bottom={-60}
        shadow-normalBias={0.055}
        shadow-bias={-0.0005}
      />
      <directionalLight
        position={[-9, 10, 26]}
        color="#ffd4b5"
        intensity={0.36}
      />
      <Sky />
      <GardenTerrain />
      <EntranceArchitecture />
      <StreetStalls />
      <StallSeating />
      <NorthShrine />
      <OnsenApproach />
      <OnsenTamago
        visitor={undefined}
        onMove={() => {}}
        snack={null}
        onSnack={() => {}}
      />
      <Forecourt />
      <FestivalRim />
      {!WALKABLE && (
        <>
          <MarketLanterns />
          <Karesansui />
          <AmbientCrowd />
          <Animals />
          <Mallards />
          <RiverWildlife />
          <KoiPond visitor={undefined} snack={null} onSnack={() => {}} />
        </>
      )}
      <LaneStreet />
      <Pagoda />
      <Ground />
      <CourtyardLandmarks />
      <PlazaGarden />
      <SledShelter visitor={undefined} state="off" onRide={() => {}} />
      <Fuji />
      <Hills />
      <Avenue />
      <OnsenCompound />
      <OnsenBamboo />
      <RockBath />
      <Castle visitor={HALL ? HALL_VISITOR : undefined} />
      <RearGarden snack={null} onSnack={() => {}} onMove={() => {}} />
      {!WALKABLE && <WaterGarden />}
      <Japan />
      <Zones onSelect={() => {}} visitor={undefined} />
      <group position={CHERRY_POSITION}>
        <group scale={WALKABLE ? 1 : 1.9 / 1.3}>
          <FlowerBed />
        </group>
        {!WALKABLE && <CherryFence />}
        <group scale={WALKABLE ? 1.76 : 1.9}>
          <CherryTree />
        </group>
      </group>
    </Suspense>
  </Canvas>,
)
