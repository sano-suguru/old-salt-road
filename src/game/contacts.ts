import { sleepingTorch } from './bedding'
import { history, traceLimit, type Contact } from './traces'
export { contacts, type Contact } from './traces'
import { barrier, intercept } from '../world/space'
import { pos, type Actor, type Game, type Pos, type Stack, type Prop } from './model'

export function contact(
  g: Game,
  material: Contact['material'],
  at: Pos,
  z: number,
  angle: number,
  roof?: Prop,
) {
  let hits = history.get(g)
  if (!hits) {
    hits = []
    history.set(g, hits)
  }
  if (hits.length >= traceLimit) hits.shift()
  const hit: Contact = { ...pos(at), material, z, angle, tick: g.tick, travel: 1.18 }
  if (roof) hit.roof = roof
  hits.push(hit)
  if (material !== 'blood' || z > 2.4) return
  const dx = Math.cos(angle) * hit.travel,
    dy = Math.sin(angle) * hit.travel
  const end = { x: at.x + dx, y: at.y + dy, floor: at.floor }
  const face = barrier(g, at, end, 'sight')
  if (!face) return
  const t = intercept(at, end, face)
  hit.travel *= t
  if (face.kind !== 'door' && face.kind !== 'wall' && face.kind !== 'stone') return
  const u = at.x + dx * t - face.x,
    v = at.y + dy * t - face.y
  // 横長の壁の正面は南北。側面・角では板からはみ出させない。
  const vertical = face.w < face.h
  if (Math.abs(vertical ? v : u) + 0.15 > Math.max(face.w, face.h) / 2) return
  hit.stain = { face, u, v, side: Math.sign(vertical ? u : v) }
}
export function body(a: Actor): Contact['material'] {
  if (a.name === '黒騎士') return 'metal'
  if (a.name === 'ガーゴイル') return 'stone'
  return 'blood'
}

export function timber(g: Game, b: Prop, source: Pos, point?: Pos) {
  // 扇形と部材の接点は既知。角を通る線分をもう一度検査すると丸めで外れうる。
  const tip = point ?? b
  const t = point ? 1 : intercept(source, b, b)
  const angle = Math.atan2(source.y - tip.y, source.x - tip.x)
  if (!Number.isFinite(t)) return
  contact(
    g,
    'wood',
    {
      x: source.x + (tip.x - source.x) * t,
      y: source.y + (tip.y - source.y) * t,
      floor: b.floor,
    },
    1.04,
    angle,
  )
}

export function extinguish(g: Game, s: Stack) {
  if (!s.litUntil) return
  // 手動で消してすぐに保存しても、次の固定更新で休息を終えて自動保存する。
  if (g.player.rest && g.player.items.some((item) => item.id === s.id)) g.player.torchOut = true
  s.litUntil = 0
  const at = sleepingTorch(g)
  if (at) {
    contact(g, 'smoke', at, at.z, 0)
    return
  }
  const p = g.player,
    c = Math.cos(p.angle),
    d = Math.sin(p.angle)
  contact(
    g,
    'smoke',
    { x: p.x + 0.23 * c + 0.34 * d, y: p.y + 0.23 * d - 0.34 * c, floor: p.floor },
    0.075 + 1.45 * (p.crouch ? 0.78 : 1),
    0,
  )
}
