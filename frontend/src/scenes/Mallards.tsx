import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { DoubleSide } from 'three'
import type { Group } from 'three'
import { SPHERE, CONE, bake } from './bakedParts'
import type { Part } from './bakedParts'
import { WATER_Y as RIVER_WATER_Y } from './waterGardenLayout'
import { distanceToOutline, waterDepth } from './riverLayout'
import { IS_PHONE } from './device'

/**
 * 청둥오리: 성 북쪽 계곡에 가끔 날아와 앉아 떠다니다가 다시 날아간다.
 * 서버와 무관한 장식이며 누를 수 없다. 오리마다 머무는 시간과 날아드는 방향이 달라 한꺼번에 오가지 않는다.
 */
const DUCK_SCALE = 1.5
const RIVER_DUCKS = IS_PHONE ? 4 : 8
/** 날아와 앉는 데 걸리는 시간(초)과 날아가는 데 걸리는 시간. */
const LAND_SECONDS = 11
const TAKEOFF_SECONDS = 9

interface Habitat {
  home: [number, number]
  /** 떠다니는 타원 반지름 */
  rx: number
  rz: number
  /** 수면 높이 */
  y: number
}

const unit = (index: number, salt: number) => {
  const value = Math.sin(index * 71.3 + salt * 157.7) * 43758.5453
  return value - Math.floor(value)
}

/** 계곡의 깊은 물 위에 머무는 여덟 마리의 자리를 정한다. 연못에는 잉어를 잡아먹을까 봐 오지 않는다. */
function habitats(): Habitat[] {
  const river: Habitat[] = []
  const candidates: [number, number][] = []
  for (let x = -16; x <= 120; x += 3) {
    for (let z = -104; z <= -36; z += 3) {
      if (waterDepth(x, z) > 0.7 && distanceToOutline(x, z) > 3.2)
        candidates.push([x, z])
    }
  }
  for (let index = 0; index < RIVER_DUCKS && candidates.length; index += 1) {
    const pick = Math.floor(
      ((index + unit(index, 4) * 0.8) / RIVER_DUCKS) * candidates.length,
    )
    river.push({
      home: candidates[Math.min(pick, candidates.length - 1)],
      rx: 1.4 + unit(index, 5),
      rz: 0.9,
      y: RIVER_WATER_Y,
    })
  }
  return river
}

/* ------------------------------ 모양 ------------------------------ */

type Sex = 'drake' | 'hen'

const BODY: Record<Sex, string> = { drake: '#8f8a7e', hen: '#8a6e4e' }
const CHEST: Record<Sex, string> = { drake: '#6e402c', hen: '#7b5d3f' }
const HEAD: Record<Sex, string> = { drake: '#1f6e4c', hen: '#8c7152' }
const BILL: Record<Sex, string> = { drake: '#e0c23a', hen: '#c98a34' }

function bodyParts(sex: Sex): Part[] {
  return [
    {
      geometry: SPHERE,
      color: BODY[sex],
      position: [0, 0.1, 0.04],
      scale: [0.13, 0.1, 0.27],
    },
    {
      geometry: SPHERE,
      color: CHEST[sex],
      position: [0, 0.12, -0.14],
      scale: [0.115, 0.1, 0.13],
    },
    {
      geometry: SPHERE,
      color: '#d9d4c6',
      position: [0, 0.06, 0.04],
      scale: [0.11, 0.05, 0.22],
    },
    {
      geometry: CONE,
      color: '#25242a',
      position: [0, 0.15, 0.31],
      scale: [0.045, 0.12, 0.04],
      rotation: [-1.9, 0, 0],
    },
  ]
}

function headParts(sex: Sex): Part[] {
  // 목 밑동이 원점: 머리를 숙여 먹이를 찾는 동작은 이 점을 축으로 한다.
  const head = HEAD[sex]
  const parts: Part[] = [
    {
      geometry: SPHERE,
      color: head,
      position: [0, 0.07, -0.03],
      scale: [0.045, 0.085, 0.05],
    },
    {
      geometry: SPHERE,
      color: head,
      position: [0, 0.14, -0.08],
      scale: [0.063, 0.058, 0.078],
    },
    {
      geometry: SPHERE,
      color: BILL[sex],
      position: [0, 0.128, -0.17],
      scale: [0.03, 0.014, 0.06],
    },
    {
      geometry: SPHERE,
      color: '#16161a',
      position: [0.045, 0.155, -0.1],
      scale: [0.011, 0.011, 0.011],
    },
    {
      geometry: SPHERE,
      color: '#16161a',
      position: [-0.045, 0.155, -0.1],
      scale: [0.011, 0.011, 0.011],
    },
  ]
  if (sex === 'drake') {
    parts.push({
      geometry: SPHERE,
      color: '#f4f1e8',
      position: [0, 0.035, -0.035],
      scale: [0.05, 0.012, 0.055],
    })
  }
  return parts
}

function wingParts(sex: Sex): Part[] {
  return [
    {
      geometry: SPHERE,
      color: BODY[sex],
      position: [0.22, 0, 0],
      scale: [0.23, 0.012, 0.1],
    },
    {
      geometry: SPHERE,
      color: '#2c4f9b',
      position: [0.18, 0.004, 0.035],
      scale: [0.07, 0.012, 0.04],
    },
    {
      geometry: SPHERE,
      color: '#f4f1e8',
      position: [0.2, 0.002, 0.075],
      scale: [0.09, 0.012, 0.018],
    },
  ]
}

const shapes = new Map<
  Sex,
  {
    body: ReturnType<typeof bake>
    head: ReturnType<typeof bake>
    wing: ReturnType<typeof bake>
  }
>()
function shapeOf(sex: Sex) {
  let shape = shapes.get(sex)
  if (!shape) {
    shape = {
      body: bake(bodyParts(sex)),
      head: bake(headParts(sex)),
      wing: bake(wingParts(sex)),
    }
    shapes.set(sex, shape)
  }
  return shape
}

/* ------------------------------ 움직임 ------------------------------ */

type Phase = 'float' | 'land' | 'away' | 'take'

function Duck({ habitat, index }: { habitat: Habitat; index: number }) {
  const root = useRef<Group>(null)
  const head = useRef<Group>(null)
  const wingRight = useRef<Group>(null)
  const wingLeft = useRef<Group>(null)
  const sex: Sex = index % 4 === 3 ? 'hen' : 'drake'
  const shape = useMemo(() => shapeOf(sex), [sex])
  const state = useRef({
    phase: (unit(index, 6) < 0.6 || index % 3 === 0
      ? 'float'
      : 'away') as Phase,
    start: -unit(index, 7) * 20,
    cycle: 0,
    stay: 45 + unit(index, 8) * 60,
    away: 8 + unit(index, 9) * 40,
    // 떠다니기·날아가기의 기준 자리
    originX: 0,
    originZ: 0,
    originY: 0,
    yaw: 0,
  })
  const wx = 0.08 + unit(index, 10) * 0.06
  const wz = 0.1 + unit(index, 11) * 0.06
  const px = unit(index, 12) * 6.28
  const pz = unit(index, 13) * 6.28

  const ellipse = (t: number): [number, number, number, number] => {
    const x = Math.cos(t * wx + px) * habitat.rx
    const z = Math.sin(t * wz + pz) * habitat.rz
    const vx = -Math.sin(t * wx + px) * habitat.rx * wx
    const vz = Math.cos(t * wz + pz) * habitat.rz * wz
    return [x, z, vx, vz]
  }

  useFrame(({ clock }) => {
    const duck = root.current
    if (!duck) return
    const s = state.current
    const t = clock.elapsedTime
    const age = t - s.start
    let fly = 0
    let flap = 0
    let x = 0
    let y = habitat.y
    let z = 0
    let yaw = s.yaw
    let pitch = 0
    let visible = true

    if (s.phase === 'float') {
      const [ex, ez, vx, vz] = ellipse(t)
      x = habitat.home[0] + ex
      z = habitat.home[1] + ez
      y = habitat.y + 0.03 + Math.sin(t * 1.6 + index) * 0.012
      yaw = Math.atan2(-vx, -vz)
      s.yaw = yaw
      if (age > s.stay) {
        s.phase = 'take'
        s.start = t
        s.originX = x
        s.originZ = z
        s.originY = y
      }
    } else if (s.phase === 'take') {
      const u = Math.min(age / TAKEOFF_SECONDS, 1)
      const bearing = unit(index + s.cycle * 7, 14) * Math.PI * 2
      const dx = Math.cos(bearing)
      const dz = Math.sin(bearing)
      const run = 85 * u * u
      x = s.originX + dx * run
      z = s.originZ + dz * run
      const lift = Math.max(0, (u - 0.12) / 0.88)
      y = s.originY + 22 * lift ** 1.4
      yaw = Math.atan2(-dx, -dz)
      fly = Math.min(1, u * 8)
      flap = 1
      pitch = 0.3 * lift
      if (u >= 1) {
        s.phase = 'away'
        s.start = t
        s.away = 15 + unit(index + s.cycle, 15) * 60
      }
    } else if (s.phase === 'away') {
      visible = false
      if (age > s.away) {
        s.phase = 'land'
        s.start = t
        s.cycle += 1
        s.stay = 30 + unit(index + s.cycle, 16) * 70
      }
    } else {
      // 먼 하늘에서 휘어 내려와 물 위에 미끄러지듯 앉는다.
      const u = Math.min(age / LAND_SECONDS, 1)
      const e = 1 - (1 - u) ** 2
      const bearing = unit(index + s.cycle * 5, 17) * Math.PI * 2
      const far = 55 + unit(index + s.cycle, 18) * 25
      // 도착점은 앉은 뒤 떠다니는 타원이 바로 이어지는 자리다.
      const [lx, lz] = ellipse(s.start + LAND_SECONDS)
      const tx = habitat.home[0] + lx
      const tz = habitat.home[1] + lz
      const sx = tx + Math.cos(bearing) * far
      const sz = tz + Math.sin(bearing) * far
      const sy = 16 + unit(index + s.cycle, 19) * 7
      // 곡선 조절점은 도착점 위쪽 옆으로 비켜 있어 비스듬히 휘어 들어온다.
      const cx = (sx + tx) / 2 + Math.sin(bearing) * 14
      const cz = (sz + tz) / 2 - Math.cos(bearing) * 14
      const cy = sy * 0.45
      const ey = habitat.y + 0.03
      const a = (1 - e) ** 2
      const b = 2 * (1 - e) * e
      const c = e * e
      x = a * sx + b * cx + c * tx
      z = a * sz + b * cz + c * tz
      y = a * sy + b * cy + c * ey
      const dX = 2 * (1 - e) * (cx - sx) + 2 * e * (tx - cx)
      const dZ = 2 * (1 - e) * (cz - sz) + 2 * e * (tz - cz)
      yaw = Math.atan2(-dX, -dZ)
      fly = u < 0.9 ? 1 : 1 - (u - 0.9) / 0.1
      flap = u < 0.8 ? 1 : 0.35
      pitch = -0.25 * (1 - u)
      if (u >= 1) {
        s.phase = 'float'
        s.start = t
        // 앉은 자리에서 곧바로 떠다니는 타원이 이어지도록 기준을 맞춘다.
        s.yaw = yaw
      }
    }

    duck.visible = visible
    duck.position.set(x, y, z)
    duck.rotation.set(pitch, yaw, 0, 'YXZ')
    const beat = Math.sin(t * 17 + index) * 0.85 * flap
    if (wingRight.current && wingLeft.current) {
      wingRight.current.rotation.set(0, -1.5 * (1 - fly), fly * beat)
      wingLeft.current.rotation.set(0, 1.5 * (1 - fly), -fly * beat)
    }
    // 떠 있는 동안 가끔 머리를 숙여 물속을 뒤진다.
    if (head.current) {
      const dip = Math.max(0, Math.sin(t * 0.45 + index * 3.1)) ** 10
      head.current.rotation.x = dip * 1.05 * (1 - fly)
    }
  })

  return (
    <group ref={root} scale={DUCK_SCALE} userData={{ keepOpaque: true }}>
      <mesh geometry={shape.body}>
        <meshStandardMaterial vertexColors roughness={0.7} />
      </mesh>
      <group ref={head} position={[0, 0.17, -0.17]}>
        <mesh geometry={shape.head}>
          <meshStandardMaterial
            vertexColors
            roughness={0.55}
            side={DoubleSide}
          />
        </mesh>
      </group>
      <group ref={wingRight} position={[0.1, 0.16, -0.04]}>
        <mesh geometry={shape.wing}>
          <meshStandardMaterial
            vertexColors
            roughness={0.8}
            side={DoubleSide}
          />
        </mesh>
      </group>
      <group ref={wingLeft} position={[-0.1, 0.16, -0.04]} scale={[-1, 1, 1]}>
        <mesh geometry={shape.wing}>
          <meshStandardMaterial
            vertexColors
            roughness={0.8}
            side={DoubleSide}
          />
        </mesh>
      </group>
    </group>
  )
}

export function Mallards() {
  const homes = useMemo(habitats, [])
  return (
    <group name="mallards">
      {homes.map((habitat, index) => (
        <Duck key={index} habitat={habitat} index={index} />
      ))}
    </group>
  )
}
