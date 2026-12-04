import { propSnow, roofSnow, snowProgramKey } from './snow'
import { useSurface } from './surfaces'
import { useMemo } from 'react'
import {
  CylinderGeometry,
  DoubleSide,
  Euler,
  LatheGeometry,
  Matrix4,
  Quaternion,
  Vector2,
  Vector3,
} from 'three'
import { bellParts } from './BellRing'
import { BELL_TOWER, bellCord } from './hallLayout'
import { placeInstances } from './waterGardenKit'
import type { Placement } from './waterGardenKit'
import { roofGeometry } from './shapes'
import { getEmaTexture, getSignTexture } from './textures'

const WOOD = '#6b3d1c'
const RED = '#c2382a'
const GOLD = '#e8b84a'

function createRandom(seed: number) {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

/** 오미쿠지 상자: 팔각 나무통 윗구멍에 막대가 꽂혀 있다. */
export function OmikujiBox() {
  const sign = useMemo(getSignTexture, [])
  return (
    <group>
      <mesh position-y={0.45}>
        <boxGeometry args={[1.5, 0.12, 1.1]} />
        <meshStandardMaterial color="#4a2d3b" roughness={0.8} />
      </mesh>
      {[-0.6, 0.6].flatMap((x) =>
        [-0.4, 0.4].map((z) => (
          <mesh key={`${x}${z}`} position={[x, 0.22, z]}>
            <boxGeometry args={[0.1, 0.44, 0.1]} />
            <meshStandardMaterial color="#4a2d3b" />
          </mesh>
        )),
      )}
      <mesh position-y={1.0}>
        <cylinderGeometry args={[0.34, 0.4, 0.9, 8]} />
        <meshStandardMaterial color="#9a5a30" roughness={0.7} />
      </mesh>
      <mesh position-y={1.47}>
        <cylinderGeometry args={[0.38, 0.34, 0.06, 8]} />
        <meshStandardMaterial
          color={GOLD}
          emissive={GOLD}
          emissiveIntensity={0.3}
        />
      </mesh>
      <mesh position-y={1.505} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.1, 16]} />
        <meshBasicMaterial color="#1a1010" />
      </mesh>
      {Array.from({ length: 6 }, (_, index) => {
        const angle = (index / 6) * Math.PI * 2
        return (
          <mesh
            key={index}
            position={[Math.cos(angle) * 0.04, 1.75, Math.sin(angle) * 0.04]}
            rotation={[Math.sin(angle) * 0.12, 0, -Math.cos(angle) * 0.12]}
          >
            <cylinderGeometry args={[0.012, 0.012, 0.5, 4]} />
            <meshStandardMaterial color="#f1d08e" />
          </mesh>
        )
      })}
      <mesh position-y={0.82} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.41, 0.022, 6, 24]} />
        <meshStandardMaterial color={RED} />
      </mesh>
      <mesh position={[0, 1.0, 0.395]}>
        <planeGeometry args={[0.5, 0.2]} />
        <meshBasicMaterial map={sign} toneMapped={false} />
      </mesh>
    </group>
  )
}

/** 오미쿠지 묶는 곳: 줄에 점괘 종이를 접어 묶어 둔다. */
export function OmikujiRack() {
  return (
    <group>
      {[-1.25, 1.25].map((x) => (
        <mesh key={x} position={[x, 1.1, 0]}>
          <boxGeometry args={[0.13, 2.2, 0.13]} />
          <meshStandardMaterial color={WOOD} />
        </mesh>
      ))}
      <mesh position-y={2.2}>
        <boxGeometry args={[2.9, 0.12, 0.2]} />
        <meshStandardMaterial
          color={WOOD}
          onBeforeCompile={propSnow}
          customProgramCacheKey={snowProgramKey}
        />
      </mesh>
      {[1.8, 1.45, 1.1].map((y) => (
        <mesh key={y} position-y={y} rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[0.016, 0.016, 2.5, 4]} />
          <meshStandardMaterial color="#d9c28a" />
        </mesh>
      ))}
      <instancedMesh
        args={[undefined, undefined, 54]}
        frustumCulled={false}
        ref={(mesh) => {
          if (!mesh) return
          const random = createRandom(3)
          const matrix = new Matrix4()
          const quaternion = new Quaternion()
          const position = new Vector3()
          const scale = new Vector3(1, 1, 1)
          let index = 0
          for (const y of [1.8, 1.45, 1.1]) {
            for (let paper = 0; paper < 18; paper += 1) {
              position.set(-1.15 + paper * 0.135, y - 0.17, 0.02)
              quaternion.setFromEuler(new Euler(0, 0, (random() - 0.5) * 0.2))
              mesh.setMatrixAt(
                index,
                matrix.compose(position, quaternion, scale),
              )
              index += 1
            }
          }
          mesh.instanceMatrix.needsUpdate = true
        }}
      >
        <boxGeometry args={[0.07, 0.32, 0.012]} />
        <meshStandardMaterial
          color="#ffffff"
          emissive="#ffffff"
          emissiveIntensity={0.35}
        />
      </instancedMesh>
    </group>
  )
}

/** 소원패(에마): 나무 걸이에 소원을 적은 나무패가 줄줄이 걸려 있다. 에마당 안에서는 작은 지붕을 뺀다. */
export function EmaRack({ roof: withRoof = true }: { roof?: boolean }) {
  const timber = useSurface('wood')
  const ema = useMemo(getEmaTexture, [])
  const roofSurface = useSurface('roof')
  const roof = useMemo(() => roofGeometry(2.7, 1.1, 0.7, 0.3), [])
  return (
    <group position-z={-0.6}>
      {[-2.1, 2.1].map((x) => (
        <mesh key={x} position={[x, 1.25, 0]}>
          <boxGeometry args={[0.16, 2.5, 0.16]} />
          <meshStandardMaterial {...timber} color={RED} />
        </mesh>
      ))}
      {withRoof && (
        <mesh geometry={roof} position-y={2.45}>
          <meshStandardMaterial
            onBeforeCompile={roofSnow}
            customProgramCacheKey={snowProgramKey}
            {...roofSurface}
            color="#9599a1"
            roughness={0.8}
            side={DoubleSide}
          />
        </mesh>
      )}
      {[2.05, 1.6, 1.15].map((y) => (
        <mesh key={y} position-y={y}>
          <boxGeometry args={[4.3, 0.07, 0.07]} />
          <meshStandardMaterial {...timber} color={WOOD} />
        </mesh>
      ))}
      <instancedMesh
        args={[undefined, undefined, 30]}
        frustumCulled={false}
        ref={(mesh) => {
          if (!mesh) return
          const random = createRandom(11)
          const matrix = new Matrix4()
          const quaternion = new Quaternion()
          const position = new Vector3()
          const scale = new Vector3(1, 1, 1)
          let index = 0
          for (const y of [2.05, 1.6, 1.15]) {
            for (let plaque = 0; plaque < 10; plaque += 1) {
              position.set(-1.9 + plaque * 0.42, y - 0.3, 0.05)
              quaternion.setFromEuler(new Euler(0, (random() - 0.5) * 0.5, 0))
              mesh.setMatrixAt(
                index,
                matrix.compose(position, quaternion, scale),
              )
              index += 1
            }
          }
          mesh.instanceMatrix.needsUpdate = true
        }}
      >
        <planeGeometry args={[0.4, 0.4]} />
        <meshStandardMaterial map={ema} alphaTest={0.5} side={DoubleSide} />
      </instancedMesh>
    </group>
  )
}

/** 범종 몸통 단면(높이 1 기준: [반지름, 높이]). 좁은 어깨에서 허리로 불룩해졌다가 아래로 살짝 벌어진다. */
const BELL_PROFILE: [number, number][] = [
  [0.1, 1.0],
  [0.2, 0.985],
  [0.29, 0.93],
  [0.36, 0.82],
  [0.395, 0.6],
  [0.4, 0.38],
  [0.415, 0.16],
  [0.445, 0.05],
  [0.465, 0.0],
  [0.43, -0.02],
]

/** 높이 y(0~1)에서 범종 몸통 반지름. */
function bellRadius(y: number) {
  for (let index = 0; index < BELL_PROFILE.length - 1; index += 1) {
    const [r0, y0] = BELL_PROFILE[index]
    const [r1, y1] = BELL_PROFILE[index + 1]
    if (y <= y0 && y >= y1) return r1 + ((r0 - r1) * (y - y1)) / (y0 - y1)
  }
  return 0.465
}

/** 몸통 위 장식 알갱이: 젖꼭지(乳) 무늬와 금빛 연꽃·당초 장식. */
function bellStuds() {
  const nipples: Placement[] = []
  const ornaments: Placement[] = []
  const at = (
    phi: number,
    y: number,
    lift: number,
  ): [number, number, number] => {
    const r = bellRadius(y) + lift
    return [r * Math.sin(phi), y, r * Math.cos(phi)]
  }
  // 위쪽 네 칸(乳の間): 세로 띠 사이마다 5열 4줄의 젖꼭지
  for (let panel = 0; panel < 4; panel += 1) {
    const center = Math.PI / 4 + (panel * Math.PI) / 2
    for (const turn of [-30, -15, 0, 15, 30]) {
      for (const y of [0.8, 0.745, 0.69, 0.635]) {
        nipples.push({
          position: at(center + (turn * Math.PI) / 180, y, 0.004),
          scale: [0.02, 0.02, 0.02],
          yaw: 0,
        })
      }
    }
  }
  // 아래 연꽃잎 띠(蓮弁)와 당초 알갱이 띠, 어깨 위 꽃잎
  for (let index = 0; index < 20; index += 1) {
    const phi = (index / 20) * Math.PI * 2
    ornaments.push({
      position: at(phi, 0.075, 0.004),
      scale: [0.016, 0.034, 0.016],
      yaw: 0,
    })
  }
  for (let index = 0; index < 40; index += 1) {
    const phi = ((index + 0.5) / 40) * Math.PI * 2
    ornaments.push({
      position: at(phi, 0.125, 0.002),
      scale: [0.01, 0.01, 0.01],
      yaw: 0,
    })
    ornaments.push({
      position: at(phi, 0.915, 0.002),
      scale: [0.012, 0.012, 0.012],
      yaw: 0,
    })
  }
  for (let index = 0; index < 12; index += 1) {
    const phi = (index / 12) * Math.PI * 2
    ornaments.push({
      position: at(phi, 0.945, 0.004),
      scale: [0.03, 0.014, 0.03],
      yaw: 0,
    })
  }
  return { nipples, ornaments }
}

/** 몸통을 두르는 가로 띠: [높이, 굵기]. */
const BELL_BANDS: [number, number][] = [
  [0.865, 0.012],
  [0.575, 0.014],
  [0.34, 0.012],
  [0.1, 0.012],
  [0.03, 0.016],
]

/** 종 울리기: 종루(ExperienceHalls의 BellTower) 보에 매달린 거대한 범종과 당목, 당목 끝에 묶인 당줄. */
export function BellHall() {
  const timber = useSurface('wood')
  const bell = useMemo(
    () =>
      new LatheGeometry(
        BELL_PROFILE.map(([x, y]) => new Vector2(x, y)),
        48,
      ),
    [],
  )
  // 네 방향 세로 띠(縦帯): 몸통 단면을 따라 얇게 덧댄다.
  const ribs = useMemo(
    () =>
      [0, 1, 2, 3].map(
        (index) =>
          new LatheGeometry(
            BELL_PROFILE.map(([x, y]) => new Vector2(x + 0.006, y)),
            4,
            (index * Math.PI) / 2 - 0.05,
            0.1,
          ),
      ),
    [],
  )
  const studs = useMemo(bellStuds, [])
  const {
    pivotY,
    bellHeight,
    bellHook,
    strikeY,
    logDrop,
    strikerX,
    strikerLength,
    strikerRadius,
  } = BELL_TOWER
  // 윗끝이 y 0, 아래로 길이 1인 원통: scale.y로 길이를 바꾼다.
  const cordGeometry = useMemo(
    () => new CylinderGeometry(0.08, 0.08, 1, 6).translate(0, -0.5, 0),
    [],
  )
  const cord = bellCord(0, 0)
  const cordLength = cord.ay - cord.ky
  const ropeSlant = Math.atan2(strikerLength * 0.29, logDrop)
  const ropeLength = Math.hypot(logDrop, strikerLength * 0.29)
  const bronze = {
    color: '#454a3f',
    metalness: 0.62,
    roughness: 0.5,
  }
  const gold = { color: '#9c8650', metalness: 0.78, roughness: 0.42 }
  return (
    <group>
      {/* 범종은 윗고리를 축으로 흔들릴 수 있게 보 아래 매듭에 매단다. */}
      <group
        position-y={pivotY}
        ref={(node) => {
          bellParts.bell = node
        }}
      >
        <mesh position-y={-bellHook / 2 + 0.05}>
          <cylinderGeometry args={[0.22, 0.22, bellHook + 0.1, 10]} />
          <meshStandardMaterial
            color="#2c2a24"
            metalness={0.6}
            roughness={0.6}
          />
        </mesh>
        <group position-y={-bellHook - bellHeight} scale={bellHeight}>
          <mesh geometry={bell}>
            <meshStandardMaterial
              ref={(node) => {
                bellParts.bellMaterial = node
              }}
              {...bronze}
              emissive="#ffb55a"
              emissiveIntensity={0}
              side={DoubleSide}
            />
          </mesh>
          {ribs.map((geometry, index) => (
            <mesh key={index} geometry={geometry}>
              <meshStandardMaterial
                {...bronze}
                color="#5a5b49"
                side={DoubleSide}
              />
            </mesh>
          ))}
          {/* 용뉴(윗고리): 용머리를 본뜬 고리와 받침 */}
          <mesh position-y={1.06} rotation-y={Math.PI / 2}>
            <torusGeometry args={[0.075, 0.03, 8, 20]} />
            <meshStandardMaterial {...bronze} color="#3a3a30" />
          </mesh>
          <mesh position-y={1.005}>
            <cylinderGeometry args={[0.07, 0.11, 0.045, 14]} />
            <meshStandardMaterial {...gold} />
          </mesh>
          {/* 가로 띠 */}
          {BELL_BANDS.map(([y, thickness]) => (
            <mesh key={y} position-y={y} rotation-x={Math.PI / 2}>
              <torusGeometry args={[bellRadius(y) + 0.003, thickness, 6, 56]} />
              <meshStandardMaterial {...gold} />
            </mesh>
          ))}
          {/* 젖꼭지 무늬와 금빛 장식 */}
          <instancedMesh
            args={[undefined, undefined, studs.nipples.length]}
            ref={(mesh) => placeInstances(mesh, studs.nipples)}
          >
            <sphereGeometry args={[1, 8, 6]} />
            <meshStandardMaterial {...bronze} color="#5d5e4a" />
          </instancedMesh>
          <instancedMesh
            args={[undefined, undefined, studs.ornaments.length]}
            ref={(mesh) => placeInstances(mesh, studs.ornaments)}
          >
            <sphereGeometry args={[1, 8, 6]} />
            <meshStandardMaterial {...gold} />
          </instancedMesh>
          {/* 당좌: 당목이 닿는 연꽃 무늬, 오른쪽과 왼쪽 마주 보는 두 곳 */}
          {[1, -1].map((side) => (
            <group
              key={side}
              position={[side * (bellRadius(strikeY) + 0.003), strikeY, 0]}
              rotation-z={(-side * Math.PI) / 2}
            >
              <mesh>
                <cylinderGeometry args={[0.082, 0.082, 0.02, 24]} />
                <meshStandardMaterial {...gold} />
              </mesh>
              <mesh position-y={0.012}>
                <cylinderGeometry args={[0.05, 0.05, 0.014, 20]} />
                <meshStandardMaterial {...bronze} color="#6b5d3a" />
              </mesh>
              <mesh position-y={0.02}>
                <sphereGeometry args={[0.018, 10, 8]} />
                <meshStandardMaterial {...gold} />
              </mesh>
              {Array.from({ length: 8 }, (_, petal) => {
                const angle = (petal / 8) * Math.PI * 2
                return (
                  <mesh
                    key={petal}
                    position={[
                      Math.cos(angle) * 0.062,
                      0.014,
                      Math.sin(angle) * 0.062,
                    ]}
                    scale={[1, 0.5, 1]}
                  >
                    <sphereGeometry args={[0.016, 8, 6]} />
                    <meshStandardMaterial {...gold} />
                  </mesh>
                )
              })}
            </group>
          ))}
        </group>
      </group>
      {/* 당목(종 치는 통나무): 종 오른쪽에서 x축으로 걸려 옆으로 흔들린다.
          바깥 그룹을 y축으로 돌려, 안쪽 그룹의 앞(+z)이 월드 +x를 향하게 한다. */}
      <group position={[strikerX, 0, 0]} rotation-y={Math.PI / 2}>
        <group
          position-y={pivotY}
          ref={(node) => {
            bellParts.striker = node
          }}
        >
          {/* 두 갈래로 벌어진 매단 밧줄 */}
          {[-1, 1].map((side) => (
            <mesh
              key={side}
              position={[0, -logDrop / 2, side * strikerLength * 0.145]}
              rotation-x={-side * ropeSlant}
            >
              <cylinderGeometry args={[0.06, 0.06, ropeLength, 6]} />
              <meshStandardMaterial color="#b9a070" roughness={1} />
            </mesh>
          ))}
          <mesh position-y={-logDrop} rotation-x={Math.PI / 2}>
            <cylinderGeometry
              args={[strikerRadius, strikerRadius * 0.94, strikerLength, 18]}
            />
            <meshStandardMaterial {...timber} color="#5a3a26" roughness={1} />
          </mesh>
          {/* 끝마구리: 종쪽은 흰색, 바깥쪽은 분홍 */}
          <mesh
            position={[0, -logDrop, strikerLength / 2 + 0.01]}
            rotation-x={Math.PI / 2}
          >
            <cylinderGeometry
              args={[strikerRadius * 0.95, strikerRadius * 0.95, 0.03, 18]}
            />
            <meshStandardMaterial color="#c98d86" roughness={0.9} />
          </mesh>
          <mesh
            position={[0, -logDrop, -strikerLength / 2 - 0.01]}
            rotation-x={Math.PI / 2}
          >
            <cylinderGeometry
              args={[strikerRadius * 0.9, strikerRadius * 0.9, 0.03, 18]}
            />
            <meshStandardMaterial color="#e6dcc4" roughness={0.9} />
          </mesh>
          {/* 종쪽 끝을 감은 굵은 밧줄 */}
          {Array.from({ length: 6 }, (_, index) => (
            <mesh
              key={index}
              position={[0, -logDrop, -strikerLength / 2 + 0.55 + index * 0.2]}
            >
              <torusGeometry args={[strikerRadius * 1.02, 0.07, 6, 20]} />
              <meshStandardMaterial color="#b9a070" roughness={1} />
            </mesh>
          ))}
          {/* 당줄을 묶은 매듭 */}
          <mesh
            position={[
              0,
              -logDrop - strikerRadius * 0.7,
              strikerLength / 2 - 0.15,
            ]}
          >
            <sphereGeometry args={[0.14, 8, 6]} />
            <meshStandardMaterial color="#c9483a" roughness={1} />
          </mesh>
        </group>
      </group>
      {/* 당줄: 당목 뒤끝에서 방문자 손까지. 당목이 젖혀지면 윗끝이 따라가고, 당기면 길어진다. */}
      <group
        userData={{ movementIgnore: true }}
        position={[cord.ax, cord.ay, 0]}
        scale-y={cordLength}
        ref={(node) => {
          bellParts.cord = node
        }}
      >
        <mesh geometry={cordGeometry}>
          <meshStandardMaterial color="#c9483a" roughness={1} />
        </mesh>
      </group>
      <group
        userData={{ movementIgnore: true }}
        position={[cord.kx, cord.ky, 0]}
        ref={(node) => {
          bellParts.knob = node
        }}
      >
        <mesh position-y={-0.12}>
          <sphereGeometry args={[0.18, 10, 8]} />
          <meshStandardMaterial color="#c9483a" roughness={1} />
        </mesh>
        <mesh position-y={-0.46} scale={[1, 2.4, 1]}>
          <sphereGeometry args={[0.13, 8, 6]} />
          <meshStandardMaterial color="#f2e2c0" roughness={1} />
        </mesh>
      </group>
    </group>
  )
}

/** 휴식 공간: 다다미 마루와 벤치, 붉은 와가사(우산). */
export function RestHall() {
  const timber = useSurface('wood')
  return (
    <group>
      <mesh position-y={0.2}>
        <boxGeometry args={[4.4, 0.3, 3.4]} />
        <meshStandardMaterial {...timber} color="#ac8053" roughness={1} />
      </mesh>
      <mesh position-y={0.37}>
        <boxGeometry args={[3.6, 0.06, 2.6]} />
        <meshStandardMaterial color="#c9b27a" roughness={1} />
      </mesh>
      <mesh position={[0, 0.38, 0]}>
        <boxGeometry args={[1.2, 0.07, 2.6]} />
        <meshStandardMaterial color="#8a2a28" roughness={1} />
      </mesh>
      <group position={[0, 0, -1.2]}>
        <mesh position-y={0.85}>
          <boxGeometry args={[3.2, 0.12, 0.6]} />
          <meshStandardMaterial {...timber} color="#96704f" roughness={1} />
        </mesh>
        {[-1.4, 1.4].map((x) => (
          <mesh key={x} position={[x, 0.6, 0]}>
            <boxGeometry args={[0.12, 0.5, 0.5]} />
            <meshStandardMaterial color="#6b3d1c" />
          </mesh>
        ))}
      </group>
      <mesh position={[-1.5, 1.8, 0.3]}>
        <cylinderGeometry args={[0.05, 0.05, 3.2, 8]} />
        <meshStandardMaterial color="#3a2a1a" />
      </mesh>
      <mesh position={[-1.5, 3.2, 0.3]}>
        <coneGeometry args={[1.8, 0.6, 28]} />
        <meshStandardMaterial
          onBeforeCompile={roofSnow}
          customProgramCacheKey={snowProgramKey}
          color="#c8302a"
          roughness={0.7}
          side={DoubleSide}
        />
      </mesh>
      <mesh position={[-1.5, 3.21, 0.3]}>
        <coneGeometry args={[1.2, 0.4, 28]} />
        <meshStandardMaterial
          onBeforeCompile={roofSnow}
          customProgramCacheKey={snowProgramKey}
          color="#f4efe6"
          roughness={0.8}
          side={DoubleSide}
        />
      </mesh>
      {[0.3, 0.9].map((x) => (
        <mesh key={x} position={[x, 0.97, -1.2]}>
          <cylinderGeometry args={[0.1, 0.07, 0.12, 12]} />
          <meshStandardMaterial color="#f4efe6" />
        </mesh>
      ))}
    </group>
  )
}
