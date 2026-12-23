import type { Land, Pos, Prop } from '../game/model'
import { water } from './terrain'
export { inside } from './district'

// 幅1.4 mの荷車を押すには左右に各0.2 mの余裕が必要。
export const cartRadius = 0.9

// 地上と地下の4 m格子。広い部材も接する全セルに入れる。
type Cells = Map<number, Prop[]>
type Grid = {
  size: number
  cells: Cells
  moved: boolean
  view?: Pos & { radius: number; props: Prop[] }
}
const grid = new WeakMap<Prop[], Grid>()
const key = (x: number, y: number, f: number) => x + 1024 * y + 1048576 * f
function register(cells: Cells, p: Prop) {
  for (let x = Math.floor((p.x - p.w / 2) / 4); x <= (p.x + p.w / 2) / 4; x++)
    for (let y = Math.floor((p.y - p.h / 2) / 4); y <= (p.y + p.h / 2) / 4; y++) {
      const k = key(x, y, p.floor),
        bucket = cells.get(k)
      if (bucket) bucket.push(p)
      else cells.set(k, [p])
    }
}
function index(g: Land): Grid {
  const previous = grid.get(g.props)
  if (previous && previous.size === g.props.length) return previous
  const cells: Cells = new Map()
  for (const p of g.props) register(cells, p)
  const current = { size: g.props.length, cells, moved: false }
  grid.set(g.props, current)
  return current
}
// 荷車を動かした後、矢や袋の追加で格子が変わっても、屋根同士の配置は変わらない。
// 追加処理を経ない配列への直接追加も propRevision で検出する。
const layouts = new WeakMap<Prop[], { revision: number; added: Prop[] }>()
export function roofLayout(g: Land) {
  const revision = propRevision(g)
  const current = layouts.get(g.props)
  if (current?.revision === revision) return current
  const layout = { revision, added: [] as Prop[] }
  layouts.set(g.props, layout)
  return layout
}
function structural(p: Prop) {
  return (
    p.kind === 'roof' || p.kind === 'post' || p.kind === 'wall' || (p.kind === 'stone' && !!p.house)
  )
}

export function invalidate(g: Land) {
  grid.delete(g.props)
  layouts.delete(g.props)
}
export function addProp(g: Land, p: Prop) {
  const current = grid.get(g.props)
  const layout = layouts.get(g.props)
  if (layout && layout.revision === propRevision(g)) {
    layout.revision++
    if (structural(p)) layout.added.push(p)
  }
  if (p.kind === 'bag') drops.set(g.props, (drops.get(g.props) ?? 0) + 1)
  g.props.push(p)
  // 落ちた矢や建材の追加で毎回全域を作り直さない。移動済みなら次の検索で
  // 従来どおり登録順を戻し、同距離の遮蔽物の優先順位を保持する。
  if (current && !current.moved && current.size + 1 === g.props.length) {
    delete current.view
    register(current.cells, p)
    current.size++
  }
}
// 猟師宅では西窓脇の鎖のうち、靴を置いた側へ操作の輪を出す。
// 保存済みの調査範囲はそのまま、短押しで選ぶ優先順も足元に合わせる。
export function focusPoint(b: Prop) {
  return b.id === 'hunt-chain-trace' ? { ...b, x: b.x - 0.35, y: b.y - 0.83, w: 0.57, h: 0.64 } : b
}

export function gap(a: Pos, b: Prop) {
  return a.floor === b.floor
    ? Math.hypot(
        Math.max(0, Math.abs(a.x - b.x) - b.w / 2),
        Math.max(0, Math.abs(a.y - b.y) - b.h / 2),
      )
    : Infinity
}
// 軸に沿った辺なら一軸の比較だけで済む。角までの距離が半径とほぼ同じときは
// 二乗の丸めで接触が反転しないよう、gap と同じ計算に戻す。
function reaches(dx: number, dy: number, r: number, includeEdge: boolean) {
  if (dx <= 0 || dy <= 0) return includeEdge ? r >= 0 : r > 0
  const d2 = dx * dx + dy * dy,
    limit = r * r
  if (Math.abs(d2 - limit) > limit * 8 * Number.EPSILON) return d2 < limit
  const distance = Math.hypot(dx, dy)
  return includeEdge ? distance <= r : distance < r
}

export function nearby(g: Land, p: Pos, r: number) {
  const { cells } = index(g),
    out: Prop[] = []
  const minX = Math.floor((p.x - r) / 4),
    minY = Math.floor((p.y - r) / 4)
  const maxX = Math.floor((p.x + r) / 4),
    maxY = Math.floor((p.y + r) / 4)
  for (let x = minX; x <= maxX; x++)
    for (let y = minY; y <= maxY; y++) {
      const bucket = cells.get(key(x, y, p.floor))
      if (!bucket) continue
      for (const b of bucket) {
        // 部材と検索範囲が重なる最初のセルだけを採り、格子順と登録順を保つ。
        if ((x !== minX && b.x - b.w / 2 < x * 4) || (y !== minY && b.y - b.h / 2 < y * 4)) continue
        const dx = Math.abs(p.x - b.x) - b.w / 2
        if (dx > r) continue
        const dy = Math.abs(p.y - b.y) - b.h / 2
        if (dy <= r && b.floor === p.floor && reaches(dx, dy, r, true)) out.push(b)
      }
    }
  return out
}
// 誰が戸を閉めても、押して退ける半径を残す。
export function cartInWay(g: Land, b: Prop) {
  return nearby(g, b, Math.hypot(b.w, b.h) / 2 + cartRadius).some(
    (t) => t.kind === 'cart' && gap(t, b) < cartRadius,
  )
}
// 同じ視点からの描画だけ、格子順の候補を再利用する。戸の状態などは参照先で読む。
export function visibleProps(g: Land, p: Pos, radius: number) {
  const cell = index(g),
    cached = cell.view
  if (
    cached &&
    cached.x === p.x &&
    cached.y === p.y &&
    cached.floor === p.floor &&
    cached.radius === radius
  )
    return cached.props
  const props = nearby(g, p, radius)
  cell.view = { x: p.x, y: p.y, floor: p.floor, radius, props }
  return props
}
// 点検廊の石縁は足を止める高さ。上を通る視線、声、矢は遮らない。
export function isChannel(b: Prop) {
  return b.kind === 'stone' && b.name === '点検水路' && b.floor === -1
}
// 腰までの高さの残骸と柵。歩く者だけを止め、視線と矢と声は上を通る。
const lowStones = new Set([
  '番号の寝台',
  '解剖台',
  '証文の台',
  '切られた縄の山',
  '崩れた壁',
  '朽ちた柵',
  '飼葉桶',
  '丸太の山',
  '瓦礫',
  '低い石垣',
  '祭壇',
  '処刑台',
])
export const waistHigh = (b: Prop) => b.kind === 'stone' && lowStones.has(b.name)
// 目の高さまである家具と残骸。手や声は脇から届くが、向こう側の姿は隠れる。
const tallMarks = new Set(['冷えた炉', '炉の煙突'])
export const screens = (b: Prop) =>
  b.kind === 'shelf' || b.kind === 'loom' || (b.kind === 'mark' && tallMarks.has(b.name))
// sight は手や声の届く線、look は姿の見える線。
type Mode = 'sight' | 'look' | 'shot' | 'walk'
// 指定された開口の高さはcm単位。普通の石壁や低い窓に同じ扱いを広げない。
export function lowPass(b: Prop) {
  return b.kind === 'stone' && b.name === '支柱の隙間' && (b.stage ?? 0) >= 45
}
export function solid(b: Prop, mode: Mode, crawl = false) {
  if (b.hp <= 0) return false
  switch (b.kind) {
    case 'door':
      return !b.open
    case 'window':
      return mode === 'walk' || !!b.barred
    case 'stone':
      if (crawl && lowPass(b)) return false
      return mode === 'walk' || (!isChannel(b) && !waistHigh(b))
    case 'wall':
    case 'post':
    case 'tree':
    case 'apple':
      return true
    // 生成版7までの幅0.8 mの操作点には保存時の立ち位置を残す。
    case 'facility':
      return mode === 'walk' && b.name === '水車' && b.w >= 1.25
    case 'shelf':
    case 'loom':
    case 'mark':
      return mode === 'walk' || (mode === 'look' && screens(b))
    case 'crate':
    case 'well':
    case 'grave':
    case 'hearth':
      return mode === 'walk'
    default:
      return false
  }
}
// 通行検査では候補の配列や一歩ごとの仮座標を作らず、最初の衝突で止める。
function obstructed(g: Land, px: number, py: number, floor: number, r: number, crawl: boolean) {
  if (px < r || py < r || px > 3072 - r || py > 2048 - r) return true
  if (floor === 0) {
    const tile = water(px, py, g.template)
    if (tile === 'river' || tile === 'canal') return true
  }
  const { cells } = index(g),
    maxX = Math.floor((px + r) / 4),
    maxY = Math.floor((py + r) / 4)
  const minY = Math.floor((py - r) / 4)
  for (let x = Math.floor((px - r) / 4); x <= maxX; x++)
    for (let y = minY; y <= maxY; y++) {
      const bucket = cells.get(key(x, y, floor))
      if (!bucket) continue
      for (const b of bucket) {
        const dx = Math.abs(px - b.x) - b.w / 2
        if (dx >= r) continue
        const dy = Math.abs(py - b.y) - b.h / 2
        if (dy < r && b.floor === floor && solid(b, 'walk', crawl) && reaches(dx, dy, r, false))
          return true
      }
    }
  return false
}

export function blocked(g: Land, p: Pos, radius = 0.3, crawl = false) {
  return obstructed(g, p.x, p.y, p.floor, radius, crawl)
}
export function move(g: Land, p: Pos, dx: number, dy: number, radius = 0.3, crawl = false) {
  if (!dx && !dy) return
  const n = Math.abs(dx) + Math.abs(dy) < 0.15 ? 1 : Math.ceil(Math.hypot(dx, dy) / 0.15)
  const sx = dx / n,
    sy = dy / n
  for (let i = 0; i < n; i++) {
    if (dx && !obstructed(g, p.x + sx, p.y, p.floor, radius, crawl)) p.x += sx
    if (dy && !obstructed(g, p.x, p.y + sy, p.floor, radius, crawl)) p.y += sy
  }
}
// 曲がり角では炉の一角が風倒木の木口に掛かる。調理も暖も、
// 中心が幹の中にある干し場だけ、炉の手前の縁までの遮蔽を改めて調べる。
export function fireBarrier(g: Land, from: Pos, hearth: Prop) {
  const obstacle = barrier(g, from, hearth, 'sight')
  if (obstacle?.name !== '風倒木' || hearth.name !== '干し場' || gap(hearth, obstacle) > 0)
    return obstacle
  const edge = {
    x: Math.max(hearth.x - hearth.w / 2, Math.min(hearth.x + hearth.w / 2, from.x)),
    y: Math.max(hearth.y - hearth.h / 2, Math.min(hearth.y + hearth.h / 2, from.y)),
    floor: hearth.floor,
  }
  return barrier(g, from, edge, 'sight')
}

// 線分の各軸が矩形内にある区間を重ね、入口が一番近い遮蔽物を選ぶ。
export function intercept(a: Pos, b: Pos, p: Prop) {
  let enter = 0,
    exit = 1
  for (const axis of ['x', 'y'] as const) {
    const half = (axis === 'x' ? p.w : p.h) / 2,
      d = b[axis] - a[axis],
      c = p[axis] - a[axis]
    if (!d) {
      if (Math.abs(c) > half) return Infinity
      continue
    }
    const near = (c - half) / d,
      far = (c + half) / d
    enter = Math.max(enter, Math.min(near, far))
    exit = Math.min(exit, Math.max(near, far))
    if (enter > exit) return Infinity
  }
  return enter
}
export function barrier(g: Land, a: Pos, b: Pos, mode: Mode = 'walk', crawl = false) {
  if (a.floor !== b.floor) return undefined
  // 交差する部材は必ず線分を直径とした円に触れる。候補配列を作らず、
  // nearbyと同じ円の格子・初出順のまま、最初の遮蔽物だけを求める。
  const r = Math.hypot(b.x - a.x, b.y - a.y) / 2 + 0.00001
  const cx = (a.x + b.x) / 2,
    cy = (a.y + b.y) / 2
  const minX = Math.floor((cx - r) / 4),
    maxX = Math.floor((cx + r) / 4)
  const minY = Math.floor((cy - r) / 4),
    maxY = Math.floor((cy + r) / 4)
  const { cells } = index(g)
  let first: Prop | undefined,
    t = Infinity
  for (let x = minX; x <= maxX; x++)
    for (let y = minY; y <= maxY; y++) {
      const bucket = cells.get(key(x, y, a.floor))
      if (!bucket) continue
      for (const p of bucket) {
        if (
          Math.abs(p.x - cx) - p.w / 2 > r ||
          Math.abs(p.y - cy) - p.h / 2 > r ||
          p.floor !== a.floor ||
          !solid(p, mode, crawl)
        )
          continue
        if ((x !== minX && p.x - p.w / 2 < x * 4) || (y !== minY && p.y - p.h / 2 < y * 4)) continue
        const contact = intercept(a, b, p)
        if (contact < t) {
          if (contact === 0) return p
          t = contact
          first = p
        }
      }
    }
  return first
}

function unregister(cells: Cells, b: Prop) {
  for (let x = Math.floor((b.x - b.w / 2) / 4); x <= (b.x + b.w / 2) / 4; x++)
    for (let y = Math.floor((b.y - b.h / 2) / 4); y <= (b.y + b.h / 2) / 4; y++) {
      const k = key(x, y, b.floor),
        bucket = cells.get(k)
      if (!bucket) continue
      const i = bucket.indexOf(b)
      if (i >= 0) bucket.splice(i, 1)
      if (!bucket.length) cells.delete(k)
    }
}

// 空袋を消した直後に同数の柱や炉を追加しても、建築・描画の一覧は作り直す。
const removed = new WeakMap<Prop[], number>()
export function propRevision(g: Land) {
  return g.props.length + (removed.get(g.props) ?? 0)
}

// 命中した矢・壊れた壁から出た板・足元の荷は毎回描く。袋の追加だけなら
// 建物と日陰を焼き直さない。直後の建築や配列への直接追加は従来どおり検出。
const drops = new WeakMap<Prop[], number>()
export function sceneryRevision(g: Land) {
  return propRevision(g) - (drops.get(g.props) ?? 0)
}

export function clearBag(g: Land, b: Prop) {
  if (b.kind !== 'bag' || b.items.length) return
  const i = g.props.lastIndexOf(b)
  if (i < 0) return
  // 開いたままの収納画面が、消えた袋へ預け直さないよう失効させる。
  b.hp = 0
  const current = grid.get(g.props)
  if (current?.size === g.props.length) {
    delete current.view
    unregister(current.cells, b)
    current.size--
  } else invalidate(g)
  g.props.splice(i, 1)
  removed.set(g.props, (removed.get(g.props) ?? 0) + 1)
}

// 動く荷台だけを入れ替え、静止した家の登録には触らない。
export function relocate(g: Land, b: Prop, to: Pos) {
  const current = index(g)
  if (structural(b)) layouts.delete(g.props)
  current.moved = true
  delete current.view
  const { cells } = current
  unregister(cells, b)
  b.x = to.x
  b.y = to.y
  b.floor = to.floor
  register(cells, b)
}
