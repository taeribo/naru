import {
  APRON,
  CASTLE_ENTRY_Z,
  CASTLE_GROUND_AREAS,
  GATE,
  INNER_2F,
  OUTER_STAIRS,
} from './castleLayout'
import { insideKaresansui } from './karesansuiLayout'
import { insideTamago } from './OnsenTamago'
import { insideBath, onsenOpen } from './onsenEntry'
import { islandSolid } from './islandSolid'
import { onsenSolid } from './onsenSolid'
import { insideBellTower, insideFortuneFloor } from './hallLayout'
import { insideBench } from './benchLayout'
import { insideLaneShop } from './laneLayout'
import { insideMarketPole } from './marketLanternLayout'
import { insideSeating } from './seatingLayout'
import { insideNorthShrine } from './shrineLayout'
import { insideSledShelter } from './sledLayout'
import { insidePagoda } from './pagodaLayout'
import { insideBambooWall, insidePond } from './plazaGardenLayout'
import { detourAroundCherry } from './route'
import { BRIDGE, inBellZone, onSouthShore } from './waterGardenLayout'
import {
  CASTLE_FLOORS,
  CHERRY_POSITION,
  MAP_BOUNDS,
  WORLD_BOUNDS,
  inRect,
  isWalkable,
} from './terrain'

/**
 * 걸을 수 있는 곳 지도와 길찾기.
 * public/map/walkable.png(흰 칸 = 막힘, 0.125m 칸)는 개발용 map-capture.html?walkable 로
 * 장면을 찍어 만든다. 장면 배치가 바뀌면 다시 찍어 넣는다.
 */
type Point = { x: number; z: number }

const SOURCE_CELL = 0.125
const CELL = 0.25
// 격자는 확장된 맵 전체(광장 + 참배길 + 온천 구역)를 덮는다. 사진 지도는 광장 부분만 있다.
const COLUMNS = (MAP_BOUNDS.maxX - MAP_BOUNDS.minX) / CELL
const ROWS = (MAP_BOUNDS.maxZ - MAP_BOUNDS.minZ) / CELL
const PLAZA_COLUMN = (WORLD_BOUNDS.minX - MAP_BOUNDS.minX) / CELL
const PLAZA_ROW = (WORLD_BOUNDS.minZ - MAP_BOUNDS.minZ) / CELL
const PLAZA_COLUMNS = (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX) / CELL
const PLAZA_ROWS = (WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ) / CELL
/** 몸 둘레 여유: 막힌 칸에서 이만큼(칸 수, 0.5m) 떨어져 걷는다. 몸이 사물에 반쯤 묻히지 않게 한다. */
const BODY_CELLS = 2
/**
 * 벚나무 화단 둘레 돌 테두리 바깥 반경(Landmarks의 FlowerBed 돌 5.25 × 장면 배율 1.46).
 * 서버는 6.5까지만 막지만, 화면에서 돌 위로 올라서지 않게 길찾기는 여기까지 막는다.
 */
const CHERRY_BED_RADIUS = 7.7
/** 정해진 자리(의자, 우물 앞)가 막힌 칸이어도 마지막에 이 거리까지는 곧장 걸어 들어간다. */
const FINAL_STEP = 1.8
/**
 * 다리 위 걸을 수 있는 폭의 절반(m). 상판은 ±1.7이지만 난간 기둥이 가장자리에 있어, 몸 폭과 여유를 뺀
 * 가운데 길만 열어 둔다(전폭을 열면 길이 난간 곁으로 붙었다가 이동이 거절된다).
 */
const BRIDGE_LANE = 1.1

let blocked: Uint8Array | null = null
/**
 * 장면 물체(걸상·등롱 기둥 등)에 실제로 부딪히는지 보는 검사. 걷기 지도 칸만 보고 길을 곧게 펴면
 * 멀리 가는 첫 구간이 물체를 가로질러 이동이 통째로 거절되므로, 길을 펼 때 함께 확인한다.
 */
let hitsScene: ((from: Point, to: Point) => boolean) | null = null
export function setSceneCollision(check: (from: Point, to: Point) => boolean) {
  hitsScene = check
}
/**
 * 탕 안과 탕 돌계단을 막은 격자. 탕은 테두리 돌로 둘러싸여 안에서 곧장 나갈 수 없으므로,
 * 탕이 목적지도 출발점도 아닌 길은 탕을 가로지르지 않게 이 격자로 짠다.
 */
let blockedDry: Uint8Array | null = null
/** 성 2층 격자. 2층에 있는 사람의 길찾기에만 쓴다(처음 쓸 때 만든다). */
let blockedUpper: Uint8Array | null = null

function cellOf({ x, z }: Point) {
  return {
    column: Math.floor((x - MAP_BOUNDS.minX) / CELL),
    row: Math.floor((z - MAP_BOUNDS.minZ) / CELL),
  }
}

function centerOf(index: number): Point {
  const column = index % COLUMNS
  const row = Math.floor(index / COLUMNS)
  return {
    x: MAP_BOUNDS.minX + (column + 0.5) * CELL,
    z: MAP_BOUNDS.minZ + (row + 0.5) * CELL,
  }
}

function isBlocked(column: number, row: number) {
  if (column < 0 || row < 0 || column >= COLUMNS || row >= ROWS) return true
  return blocked ? blocked[row * COLUMNS + column] === 1 : false
}

/** 개발용: 걷기 지도에서 이 점이 막혀 있는지(몸 둘레 포함). */
export function isPointBlocked(x: number, z: number) {
  return blockedAt({ x, z })
}

function blockedAt(point: Point) {
  const { column, row } = cellOf(point)
  return isBlocked(column, row)
}

/** 몸 둘레만큼 막힌 칸을 넓힌다. */
function growBody(solid: Uint8Array) {
  const grown = new Uint8Array(solid)
  const reach = Math.ceil(BODY_CELLS)
  for (let row = 0; row < ROWS; row += 1) {
    for (let column = 0; column < COLUMNS; column += 1) {
      if (!solid[row * COLUMNS + column]) continue
      for (let dy = -reach; dy <= reach; dy += 1) {
        for (let dx = -reach; dx <= reach; dx += 1) {
          if (dx * dx + dy * dy > BODY_CELLS * BODY_CELLS) continue
          const r = row + dy
          const c = column + dx
          if (r >= 0 && c >= 0 && r < ROWS && c < COLUMNS)
            grown[r * COLUMNS + c] = 1
        }
      }
    }
  }
  return grown
}

/**
 * 성 2층에서 걸을 수 있는 칸(서버의 upperAreas). 위쪽 착지 지점을 제외한 계단은 막아 둔다:
 * 2층 안에서 가려는데 계단을 지름길로 쓰면 1층으로 내려가 버린다.
 */
function upperGrid() {
  if (blockedUpper) return blockedUpper
  const solid = new Uint8Array(COLUMNS * ROWS)
  for (let index = 0; index < solid.length; index += 1) {
    const { x, z } = centerOf(index)
    if (
      !isWalkable(x, z, 1) ||
      (CASTLE_FLOORS &&
        inRect(x, z, CASTLE_FLOORS.stair) &&
        !inRect(x, z, CASTLE_FLOORS.upperLanding))
    )
      solid[index] = 1
  }
  blockedUpper = growBody(solid)
  return blockedUpper
}

function withGrid<T>(grid: Uint8Array | null, run: () => T): T {
  const saved = blocked
  blocked = grid
  try {
    return run()
  } finally {
    blocked = saved
  }
}

/** 걸을 수 있는 곳 지도를 불러와 길찾기용 칸으로 바꾼다. 한 번만 불린다. */
export function loadWalkableMap() {
  if (blocked) return
  const image = new Image()
  image.src = `${import.meta.env.BASE_URL}map/walkable.png`
  image.onload = () => {
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) return
    context.drawImage(image, 0, 0)
    const pixels = context.getImageData(0, 0, image.width, image.height).data
    const ratio = CELL / SOURCE_CELL
    const solid = new Uint8Array(COLUMNS * ROWS)
    for (let row = 0; row < ROWS; row += 1) {
      for (let column = 0; column < COLUMNS; column += 1) {
        const center = centerOf(row * COLUMNS + column)
        const plazaColumn = column - PLAZA_COLUMN
        const plazaRow = row - PLAZA_ROW
        let hit = false
        if (
          plazaColumn >= 0 &&
          plazaRow >= 0 &&
          plazaColumn < PLAZA_COLUMNS &&
          plazaRow < PLAZA_ROWS
        ) {
          for (let dy = 0; dy < ratio && !hit; dy += 1) {
            for (let dx = 0; dx < ratio && !hit; dx += 1) {
              const offset =
                ((plazaRow * ratio + dy) * image.width +
                  plazaColumn * ratio +
                  dx) *
                4
              hit = pixels[offset] > 127
            }
          }
        } else {
          // 사진 지도 밖(참배길·온천 구역): 서버가 허용하는 구역만 걸을 수 있다.
          hit = !isWalkable(center.x, center.z)
        }
        const cherry = Math.hypot(
          center.x - CHERRY_POSITION[0],
          center.z - CHERRY_POSITION[2],
        )
        const inCastleApproach =
          inRect(center.x, center.z, OUTER_STAIRS.rect) ||
          inRect(center.x, center.z, APRON)
        // 마른 정원도 막는다(찍은 지도에 없는 장면 요소).
        if (
          !isWalkable(center.x, center.z) ||
          (!inCastleApproach && (hit || cherry < CHERRY_BED_RADIUS)) ||
          insidePond(center.x, center.z) ||
          insideBambooWall(center.x, center.z) ||
          insideLaneShop(center.x, center.z) ||
          insideSeating(center.x, center.z) ||
          insideMarketPole(center.x, center.z) ||
          insideNorthShrine(center.x, center.z) ||
          insideSledShelter(center.x, center.z) ||
          insideBench(center.x, center.z) ||
          insidePagoda(center.x, center.z) ||
          insideKaresansui(center.x, center.z) ||
          insideTamago(center.x, center.z) ||
          insideBellTower(center.x, center.z) ||
          onsenSolid(center.x, center.z) ||
          islandSolid(center.x, center.z)
        )
          solid[row * COLUMNS + column] = 1
      }
    }
    const grown = growBody(solid)
    // 노천탕 돌계단과 탕 안은 찍은 지도에서 테두리·바위에 막혀 있으므로 길을 열어 둔다.
    for (let index = 0; index < grown.length; index += 1) {
      const { x, z } = centerOf(index)
      if (onsenOpen(x, z)) grown[index] = 0
      // 커진 운세 수여소의 마루(0.5m 넘게 돋운 바닥)는 찍은 지도에서 막혀 있어 다시 연다.
      if (insideFortuneFloor(x, z)) grown[index] = 0
      // 남쪽 호안은 돌에서 이미 여유를 띄운 경계다. 막힌 원본 칸은 유지한다.
      if (onSouthShore(x, z) && solid[index] === 0) grown[index] = 0
      // 종각 다리: 난간 칸과 몸 둘레가 겹쳐 3.4m 다리가 2m 통로로 좁아졌다. 난간 안쪽 가운데 길(BRIDGE_LANE)을 연다.
      if (
        Math.abs(x - BRIDGE.x) <= BRIDGE_LANE &&
        z <= BRIDGE.z0 &&
        z >= BRIDGE.z1
      )
        grown[index] = 0
      // 종루 섬·돌다리는 보이는 물체(기둥·석등·난간)와 상관없이 전부 연다.
      if (inBellZone(x, z) && isWalkable(x, z)) grown[index] = 0
    }
    blocked = grown
    blockedDry = new Uint8Array(grown)
    for (let index = 0; index < blockedDry.length; index += 1) {
      const { x, z } = centerOf(index)
      if (onsenOpen(x, z)) blockedDry[index] = 1
    }
  }
}

/** 탕 물속이나 탕 돌계단(조금 여유 포함)인지. */
function inBathZone(point: Point) {
  return onsenOpen(point.x, point.z) || insideBath(point.x, point.z, 1.2)
}

function rectCenter([x0, x1, z0, z1]: readonly [
  number,
  number,
  number,
  number,
]): Point {
  return { x: (x0 + x1) / 2, z: (z0 + z1) / 2 }
}

function castleGround(point: Point) {
  return CASTLE_GROUND_AREAS.some((area) => inRect(point.x, point.z, area))
}

function crossesCastleSide(from: Point, to: Point) {
  if (castleGround(from) === castleGround(to)) return false
  const [left, right] = OUTER_STAIRS.rect
  return (
    Math.min(from.z, to.z) < CASTLE_ENTRY_Z - 0.45 ||
    from.x < left ||
    from.x > right ||
    to.x < left ||
    to.x > right
  )
}

/** 두 점 사이를 막힌 칸 없이 곧장 걸을 수 있는지. */
export function canWalkStraight(from: Point & { floor?: number }, to: Point) {
  const length = Math.hypot(to.x - from.x, to.z - from.z)
  const steps = Math.max(1, Math.ceil(length / (CELL * 0.4)))
  if (from.floor === 1 && CASTLE_FLOORS) {
    const { stair, upperLanding } = CASTLE_FLOORS
    const onFlight = (point: Point) =>
      inRect(point.x, point.z, stair) && !inRect(point.x, point.z, upperLanding)
    let previous = from
    for (let step = 1; step <= steps; step += 1) {
      const t = step / steps
      const point = {
        x: from.x + (to.x - from.x) * t,
        z: from.z + (to.z - from.z) * t,
      }
      if (!isWalkable(point.x, point.z, 1)) return false
      if (onFlight(previous) !== onFlight(point)) {
        const landingSide = onFlight(point) ? previous : point
        if (!inRect(landingSide.x, landingSide.z, upperLanding)) return false
      }
      previous = point
    }
    return true
  }
  if (!blocked && from.floor === undefined) return !detourAroundCherry(from, to)
  let leaving = blockedAt(from)
  let previous = from
  for (let step = 1; step <= steps; step += 1) {
    const t = step / steps
    const point = {
      x: from.x + (to.x - from.x) * t,
      z: from.z + (to.z - from.z) * t,
    }
    if (
      from.floor === 0 &&
      (!isWalkable(point.x, point.z) || crossesCastleSide(previous, point))
    )
      return false
    const inside = blockedAt(point)
    if (!inside) leaving = false
    else if (!leaving) return false
    previous = point
  }
  return true
}

/** 가장 가까운 걸을 수 있는 칸(넓이 우선 탐색). */
function nearestOpen(point: Point) {
  const { column, row } = cellOf(point)
  const start =
    Math.max(0, Math.min(ROWS - 1, row)) * COLUMNS +
    Math.max(0, Math.min(COLUMNS - 1, column))
  if (!blocked || !blocked[start]) return start
  const seen = new Uint8Array(COLUMNS * ROWS)
  const queue = [start]
  seen[start] = 1
  for (let head = 0; head < queue.length; head += 1) {
    const index = queue[head]
    if (!blocked[index]) return index
    const c = index % COLUMNS
    const r = Math.floor(index / COLUMNS)
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nc = c + dx
      const nr = r + dy
      if (nc < 0 || nr < 0 || nc >= COLUMNS || nr >= ROWS) continue
      const next = nr * COLUMNS + nc
      if (seen[next]) continue
      seen[next] = 1
      queue.push(next)
    }
  }
  return start
}

const NEIGHBORS = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
] as const

/** A* 길찾기. 목적지에 닿을 수 없으면 목적지에 가장 가까이 닿는 칸까지 간다. */
function searchCells(start: number, goal: number) {
  const size = COLUMNS * ROWS
  const cost = new Float32Array(size).fill(Infinity)
  const parent = new Int32Array(size).fill(-1)
  const closed = new Uint8Array(size)
  const goalColumn = goal % COLUMNS
  const goalRow = Math.floor(goal / COLUMNS)
  const guess = (index: number) => {
    const dx = Math.abs((index % COLUMNS) - goalColumn)
    const dy = Math.abs(Math.floor(index / COLUMNS) - goalRow)
    return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy)
  }
  // 작은 이진 힙: [우선순위, 칸] 쌍.
  const heap: number[] = []
  const push = (priority: number, index: number) => {
    heap.push(priority, index)
    let i = heap.length / 2 - 1
    while (i > 0) {
      const up = (i - 1) >> 1
      if (heap[up * 2] <= heap[i * 2]) break
      ;[heap[up * 2], heap[i * 2]] = [heap[i * 2], heap[up * 2]]
      ;[heap[up * 2 + 1], heap[i * 2 + 1]] = [heap[i * 2 + 1], heap[up * 2 + 1]]
      i = up
    }
  }
  const pop = () => {
    const index = heap[1]
    const lastPriority = heap[heap.length - 2]
    const lastIndex = heap[heap.length - 1]
    heap.length -= 2
    if (heap.length) {
      heap[0] = lastPriority
      heap[1] = lastIndex
      let i = 0
      const count = heap.length / 2
      for (;;) {
        const left = i * 2 + 1
        const right = left + 1
        let smallest = i
        if (left < count && heap[left * 2] < heap[smallest * 2]) smallest = left
        if (right < count && heap[right * 2] < heap[smallest * 2])
          smallest = right
        if (smallest === i) break
        ;[heap[smallest * 2], heap[i * 2]] = [heap[i * 2], heap[smallest * 2]]
        ;[heap[smallest * 2 + 1], heap[i * 2 + 1]] = [
          heap[i * 2 + 1],
          heap[smallest * 2 + 1],
        ]
        i = smallest
      }
    }
    return index
  }

  cost[start] = 0
  push(guess(start), start)
  let best = start
  let bestGuess = guess(start)
  while (heap.length) {
    const index = pop()
    if (closed[index]) continue
    closed[index] = 1
    const remaining = guess(index)
    if (remaining < bestGuess) {
      best = index
      bestGuess = remaining
    }
    if (index === goal) break
    const column = index % COLUMNS
    const row = Math.floor(index / COLUMNS)
    for (const [dx, dy, step] of NEIGHBORS) {
      const nc = column + dx
      const nr = row + dy
      if (isBlocked(nc, nr)) continue
      // 대각선으로 갈 때 모서리를 깎지 않는다.
      if (
        dx &&
        dy &&
        (isBlocked(column + dx, row) || isBlocked(column, row + dy))
      )
        continue
      const next = nr * COLUMNS + nc
      const total = cost[index] + step
      if (total >= cost[next]) continue
      cost[next] = total
      parent[next] = index
      push(total + guess(next), next)
    }
  }
  const cells: number[] = []
  for (let index = best; index !== -1; index = parent[index]) cells.push(index)
  return cells.reverse()
}

export function planBalconyRoute(from: Point & { floor?: number }, to: Point) {
  const castle = CASTLE_FLOORS
  if (!castle || from.floor === 1) return planRoute(from, to)
  const stairTop = rectCenter(castle.upperLanding)
  return [
    ...planRoute({ ...from, floor: 0 }, stairTop),
    ...planRoute({ ...stairTop, floor: 1 }, to),
  ]
}

/**
 * from에서 to까지 건물·노점·나무를 피해 가는 경유지 목록(출발점 제외).
 * exact이면 to가 막힌 칸이어도 마지막에 짧게 곧장 걸어 들어간다(의자, 우물 앞처럼 정해진 자리).
 */
export function planRoute(
  from: Point & { floor?: number },
  to: Point,
  exact = false,
): Point[] {
  const castle = CASTLE_FLOORS
  if (castle && (from.floor ?? 0) > 0) {
    const here = { x: from.x, z: from.z }
    const toStair = inRect(to.x, to.z, castle.stair)
    const onUpper = castle.upperAreas.some((area) => inRect(to.x, to.z, area))
    if ((onUpper || toStair) && canWalkStraight(from, to)) return [to]
    const upper = upperGrid()
    const top = rectCenter(castle.upperLanding)
    const bottom = rectCenter(castle.lowerLanding)
    if (onUpper && !toStair) {
      if (inRect(here.x, here.z, castle.stair)) {
        const landing = { x: here.x, z: (INNER_2F.z0 + castle.stair[2]) / 2 }
        return [
          landing,
          ...withGrid(upper, () => planRoute(landing, to, exact)),
        ]
      }
      return withGrid(upper, () => planRoute(here, to, exact))
    }
    if (
      inRect(here.x, here.z, castle.stair) &&
      !inRect(here.x, here.z, castle.upperLanding)
    ) {
      const stairTarget = { x: here.x, z: toStair ? to.z : bottom.z }
      return toStair
        ? [stairTarget]
        : [stairTarget, ...planRoute({ ...stairTarget, floor: 0 }, to, exact)]
    }
    const toTop = canWalkStraight(from, top)
      ? []
      : withGrid(upper, () => planRoute(here, top, false))
    if (toStair) return [...toTop, top, { x: top.x, z: to.z }]
    return [
      ...toTop,
      top,
      bottom,
      ...planRoute({ ...bottom, floor: 0 }, to, exact),
    ]
  }
  if (from.floor === 0 && castleGround(from) !== castleGround(to)) {
    const outside = { x: GATE.x, z: CASTLE_ENTRY_Z + 0.65 }
    const inside = { x: GATE.x, z: CASTLE_ENTRY_Z - 0.75 }
    if (castleGround(to)) {
      return [
        ...planRoute({ x: from.x, z: from.z }, outside),
        outside,
        inside,
        ...planRoute({ ...inside, floor: 0 }, to, exact),
      ]
    }
    return [
      ...planRoute({ x: from.x, z: from.z }, inside),
      inside,
      outside,
      ...planRoute(outside, to, exact),
    ]
  }
  if (castle && from.floor === 0 && inRect(to.x, to.z, castle.stair)) {
    const bottom = rectCenter(castle.lowerLanding)
    const stairTarget = { x: bottom.x, z: to.z }
    if (inRect(from.x, from.z, castle.stair)) return [stairTarget]
    // Leave the approach at the foot of the staircase before turning uphill.
    const approach = { x: bottom.x, z: castle.stair[3] + 0.45 }
    return [
      ...planRoute({ x: from.x, z: from.z }, approach),
      bottom,
      stairTarget,
    ]
  }
  if (
    blockedDry &&
    blocked !== blockedDry &&
    !inBathZone(from) &&
    !inBathZone(to)
  )
    return withGrid(blockedDry, () => planRoute(from, to, exact))
  const target = {
    x: Math.max(MAP_BOUNDS.minX, Math.min(MAP_BOUNDS.maxX, to.x)),
    z: Math.max(MAP_BOUNDS.minZ, Math.min(MAP_BOUNDS.maxZ, to.z)),
  }
  if (!blocked) {
    const via = detourAroundCherry(from, target)
    return via ? [via, target] : [target]
  }
  const cells = searchCells(nearestOpen(from), nearestOpen(target))
  const points = cells.map(centerOf)
  // 곧장 갈 수 있는 경유지는 건너뛰어 길을 매끄럽게 만든다.
  const smooth: Point[] = []
  let anchor = from
  let index = 0
  while (index < points.length) {
    let far = index
    for (let next = index + 1; next < points.length; next += 1) {
      if (!canWalkStraight(anchor, points[next])) break
      far = next
    }
    // 고른 구간이 장면 물체를 가로지르면 반씩 줄여 다시 본다(검사가 무거워 칸마다 하지 않는다).
    while (far > index && hitsScene?.(anchor, points[far])) {
      far = index + Math.floor((far - index) / 2)
    }
    smooth.push(points[far])
    anchor = points[far]
    index = far + 1
  }
  const end = smooth[smooth.length - 1] ?? from
  if (!blockedAt(target) && canWalkStraight(end, target)) {
    if (Math.hypot(end.x - target.x, end.z - target.z) > 0.05)
      smooth.push(target)
  } else if (
    exact &&
    Math.hypot(end.x - target.x, end.z - target.z) <= FINAL_STEP
  ) {
    smooth.push(target)
  }
  return smooth
}
