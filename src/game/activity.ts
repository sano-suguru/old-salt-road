import ecology from '../../data/ecology.json' with { type: 'json' }
import { pos, type Game, type Pos, type Player, type Actor, type Noise } from './model'
import { human, living } from './strikes'

// 固定ID末尾の思考位相のみ使い回す。住民など末尾が数字でない個体の位相は
// 活動中の並びに依存するので各tickの添字を使う。
const offsets = new WeakMap<Actor, number>()
export function phase(a: Actor, index: number) {
  const offset = offsets.get(a)
  if (offset !== undefined) return offset
  const tail = a.id.match(/\d+$/)
  if (!tail) return index
  const value = Number(tail[0])
  offsets.set(a, value)
  return value
}

export function investigates(a: Actor) {
  return human(a) || a.name === '納骨堂の巨人'
}
// 視線が切れると quarry を先に消し、最後に見聞きした地点が残る。
// 同じ時計を使う餌場での待機、食事、温床への移動は退出時に休止してよい。
export function pursuing(a: Actor) {
  if (!a.search) return false
  const c = a.combat
  return !!c?.quarry || (!c?.snack && a.name !== 'トロール' && a.name !== 'バジリスク')
}
const { sleepM, settleTicks } = ecology.timing
export function active(a: Actor, p: Player, sounds: Noise[]) {
  if (a.floor === p.floor) {
    const dx = a.x - p.x
    if (Math.abs(dx) <= sleepM && dx * dx + (a.y - p.y) ** 2 <= sleepM * sleepM) return true
  }
  if (a.windup || a.cooldown || a.hit) return true
  if (a.hp <= 0) return false
  if (pursuing(a)) return true
  const c = a.combat
  if (
    c &&
    (c.dash !== undefined ||
      c.rising ||
      c.stare ||
      c.feast ||
      c.returnUntil !== undefined ||
      (!c.prone && (c.outside ?? 0) < settleTicks))
  )
    return true
  if (sounds.length && investigates(a))
    for (const n of sounds)
      if (n.floor === a.floor && (n.x - a.x) ** 2 + (n.y - a.y) ** 2 <= n.radius ** 2) return true
  return false
}

// 前回から各軸8m以内なら、半径72mに入れる個体は前回の±80mに含まれる。
// その外で自律的に動く住民・兎・発光オブジェクトと、確定済みの行動は常に候補に残す。
// 別階か範囲外へ届く音・飛翔中の弾があれば、そのtickは全員を照合し直す。
// 停止した人型を除いた配列も、元の順を保っておく。
const margin = 8,
  extent = sleepM + margin
type Area = {
  center: Pos
  tick: number
  actors: Actor[]
  size: number
  hounds: Actor[]
  pool: Actor[]
  others: Actor[]
  still: Pos | undefined
}
const areas = new WeakMap<Game, Area>()
// 一組の両方を活動範囲から独立に参照する。読込直後など、最初の更新前だけは
// 地図の個体順から直接引く。鉄輪の音にも同じ二頭を使う。
export function hounds(g: Game) {
  const area = areas.get(g)
  if (area?.actors === g.actors && area.size === g.actors.length) return area.hounds
  return g.actors.filter((a) => a.name === '死んだ猟犬')
}
// 音が届く円が前回の矩形に収まれば、聞く相手は既に候補にいる。
// 格子から別階へ伝わった音と、端を越える鐘などは全員から探す。
function contained(center: Pos, sounds: Noise[]) {
  for (const n of sounds)
    if (
      n.floor !== center.floor ||
      Math.abs(n.x - center.x) + n.radius > extent ||
      Math.abs(n.y - center.y) + n.radius > extent
    )
      return false
  return true
}
export function candidates(g: Game, sounds: Noise[]) {
  const p = g.player
  const last = areas.get(g)
  if (
    last &&
    last.actors === g.actors &&
    last.size === g.actors.length &&
    last.tick + 1 === g.tick &&
    !g.shots.length &&
    last.center.floor === p.floor &&
    Math.abs(last.center.x - p.x) <= margin &&
    Math.abs(last.center.y - p.y) <= margin &&
    (!sounds.length || contained(last.center, sounds))
  ) {
    // 人型が直前まで全員静止していても、音を聞く機会を省かない。
    if (sounds.length) last.still = undefined
    last.tick = g.tick
    return last
  }
  const dogs: Actor[] = [],
    pool: Actor[] = [],
    others: Actor[] = []
  for (let i = 0; i < g.actors.length; i++) {
    const a = g.actors[i]!
    // 死後も順序を詰めない。別の組の犬と再結成させないため。
    if (a.name === '死んだ猟犬') dogs.push(a)
    if (
      (a.floor === p.floor && Math.abs(a.x - p.x) <= extent && Math.abs(a.y - p.y) <= extent) ||
      living(a) ||
      a.name === '兎' ||
      a.name === '鬼火' ||
      active(a, p, sounds)
    ) {
      pool.push(a)
      if (!human(a)) others.push(a)
    }
  }
  const area: Area = {
    center: pos(p),
    actors: g.actors,
    size: g.actors.length,
    tick: g.tick,
    hounds: dogs,
    pool,
    others,
    still: undefined,
  }
  areas.set(g, area)
  return area
}
