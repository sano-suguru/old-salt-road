import type { Game, Pos, Prop } from '../game/model'
import { type Paint, iron, wood, oak, tone } from './paint'
import { mat } from './palette'
import { sun } from './lighting'

// 各集落に一本、井戸際に据え付けたもの。別に焚く篝火は露出した炎のまま。
export function townLamp(b: Prop) {
  return b.kind === 'torch' && b.id.includes('-town-')
}

function obscures(p: Paint, b: Pos, who: Pos) {
  const x = b.x - who.x,
    y = b.y - who.y,
    front = x * p.sin + y * p.cos
  return front > -0.28 && front < 3.65 && Math.abs(x * p.cos - y * p.sin) < 0.84
}

const brass = 0xd99443,
  soot = 0x302829
const sides = [-1, 1]
const tips = [0, 0.019, 0.04, 0.027, 0, 0.012, 0.024, 0.056, 0.032, 0, 0.052, 0.035]

// 石で根固めした木杭。鉄かごに角板をはめ、雨を切る折板をかぶせる。
export function lantern(p: Paint, g: Game, b: Prop, attackers?: readonly Pos[]) {
  const { x, y } = b
  const dusk = 1 - sun(g.time)
  if (dusk > 0) p.lamp(x, y, 1.68, dusk * 0.54)
  p.ground(x, y, 0.034, 0.69, 0.55, 0x645339, mat.leaf)
  p.box(x, y, 0, 0.34, 0.34, 0.22, 0x988672, mat.stone)
  p.box(x, y, 0.19, 0.27, 0.27, 0.13, iron)
  // 人物が裏を通る間は柱脚を残す。発光点はそのまま。
  if (obscures(p, b, g.player) || attackers?.some((a) => obscures(p, b, a))) return
  p.box(x, y, 0.29, 0.185, 0.185, 1.14, oak, mat.wood)
  p.box(x, y, 1.09, 0.21, 0.21, 0.094, iron)
  for (const s of sides) p.rod(x, y, 0.98, 0.248 * s, 0, 0.42, 0.082, wood)
  p.box(x, y, 1.31, 0.63, 0.54, 0.091, soot)
  p.box(x, y, 1.4, 0.51, 0.51, 0.11, brass)
  p.box(x, y, 1.51, 0.472, 0.472, 0.57, iron)
  // 油皿の低い芯は動かさず、明滅するのは角板に透ける火先だけ。
  const heat = 0.64 + 0.36 * Math.min(1, dusk * 3)
  // 集落の識別文字（A〜F）で開始位相をずらす。
  const crest = p.flash ? tips[(Math.floor(p.seconds * 12) + b.id.charCodeAt(0)) % tips.length]! : 0
  for (const side of sides) {
    const face = side > 0
    const front = Math.sign(face ? p.cos : p.sin)
    const draw = (w: number, z: number, h: number, offset: number, color: number, emit = false) => {
      const a = front * (0.236 + offset)
      p.quad(
        x + (face ? -w / 2 : a),
        y + (face ? a : -w / 2),
        z,
        face ? w : 0,
        face ? 0 : w,
        0,
        0,
        0,
        h,
        color,
        emit ? mat.flame : 0,
      )
    }
    if (dusk > 0) {
      draw(0.378, 1.516, 0.505, 0.006, tone(face ? 0xec852e : 0xcb622b, heat), true)
      draw(0.292, 1.553, 0.329 + crest, 0.014, tone(face ? 0xffc35b : 0xf39634, heat), true)
      draw(0.145, 1.561, 0.212, 0.022, tone(0xffefab, heat), true)
    } else {
      draw(0.373, 1.516, 0.505, 0.006, face ? 0x827563 : 0x625950)
      draw(0.233, 1.602, 0.291, 0.014, face ? 0x9e9577 : 0x796f58)
    }
  }
  p.box(x, y, 2.013, 0.56, 0.54, 0.088, soot)
  for (const s of sides) {
    p.quad(x - 0.394, y, 2.407, 0.788, 0, 0, 0, s * 0.361, -0.316, s > 0 ? 0x507073 : 0x314955)
    // 緑青の浮いた板を棟から軒へはぜ継ぎする。
    for (const t of sides)
      p.rod(x + t * 0.153, y, 2.428, 0, s * 0.349, -0.31, 0.044, s > 0 ? 0x77938a : 0x506873)
    p.rod(x - 0.395, y + s * 0.36, 2.087, 0.79, 0, 0, 0.068, brass)
    for (const t of sides) p.rod(x + t * 0.384, y, 2.405, 0, s * 0.365, -0.323, 0.059, iron)
  }
  p.rod(x - 0.396, y, 2.434, 0.792, 0, 0, 0.077, brass)
  for (const s of sides) p.box(x + s * 0.352, y, 2.386, 0.084, 0.113, 0.123, brass)
}
