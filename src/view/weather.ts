import type { Game, House, Prop } from '../game/model'
import { limit } from './pixels'
import { mat, noise } from './palette'
import { type Paint, type Camera, white, cream, tau } from './paint'

export function fire(p: Paint, x: number, y: number, z: number) {
  const flame = Math.floor(p.seconds * 12 + x + y)
  p.lamp(x, y, z, p.flash ? 0.89 + noise(flame, 14) * 0.11 : 0.95)
  const colors = [0xb93610, 0xe3550c, 0xff9221, 0xffd334, 0xffffae]
  for (let i = 0; i < 5; i++) {
    const drift = (noise(flame, i) - 0.5) * 0.29
    p.rod(x, y, z, 0.07 + drift, 0.03, 0.33 + noise(flame + i, 13) * 0.46, 0.145, colors[i]!)
  }
  p.sprite(x, y, z, 0.19, 0.28, 0xfffb91)
}
export function smoke(p: Paint, x: number, y: number, z: number) {
  const t = Math.floor(p.seconds * 8) / 8
  for (let i = 0; i < 4; i++) {
    const progress = (t * 0.63 + 0.25 * i) % 1
    const drift = progress * progress * 0.84 + 0.139 * noise(i, 14)
    const size = progress * 0.81 + 0.21
    p.sprite(x + drift, y, z + 0.42 + progress * 1.71, size, size, 0x767263, mat.glow)
    p.sprite(x + drift, y + 0.11, z + progress * 1.23, 0.066, 0.104, 0xf3991b)
  }
}
export function gutter(p: Paint, g: Game, b: Prop) {
  const { x, y } = b
  const z = b.name === '教会の雨樋' ? 3.26 : 2.5
  const run = b.open ? 3 : 0
  p.rod(x, y, z, run, 0, -0.29, 0.187, 0x536b65)
  p.rod(x, y, z, 0, 0, -z + 0.58, 0.084, 0x473824)
  p.box(x, y, 0.58, 0.22, 0.22, 0.27, 0xb37a45)
  if (g.weather !== '雨') return
  const phase = (g.tick % 90) / 90
  p.ground(x + run, y, 0.048, 0.86, 0.65, 0x547978, mat.leaf)
  if (phase > 0.8) {
    const fall = (phase - 0.8) * 5
    p.rod(x + run, y, (z - 0.29) * (1 - fall * fall), 0, 0, 0.28, 1 / p.k, white)
  } else if (phase > 0.43) {
    p.sprite(x + run, y, z - 0.41, 0.065, 0.18 * (phase - 0.42) * 2.5, 0xbcceda)
  }
}
export function weather(p: Paint, g: Game, c: Camera, homes: House[], arcade?: Prop) {
  const budget = limit[c.low || (c.level ?? 0) > 0 ? 'low' : 'normal']
  let n = 0
  for (let i = g.noises.length - 1; i >= 0 && n < budget.particles; i--) {
    const s = g.noises[i]!
    if (s.floor !== g.player.floor || Math.abs(s.x - c.x) > 36 || Math.abs(s.y - c.y) > 36) continue
    const age = (g.tick - s.tick + c.alpha) / 30
    if (age > 0.73) continue
    const splash = s.name.includes('水') || s.name.includes('汲')
    const chip = s.name.includes('割') || s.name.includes('壊')
    const spark = s.name.includes('盾') || s.name.includes('弾')
    if (!splash && !chip && !spark) continue
    for (let j = 0; j < 9; j++) {
      const angle = (j * tau) / 9,
        dist = age * (0.8 + noise(j, i))
      const z = (s.name === '落水' ? 0.05 : 0.78) + age * noise(i, j) * 2.14 - age * age * 4
      if (z < 0) continue
      p.sprite(
        s.x + dist * Math.cos(angle),
        s.y + dist * Math.sin(angle),
        z,
        0.09,
        0.145,
        splash ? (j % 2 ? white : 0x98cbd6) : chip ? 0xad7236 : cream,
      )
      n++
    }
  }
  if (g.weather !== '雨' || g.player.floor) return
  for (let i = 0; i < budget.rain; i++) {
    const u = ((noise(i, 33) - 0.5) * 660) / p.k,
      v = ((noise(i, 79) - 0.5) * 650) / p.k
    const t = (p.seconds * 1.81 + noise(i, 71)) % 1
    const x = c.x + p.cos * u + p.sin * v + t * 0.57,
      y = c.y - p.sin * u + p.cos * v
    if (
      arcade &&
      arcade.hp > 0 &&
      Math.abs(x - arcade.x) < arcade.w / 2 &&
      Math.abs(y - arcade.y) < arcade.h / 2
    )
      continue
    if (homes.some((b) => Math.abs(x - b.x) < b.w / 2 + 0.32 && Math.abs(y - b.y) < b.h / 2 + 0.32))
      continue
    p.rod(x, y, (1 - t) * 5, 0.047, 0, -0.198, 1 / p.k, 0xadc5ca)
  }
}
