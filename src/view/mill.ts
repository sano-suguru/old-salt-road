import { vent } from '../game/heat'
import { work } from '../game/items'
import type { Game, Prop } from '../game/model'
import { mat, noise } from './palette'
import { type Paint, wood, iron, oak, cream, tau, white, beam, rock, dark } from './paint'

const signs = [-1, 1]
function currentOrder(g: Game, name: string) {
  const task = work(g)
  return task?.name === name ? 1 - task.left / task.total : 0
}

// 軸が壁に入るよう水輪の二面を YZ 平面に立てる。壊れた羽板は補修まで掛けない。
function wheel(p: Paint, b: Prop, phase: number) {
  const { x, y } = b
  const z = 1.54,
    r = 1.33
  p.ground(x - 2.05, y, 0.014, 6.12, 3.11, 0x8dbdc2, mat.water)
  if (b.w >= 1.25) {
    // 西岸の細道に板を渡す。軸受けを避け、足下に水をのぞかせる。
    for (let i = 0; i < 12; i++) {
      const v = y - 1.65 + i * 0.3
      p.box(x - 1.2875, v, 0.035, 1.325, 0.277, 0.06, i % 3 ? oak : wood, mat.wood)
      for (const d of [-1.77, -0.83]) p.box(x + d, v, 0.095, 0.058, 0.07, 0.012, iron)
    }
  }
  for (const s of signs) {
    p.box(x - 1.49, y + s * 1.64, 0, 4.81, 0.22, 0.083, rock, mat.stone)
    p.box(x + s * 0.77, y, 0.06, 0.23, 0.34, 1.78, beam)
    p.rod(x + s * 0.77, y, 1.43, 0, -0.99, -1.28, 0.17, wood)
    p.box(x + s * 0.77, y, z - 0.32, 0.34, 0.57, 0.51, iron)
  }
  p.box(x + 0.89, y, z - 0.15, 3.81, 0.29, 0.3, oak)
  for (let i = 0; i < 16; i++) {
    const a = phase + (tau * i) / 16,
      u = r * Math.cos(a),
      v = r * Math.sin(a)
    for (const s of signs) {
      const side = x + 0.43 * s
      if (i % 2 === 0) p.rod(side, y, z, 0, u, v, 0.157, wood)
      p.rod(
        side,
        y + u,
        z + v,
        0,
        r * Math.cos(a + tau / 16) - u,
        r * Math.sin(a + tau / 16) - v,
        0.19,
        oak,
      )
    }
    if (!b.stage && (i === 1 || i === 2)) continue
    p.quad(
      x - 0.56,
      y + u * 0.93,
      z + v * 0.93,
      1.12,
      0,
      0,
      0,
      u * 0.24,
      v * 0.24,
      i % 2 ? wood : beam,
      mat.wood,
      0.14,
      0.041,
    )
    p.rod(x - 0.56, y + u * 1.17, z + v * 1.17, 1.12, 0, 0, 0.093, i === 1 || i === 2 ? cream : oak)
  }
}

function saw(p: Paint, b: Prop, phase: number) {
  const { x, y } = b
  for (const s of signs) {
    p.box(x + s * 0.94, y, 0.11, 0.24, 1.15, 0.71, beam)
    p.box(x, y + s * 0.44, 0.77, 2.79, 0.24, 0.22, oak)
    p.box(x + 0.23, y + s * 0.57, 0.78, 0.16, 0.21, 1.82, beam)
  }
  p.box(x + 0.23, y, 2.49, 0.27, 1.44, 0.18, wood)
  const stroke = 0.19 * Math.sin(phase * 9)
  for (const h of [0.56, 2.11]) p.box(x + 0.23, y, h + stroke, 0.22, 1.21, 0.12, wood)
  p.box(x + 0.23, y, 0.63 + stroke, 0.077, 0.27, 1.51, 0x9babb0)
  for (let i = 0; i < 8; i++) p.box(x + 0.17, y, 0.72 + i * 0.17 + stroke, 0.083, 0.23, 0.078, iron)
  if (phase) {
    p.box(x, y, 0.97, 2.35, 0.58, 0.51, wood, mat.wood)
    for (const s of signs) p.box(x + 1.18 * s, y, 1, 0.062, 0.49, 0.46, cream)
  } else if (b.ready) {
    for (let i = 0; i < 3; i++) p.box(x, y - 0.28 + i * 0.29, 0.98, 2.31, 0.27, 0.16, oak, mat.wood)
  } else if (!b.stage) p.box(x - 0.21, y, 0.91, 0.25, 1.34, 0.39, wood)
}

function crank(p: Paint, x: number, y: number, z: number, phase: number) {
  for (let j = 0; j < 8; j++) {
    const a = phase + (j * tau) / 8,
      u = Math.cos(a) * 0.54,
      v = Math.sin(a) * 0.54
    p.rod(x, y, z, u * 1.29, 0, v * 1.29, 0.108, oak)
    p.rod(
      x + u,
      y,
      z + v,
      Math.cos(a + tau / 8) * 0.54 - u,
      0,
      Math.sin(a + tau / 8) * 0.54 - v,
      0.14,
      beam,
    )
  }
  p.box(x, y, z - 0.11, 0.23, 0.37, 0.24, iron)
}

function sluice(p: Paint, b: Prop, t: number) {
  const { x, y } = b
  p.ground(x, y, 0.014, 1.44, 2.37, 0x96beba, mat.water)
  for (const s of signs) {
    p.box(x + s * 0.79, y, 0, 0.27, 2.61, 0.31, rock, mat.stone)
    p.box(x + s * 0.79, y, 0.04, 0.24, 0.41, 1.69, beam)
  }
  p.box(x, y, 1.31, 1.84, 0.24, 0.24, oak)
  p.box(x, y, 0.05 + t, 1.47, 0.16, 0.91, wood, mat.wood)
  p.box(x, y, 0.91 + t, 1.58, 0.21, 0.13, iron)
  crank(p, x, y + 0.29, 1.39, t * tau * 2.31)
}

function lift(p: Paint, g: Game, b: Prop) {
  const { x, y } = b
  const source = b.ready
    ? b
    : g.props.find((a) => a.name === b.name && a.floor !== b.floor && a.ready)
  const travel = source?.ready ? Math.max(0, Math.min(1, (source.ready - g.time) / 300)) : 1
  const phase = source ? (source === b ? 1 - travel : travel) : 0
  p.ground(x, y, 0.1, 1.52, 1.63, iron)
  for (const s of signs) p.box(x + s * 0.84, y, 0.07, 0.21, 0.27, 2.54, beam)
  p.box(x, y, 2.46, 2.07, 0.31, 0.23, oak)
  crank(p, x + 0.84, y + 0.28, 1.48, tau * phase * 3.75)
  const z = 0.17 + phase * 1.46
  p.box(x, y, z, 1.31, 1.33, 0.18, wood, mat.wood)
  if (b.items.length || source) p.box(x, y, z + 0.19, 0.93, 0.77, 0.53, oak, mat.wood)
  for (const s of signs) p.rod(x + 0.59 * s, y, z + 0.16, -0.22 * s, 0, 2.31 - z, 0.09, cream)
}

function bellows(p: Paint, b: Prop) {
  const { x, y } = b
  p.box(x, y, 0.06, 1.29, 1.25, 0.57, rock, mat.stone)
  const puff = b.stage === 2 ? 0.31 : 0.58
  for (let i = 0; i < 5; i++)
    p.box(x, y, 0.64 + (i * puff) / 5, i % 2 ? 0.8 : 0.99, 1.11, puff / 5, i % 2 ? dark : wood)
  p.box(x, y, 0.64 + puff, 1.18, 1.19, 0.159, oak)
  p.box(x, y + 0.68, 0.62, 0.41, 0.53, 0.27, iron)
  p.rod(x, y, 0.7 + puff, 0, -1.18, 0.29, 0.119, beam)
  if (!b.stage) return
  for (const s of signs)
    p.ground(
      x + s * vent.half,
      y + vent.offset + vent.length / 2,
      0.12,
      Math.max(1 / p.k, 0.076),
      vent.length,
      white,
      mat.warning,
    )
  for (let i = 0; i < 9; i++) {
    const t = ((Math.floor(p.seconds * 8) / 8) * 1.76 + i / 9) % 1
    ;(p.air ?? p).sprite(
      x + (noise(i, 3) - 0.5) * 0.85,
      y + vent.offset + t * vent.length,
      0.16 + t * 0.61,
      b.stage === 2 ? 0.74 : 0.21,
      b.stage === 2 ? 0.89 : 0.34,
      white,
      mat.smoke,
    )
  }
}

export function machinePhase(p: Paint, g: Game, b: Prop) {
  return b.ready && b.ready > g.time ? (Math.floor(p.seconds * 12) + 1) / 12 : 0
}

export function machine(p: Paint, g: Game, b: Prop) {
  const { x, y } = b
  const phase = machinePhase(p, g, b)
  switch (b.name) {
    case '水車':
      wheel(p, b, phase)
      return
    case '製材台':
      saw(p, b, phase)
      return
    case '巻き上げ場':
      lift(p, g, b)
      return
    case 'ふいご':
      bellows(p, b)
      return
    case '取水板':
      sluice(p, b, b.open ? 1 : 0)
      return
    case '堤ハンドル':
      sluice(p, b, b.open ? 1 : currentOrder(g, '堤のハンドルを回す'))
      return
    case '城門':
    case '地下倉の横木': {
      const q = b.open ? 1 : currentOrder(g, b.name === '城門' ? '門の閂を引く' : '横木を抜く')
      // 城門の閂は台ごと溝を滑る。開けたあとに荷車の真下に柱を残さない。
      const sliding = b.name === '城門'
      const base = x + (sliding ? q * 1.96 : 0)
      if (sliding) for (const s of signs) p.ground(x + 1, y + s * 0.13, 0.083, 3.18, 0.08, iron)
      for (const s of signs) p.box(base + s * 0.43, y, 0.08, 0.21, 0.35, 1.21, beam)
      const bar = sliding ? base : x + q * 0.89
      p.box(bar, y, 0.92, 1.61, 0.24, 0.24, oak)
      for (const d of [-0.72, -0.49, 0.52]) {
        p.box(bar + d, y, 0.9, 0.109, 0.31, 0.277, iron)
        p.box(bar + d, y, 1.175, 0.066, 0.075, 0.037, cream)
      }
      p.box(bar + 0.64, y, 0.81, 0.17, 0.29, 0.54, iron)
      p.box(bar + 0.64, y, 1.34, 0.21, 0.31, 0.125, cream)
      return
    }
    case '点検廊の鎖':
      for (let i = 0; i < 10; i++)
        p.box(
          x + (i - 5) * 0.126,
          y,
          b.open ? 0.1 : 0.84 + Math.abs(i - 5) * 0.07,
          i % 2 ? 0.17 : 0.12,
          0.15,
          i % 2 ? 0.12 : 0.22,
          iron,
        )
      return
  }
  if (b.kind === 'loom') {
    for (const s of signs) p.box(x + s * 0.59, y, 0.07, 0.14, 0.42, 1.68, wood)
    for (const z of [0.41, 1.62]) p.box(x, y, z, 1.27, 0.24, 0.17, oak)
    for (let i = 0; i < 11; i++) p.box(x - 0.45 + i * 0.09, y, 0.49, 0.049, 0.051, 1.19, cream)
    p.box(x, y, 0.47, 0.95, 0.084, 0.43, 0xefdea5)
    p.box(x + Math.sin(phase * 8) * 0.29, y + 0.12, 0.89, 0.39, 0.16, 0.12, wood)
  } else p.box(x, y, 0.04, b.w, b.h, 0.78, wood, mat.wood)
}
