import { distance, type Game, type Pos, type Prop } from '../game/model'
import { barrier, nearby } from './space'
import { crossings } from './terrain'

export const landmark = (v: Prop) =>
  (v.kind === 'sign' && v.name === '桟橋') ||
  ['well', 'bell', 'facility', 'stairs', 'loom'].includes(v.kind)

// カメラの角度や描画品質で発見条件を変えない。屋根越しに中の設備は記入しない。
export function discover(g: Game) {
  const p = g.player
  const known = (g.discoveries ??= [])
  const haze =
    g.weather === '霧' || p.floor !== 0 || g.time % 86400 < 21600 || g.time % 86400 >= 68400
  function record(v: Pos, id: string, far: boolean, house?: string) {
    if (known.includes(id) || distance(p, v) > (haze ? 10 : far ? 32 : 18)) return
    const wall = barrier(g, p, v, 'sight')
    if (!wall || (wall.house === house && !!house)) known.push(id)
  }
  if (!p.floor) {
    for (const b of crossings) record(b, b.name, true)
    for (const h of g.houses)
      if (h.name === '教会' || h.name === '塔' || h.name === '門楼') record(h, h.id, true, h.id)
  }
  for (const b of nearby(g, p, haze ? 10 : 32)) {
    if (b.hp > 0 && landmark(b)) record(b, b.id, b.kind === 'sign')
  }
}
