import type { Game, Pos, Prop } from '../game/model'
import { nearby, inside } from '../world/space'
import { height } from '../world/elevation'
import { crossings } from '../world/terrain'
import { noise } from '../world/noise'
import type { projection } from './projection'

// 段板・地下の滑り止め・橋板の寸法を描画と共有する。手すりや縄は踏み面に含めない。
type Box = (x: number, y: number, z: number, w: number, h: number, rise: number) => void
export const landing = 0.105
export function treads({ x, y, w, h }: Prop, emit: Box) {
  for (let i = 4; i >= 0; i--)
    emit(x, y - h * 0.43 + (h * i) / 5, 0.11, w - 0.09, h * 0.177, 0.089 * i + 0.055)
}
export function nosings(x: number, y: number, emit: Box) {
  for (let j = 4; j >= 0; j--) emit(x, y - 0.602 + j * 0.28, 0.153 + j * 0.089, 1.289, 0.06, 0.038)
}
// 貯炭庫。平らな五段に続いて荷を引き上げる二本の板と横桟。
export const skid = { offset: 0.46, half: 0.135, start: 0.62, top: 0.46, run: 2.65, fall: 0.424 }
export function ties(x: number, y: number, emit: Box) {
  for (let i = 0; i < 5; i++) emit(x, y + 0.89 + i * 0.51, 0.027, 1.44, 0.194, 0.36 - i * 0.08)
}
export const stoneDeck = 0.006
const logBridge = crossings.find((b) => b.name === '林の小橋')!
export const deck = [logBridge.x, logBridge.y, 0.01, 8.4, 2.1] as const
export const logs = Array.from({ length: 6 }, (_, n) => {
  const x = logBridge.x,
    y = logBridge.y + (n - 2.5) * 0.347
  const w = 8.35 + noise(n, 77) * 0.36
  return { bark: [x, y, 0.011, w, 0.307, 0.125], top: [x, y, 0.136, w, 0.204, 0.04] } as const
})

// 地面より高い踏み面。人物の足が床板へ埋まらないように、体をこの高さへ載せる。
const boards = 0.075
export function deckAt(g: Game, p: Pos) {
  if (p.floor < 0) return 0
  if (inside(g, p)) return boards
  if (Math.abs(p.x - logBridge.x) < 4.2 && Math.abs(p.y - logBridge.y) < 1.05) return 0.17
  return nearby(g, p, 0).some((b) => b.kind === 'floor' && b.hp > 0) ? 0.08 : 0
}
// 床に当たる点から視線を引き戻す。4方位ではX・Yとも方向成分は0にならず、
// 同じ画素なら高い交点ほど手前。踏み面同士の隙間では、手前の段の蹴込みにも当たる。
export function surface(g: Game, pr: ReturnType<typeof projection>, base: Pos): Pos {
  const d = pr.unproject(0, 0, 1)
  let nearest = 0
  // 坂では、段の足元と視線の着く地面とで標高が違う。
  const ground = base.floor ? 0 : height(base.x, base.y)
  const check: Box = (x, y, above, w, h, rise) => {
    const z = base.floor ? above : above + height(x, y) - ground
    if (z + rise <= nearest) return
    const u = (x - base.x) / d.x,
      du = w / (2 * Math.abs(d.x))
    const v = (y - base.y) / d.y,
      dv = h / (2 * Math.abs(d.y))
    const front = Math.min(u + du, v + dv, z + rise)
    if (front > nearest && front >= Math.max(u - du, v - dv, z)) nearest = front
  }
  // 地下の段鼻のずれは0.8 m未満。地上は搬出板の裾も候補に含める。
  for (const b of nearby(g, base, base.floor ? 0.8 : 2.75)) {
    if (!b.hp) continue
    if (b.kind === 'floor') check(b.x, b.y, -0.07, b.w, b.h, 0.15)
    if (b.kind !== 'stairs') continue
    if (b.floor === -1 && b.id.includes('-cellar-')) nosings(b.x, b.y, check)
    if (!b.floor && b.id === 'A-cellar-6') {
      ties(b.x, b.y, check)
      // 斜面と、床からカメラへ戻る直線の交点。板の間から見える土は残す。
      const slope = skid.fall / skid.run
      const z = (skid.top - slope * (base.y - b.y - skid.start)) / (1 + slope * d.y)
      if (
        z > nearest &&
        z <= skid.top &&
        z >= skid.top - skid.fall &&
        Math.abs(Math.abs(base.x + d.x * z - b.x) - skid.offset) <= skid.half
      )
        nearest = z
    }
    treads(b, check)
    check(b.x, b.y, landing, b.w, b.h, 0)
  }
  if (!base.floor) check(567.7125, 1517, 0.035, 1.325, 3.6, 0.06)
  if (!base.floor)
    for (const b of crossings) {
      if (Math.abs(b.x - base.x) > b.w / 2 + 1 || Math.abs(b.y - base.y) > b.h / 2 + 1) continue
      if (b === logBridge) {
        for (const log of logs) {
          check(...log.top)
          check(...log.bark)
        }
        check(...deck, 0)
      } else check(b.x, b.y, stoneDeck, b.w, b.h, 0)
    }
  const at = (z: number) => ({ x: base.x + d.x * z, y: base.y + d.y * z, floor: base.floor })
  if (nearest < 0.075) {
    const h = inside(g, at(0.075))
    if (h) check(h.x, h.y, h.name === '教会' ? 0.066 : 0.075, h.w, h.h, 0)
  }
  // 攻撃入力の z は空中の胴を射る場合だけに使う。
  return nearest ? at(nearest) : base
}
