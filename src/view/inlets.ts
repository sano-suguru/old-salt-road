import type { Game } from '../game/model'
import { nearby } from '../world/space'
import { shoals, water } from '../world/terrain'
import { type Camera, type Paint, oak, beam, cream, tone, sparse } from './paint'
import { mat, noise } from './palette'

// 道を示す白布は通れる岸にだけ結ぶ。支柱を抜けば一緒に消える。
export function inlets(p: Paint, g: Game, c: Camera) {
  if (
    g.player.floor ||
    g.generatorVersion < 4 ||
    Math.abs(c.x - 2527) > 93 ||
    Math.abs(c.y - 1610) > 55
  )
    return
  const low = sparse(c)
  for (const b of nearby(g, { x: c.x, y: c.y, floor: 0 }, 55)) {
    if (!b.hp || b.name !== '白布の杭') continue
    const { x, y } = b
    p.box(x, y, -0.05, 0.26, 0.24, 0.47, beam, mat.wood)
    p.box(x, y, 2.55, 0.23, 0.23, 0.1, oak)
    // 帯の上で結んだ布を二つ折りに垂らす。堤の反対側からは短い端が見える。
    p.box(x, y, 1.81, 0.302, 0.29, 0.483, 0xfffbea, mat.plaster)
    p.box(x, y, 1.93, 0.313, 0.306, 0.087, 0xe8dec2)
    p.box(x + 0.146, y, 2.014, 0.248, 0.312, 0.239, 0xf3e7c9)
    const fold = noise(x, 59) - 0.5
    const dy = 0.058 + fold * 0.4
    const dz = -0.154 + fold * 0.29
    p.rod(x + 0.199, y, 2.128, 0.452, dy, dz, 0.274, 0xfffaed)
    p.rod(x + 0.637, y + dy, 2.128 + dz, 0.241 + fold * 0.24, 0.022, -0.303, 0.249, 0xe5e1d1)
    p.rod(x + 0.151, y + 0.02, 2.044, 0.238, -0.161, -0.511 + fold * 0.296, 0.159, 0xd5cbb9)
    if (x === 2508)
      for (let j = 0; j < 4; j++) p.box(x, y, 0.87 + j * 0.085, 0.28, 0.28, 0.077, cream, mat.wood)
  }
  // 踏み分け道の終端に小石と乾いた泥を散らし、湿った岸へ踏み跡を残す。
  for (const side of [-1, 1]) {
    const end = side === -1 ? 2488 : 2558
    if (Math.abs(c.x - end) > 48) continue
    for (let i = 0; i < 30; i++) {
      const r = noise(i, end),
        s = noise(end, i),
        t = i / 30
      const x = end + side * (4.6 * t + r - 1.6)
      const y = 1607 + (s - 0.5) * (3.9 - 2.6 * t) + 0.46 * t
      p.ground(
        x,
        y,
        -0.038,
        (0.7 + r) * (1 - 0.63 * t),
        0.2 + 0.31 * s,
        r < 0.37 ? 0x785f37 : 0x967444,
        mat.plaster,
        3 * r,
      )
      if (i % 3 === 0)
        p.box(
          x,
          y,
          -0.04,
          0.19 + 0.25 * r,
          0.13 + 0.2 * s,
          0.07 + 0.12 * r,
          r > 0.45 ? 0x8d7a5c : 0x736247,
          mat.stone,
          r * 4,
        )
    }
  }
  for (const bank of shoals) {
    if (Math.abs(c.x - bank.x) > 55) continue
    // 湾口は釣り舟と投石に空け、両側の浅い泥に葦と枯れ葉を寄せる。
    for (let x = bank.x - 6; x <= bank.x + 6; x++) {
      for (let y = 1608; y < 1614; y++) {
        const u = x + 0.5,
          v = y + 0.5
        const r = noise(x + g.seed, y),
          s = noise(y + g.seed, x)
        const wet = water(u, v, g.template, g.generatorVersion) === 'ford'
        const edge = ((u - bank.x) / bank.width) ** 2 + ((1614 - v) / bank.depth) ** 2
        if (edge > 0.75 && edge < 1.53) {
          const w = 0.6 + r * 1.4
          p.quad(
            u - w / 2,
            v - 0.63,
            wet ? -0.013 : -0.041,
            w,
            0,
            0,
            0,
            1.26,
            0,
            wet ? 0x58684a : 0x785c37,
            mat.leaf,
          )
          if (
            Math.abs(u - bank.x) > 2.4 &&
            Math.abs(u - 2504.5) > 0.72 &&
            s > 0.32 &&
            Math.abs(u - 2503.1) > 0.56
          ) {
            reed(p, u, v, r, low)
          }
        }
        if (wet && s > 0.54) {
          for (let j = 0; j < 4; j++) {
            const size = 0.13 + 0.18 * noise(x, j)
            p.box(
              x + r + 0.18 * Math.sin(j * 2),
              y + s - 0.19 * j,
              -0.01,
              size,
              size * 0.76,
              0.042,
              0x899143,
              0,
              r + j,
            )
          }
        }
      }
    }
  }
  // ひとつだけ水から堤へ向かう蹄。馬具と違い、対になった帰りの足跡はない。
  for (let n = 0; n < 7; n++) {
    const x = 2503.14 - n * 0.23 + (n % 2 ? 0.23 : -0.23),
      y = 1612.8 - n * 0.58
    const color = n < 3 ? 0x453a30 : 0x63452e
    for (const side of [-1, 1]) {
      p.ground(x + side * 0.14, y - side * 0.054, 0.029, 0.09, 0.32, color, 0, -0.38)
    }
    p.ground(x - 0.054, y - 0.14, 0.028, 0.29, 0.094, color, 0, -0.38)
  }
}
function reed(p: Paint, x: number, y: number, r: number, low: boolean) {
  for (let j = 0; j < (low ? 2 : 4) + Math.floor(r * 3); j++) {
    const u = x + noise(j, y) * 0.82 - 0.41,
      v = y + noise(x, j) * 0.95 - 0.48
    const h = (0.51 + noise(j, x + y) * 0.7) * (0.66 + r * 0.65),
      bend = 0.25 * (r + (j % 2)) - 0.12
    const green = tone(j % 3 ? 0x869243 : 0xc0a355, 0.85 + 0.4 * r)
    p.rod(u, v, 0, bend, -0.08, h, 0.071, green)
    p.rod(u, v, 0.19, -0.27, 0.12, h * 0.48, 0.081, 0x697b3e)
    if (j % 2 === 0) p.rod(u + bend, v - 0.08, h, 0.04, 0, 0.32, 0.115, 0x6d4326)
  }
}
