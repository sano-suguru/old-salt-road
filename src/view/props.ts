import { distance, type Game, type Prop, type House } from '../game/model'
import { mat, noise } from './palette'
import { type Paint, white, iron, wood, dark, oak, beam, cream, rock, tau, tone } from './paint'
import { roof, tree } from './country'
import { fire, gutter } from './weather'
import { belfry } from './belfry'
import { treatment } from './ward'

function well(p: Paint, x: number, y: number, spring: boolean) {
  for (let layer = 0; layer < (spring ? 1 : 4); layer++) {
    for (let i = 0; i < 14; i++) {
      const a = (tau * (i + 0.5 * (layer % 2))) / 14
      p.box(
        x + 0.72 * Math.cos(a),
        y + 0.72 * Math.sin(a),
        0.2 * layer,
        layer === 3 ? 0.35 : 0.29,
        0.312,
        0.193,
        tone(rock, 0.83 + noise(i, layer) * 0.28),
        0,
        a,
      )
    }
  }
  p.ground(x, y, 0.13, 1.31, 1.31, white, mat.water)
  if (spring) return
  for (const s of [-1, 1]) {
    p.box(x + s * 0.79, y, 0, 0.16, 0.2, 2.35, beam)
    p.box(x + s * 0.79, y, 1.45, 0.22, 0.24, 0.33, iron)
    p.rod(x + s * 0.79, y, 1.9, -s * 0.35, 0, 0.39, 0.11, wood)
  }
  p.box(x, y, 1.56, 2.32, 0.14, 0.13, oak)
  for (let j = 0; j < 6; j++)
    p.box(x - 0.19 + j * 0.071, y, 1.49, 0.062, 0.26, 0.28, j % 2 ? 0xc9a15d : 0xa16c37)
  p.box(x, y, 0.85, 0.067, 0.067, 0.67, cream)
  p.box(x, y, 0.69, 0.37, 0.37, 0.32, oak, mat.wood)
  p.box(x, y, 0.96, 0.41, 0.41, 0.065, iron)
  p.box(x + 1.15, y, 1.25, 0.09, 0.09, 0.41, iron)
  p.box(x + 1.26, y, 1.23, 0.34, 0.08, 0.12, oak)
  roof(p, x, y, 2.21, 1.48, 0.73, 0.52, 0x96613b)
}

function wall(p: Paint, b: Prop, home: House | undefined, cut: boolean) {
  const { x, y, w, h } = b,
    vertical = w < h,
    d = vertical ? h : w
  const angle = vertical ? Math.PI * 0.5 : 0
  const back = vertical ? p.sin : p.cos
  const near = home ? (vertical ? x - home.x : y - home.y) * back > 0 : true
  const low = near && cut
  function part(
    u: number,
    z: number,
    width: number,
    depth: number,
    height: number,
    c: number,
    m = 0,
  ) {
    p.box(x + (vertical ? 0 : u), y + (vertical ? u : 0), z, width, depth, height, c, m, angle)
  }
  if (b.kind === 'door') {
    for (const s of [-1, 1]) part((s * (d + 0.12)) / 2, 0, 0.19, 0.41, low ? 0.36 : 2.49, beam)
    if (!low) part(0, 2.13, d + 0.24, 0.44, 0.42, beam, mat.wood)
    if (b.open) {
      if (vertical) p.box(x + d / 2, y - d / 2, 0, d, 0.135, low ? 0.32 : 2.11, wood, mat.wood)
      else p.box(x - d / 2, y - d / 2, 0, 0.135, d, low ? 0.32 : 2.11, wood, mat.wood)
    } else {
      part(0, 0.05, d, 0.22, low ? 0.42 : 2.11, dark)
      for (let i = 0; i < 6; i++)
        part(
          ((i - 2.5) * d) / 6,
          0.08,
          d / 6 - 0.022,
          0.265,
          low ? 0.36 : 2.05,
          tone(oak, 0.78 + noise(i, 98) * 0.24),
        )
      for (const z of low ? [0.21] : [0.37, 1.71]) part(-d * 0.12, z, d * 0.73, 0.316, 0.108, iron)
      part(0.34 * d, low ? 0.23 : 1.03, 0.145, 0.45, 0.148, cream)
      if (b.barred || b.reinforced) part(0, low ? 0.26 : 1.04, d + 0.38, 0.49, 0.18, oak)
    }
    return
  }
  if (b.kind === 'stone') {
    part(0, 0, d, Math.min(w, h), b.name === '石壁' && !low ? 2.6 : 0.65, rock, mat.stone)
    return
  }
  part(0, 0, d, 0.31, 0.42, rock, mat.stone)
  if (low) return
  if (home?.name === '教会' && b.kind !== 'window') {
    part(0, 0.42, d, 0.31, 2.12, 0xfff4d5, mat.plaster)
    part(0, 0.44, d, 0.36, 0.11, rock)
    if (Math.floor(x + y) % 3 === 0) part(0, 0.53, 0.49, 0.342, 0.28, 0xc3ab85, mat.stone)
    return
  }
  const window = b.kind === 'window'
  const plaster =
    !!home && !['納屋', '工房', '倉庫', '製材所', '舟小屋', '作業場'].includes(home.name)
  const face = home?.name === '教会' ? 0xefe1c7 : plaster ? 0xdac398 : 0x925d38
  const m = plaster ? mat.plaster : mat.wood
  part(0, 0.42, d, 0.235, window ? 0.54 : 2.12, face, m)
  part(0, 0.45, d, 0.31, 0.134, beam)
  part(0, 2.22, d, 0.31, 0.18, beam)
  if (window) {
    part(0, 1.87, d, 0.26, 0.65, face, m)
    for (const z of [0.89, 1.88]) part(0, z, 1.15, 0.47, 0.12, beam)
    for (const i of [-1, 0, 1]) part(i * 0.46, 0.95, 0.09, 0.235, 0.96, beam)
    if (b.barred) part(0, 1, 0.91, 0.29, 0.86, wood, mat.wood)
  } else if (d > 0.66) {
    part(-d / 2, 0.54, 0.112, 0.285, 1.7, beam)
    if (plaster && Math.floor(x + y) % 3 === 0) {
      const s = back > 0 ? 0.144 : -0.144
      p.rod(
        x + (vertical ? s : -0.46),
        y + (vertical ? -0.46 : s),
        0.56,
        vertical ? 0 : 0.93,
        vertical ? 0.93 : 0,
        1.66,
        0.132,
        beam,
      )
    }
  }
}
export function prune(p: Paint, g: Game, b: Prop) {
  const off = (b.x - g.player.x) * p.cos - (b.y - g.player.y) * p.sin
  const front = (b.x - g.player.x) * p.sin + (b.y - g.player.y) * p.cos
  return Math.abs(off) < 2.9 && front > 0 && front < 8
}
export function prop(p: Paint, g: Game, b: Prop, home: House | undefined, cut: boolean) {
  const { x, y, w, h } = b,
    ripe = (b.ready ?? 0) <= g.time
  if (b.hp <= 0 && b.kind !== 'boat' && b.kind !== 'cart') {
    if (b.kind === 'wall' || b.kind === 'door')
      for (let j = 0; j < 4; j++)
        p.box(x + noise(2, j) - 0.5, y + noise(3, j) - 0.5, 0.08, 0.5, 0.136, 0.08, wood, 0, j)
    return
  }
  if (treatment(p, b, cut)) return
  if (b.name === '教会の雨樋' || b.name === '町の雨樋' || b.name === '雨樋') {
    gutter(p, g, b)
    return
  }
  switch (b.kind) {
    case 'window':
    case 'door':
    case 'wall':
    case 'stone':
      wall(p, b, home, cut)
      break
    case 'well':
      well(p, x, y, b.name === '湧水')
      break
    case 'apple':
    case 'tree': {
      tree(p, x, y, b.kind === 'apple' && ripe, prune(p, g, b))
      break
    }
    case 'hearth':
    case 'torch': {
      const torch = b.kind === 'torch'
      if (torch) {
        p.box(x, y, 0, 0.123, 0.123, 1.6, wood)
        p.box(x, y, 1.31, 0.25, 0.25, 0.29, iron)
      } else {
        p.box(x, y, 0, w, h, 0.4, rock, mat.stone)
        p.box(x, y, 0.4, w * 0.71, h * 0.71, 0.18, iron)
        for (const s of [-1, 1]) p.box(x, y, 0.58, 0.77, 0.14, 0.13, wood, 0, s * 0.5)
      }
      if (torch || (b.fuel ?? 0) > g.time) fire(p, x, y, torch ? 1.59 : 0.69)
      break
    }
    case 'shelf':
      for (const s of [-1, 1]) p.box(x + s * (w - 0.09) * 0.5, y, 0, 0.108, h, 1.69, beam)
      for (let i = 0; i < 4; i++) p.box(x, y, 0.2 + i * 0.47, w, h, 0.089, oak, mat.wood)
      for (const [i, item] of b.items.slice(0, 9).entries()) {
        const z = 0.3 + Math.floor(i / 3) * 0.47
        const u = x + w * ((i % 3) - 1) * 0.292
        p.box(
          u,
          y,
          z,
          0.26,
          0.31,
          0.215,
          item.item === 'bread' ? 0xe59439 : item.item === 'clean' ? cream : rock,
        )
        p.box(u, y, z + 0.217, 0.19, 0.26, 0.075, cream)
      }
      break
    case 'bed':
      p.box(x, y, 0.08, w, h, 0.26, wood, mat.wood)
      p.box(x, y, 0.34, w - 0.1, h - 0.11, 0.13, 0xd0ae69)
      p.box(x, y - h * 0.31, 0.47, w * 0.76, 0.36, 0.13, cream)
      p.box(x, y + h * 0.18, 0.47, w + 0.01, h * 0.61, 0.077, 0x883b2b)
      for (let i = 0; i < 2; i++) p.ground(x, y + h * 0.37 + i * 0.09, 0.56, w, 0.055, cream)
      break
    case 'crate':
      p.box(x, y, 0.08, w, h, 0.75, oak, mat.wood)
      for (const s of [-1, 1]) p.box(x + s * w * 0.32, y, 0.08, 0.08, h + 0.036, 0.789, iron)
      p.box(x, y, 0.69, w + 0.06, h + 0.06, 0.078, dark)
      break
    case 'stairs':
      p.ground(x, y, 0.105, w, h, iron)
      for (let i = 0; i < 5; i++)
        p.box(x, y - h * 0.43 + (h * i) / 5, 0.11, w - 0.09, h * 0.177, 0.089 * i + 0.055, rock)
      for (const s of [-1, 1]) p.box(x + (s * w) / 2, y, 0.06, 0.13, h, 0.6, beam)
      break
    case 'bell':
      belfry(p, g, b, home?.name === '教会' && !cut)
      break
    case 'cart':
    case 'boat': {
      const cart = b.kind === 'cart',
        a = b.angle ?? 0,
        co = Math.cos(a),
        si = Math.sin(a)
      function board(
        u: number,
        v: number,
        z: number,
        length: number,
        width: number,
        height: number,
        color: number,
      ) {
        p.box(
          x + u * co - v * si,
          y + v * co + u * si,
          z,
          length,
          width,
          height,
          color,
          mat.wood,
          a,
        )
      }
      const width = cart ? 1.24 : h
      const base = cart ? 0.48 : 0.12
      board(0, 0, base, w, width, 0.13, wood)
      for (const s of [-1, 1]) {
        board(0, s * width * 0.47, base + 0.13, w, 0.091, 0.32, oak)
        if (cart) {
          board(-w * 0.83, s * 0.36, base - 0.06, w * 0.88, 0.119, 0.1, oak)
          if ((b.stage && b.hp > 0) || s === 1) {
            for (let j = 0; j < 10; j++) {
              const phase = (j * tau) / 10,
                r = 0.42
              const u = Math.cos(phase) * r,
                v = s * width * 0.57,
                z = 0.49 + Math.sin(phase) * r
              p.rod(
                x + u * co - v * si,
                y + v * co + u * si,
                z,
                co * (Math.cos(phase + tau / 10) * r - u),
                si * (Math.cos(phase + tau / 10) * r - u),
                Math.sin(phase + tau / 10) * r + 0.49 - z,
                0.095,
                dark,
              )
              if (j % 2 === 0)
                p.rod(x - v * si, y + v * co, 0.49, co * u, si * u, z - 0.49, 0.055, oak)
            }
          }
        } else {
          board(s * w * 0.54, 0, 0.15, 0.24, width * 0.74, 0.38, beam)
          board(s * w * 0.62, 0, 0.22, 0.16, width * 0.39, 0.36, oak)
          board(s * w * 0.25, 0, 0.42, 0.23, width, 0.07, oak)
        }
      }
      if (!b.stage || !b.hp) board(0.24, 0, base + 0.15, w * 0.5, 0.15, 0.12, iron)
      if (b.items.length) board(0, 0, base + 0.15, 0.48, 0.5, 0.4, cream)
      break
    }
    case 'grave':
    case 'sign':
    case 'post': {
      if (b.kind === 'sign' && b.name === '桟橋') break
      const grave = b.kind === 'grave'
      p.box(
        x,
        y,
        0,
        grave ? 0.45 : 0.17,
        0.18,
        b.kind === 'post' ? 2.59 : 1.44,
        grave ? rock : wood,
      )
      if (b.kind !== 'post') p.box(x, y, 1, grave ? 0.87 : 1.37, 0.245, 0.26, grave ? rock : oak)
      break
    }
    case 'floor':
      p.box(x, y, -0.07, 1, 1, 0.15, oak, mat.wood)
      break
    case 'roof':
      if (b.falls) p.ground(x, y, 0.112, 1.32, 1.32, 0xff8032, mat.ring)
      else if (distance(b, g.player) > 3) p.box(x, y, 2.5, 1, 1, 0.125, wood, mat.tile)
      break
    case 'bag':
      if (!b.items.length) break
      p.box(x, y, 0.08, 0.46, 0.46, 0.36, 0xa86e35, mat.wood)
      p.box(x, y, 0.4, 0.27, 0.27, 0.091, dark)
      p.box(x, y, 0.49, 0.36, 0.24, 0.134, 0xc09858)
      break
    case 'straw':
    case 'grain':
    case 'field': {
      const tall = b.kind !== 'field' || !!b.stage
      if (b.kind === 'field') p.ground(x, y, 0.01, 1, 1, 0x805333, mat.wood)
      if (tall)
        for (let i = 0; i < 18; i++) {
          const u = x + noise(i, 23) - 0.5,
            v = y + noise(i, 54) - 0.5
          p.rod(u, v, 0, 0.1, 0.03, ripe ? 0.71 : 0.31, 0.066, ripe ? 0xedba50 : 0x709847)
          if (ripe) p.box(u + 0.1, v, 0.69, 0.096, 0.11, 0.19, cream)
        }
      break
    }
    case 'rock':
    case 'scrap':
    case 'log':
    case 'branch':
      if (ripe) {
        const stone = b.kind === 'rock' || b.kind === 'scrap',
          stick = b.kind === 'branch'
        for (let i = 0; i < 3; i++)
          p.box(
            x + i * 0.127,
            y + noise(23, i) * 0.16,
            0.036 + i * 0.066,
            stone ? 0.29 : stick ? 0.73 : 1.47,
            stone ? 0.27 : stick ? 0.08 : 0.31,
            stick ? 0.106 : 0.22,
            stone ? rock : wood,
            0,
            i * 0.37,
          )
      }
      break
    case 'fish':
      p.box(x, y, 0.05, 0.6, 0.53, 0.33, oak, mat.wood)
      if (b.ready && ripe) p.box(x, y, 0.4, 0.46, 0.13, 0.11, 0xb3d7cf)
      break
    case 'facility':
    case 'loom':
      p.box(x, y, 0.09, w, h, 1.09, wood, mat.wood)
      p.box(x, y, 1.17, w + 0.09, h + 0.09, 0.22, iron)
      for (const s of [-1, 1]) p.box(x + s * 0.36, y, 0.24, 0.108, 0.125, 1.41, oak)
      if (b.kind === 'loom') {
        for (let i = 0; i < 7; i++)
          p.box(x - 0.24 + i * 0.08, y + 0.2, 0.6, 0.046, 0.07, 1.12, cream)
      } else {
        const phase = b.stage ? p.seconds : 0
        p.sprite(x, y + h * 0.55, 0.4, 1.26, 1.42, oak, mat.ring)
        for (let i = 0; i < 6; i++)
          p.rod(
            x,
            y + h * 0.55,
            1.11,
            0.61 * Math.cos(phase + (i * tau) / 6),
            0,
            0.63 * Math.sin(phase + (i * tau) / 6),
            0.094,
            oak,
          )
        if (b.name === 'ふいご' && b.stage) {
          p.ground(x, y + 2, 0.12, 1.2, 3, 0xffbc45, mat.ring)
          if (b.stage === 2)
            for (let i = 0; i < 8; i++)
              p.sprite(x, y + 0.5 + i * 0.38, 0.14, 1.1, 1.4 + noise(i, 2), white, mat.glow)
        }
      }
      break
  }
}
