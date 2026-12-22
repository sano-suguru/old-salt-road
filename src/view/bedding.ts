import type { Game, House, Player, Prop } from '../game/model'
import { outfit } from './costumes'
import { mat, noise } from './palette'
import { type Paint, beam, cream, dark, iron, oak, tone, wood } from './paint'
import { carve, imprint, type Model } from './sections'
import { fire } from './weather'

// 枕の位置は奥の壁に寄せる。移設で縦横を入れ替えた場合も長い辺に沿って体を置く。
export function bedding(b: Prop, home?: House) {
  const { x, y } = b
  const across = b.w > b.h
  const right = home && x > home.x ? 1 : -1
  const back = home && y > home.y ? -1 : 1
  const a = across ? 0 : back
  const d = across ? right : 0
  const blanket = home?.name === '兵舎' ? 0x474f61 : noise(x, y) < 0.5 ? 0x56756a : 0x903c2e
  return {
    w: Math.min(b.w, b.h),
    h: Math.max(b.w, b.h),
    angle: Math.atan2(d, a),
    blanket,
    point: (u: number, v: number) => [x + a * u - d * v, y + d * u + a * v] as const,
  }
}

export function bedstead(p: Paint, b: Prop, home?: House) {
  const { w, h, angle, blanket, point } = bedding(b, home)
  for (const s of [-1, 1]) {
    for (const t of [-1, 1])
      p.box(
        ...point(s * w * 0.44, t * h * 0.45),
        0.08,
        0.109,
        0.115,
        t === -1 ? 0.74 : 0.45,
        beam,
        0,
        angle,
      )
    p.box(...point(s * w * 0.45, 0), 0.22, 0.081, h, 0.17, oak, mat.wood, angle)
  }
  p.box(...point(0, -h * 0.46), 0.26, w, 0.086, 0.45, wood, mat.wood, angle)
  p.box(b.x, b.y, 0.27, w - 0.09, h - 0.11, 0.17, 0xcda861, 0, angle)
  p.box(...point(0, -h * 0.31), 0.44, w * 0.76, 0.32, 0.15, cream, 0, angle)
  p.box(...point(0, h * 0.18), 0.44, w + 0.01, h * 0.61, 0.096, blanket, 0, angle)
  for (const i of [0, 1])
    p.ground(...point(0, h * 0.34 + i * 0.108), 0.55, w, 0.052, cream, 0, angle)
}

let last: { key: string; model: Model } | undefined
// 頭から足までを同じ格子で切る。1 m角の寝床では膝をたたみ、肩まで布を引く。
// 背負ったままの武器と盾の形は上掛けから突き出させない。
export function sleeper(player: Player, blanket: number, short: boolean) {
  const { cloth, trim, hair, helmet } = outfit(player)
  const key = [cloth, trim, hair, helmet, blanket, short].join('/')
  if (last?.key === key) return last.model
  const length = short ? 16 : 28
  const model = carve(16, length, 8, (x, y, z) => {
    const u = Math.abs(x - 7.5)
    const head = short ? 3 : 4
    const face = y - head
    const cover = short ? 7 : 11
    if (face >= -3 && face <= 3 && u < 4 && z >= 1) {
      if (u + Math.abs(face) > 5 && (z >= 4 || u > 3)) return 0
      if (z === 7) {
        if (face === 0 && u < 1) return 0xffc589
        if (face === -2 && u < 3) return helmet ? 0xb7c7c8 : tone(hair, 1.31)
        return 0
      }
      if (z < 3 || u > 2 || face < -1 || (face === -1 && x === 6)) return helmet ? 0x708392 : hair
      if (z === 6 && face === 0 && u > 1) return dark
      if (face >= 3) return trim
      return face === 2 && u < 1 ? 0xc17b55 : 0xf2ae77
    }
    // 肩掛け、袖、胸に重ねた手。手の下で毛布の端を少し折り返す。
    if (y >= head + 2 && y <= cover + 2 && u < 6 && z < 6) {
      if (y < head + 3 && u > 4) return 0
      if (y < head + 4) return trim
      if (y < cover) return u > 4 ? tone(cloth, 0.79) : cloth
      if (!short && z >= 4 && y === cover + (x < 8 ? 0 : 1)) {
        if (u <= 2) return 0xf4b47a
        if (u < 5) return cloth
      }
    }
    if (y < cover || y >= length - 1 || u > 7) return 0
    const knee = short ? y < 12 && x > 7 : y >= 16 && y < 20
    const rise = u > 5 ? 2 : u > 4 ? 3 : knee || y <= cover + 2 ? 5 : 4
    if (z >= rise) return 0
    if (y === length - 5 || y === length - 3) return cream
    if (y === cover) return tone(blanket, 1.42)
    if (u === 3.5 || (y >= length - 6 && u < 1)) return tone(blanket, 0.78)
    return tone(blanket, u > 4 ? 0.84 : y % 5 === 0 ? 1.08 : 1)
  })
  last = { key, model }
  return model
}

export function asleep(p: Paint, g: Game, b: Prop, home?: House) {
  const { blanket, angle, point, w, h } = bedding(b, home)
  imprint(p, sleeper(g.player, blanket, h < 1.5), b.x, b.y, 0.44, angle)
  // 睡眠中も火の期限は進む。点けた松明は通路に近い足元の支柱に立てる。
  const torch = g.player.items.find((s) => s.slot === 'off' && s.item === 'torch')
  if (!torch || (torch.litUntil ?? 0) <= g.time) return
  const side = (g.player.x - b.x) * Math.cos(angle) + (g.player.y - b.y) * Math.sin(angle)
  const [x, y] = point((side < 0 ? -1 : 1) * w * 0.44, h * 0.45)
  p.box(x, y, 0.49, 0.115, 0.115, 0.61, wood)
  p.box(x, y, 0.51, 0.177, 0.177, 0.127, iron)
  p.box(x, y, 1.07, 0.174, 0.174, 0.19, 0xf0c466)
  fire(p, x, y, 1.26, true, torch.id)
}
