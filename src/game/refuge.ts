import { distance, region, type Game, type Land, type Pos, type Prop } from './model'
import { blocked, inside, nearby, solid } from '../world/space'
import { exitFrom } from '../world/district'
import { passableDoor, withinYard } from './yard'

const directions = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const

function linked(g: Game, b: Prop): b is Prop & { to: Pos } {
  if (b.kind !== 'stairs' || !b.to || !b.hp || b.barred) return false
  const exit = exitFrom(g, b)
  return exit ? !!exit.hp : g.generatorVersion < 2
}

// 地下の帰還先からは実際の階段と同じ順で地上の踊り場を探す。
// 単に階段の近くまで歩けても、向こう側で閉じ込められたら使えない。
function landing(g: Game, stairs: Prop, placed?: Prop, removed?: Prop) {
  if (!linked(g, stairs) || stairs.to.floor !== 0) return false
  for (let r = 0; r < 1.6; r += 0.5)
    for (let j = 0; j < (r ? 8 : 1); j++) {
      const p = {
        ...stairs.to,
        x: stairs.to.x + r * Math.cos((j * Math.PI) / 4),
        y: stairs.to.y + r * Math.sin((j * Math.PI) / 4),
      }
      if (!blocked(g, p)) return canLeave(g, p, placed, removed)
    }
  return false
}

const isFloor = (b: Prop) => b.kind === 'floor' && b.hp > 0

// 支柱の隙間を抜けられるのは這う死者だけ。各歩と中点を通常の歩行判定に通す。
// 再出発時の粗衣と肩袋だけで抜けられるか、帰還候補から歩行格子で確かめる。
// 開けられる戸と移動前の家具は検査用の地図だけで除外する。地上では8m先の
// 屋外へ退避できるか、地下では最大32m先の階段まで調べる。戸や音は変えない。
export function canLeave(
  g: Game,
  from: Pos,
  placed?: Prop,
  removed?: Prop,
  radius = from.floor < 0 ? 64 : 32,
): boolean {
  const underground = from.floor < 0
  const enclosure = underground ? undefined : withinYard(g, from, placed, removed)
  // 囲いの外に半歩出るまでを最初に調べる。広い敷地は32mから必要な時だけ延長する。
  if (enclosure) radius = Math.max(radius, Math.min(64, Math.ceil(enclosure.extent * 2) + 1))
  const props = nearby(g, from, radius * Math.SQRT1_2 + 1).filter(
    (b) =>
      b !== removed &&
      !passableDoor(b) &&
      (solid(b, 'walk') || (underground ? b.kind === 'stairs' : isFloor(b))),
  )
  if (placed && placed.floor === from.floor && placed.kind !== 'door') props.push(placed)
  const land: Land = { ...g, props }
  if (blocked(land, from)) return false
  const exits = underground
    ? props.filter((b) => b.kind === 'stairs' && landing(g, b, placed, removed))
    : []
  if (underground && !exits.length) return false
  // 自作の床と壁には家屋IDがない。長屋の反対端や中庭を屋外と
  // 取り違えないよう、周囲を増築していたら調査範囲の縁まで歩く。
  const built = !underground && (!!enclosure || props.some(isFloor))
  let extendsPastEdge = false
  const side = 2 * radius + 1
  const visited = new Uint8Array(side * side)
  const start = radius * side + radius
  visited[start] = 1
  // 最短経路は不要。開けた土地では外へまっすぐ進み、袋小路なら戻る。
  const stack = [start]
  while (stack.length) {
    const id = stack.pop()!
    const x = (id % side) - radius,
      y = Math.floor(id / side) - radius
    const p = { x: from.x + x / 2, y: from.y + y / 2, floor: from.floor }
    if (underground) {
      if (exits.some((b) => Math.hypot(p.x - b.x, p.y - b.y) < 0.6)) return true
    } else if (built) {
      const edge = Math.max(Math.abs(x), Math.abs(y))
      if (edge >= 32 && !inside(g, p)) {
        if (!enclosure?.contains(p) && !nearby(land, p, 0).some(isFloor)) return true
        if (edge === radius) extendsPastEdge = true
      }
    } else if (x * x + y * y >= 16 * 16 && !inside(g, p)) return true
    for (const [dx, dy] of directions) {
      if (Math.abs(x + dx) > radius || Math.abs(y + dy) > radius) continue
      const next = id + dx + dy * side
      if (visited[next]) continue
      const q = { ...p, x: p.x + dx / 2, y: p.y + dy / 2 }
      if (blocked(land, q)) {
        visited[next] = 1
        continue
      }
      if (blocked(land, { ...p, x: p.x + dx / 4, y: p.y + dy / 4 })) continue
      visited[next] = 1
      stack.push(next)
    }
  }
  // 出口を見つけられず、床や囲いの中を調査範囲の縁まで歩けた場合に限る。
  return extendsPastEdge && canLeave(g, from, placed, removed, radius * 2)
}

// 今通れる最後の出口を塞ぐ設置だけを拒む。救出のために、すでに塞がっている
// 場所の家具を動かすことはできる。閉じても開く戸は通行可能。
export function blocksExit(g: Game, b: Prop, removed?: Prop) {
  if (b.kind === 'bed') return !canLeave(g, b)
  if (!solid(b, 'walk') || passableDoor(b)) return false
  if (!canLeave(g, g.player, b, removed) && canLeave(g, g.player)) return true
  // 地上の工事は地下の最後の階段からの出口も塞ぎ得る。
  const bed =
    g.player.bed &&
    g.props.find((p) => p.id === g.player.bed && p.hp > 0 && (b.floor === 0 || p.floor === b.floor))
  return !!bed && !canLeave(g, bed, b, removed) && canLeave(g, bed)
}

// 地下は同じ階番号でも地域ごとに独立した部屋。階段の両端は一歩で
// 行き来できるので、その間の地図上のずれは回収距離に加えない。
export function nearestDeathBag(g: Game, old: Prop, bags: Prop[]) {
  const stairs = g.props.filter((b) => linked(g, b))
  function approaches(p: Pos, up: boolean) {
    if (!p.floor) return [{ at: p, length: 0 }]
    const ways = []
    for (const b of stairs) {
      const at = up ? b.to : b
      const below = up ? b : b.to
      if (at.floor !== 0 || below.floor !== p.floor || region(below) !== region(p)) continue
      ways.push({ at, length: distance(p, below) })
    }
    return ways
  }
  const origins = approaches(old, true)
  function metres(b: Prop) {
    if (old.floor === b.floor && (!old.floor || region(old) === region(b))) return distance(old, b)
    let min = Infinity
    for (const end of approaches(b, false))
      for (const start of origins)
        min = Math.min(min, start.length + distance(start.at, end.at) + end.length)
    return min
  }
  // 同距離なら記録順。旧記録で階段がなく全て別階なら平面距離で比べる。
  const ranked = bags.map((b) => ({ b, m: metres(b) }))
  if (ranked.every((r) => !Number.isFinite(r.m)))
    for (const r of ranked) r.m = Math.hypot(old.x - r.b.x, old.y - r.b.y)
  return ranked.reduce((a, b) => (b.m < a.m ? b : a)).b
}
