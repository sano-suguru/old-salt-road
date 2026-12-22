import { wreckage } from './rookery'
import { spouts } from './homestead'
import type { Prop } from '../game/model'
import { mat, noise } from './palette'
import { beam, cream, dark, iron, oak, rock, tone, wood, type Paint } from './paint'

const sides = [-1, 1]
const slate = 0x575b60,
  ash = 0xcab996,
  rust = 0x983e2d
function trace(p: Paint, b: Prop, cut: boolean) {
  if (b.id === 'roost-B-plate') {
    wreckage(p, b)
    return
  }
  const { x, y } = b
  if (b.name === '踏み石') {
    // 木戸の左右で同じ赤錆の帯が途切れる。門扉が開いても石の側柱は残す。
    for (const s of sides) {
      const u = x + s * 1.64,
        v = y + 4
      if (cut) {
        p.box(u, v, 0.02, 0.61, 0.67, 0.45, 0x91826b, mat.stone)
        p.box(u, v, 0.47, 0.72, 0.74, 0.17, slate)
        continue
      }
      p.box(u, v, 0.02, 0.61, 0.67, 2.48, 0x91826b, mat.stone)
      for (const z of [0.16, 1.71, 2.45]) p.box(u, v, z, 0.72, 0.74, 0.17, slate)
      p.box(u, v, 2.62, 0.59, 0.61, 0.21, rock, mat.stone)
      p.box(u, v, 2.83, 0.4, 0.46, 0.12, ash)
      for (const n of sides) {
        p.box(u, v + n * 0.39, 0.96, 0.4, 0.046, 1.4, rust)
        p.box(u, v + n * 0.432, 1.51, 0.25, 0.05, 0.12, cream)
        p.box(u, v + n * 0.43, 1.22, 0.09, 0.05, 0.66, cream)
      }
    }
    for (let i = -2; i <= 2; i++) {
      p.box(x + i * 0.62, y, 0.053, 0.57, 0.48, 0.054, tone(rock, 1 + i * 0.042), mat.stone)
      if (i % 2 === 0) p.ground(x + i * 0.62, y, 0.11, 0.29, 0.08, iron)
    }
    return
  }
  const dust = b.name === '石粉の爪跡'
  for (const s of sides)
    for (const i of [-1, 0, 1]) {
      const u = x + s * (dust ? 0.31 : 0.61) + i * 0.14
      const d = (dust ? 0.36 : 0.9) * (1 - Math.abs(i) * 0.25)
      p.ground(u, y - d * 0.45, 0.082, 0.09, d, dust ? cream : dark, 0, 0.2 * i)
      p.ground(u + 0.062, y - d * 0.45, 0.084, 0.038, d, ash, 0, 0.2 * i)
    }
  for (let i = 0; i < 10; i++)
    p.ground(
      x + noise(i, x) * 1.6 - 0.8,
      y - noise(i, y) * 0.45,
      0.086,
      0.066,
      0.09,
      dust ? cream : rock,
    )
}

function stall(p: Paint, b: Prop, cut: boolean) {
  const { x, y } = b
  for (const s of sides) {
    const u = x + s * 1.7
    // 藁の寝床と桶。軒を退けても繋ぎ場の並びが読める。
    for (let i = 0; i < 14; i++)
      p.ground(
        u + noise(i, u) - 0.5,
        y + 0.45 + noise(i, y),
        0.075,
        0.83,
        0.085,
        tone(0xd4a655, 0.68 + noise(u, i) * 0.5),
        0,
        i,
      )
    p.box(u, y + 1.57, 0.11, 1.06, 0.5, 0.32, wood, mat.wood)
    p.box(u, y + 1.57, 0.43, 0.9, 0.37, 0.03, dark)
    for (const n of sides) p.box(u + 0.37 * n, y + 1.57, 0.09, 0.071, 0.54, 0.37, iron)
    if (cut) continue
    const v = y - 1.92
    p.rod(u, v, 2.36, -s * 0.1, 0, -0.92, 0.06, ash)
    p.rod(u - s * 0.1, v, 1.44, s * 0.23, 0, -0.25, 0.06, ash)
    p.rod(u + s * 0.13, v, 1.19, s * 0.22, 0, 0.26, 0.06, ash)
    p.rod(u + s * 0.35, v, 1.45, -s * 0.35, 0, 0.91, 0.06, ash)
  }
  if (cut) return
  // 馬頭を切り抜いた古い看板。
  for (const sign of sides) {
    const v = y + sign * (b.h / 2 + 0.12)
    p.box(x, v, 1.63, 1.1, 0.1, 0.79, beam, mat.wood)
    p.box(x - 0.09, v + sign * 0.076, 1.73, 0.32, 0.07, 0.49, ash)
    p.box(x + 0.03, v + sign * 0.078, 2.04, 0.41, 0.07, 0.21, cream)
    p.rod(x + 0.12, v + sign * 0.08, 2.14, 0.27, 0, -0.19, 0.17, cream)
    p.rod(x - 0.06, v + sign * 0.08, 2.18, -0.07, 0, 0.16, 0.086, cream)
    p.box(x + 0.13, v + sign * 0.13, 2.13, 0.069, 0.045, 0.069, iron)
    p.box(x, v, 2.45, 0.22, 0.16, 0.46, oak)
  }
}

function thatch(p: Paint, b: Prop) {
  const { x, y, w, h } = b
  // 葺き下ろした藁の層をずらし、押縁を棟まで渡す。
  const half = h / 2 + 0.12
  p.box(x, y, 2.51, w, 0.28, 0.28, beam)
  for (const s of sides) {
    for (let i = 0; i < 6; i++) {
      const t = i / 6
      const v = y + s * half * t,
        z = 2.68 - 0.49 * t
      p.quad(
        x - w / 2 - 0.16,
        v,
        z,
        w + 0.32,
        0,
        0,
        0,
        s * (half / 6 + 0.06),
        -0.08,
        tone(0xd2a552, 0.89 - 0.035 * i + 0.15 * noise(i, y)),
        mat.wood,
        0.7,
        0.11,
      )
      const edge = v + s * (half / 6 + 0.06)
      p.box(x, edge, z - 0.163, w + 0.29, 0.08, 0.08, 0x8a562d)
    }
    p.box(x, y + s * (h / 2 - 0.05), 1.98, w, 0.28, 0.21, beam)
    for (let i = -2; i <= 2; i++) {
      const u = x + i * w * 0.217
      p.rod(u, y, 2.75, 0, s * (half + 0.12), -0.51, 0.115, dark)
      p.box(u, y + s * (half + 0.06), 2.08, 0.14, 0.23, 0.16, oak)
    }
    for (const n of sides) {
      const u = x + n * (w / 2 - 0.18),
        v = y + s * (h / 2 - 0.18)
      p.rod(u, v, 1.24, -n * 0.86, 0, 0.89, 0.16, wood)
      p.rod(u, v, 1.24, 0, -s * 0.86, 0.89, 0.16, wood)
    }
  }
}

export function roost(p: Paint, b: Prop, cut: boolean) {
  if (!b.hp && b.kind !== 'roof') return
  if (b.kind === 'sign') {
    trace(p, b, cut)
    return
  }
  const { x, y, w, h } = b
  const stable = b.name === '厩' || b.name === '厩の梁柱'
  const town = b.id.startsWith('roost-E')
  if (b.kind === 'post') {
    p.box(x, y, 0, 0.41, 0.41, 0.37, rock, mat.stone)
    p.box(
      x,
      y,
      0.37,
      0.28,
      0.28,
      cut ? 0.44 : 2.1,
      stable ? wood : ash,
      stable ? mat.wood : mat.stone,
    )
    if (!cut) p.box(x, y, 2.14, 0.5, 0.5, 0.24, stable ? beam : rock)
    return
  }
  p.ground(
    x,
    y,
    0.045,
    w + 0.08,
    h + 0.08,
    stable ? 0x805d3b : 0x958878,
    stable ? mat.road : mat.stone,
  )
  // 石畳や踏み固めた床は柱を外しても残る。落下中の屋根は破片として別に描く。
  if (!b.hp || b.falls) return
  if (town) {
    const edge = y + 0.88
    // 軒を退けても中央の足場とそこに停まる個体は残す。
    if (cut) {
      p.box(x, edge, 3.34, 1.94, 0.32, 0.16, beam)
      // 吹き抜けに足場だけ浮かないよう、倉側へ梁の断面を戻す。
      for (const s of sides) p.rod(x + s * 0.76, edge, 3.42, 0, -1.96, 0, 0.106, beam)
      return
    }
    p.box(x, edge, 3.19, 6.26, 0.39, 0.31, beam)
    for (const s of sides) {
      p.box(x + s * 2.45, y, 3.16, 0.24, 1.84, 0.25, oak)
      p.rod(x + s * 2.45, y - 0.69, 2.58, 0, 1.47, 0.62, 0.18, oak)
    }
    spouts(p, x, edge, 3.5)
  }
  if (stable) {
    stall(p, b, cut)
    if (!cut) thatch(p, b)
    return
  }
  if (cut) return
  const cap = town ? slate : 0x4d5359
  p.box(x, y, 2.34, w, h, 0.18, rock)
  p.box(x, y, 2.51, w + 0.08, h + 0.08, 0.114, cap, mat.tile)
  // 石庇の水返し。瓦の継ぎ目は遠くからも縁に沿って読める幅にする。
  for (let i = -3; i <= 3; i++) {
    p.box(
      x + (i * w) / 7,
      y,
      2.62,
      w / 7 - 0.032,
      h + 0.1,
      0.048,
      tone(cap, 1.1 + noise(i, y) * 0.24),
      mat.stone,
    )
  }

  for (const s of sides) {
    const v = y + s * (h / 2 - 0.11)
    p.box(x, v, 2.19, w, 0.19, 0.24, town ? iron : rust)
    for (let i = -2; i <= 2; i++) p.box(x + i * w * 0.185, v, 2.27, 0.13, 0.31, 0.12, ash)
    if (!town) {
      const u = x + s * (w / 2 - 0.21)
      for (const n of sides) {
        const v0 = y + n * (h / 2 - 0.17)
        p.rod(u, v0, 1.55, -s * 0.67, 0, 0.75, 0.19, ash)
        p.rod(u, v0, 1.55, 0, -n * 0.67, 0.75, 0.19, ash)
      }
      p.box(u, y, 2.58, 0.17, h + 0.18, 0.22, rock)
    }
    if (town) {
      const u = x + s * 0.7,
        edge = y + 0.88
      p.rod(u, edge, 2.3, 0, -0.51, 0.68, 0.17, rock)
      p.box(u, edge, 2.34, 0.45, 0.52, 0.91, slate, mat.stone)
      p.box(u, edge, 3.2, 0.76, 0.73, 0.29, rock, mat.stone)
      p.box(u, edge, 3.45, 0.63, 0.61, 0.06, ash)
      for (let i = 0; i < 5; i++)
        p.ground(u - 0.2 + 0.1 * i, edge - 0.18 + noise(i, x) * 0.4, 3.519, 0.066, 0.13, cream)
    }
  }
}
