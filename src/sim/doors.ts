import { clamp, type Spot } from '../core/math.ts'
import { inBox, namesIn, type Box, type Door, type Pos } from '../world/site.ts'
import type { Game } from './game.ts'
import type { DoorState } from './state.ts'

// 戸と窓。開き具合を少しずつ変え、隙間の分だけ向こうを見せる。
export const boardsMost = 4
export const boardHard = 45
export const doorState = (g: Game, d: Door): DoorState =>
  g.state.doors[d.id] ?? {
    open: d.open,
    hp: d.hard,
    boards: 0,
    ...(d.lock || d.bar ? { locked: true } : {}),
  }
export const touchDoor = (g: Game, d: Door): DoorState => (g.state.doors[d.id] ??= doorState(g, d))
// 開いた割合。
export const opened = (g: Game, d: Door) => doorState(g, d).swing ?? (doorState(g, d).open ? 1 : 0)
export const middle = (d: Door): Pos => ({
  layer: d.layer,
  x: d.x + Math.cos(d.turn) * (d.w / 2),
  y: d.y + Math.sin(d.turn) * (d.w / 2),
  z: d.z,
})
export const swingMost = 1.75
// ここまで開けば、敷居をまたいで通れる。
export const swingClear = 0.35
const halfDepth = 0.05
// 閉じた戸板と体が重なるか。蝶番の近くでも同じ厚みで調べる。
export const inDoorway = (d: Door, p: Spot, r: number) =>
  inBox(
    { ...middle(d), c: Math.cos(d.turn), s: Math.sin(d.turn), hw: d.w / 2, hd: halfDepth },
    p.x,
    p.y,
    r,
  )
// 戸の外を向く角度。turn は蝶番から見た閉じた向き。
export const outward = (d: Door) => d.turn + Math.PI / 2
function lay(g: Game, d: Door) {
  const s = doorState(g, d),
    k = opened(g, d)
  const boxes: Box[] = []
  const number = -2 - g.site.doors.indexOf(d)
  const box = (turn: number, o: Partial<Box>): Box => ({
    layer: d.layer,
    x: d.x + Math.cos(turn) * (d.w / 2),
    y: d.y + Math.sin(turn) * (d.w / 2),
    c: Math.cos(turn),
    s: Math.sin(turn),
    hw: d.w / 2,
    hd: halfDepth,
    z0: d.z,
    z1: d.z + d.h,
    look: true,
    open: d.part === 'doorCell' || d.part === 'cage',
    stuff: d.part === 'doorIron' ? 'metal' : 'wood',
    item: number,
    when: undefined,
    ...o,
  })
  const there = g.site.shown(d)
  if (there && s.hp > 0) {
    if (k < swingClear) boxes.push(box(d.turn, {}))
    if (k > 0 && k < 1) boxes.push(box(d.turn - k * swingMost, { ghost: true, open: true }))
  }
  if (there && s.boards > 0) {
    const tall = d.h * (0.3 + 0.7 * (s.boards / boardsMost))
    boxes.push(box(d.turn, { hd: 0.08, look: s.boards > 2, open: false, z1: d.z + tall }))
  }
  if (boxes.length) g.space.set(d.id, { boxes })
  else if (g.space.has(d.id)) g.space.set(d.id, undefined)
}
// 上の階の窓から飛び降りた時に、足の着く所。深い所と、別の部屋の中へは降りられない。
const plunge = 4.4
export function below(g: Game, d: Door, from: Pos): Pos | undefined {
  const m = middle(d),
    out = outward(d),
    side = Math.cos(out) * (from.x - m.x) + Math.sin(out) * (from.y - m.y) > 0 ? -0.8 : 0.8,
    x = m.x + Math.cos(out) * side,
    y = m.y + Math.sin(out) * side,
    p = { layer: d.layer, x, y, z: g.space.stand(d.layer, x, y, d.z - 0.4) }
  const deep = from.z - p.z > plunge || p.z > from.z || g.space.depth(p) > 1.2
  return deep || g.site.room({ ...p, z: p.z + 0.3 }) || !g.space.free(d.layer, x, y, p.z, 0.28)
    ? undefined
    : p
}
export function hang(g: Game) {
  for (const d of g.site.doors) {
    lay(g, d)
    if (d.kind !== 'window') continue
    const m = middle(d),
      out = outward(d)
    // 窓の下の壁を越えて降りる足元。
    const foot = (side: number) => {
      const x = m.x + Math.cos(out) * 0.75 * side,
        y = m.y + Math.sin(out) * 0.75 * side
      return { x, y, z: g.space.stand(d.layer, x, y, d.z - 0.4) }
    }
    const a = foot(1),
      b = foot(-1)
    if (Math.abs(a.z - b.z) > 1.6) continue
    g.space.vaults.push({
      id: d.id,
      layer: d.layer,
      a,
      b,
      cost: () => {
        const s = doorState(g, d)
        return 4 + (s.hp > 0 && !s.open ? 9 : 0) + s.boards * 6
      },
    })
  }
  g.space.version++
}
// 旗で建物が入れ替わった後に、戸の当たり判定を合わせる。
export function rehang(g: Game, flag: string) {
  for (const d of g.site.doors) if (d.when && namesIn(d.when).includes(flag)) lay(g, d)
}
export function setDoor(g: Game, d: Door, open: boolean, quiet = 1, by = 'hero') {
  const s = touchDoor(g, d)
  if (s.open === open || s.hp <= 0) return
  s.swing ??= s.open ? 1 : 0
  s.open = open
  const old = d.part === 'doorOld' ? 1.3 : 1
  g.sound(open ? 'door' : 'doorShut', middle(d), (open ? 6 : 7) * quiet * old, {
    by,
    stuff: d.part === 'doorIron' || d.part === 'doorCell' ? 'metal' : 'wood',
  })
}
export function swing(g: Game) {
  for (const id in g.state.doors) {
    const s = g.state.doors[id]!,
      k = s.swing
    if (k === undefined) continue
    const d = g.doorOf.get(id)!,
      to = s.open ? 1 : 0
    if (k === to) {
      delete s.swing
      continue
    }
    const next = clamp(k + Math.sign(to - k) / (s.open ? 20 : 11))
    s.swing = next
    lay(g, d)
    if (k < swingClear !== next < swingClear) g.space.version++
  }
}
export const shutUp = (g: Game, d: Door) => {
  const s = doorState(g, d)
  return s.hp > 0 && !s.open
}
export const isIron = (d: Door) => d.part === 'doorIron' || d.part === 'doorCell'
// 叩く、斬る、体当たりする。板から先に割れる。
export function batter(g: Game, d: Door, force: number, by = '', source?: string) {
  const s = touchDoor(g, d),
    p = middle(d)
  const iron = isIron(d)
  const hit = iron ? force * 0.2 : force
  g.sound('pound', p, 16, {
    by,
    ...(source && { source }),
    door: d.id,
    stuff: s.boards ? 'plank' : iron ? 'metal' : 'wood',
  })
  if (s.boards > 0) {
    s.hp -= hit * 0.15
    const left = (g.state.flags[`board/${d.id}`] ?? boardHard) - hit
    if (left <= 0) {
      s.boards--
      delete g.state.flags[`board/${d.id}`]
      g.sound('splinter', p, 18, { by, stuff: 'wood', door: d.id, boards: s.boards })
      lay(g, d)
      g.space.version++
    } else g.state.flags[`board/${d.id}`] = left
    return s.boards === 0 && s.hp <= 0
  }
  if (s.open) return true
  if (by === 'hero' && iron && s.hp >= d.hard) g.say('鉄の戸は、叩いてもほとんど歪まない')
  s.hp -= hit
  if (s.hp > 0) return false
  s.hp = 0
  g.sound('crash', p, 24, { by, stuff: iron ? 'metal' : 'wood' })
  lay(g, d)
  g.space.version++
  return true
}
export function board(g: Game, d: Door) {
  const s = touchDoor(g, d)
  if (s.boards >= boardsMost) return
  s.boards++
  if (s.open && s.hp > 0) setDoor(g, d, false)
  lay(g, d)
  g.space.version++
}
export function unboard(g: Game, d: Door) {
  const s = touchDoor(g, d)
  if (!s.boards) return
  s.boards--
  lay(g, d)
  g.space.version++
}
export function mend(g: Game, d: Door) {
  const s = touchDoor(g, d)
  s.hp = d.hard
  s.open = false
  lay(g, d)
  g.space.version++
}
export const barrier = (g: Game, b: Box): Door | undefined =>
  b.item < -1 ? g.site.doors[-2 - b.item] : undefined
export const doorsNear = (g: Game, p: Pos, r: number) =>
  g.site.doors.filter((d) => {
    if (d.layer !== p.layer || Math.abs(d.z - p.z) > 1.7) return false
    // 毎 tick 島中の戸を調べるので、届くはずのない戸を先に除く。
    if (Math.hypot(d.x - p.x, d.y - p.y) > d.w + Math.max(r, 1.1) || !g.site.shown(d)) return false
    const m = middle(d)
    if (Math.hypot(m.x - p.x, m.y - p.y) < r) return true
    // 広い門は、口の端からも、開いた扉の横からも閉められる。
    if (d.kind !== 'gate') return false
    const along = (turn: number) => {
      const c = Math.cos(turn),
        s = Math.sin(turn),
        f = clamp((p.x - d.x) * c + (p.y - d.y) * s, 0, d.w)
      return Math.hypot(d.x + c * f - p.x, d.y + s * f - p.y)
    }
    return Math.min(along(d.turn), along(d.turn - opened(g, d) * swingMost)) < 1.1
  })
