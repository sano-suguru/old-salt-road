import design from '../../data/design.json' with { type: 'json' }
import { raycast } from '../game/airspace'
import { steeple } from '../game/roofline'
import { distance, pos, type Game, type House, type Pos, type Prop, type Mark } from '../game/model'
import { barrier, nearby, inside, fireBarrier } from './space'
import { crossings } from './terrain'

export const landmark = (v: Prop) =>
  (v.kind === 'sign' && v.name === '桟橋') ||
  ['well', 'bell', 'facility', 'stairs', 'loom', 'hearth', 'bed', 'crate', 'shelf'].includes(v.kind)

// カメラの角度や描画品質で発見条件を変えない。屋根越しに中の設備は記入しない。
export function discover(g: Game) {
  const p = g.player
  const known = (g.discoveries ??= [])
  const room = inside(g, p)?.id
  const haze =
    g.weather === '霧' || p.floor !== 0 || g.time % 86400 < 21600 || g.time % 86400 >= 68400
  const horizon = haze ? 10 : 32
  function record(v: Pos | Prop, id: string, far: boolean, house?: House) {
    if (distance(p, v) > (far || haze ? horizon : 18) || known.includes(id)) return
    const wall =
      'kind' in v && v.kind === 'hearth' ? fireBarrier(g, p, v) : barrier(g, p, v, 'sight')
    if (!wall || (house && wall.house === house.id)) known.push(id)
    else if (!haze && !room && house?.name === '教会') {
      // 詰所や施療棟の屋根越しに、緑青の尖塔の下部まで見える。地上の設備には適用しない。
      const tower = { x: house.x + steeple.x, y: house.y + steeple.y, floor: house.floor }
      const eye = p.crouch ? 1.25 : 1.6
      if (distance(p, tower) <= horizon && raycast(g, p, tower, eye, steeple.eave + 1) === Infinity)
        known.push(id)
    }
  }
  if (!p.floor) {
    for (const b of crossings) record(b, b.name, true)
    for (const h of g.houses)
      if (h.name === '教会' || h.name === '塔' || h.name === '門楼') record(h, h.id, true, h)
  }
  for (const b of nearby(g, p, horizon)) {
    if (b.hp <= 0 || !landmark(b)) continue
    // 窓越しに視線が通っても入室前は記さない。製材台など棟の指定がない設備は足元で判定。
    const home = b.house ?? inside(g, b)?.id
    if (home && room !== home) continue
    record(b, b.id, b.kind === 'sign')
  }
}

// 既存の家では同じ建物、自作の小屋では寝具の周囲8 mをひとまとまりとする。
// 見ていない炉や箱を、印の可否から推測できないようにする。
function equipped(g: Game, at: Pos) {
  const seen = new Set(g.discoveries)
  const known = (p: Prop) => p.hp > 0 && (p.id === g.player.bed || seen.has(p.id))
  return nearby(g, at, 8).some((bed) => {
    if (bed.kind !== 'bed' || !known(bed) || distance(bed, at) > 8) return false
    const around = (bed.house ? g.props : nearby(g, bed, 8)).filter(
      (b) =>
        b.floor === bed.floor &&
        b.house === bed.house &&
        (bed.house || distance(b, bed) <= 8) &&
        known(b),
    )
    return (
      around.some((b) => b.kind === 'hearth') &&
      around.some((b) => b.kind === 'shelf' || b.kind === 'crate')
    )
  })
}

export function toggleMark(g: Game, mark: Mark, radius: number) {
  let index = -1
  for (const [i, m] of g.marks.entries()) {
    const gap = distance(mark, m)
    if (gap <= radius) {
      index = i
      radius = gap
    }
  }
  if (index >= 0) {
    g.marks.splice(index, 1)
    return '印を消した'
  }
  if (mark.x < 0 || mark.y < 0 || mark.x >= design.widthM || mark.y >= design.heightM)
    return '谷の外には記入できない'
  if (mark.kind === '家' && !equipped(g, mark))
    return '炉・寝具・収納がそろった家の寝具の近くに記入'
  const kind = mark.kind ?? '目印'
  g.marks.push({ ...pos(mark), kind })
  return kind === '目印' ? '目印を付けた' : kind + 'の印を付けた'
}
