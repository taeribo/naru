import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { Group } from 'three'
import { SPHERE, CONE, bake } from './bakedParts'
import type { Part } from './bakedParts'
import {
  distanceToOutline,
  insideOutline,
  riverbedHeight,
  waterDepth,
} from './riverLayout'
import { WATER_Y } from './waterGardenLayout'
import { elevation } from './terrain'

/**
 * 계곡 설원과 광장 쪽 물가의 야생 동물: 수달과 거북이. 물가에 앉아 쉬다가 물로 들어가 헤엄치고 다시 올라온다.
 * 서버와 무관한 장식이며 누를 수 없다. 걸어 다니는 동선은 강 둑 안쪽 몇 미터뿐이다.
 */
type Kind = 'otter' | 'turtle'

interface Spot {
  kind: Kind
  /** 물가 땅 위 쉬는 자리 */
  land: [number, number]
  /** 가장 가까운 물 위 자리 */
  water: [number, number]
}

const OTTERS = 3
const TURTLES = 5

const unit = (index: number, salt: number) => {
  const value = Math.sin(index * 61.7 + salt * 139.3) * 43758.5453
  return value - Math.floor(value)
}

/** 물가에서 1~2m 떨어진 땅 위 자리와, 거기서 가장 가까운 물 위 자리를 찾는다. */
function findSpots(): Spot[] {
  const found: Spot[] = []
  // 광장에서 잘 보이도록 광장 쪽(남쪽) 물가만 쓴다. 징검다리 입구 앞 공터는 비운다.
  for (let x = -12; x <= 60; x += 2.5) {
    for (let z = -47; z <= -34; z += 1.25) {
      if (insideOutline(x, z)) continue
      if (x > 3 && x < 15.5) continue
      const d = distanceToOutline(x, z)
      if (d < 0.9 || d > 1.9) continue
      let best: [number, number] | null = null
      let bestDistance = Infinity
      for (let k = 0; k < 16; k += 1) {
        const angle = (k / 16) * Math.PI * 2
        for (let reach = 1; reach <= 4.5; reach += 0.5) {
          const wx = x + Math.cos(angle) * reach
          const wz = z + Math.sin(angle) * reach
          if (waterDepth(wx, wz) > 0.45 && distanceToOutline(wx, wz) > 0.9) {
            if (reach < bestDistance) {
              bestDistance = reach
              best = [wx, wz]
            }
            break
          }
        }
      }
      if (best && best[1] < z)
        found.push({ kind: 'otter', land: [x, z], water: best })
    }
  }
  const picks: Spot[] = []
  const total = OTTERS + TURTLES
  for (let index = 0; index < total && found.length; index += 1) {
    const spot =
      found[
        Math.min(
          found.length - 1,
          Math.floor(
            ((index + 0.3 + unit(index, 1) * 0.5) / total) * found.length,
          ),
        )
      ]
    picks.push({ ...spot, kind: index < OTTERS ? 'otter' : 'turtle' })
  }
  return picks
}

/* ------------------------------ 모양 ------------------------------ */

const FUR = '#6b4a32'
const FUR_DARK = '#4e3524'
const CREAM = '#cdb99c'

// 원점은 엉덩이 밑동: 수달이 뒷발로 서면 이 점을 축으로 몸이 일어난다. 머리는 -z쪽이다.
function otterBody(): Part[] {
  return [
    {
      geometry: SPHERE,
      color: FUR,
      position: [0, 0.1, -0.2],
      scale: [0.1, 0.09, 0.3],
    },
    {
      geometry: SPHERE,
      color: CREAM,
      position: [0, 0.05, -0.22],
      scale: [0.07, 0.04, 0.22],
    },
    {
      geometry: SPHERE,
      color: FUR,
      position: [0, 0.09, 0.02],
      scale: [0.085, 0.08, 0.14],
    },
    {
      geometry: SPHERE,
      color: FUR_DARK,
      position: [0, 0.07, 0.24],
      scale: [0.055, 0.05, 0.22],
    },
    {
      geometry: CONE,
      color: FUR_DARK,
      position: [0, 0.06, 0.5],
      scale: [0.04, 0.22, 0.04],
      rotation: [-Math.PI / 2, 0, 0],
    },
    {
      geometry: SPHERE,
      color: FUR_DARK,
      position: [0.075, 0.03, -0.05],
      scale: [0.035, 0.05, 0.05],
    },
    {
      geometry: SPHERE,
      color: FUR_DARK,
      position: [-0.075, 0.03, -0.05],
      scale: [0.035, 0.05, 0.05],
    },
    {
      geometry: SPHERE,
      color: FUR_DARK,
      position: [0.07, 0.03, -0.36],
      scale: [0.03, 0.045, 0.045],
    },
    {
      geometry: SPHERE,
      color: FUR_DARK,
      position: [-0.07, 0.03, -0.36],
      scale: [0.03, 0.045, 0.045],
    },
  ]
}
function otterHead(): Part[] {
  return [
    {
      geometry: SPHERE,
      color: FUR,
      position: [0, 0, 0],
      scale: [0.078, 0.068, 0.09],
    },
    {
      geometry: SPHERE,
      color: CREAM,
      position: [0, -0.02, -0.07],
      scale: [0.05, 0.035, 0.05],
    },
    {
      geometry: SPHERE,
      color: '#17120f',
      position: [0, 0.005, -0.115],
      scale: [0.016, 0.012, 0.012],
    },
    {
      geometry: SPHERE,
      color: '#17120f',
      position: [0.04, 0.03, -0.055],
      scale: [0.011, 0.011, 0.011],
    },
    {
      geometry: SPHERE,
      color: '#17120f',
      position: [-0.04, 0.03, -0.055],
      scale: [0.011, 0.011, 0.011],
    },
    {
      geometry: SPHERE,
      color: FUR_DARK,
      position: [0.05, 0.065, 0.02],
      scale: [0.02, 0.02, 0.012],
    },
    {
      geometry: SPHERE,
      color: FUR_DARK,
      position: [-0.05, 0.065, 0.02],
      scale: [0.02, 0.02, 0.012],
    },
  ]
}

const SHELL = '#5d6b3a'
const SHELL_DARK = '#3f4a28'
const SKIN = '#8a9560'

// 거북이: 둥근 등딱지와 연한 배딱지, 목을 빼는 머리, 네 다리.
function turtleBody(): Part[] {
  const parts: Part[] = [
    {
      geometry: SPHERE,
      color: SHELL,
      position: [0, 0.1, 0],
      scale: [0.2, 0.1, 0.26],
    },
    {
      geometry: SPHERE,
      color: '#d8cc9b',
      position: [0, 0.045, 0],
      scale: [0.19, 0.04, 0.25],
    },
    {
      geometry: SPHERE,
      color: SKIN,
      position: [0.15, 0.06, -0.14],
      scale: [0.06, 0.03, 0.08],
      rotation: [0, 0.5, 0],
    },
    {
      geometry: SPHERE,
      color: SKIN,
      position: [-0.15, 0.06, -0.14],
      scale: [0.06, 0.03, 0.08],
      rotation: [0, -0.5, 0],
    },
    {
      geometry: SPHERE,
      color: SKIN,
      position: [0.14, 0.06, 0.15],
      scale: [0.06, 0.03, 0.07],
      rotation: [0, -0.4, 0],
    },
    {
      geometry: SPHERE,
      color: SKIN,
      position: [-0.14, 0.06, 0.15],
      scale: [0.06, 0.03, 0.07],
      rotation: [0, 0.4, 0],
    },
    {
      geometry: CONE,
      color: SKIN,
      position: [0, 0.06, 0.3],
      scale: [0.025, 0.08, 0.025],
      rotation: [Math.PI / 2, 0, 0],
    },
  ]
  // 등딱지 무늬: 가운데 큰 판과 양옆 판.
  for (let k = 0; k < 3; k += 1) {
    parts.push({
      geometry: SPHERE,
      color: SHELL_DARK,
      position: [0, 0.19 - k * 0.012, -0.12 + k * 0.12],
      scale: [0.07, 0.014, 0.05],
    })
    parts.push({
      geometry: SPHERE,
      color: SHELL_DARK,
      position: [0.11, 0.15 - k * 0.01, -0.1 + k * 0.1],
      scale: [0.04, 0.014, 0.05],
    })
    parts.push({
      geometry: SPHERE,
      color: SHELL_DARK,
      position: [-0.11, 0.15 - k * 0.01, -0.1 + k * 0.1],
      scale: [0.04, 0.014, 0.05],
    })
  }
  return parts
}
function turtleHead(): Part[] {
  return [
    {
      geometry: SPHERE,
      color: SKIN,
      position: [0, 0, -0.04],
      scale: [0.04, 0.035, 0.07],
    },
    {
      geometry: SPHERE,
      color: '#16161a',
      position: [0.03, 0.012, -0.075],
      scale: [0.009, 0.009, 0.009],
    },
    {
      geometry: SPHERE,
      color: '#16161a',
      position: [-0.03, 0.012, -0.075],
      scale: [0.009, 0.009, 0.009],
    },
  ]
}

const models = new Map<
  Kind,
  { body: ReturnType<typeof bake>; head: ReturnType<typeof bake> }
>()
function modelOf(kind: Kind) {
  let model = models.get(kind)
  if (!model) {
    model =
      kind === 'otter'
        ? { body: bake(otterBody()), head: bake(otterHead()) }
        : { body: bake(turtleBody()), head: bake(turtleHead()) }
    models.set(kind, model)
  }
  return model
}

/* ------------------------------ 움직임 ------------------------------ */

type Phase = 'rest' | 'in' | 'swim' | 'out'

function Critter({ spot, index }: { spot: Spot; index: number }) {
  const root = useRef<Group>(null)
  const tilt = useRef<Group>(null)
  const head = useRef<Group>(null)
  const model = useMemo(() => modelOf(spot.kind), [spot.kind])
  const otter = spot.kind === 'otter'
  const scale = otter ? 1.7 : 1.7
  const speed = otter ? 1.3 : 0.32
  const travel = useMemo(
    () =>
      Math.hypot(spot.water[0] - spot.land[0], spot.water[1] - spot.land[1]),
    [spot],
  )
  const state = useRef({
    phase: 'rest' as Phase,
    start: -unit(index, 2) * 30,
    rest: (otter ? 10 : 18) + unit(index, 3) * 14,
    swim: (otter ? 14 : 22) + unit(index, 4) * 20,
    yaw: Math.atan2(
      -(spot.water[0] - spot.land[0]),
      -(spot.water[1] - spot.land[1]),
    ),
    blend: 0,
  })

  useFrame(({ clock }, delta) => {
    const body = root.current
    if (!body) return
    const s = state.current
    const t = clock.elapsedTime
    const age = t - s.start
    const moveSeconds = travel / speed
    let x = spot.land[0]
    let z = spot.land[1]
    let swimming = 0
    let moving = 0
    let faceYaw = s.yaw
    const toWater = Math.atan2(
      -(spot.water[0] - spot.land[0]),
      -(spot.water[1] - spot.land[1]),
    )

    if (s.phase === 'rest') {
      // 수달은 뒷발로 서서 두리번거리고, 거북이는 햇볕을 쬔다.
      faceYaw = toWater + Math.sin(t * 0.5 + index) * 0.6
      if (age > s.rest) {
        s.phase = 'in'
        s.start = t
      }
    } else if (s.phase === 'in' || s.phase === 'out') {
      const u = Math.min(age / moveSeconds, 1)
      const f = s.phase === 'in' ? u : 1 - u
      x = spot.land[0] + (spot.water[0] - spot.land[0]) * f
      z = spot.land[1] + (spot.water[1] - spot.land[1]) * f
      faceYaw = s.phase === 'in' ? toWater : toWater + Math.PI
      moving = 1
      swimming = f > 0.8 ? (f - 0.8) / 0.2 : 0
      if (u >= 1) {
        if (s.phase === 'in') {
          s.phase = 'swim'
          s.swim = (otter ? 14 : 22) + unit(index + 1, 5) * 20
        } else {
          s.phase = 'rest'
          s.rest = (otter ? 10 : 18) + unit(index + 2, 6) * 14
        }
        s.start = t
      }
    } else {
      // 물 위를 천천히 돈다. 수달은 더 빠르고 넓게 헤엄친다.
      const radius = otter ? 1.3 : 0.7
      const w = otter ? 0.55 : 0.28
      const a = age * w
      x = spot.water[0] + Math.cos(a) * radius
      z = spot.water[1] + Math.sin(a) * radius
      faceYaw = Math.atan2(Math.sin(a) * radius * w, -Math.cos(a) * radius * w)
      swimming = 1
      moving = 1
      if (age > s.swim) {
        s.phase = 'out'
        s.start = t
      }
    }

    // 몸 방향은 부드럽게 돌린다.
    const turn = faceYaw - s.yaw
    s.yaw +=
      Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-4 * delta))
    const ground = riverbedHeight(x, z, elevation(x, z))
    const surface = WATER_Y - (otter ? 0.02 : 0.05)
    const lift = Math.max(ground, surface)
    const y =
      lift +
      (swimming > 0 && ground < surface ? Math.sin(t * 2 + index) * 0.01 : 0)
    body.position.set(x, y, z)
    body.rotation.y = s.yaw
    // 쉬는 동안 수달은 몸을 세우고(rest), 움직일 때는 엎드린다.
    const target = otter && s.phase === 'rest' ? 1.05 : 0
    s.blend += (target - s.blend) * (1 - Math.exp(-3 * delta))
    if (tilt.current) {
      tilt.current.rotation.x = s.blend
      // 걷거나 헤엄칠 때 몸을 좌우로 살짝 흔든다.
      tilt.current.rotation.z = moving
        ? Math.sin(t * (otter ? 9 : 4) + index) * 0.06
        : 0
    }
    if (head.current) {
      head.current.rotation.y =
        s.phase === 'rest' ? Math.sin(t * 0.8 + index * 2) * 0.7 : 0
      // 거북이는 쉴 때 목을 내밀었다 움츠린다.
      const reach = otter ? 0 : 0.5 + 0.5 * Math.sin(t * 0.3 + index)
      head.current.position.z = (otter ? -0.48 : -0.26) - reach * 0.04
    }
  })

  const headAt: [number, number, number] = otter
    ? [0, 0.15, -0.48]
    : [0, 0.1, -0.26]
  return (
    <group ref={root} scale={scale} userData={{ keepOpaque: true }}>
      <group ref={tilt}>
        <mesh geometry={model.body}>
          <meshStandardMaterial vertexColors roughness={0.85} />
        </mesh>
        <group ref={head} position={headAt}>
          <mesh geometry={model.head}>
            <meshStandardMaterial vertexColors roughness={0.8} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

export function RiverWildlife() {
  const spots = useMemo(findSpots, [])
  return (
    <group name="river-wildlife">
      {spots.map((spot, index) => (
        <Critter key={index} spot={spot} index={index} />
      ))}
    </group>
  )
}
