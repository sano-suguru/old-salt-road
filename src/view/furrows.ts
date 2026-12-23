import type { Prop } from '../game/model'
import { type Paint, tone } from './paint'
import { mat, noise } from './palette'

// 小さな土塊と刈り残しの間に、一粒播いた所だけ筋を掘り直す。
function soil(p: Paint, b: Prop, key: number, fresh: boolean) {
  const { x, y } = b
  const dry = b.stage === 1
  const earth = fresh ? 0x4a3026 : dry ? 0xd18847 : 0x845335
  p.ground(x, y, 0.012, 1, 1, fresh ? 0x302223 : 0x593724, mat.plaster)
  for (let i = 0; i < 3; i++) {
    const u = x + 0.31 * (i - 1)
    const r = noise(key, i)
    const top = 0.051 + r * 0.04
    const start = y - 0.49 + (!b.stage ? r * 0.12 : 0)
    const length = b.stage ? 0.97 : 0.82 + (1 - r) * 0.14
    const slope = b.stage ? top : top * 0.62
    const shift = b.stage ? 0.012 : (r - 0.5) * 0.105
    p.quad(
      u - 0.146,
      start,
      0.013,
      0.11,
      0,
      slope,
      shift,
      length,
      0,
      tone(earth, b.stage ? 1.28 : 1.11),
      mat.plaster,
    )
    p.quad(
      u - 0.036,
      start,
      slope + 0.013,
      0.15,
      0,
      -slope,
      shift,
      length,
      0,
      tone(earth, 0.86),
      mat.plaster,
    )
    if (fresh) {
      p.ground(u + 0.137, y - 0.18 + r * 0.25, 0.032, 0.087, 0.55 + r * 0.24, 0x71939a)
      p.ground(u + 0.137, y - 0.21 + r * 0.25, 0.038, 0.073, 0.19, 0xced2ca)
    }
    for (let j = 0; j < 3; j++) {
      const v = y + 0.29 * (j - 1) + noise(key + 4 * i, j) * 0.12 - 0.06
      if (dry) p.rod(u - 0.057, v, top + 0.012, 0.02, 0.095, 0.06, 0.089, 0xffe8a4)
      else if (!b.stage && noise(key + i, j) > 0.43)
        p.rod(u, v, top, 0.081, -0.039, 0.082, 0.058, 0xbd8947)
      const clod = noise(key + 83 + 4 * i, j)
      p.ground(
        u - 0.034 + 0.15 * clod,
        v,
        slope + 0.007,
        0.077 + 0.096 * clod,
        0.09,
        clod > 0.4 ? 0x513627 : 0xa17047,
        0,
        clod * 4,
      )
    }
  }
  if (b.stage) {
    // 畝の端に差した木切れと、播き終えた印の麻紐。
    p.rod(x - 0.42, y + 0.39, 0.02, -0.024, 0.04, 0.39, 0.105, 0x563221)
    p.rod(x - 0.44, y + 0.43, 0.29, -0.01, 0.012, 0.14, 0.092, 0xd0904b)
    p.rod(x - 0.48, y + 0.43, 0.33, 0.165, -0.042, 0.013, 0.089, 0xf9dfa0)
    p.rod(x - 0.34, y + 0.39, 0.34, 0.047, -0.01, -0.144, 0.069, 0xd5ac68)
  }
}

// 自生の穂は畦の株元から扇状に、播いた麦は畝に沿って伸びる。実るまでは穂先も緑。
export function wheat(p: Paint, b: Prop, time: number) {
  const wild = b.kind === 'grain'
  const key = Math.round(8 * b.x) * 157 + Math.round(8 * b.y)
  const span = wild ? 24 : 48
  const hours = span - ((b.ready ?? time) - time) / 3600
  // 畑では収穫時刻が入るのは湿った後だけ。未播種と刈り取り直後は同じ土に戻る。
  if (!wild) {
    soil(p, b, key, b.stage === 2 && hours < 12)
    if (b.stage !== 2 || b.ready === undefined || hours < 4) return
  } else p.ground(b.x, b.y, 0.016, 0.82, 0.76, 0x544529, mat.leaf)
  const ripe = (b.ready ?? time) <= time
  const growth = Math.min(1, hours / span)
  const cut = wild && hours < 3
  const n = wild ? 10 : 9
  for (let i = 0; i < n; i++) {
    const a = noise(key, i)
    const r = noise(key + 1, i)
    const phi = i * 2.4 + key
    const u = wild ? Math.cos(phi) * i * 0.029 : ((i % 3) - 1) * 0.31 - 0.031 + (a - 0.5) * 0.07
    const v = wild ? Math.sin(phi) * i * 0.029 : (Math.floor(i / 3) - 1) * 0.3 + (r - 0.5) * 0.09
    const x = b.x + u,
      y = b.y + v
    const z = wild ? 0.02 : 0.065
    const h = (cut ? 0.14 : ripe ? 0.78 : 0.11 + growth * 0.61) * (0.82 + r * 0.3)
    const dx = wild ? u * 0.42 : 0.047 * (a - 0.25)
    const dy = wild ? v * 0.31 : 0.028
    const stem = cut || ripe ? 0xb7893a : 0x646043
    p.rod(x, y, z, dx, dy, h, 0.062, tone(stem, 0.8 + 0.38 * a))
    if (cut) continue
    const fan = 0.11 + growth * 0.06
    const leaf = ripe ? 0x645b46 : 0x7d7853
    p.rod(
      x + dx * 0.33,
      y + dy * 0.33,
      z + h * 0.33,
      (i % 2 ? -1 : 1) * fan,
      0.03,
      0.11 + h * 0.18,
      0.069,
      leaf,
    )
    p.rod(
      x + dx * 0.52,
      y + dy * 0.52,
      z + h * 0.52,
      0.02,
      (i % 2 ? 1 : -1) * fan,
      0.14,
      0.058,
      tone(leaf, 0.72),
    )
    if (growth < 2 / 3) continue
    const tip = ripe ? 0.24 : 0.14
    p.rod(
      x + dx,
      y + dy,
      z + h - 0.025,
      0.07 + dx * 0.6,
      dy,
      tip,
      0.129,
      ripe ? tone(0xf4b345, 0.79 + a * 0.24) : 0x7b7358,
    )
    p.rod(
      x + dx * 1.35 + 0.032,
      y + dy * 1.5,
      z + h + tip * 0.51,
      0.08,
      dy,
      tip * 0.61,
      0.064,
      ripe ? tone(0xffe9a1, 0.91 + r * 0.11) : 0x8b846c,
    )
  }
}
