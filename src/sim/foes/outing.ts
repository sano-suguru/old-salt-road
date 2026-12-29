import { dist, least } from '../../core/math.ts'
import type { House, Pos } from '../../world/site.ts'
import { foeOf, isDead } from '../data/foes.ts'
import { doorState, middle, setDoor, shutUp } from '../doors.ts'
import type { Game } from '../game.ts'
import { isNight, rate, type Foe } from '../state.ts'
import { houseAt, porch } from './doorstep.ts'
import { firstNight } from './vigil.ts'

// 家に住みついた死者は、夜は戸を開けて表を歩き、夜明けに戻る。家の中を調べやすいのは、その間だけになる。
export function homeOf(g: Game, f: Foe): House | undefined {
  if (f.layer || f.passing || f.form['fixed'] || f.form['lurk'] || f.form['up']) return undefined
  if (!isDead(f.kind) || foeOf(f.kind).size !== 'human') return undefined
  if (!isNight(g.state) || firstNight(g)) return undefined
  const house = houseAt(g, f.home)
  return house && exit(g, house, f) ? house : undefined
}
// 錠か板で塞がれた家からは出ない。
const exit = (g: Game, house: House, f: Pos) =>
  least(
    house.doors.filter((d) => {
      const s = doorState(g, d)
      return porch(g, d) && (s.open || s.hp <= 0 || (!s.locked && !s.boards))
    }),
    (d) => dist(middle(d), f),
  )
// 戸口から少し離れた、表の一点。
export function street(g: Game, f: Foe, house: House): Pos {
  const door = exit(g, house, f)!,
    p = porch(g, door)!,
    r = g.random('prowl'),
    m = middle(door),
    out = Math.atan2(p.y - m.y, p.x - m.x) + (r() - 0.5) * 2
  return { ...p, x: p.x + Math.cos(out) * (4 + r() * 9), y: p.y + Math.sin(out) * (4 + r() * 9) }
}
// 出て行く時に、家の中の戸も表の戸も押し開ける。
export function unlatch(g: Game, f: Foe, house: House) {
  if (g.tick % 6 !== f.seed % 6) return
  for (const d of house.doors) {
    if (dist(middle(d), f) > 1.3 || !shutUp(g, d)) continue
    const s = doorState(g, d)
    if (!s.locked && !s.boards) setDoor(g, d, true, 1, f.id)
  }
}
// 眠っていた者は、夕方の最初の鼓動の後に、ひとりずつ起きて出て行く。組で動く者は、場面の側で起こす。
export const due = (g: Game, f: Foe) =>
  !f.band && g.tick - g.state.beat.first > (6 + (f.seed % 9)) * rate && !!homeOf(g, f)
