/**
 * 장면에서 찍어 둔 막힌 칸 격자. 걷기 지도(walkable.png)가 광장만 덮어서, 온천 마당이나 섬의 장식은
 * 길찾기가 몰라 경로를 짜 놓고 이동이 거절되곤 했다. 이동 판정(movementHitsScene)이 이웃 칸에서 이 칸으로의
 * 0.25m 이동을 막는 칸을 찍어 둔 값이며, 장식 배치가 바뀌면 다시 찍는다(칸 중심 기준).
 */
export interface BakedSolid {
  x0: number
  z0: number
  columns: number
  rows: number
  /** 행:칸 범위 목록. 예) "3:26;10:26-27,50" */
  runs: string
}

const CELL = 0.25

export function bakedSolid({ x0, z0, columns, rows, runs }: BakedSolid) {
  let cells: Uint8Array | null = null
  const decode = () => {
    const decoded = new Uint8Array(columns * rows)
    for (const line of runs.split(';')) {
      const [row, spans] = line.split(':')
      for (const span of spans.split(',')) {
        const [from, to = from] = span.split('-').map(Number)
        for (let column = from; column <= to; column += 1)
          decoded[Number(row) * columns + column] = 1
      }
    }
    return decoded
  }
  return (x: number, z: number) => {
    const column = Math.floor((x - x0) / CELL)
    const row = Math.floor((z - z0) / CELL)
    if (column < 0 || row < 0 || column >= columns || row >= rows) return false
    cells ??= decode()
    return cells[row * columns + column] === 1
  }
}
