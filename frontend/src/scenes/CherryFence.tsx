import { useMemo } from 'react'
import { BoxGeometry, Euler, Matrix4, Quaternion, Vector3 } from 'three'
import type { BufferGeometry } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/**
 * 벚나무 둘레의 붉은 목조 난간. 서버가 막는 반경(WorldRooms.insideCherryBed, 6.5)
 * 안쪽에 두르고, 걸음은 난간 바로 바깥에서 멈춘다. 뿌리와 꽃에 묻히지 않도록
 * 돌 화단 테두리(반경 약 7.3) 안쪽 가까이에 세운다.
 * 변 중점의 거리는 RADIUS·cos(π/SIDES) ≈ 6.3이라 걸음이 멈추는 선 안쪽에 들어 있다.
 */
const SIDES = 16
const RADIUS = 6.4
const SPANS = 3
/** FlowerBed 흙 윗면(원기둥 높이 0.44를 1.9/1.3배로 키운 값)보다 살짝 낮게 심는다. */
const BASE_Y = 0.6
const TOP_RAIL_Y = 0.88
const LOW_RAIL_Y = 0.52

function createRandom(seed: number) {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

function placed(
  geometry: BoxGeometry,
  x: number,
  y: number,
  z: number,
  yaw: number,
) {
  return geometry.applyMatrix4(
    new Matrix4().compose(
      new Vector3(x, y, z),
      new Quaternion().setFromEuler(new Euler(0, yaw, 0)),
      new Vector3(1, 1, 1),
    ),
  )
}

function buildFence() {
  const random = createRandom(41)
  const body: BufferGeometry[] = []
  const caps: BufferGeometry[] = []
  const snow: BufferGeometry[] = []
  const corner = (index: number): [number, number] => {
    const angle = (index / SIDES) * Math.PI * 2
    return [Math.cos(angle) * RADIUS, Math.sin(angle) * RADIUS]
  }

  for (let side = 0; side < SIDES; side += 1) {
    const [ax, az] = corner(side)
    const [bx, bz] = corner(side + 1)
    const dx = bx - ax
    const dz = bz - az
    const length = Math.hypot(dx, dz)
    // 길이 방향이 x축인 상자를 (dx, dz) 방향으로 돌린다.
    const yaw = -Math.atan2(dz, dx)
    const midX = (ax + bx) / 2
    const midZ = (az + bz) / 2

    body.push(
      placed(
        new BoxGeometry(length, 0.1, 0.08),
        midX,
        BASE_Y + TOP_RAIL_Y,
        midZ,
        yaw,
      ),
      placed(
        new BoxGeometry(length, 0.09, 0.07),
        midX,
        BASE_Y + LOW_RAIL_Y,
        midZ,
        yaw,
      ),
    )
    // 윗난간 위에 불규칙하게 얹힌 눈.
    if (random() < 0.7) {
      const run = length * (0.45 + random() * 0.45)
      const shift = (random() - 0.5) * (length - run)
      snow.push(
        placed(
          new BoxGeometry(run, 0.05, 0.13),
          midX + (dx / length) * shift,
          BASE_Y + TOP_RAIL_Y + 0.075,
          midZ + (dz / length) * shift,
          yaw,
        ),
      )
    }

    for (let span = 0; span < SPANS; span += 1) {
      const x = ax + (dx * span) / SPANS
      const z = az + (dz * span) / SPANS
      const isCorner = span === 0
      const width = isCorner ? 0.2 : 0.13
      const height = isCorner ? 1.2 : 1.0
      body.push(
        placed(
          new BoxGeometry(width, height, width),
          x,
          BASE_Y + height / 2,
          z,
          yaw,
        ),
      )
      if (isCorner) {
        // 모서리 기둥 머리와 그 위의 눈.
        caps.push(
          placed(
            new BoxGeometry(0.28, 0.08, 0.28),
            x,
            BASE_Y + height + 0.04,
            z,
            yaw,
          ),
        )
        snow.push(
          placed(
            new BoxGeometry(0.26, 0.06, 0.26),
            x,
            BASE_Y + height + 0.11,
            z,
            yaw,
          ),
        )
      }
    }
  }

  const merge = (parts: BufferGeometry[]) => mergeGeometries(parts, false)
  return { body: merge(body), caps: merge(caps), snow: merge(snow) }
}

export function CherryFence() {
  const fence = useMemo(buildFence, [])
  return (
    <group>
      <mesh geometry={fence.body} castShadow receiveShadow>
        <meshStandardMaterial
          color="#c9301f"
          emissive="#4a0f08"
          roughness={0.6}
        />
      </mesh>
      <mesh geometry={fence.caps} castShadow>
        <meshStandardMaterial color="#2c1a16" roughness={0.6} />
      </mesh>
      <mesh geometry={fence.snow} receiveShadow>
        <meshStandardMaterial color="#f3f6fa" roughness={0.95} />
      </mesh>
    </group>
  )
}
