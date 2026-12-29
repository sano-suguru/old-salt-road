export type Rect = { x: number; y: number; w: number; d: number }

// 部屋ごとに升と探索用の配列を作る。外周を壁にして、隣の升へ進むたびの境界判定を省く。
export function gridOf(room: Rect, unit: number, margin = 0) {
  const x = room.x - room.w / 2,
    y = room.y - room.d / 2,
    w = Math.floor(room.w / unit),
    d = Math.floor(room.d / unit),
    stride = w + 2,
    edge = new Uint32Array(stride * (d + 2)).fill(1)
  for (let j = 0; j < d; j++)
    for (let i = 0; i < w; i++) {
      if (
        margin &&
        (Math.abs(x + (i + 0.5) * unit - room.x) >= room.w / 2 - margin ||
          Math.abs(y + (j + 0.5) * unit - room.y) >= room.d / 2 - margin)
      )
        continue
      edge[(j + 1) * stride + i + 1] = 0
    }
  const mark = new Uint32Array(edge.length),
    queue = new Uint32Array(w * d)
  return { x, y, w, d, unit, stride, edge, mark, queue }
}
export type Grid = ReturnType<typeof gridOf>

// 矩形に掛かる升を壁にする。番号を指定した時は、その番号の空きに届くかを調べる。
function cover(g: Grid, r: Rect, gap: number, area?: number) {
  const rx = r.w / 2 + gap,
    ry = r.d / 2 + gap,
    i1 = Math.min(g.w - 1, Math.ceil((r.x + rx - g.x) / g.unit)),
    j0 = Math.max(0, Math.floor((r.y - ry - g.y) / g.unit) - 1),
    j1 = Math.min(g.d - 1, Math.ceil((r.y + ry - g.y) / g.unit))
  for (let i = Math.max(0, Math.floor((r.x - rx - g.x) / g.unit) - 1); i <= i1; i++) {
    if (Math.abs(r.x - (g.x + (i + 0.5) * g.unit)) > rx) continue
    for (let j = j0; j <= j1; j++) {
      if (Math.abs(r.y - (g.y + (j + 0.5) * g.unit)) > ry) continue
      const k = (j + 1) * g.stride + i + 1
      if (area === undefined) g.mark[k] = 1
      else if (g.mark[k] === area) return true
    }
  }
  return false
}
function blocked(g: Grid, rects: readonly Rect[], body: number) {
  g.mark.set(g.edge)
  for (const r of rects) cover(g, r, body / 2)
  return g.mark
}
// 0 は空き、1 は壁。つながった空きに同じ番号を付け、升の数を返す。
function flood(g: Grid, start: number) {
  const { mark, queue, stride } = g
  let end = 0
  const add = (k: number) => {
    if (mark[k] !== 0) return
    mark[k] = start
    queue[end++] = k
  }
  add(start)
  for (let i = 0; i < end; i++) {
    const k = queue[i]!
    add(k + 1)
    add(k - 1)
    add(k + stride)
    add(k - stride)
  }
  return end
}

// 家具を一つ置いた後、最初の空きからほかの空きへ行けるか。
export function connected(g: Grid, shut: readonly Rect[]) {
  const mark = blocked(g, shut, 0.6)
  const start = mark.indexOf(0)
  let total = 0
  for (const m of mark) if (!m) total++
  if (start < 0 || total * g.unit * g.unit < 0.35) return false
  const reached = flood(g, start)
  // 角に残る小さな隙間は数えない。
  return total - reached < 8
}

// いちばん広い空きから届くか。次の配置を試すまで、同じ番号で戸口や家具を調べる。
export function fromMain(g: Grid, shut: readonly Rect[]) {
  const mark = blocked(g, shut, 0.58)
  let main = 0,
    most = 0
  for (let k = 0; k < mark.length; k++) {
    if (mark[k]) continue
    const count = flood(g, k)
    if (count > most) {
      most = count
      main = k
    }
  }
  return (b: Rect, gap: number) => cover(g, b, gap, main)
}
