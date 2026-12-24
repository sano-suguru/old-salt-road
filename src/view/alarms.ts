import { barking, flown } from '../game/alarms'
import type { Actor, Game, Pos, Prop } from '../game/model'
import { figure } from './figures'
import { mat, noise } from './palette'
import { type Paint, iron, tau, tone } from './paint'

const feather = 0x17171a

export const remnant = (b: Prop) => b.kind === 'alarm' || (b.kind === 'sign' && b.name === '遺体')

const bodies = new WeakMap<Prop, Actor>()
// 人物と同じ体を、倒れた姿勢のまま描く。伏せた死者とは、動くまで見分けが付かない。
export function likely(b: Prop) {
  let a = bodies.get(b)
  if (a) return a
  const seed = noise(b.x, b.y)
  const name =
    b.name === 'つながれた犬'
      ? '死んだ猟犬'
      : b.id === 'under-D-x0'
        ? '黒衣の遺体'
        : seed > 0.72
          ? '元衛兵'
          : '歩く死者'
  a = {
    id: b.id,
    name,
    hp: 0,
    x: b.x,
    y: b.y,
    floor: b.floor,
    home: b,
    angle: b.angle ?? seed * tau,
    items: [],
  }
  bodies.set(b, a)
  return a
}
// 沼に沈んだ遺体。背と手だけが泥水の上に出る。
const drowned = new WeakMap<Prop, Actor>()
export function floating(b: Prop, at: Pos) {
  let a = drowned.get(b)
  if (!a) {
    a = { ...likely(b), ...at, id: b.id + '-body', name: '溺死者', z: -0.17 }
    drowned.set(b, a)
  }
  return a
}
export function lying(p: Paint, g: Game, b: Prop, fade: number) {
  figure(p, g, likely(b), true, b, 0, undefined, fade)
}

export function alarm(p: Paint, g: Game, b: Prop, fade: number) {
  if (b.name === 'カラス') crows(p, g, b)
  else if (b.name === '割れた陶器') shards(p, b)
  else hound(p, g, b, fade)
}

function crows(p: Paint, g: Game, b: Prop) {
  // 地面には、群れが突いていた骨と羽が残る。
  p.ground(b.x, b.y, 0.004, 1.1, 0.8, 0x2b1b17, mat.leaf, b.x)
  for (let k = 0; k < 4; k++)
    p.rod(
      b.x - 0.3 + k * 0.16,
      b.y + noise(k, b.x) * 0.3 - 0.1,
      0.03,
      0.1,
      0.24,
      0.04,
      0.04,
      0x80786a,
    )
  const since = flown(g, b) ? (g.time - (b.ready! - 6 * 3600)) / 24 : -1
  if (since > 4) return
  const n = 3 + Math.floor(noise(b.x, b.y) * 3)
  for (let i = 0; i < n; i++) {
    const a = noise(i, b.x) * tau,
      r = 0.25 + noise(b.y, i) * 0.7
    let x = b.x + Math.cos(a) * r,
      y = b.y + Math.sin(a) * r * 0.8,
      z = 0
    const beat = Math.floor(p.seconds * 3 + i * 1.7)
    if (since < 0) {
      // 頭を下げて突き、時々跳ねる。
      const peck = noise(beat, i) > 0.6
      const turn = a + (noise(Math.floor(beat / 5), i) - 0.5) * 2
      const u = Math.cos(turn),
        v = Math.sin(turn)
      p.rod(x - u * 0.13, y - v * 0.13, 0.13, u * 0.24, v * 0.24, 0.04, 0.15, feather)
      p.rod(x - u * 0.13, y - v * 0.13, 0.14, -u * 0.13, -v * 0.13, -0.05, 0.08, feather)
      p.rod(x + u * 0.11, y + v * 0.11, 0.2, u * 0.08, v * 0.08, peck ? -0.14 : 0.06, 0.1, feather)
      p.rod(
        x + u * 0.19,
        y + v * 0.19,
        peck ? 0.06 : 0.26,
        u * 0.08,
        v * 0.08,
        -0.02,
        0.035,
        0x3d3a38,
      )
      continue
    }
    const t = Math.max(0, since - i * 0.09)
    const way = a + 0.6
    x += Math.cos(way) * t * 4.2
    y += Math.sin(way) * t * 4.2
    z = 0.2 + t * 3.1
    const flap = Math.sin((p.seconds + i) * 26) * 0.3
    const u = Math.cos(way),
      v = Math.sin(way)
    p.rod(x - u * 0.16, y - v * 0.16, z, u * 0.36, v * 0.36, 0.04, 0.12, feather)
    for (const s of [-1, 1]) p.rod(x, y, z + 0.05, -v * s * 0.42, u * s * 0.42, flap, 0.13, feather)
  }
}

function shards(p: Paint, b: Prop) {
  p.ground(b.x, b.y, 0.002, b.w, b.h, 0x2c241e, mat.leaf, b.y)
  for (let k = 0; k < 15; k++) {
    const x = b.x + (noise(k, b.x) - 0.5) * b.w,
      y = b.y + (noise(b.y, k) - 0.5) * b.h,
      s = 0.07 + noise(k, 5) * 0.12
    p.box(
      x,
      y,
      0,
      s,
      s * 0.7,
      0.03 + noise(k, 7) * 0.05,
      tone(k % 5 ? 0x7d604a : 0x8d8471, 0.7 + noise(k, 3) * 0.5),
      0,
      noise(k, 9) * 3,
    )
  }
  // 口縁の残った大きな一片で、甕だったと分かる。
  p.rod(b.x - 0.2, b.y, 0.05, 0.34, 0.1, 0.16, 0.13, 0x7d604a)
  p.rod(b.x - 0.16, b.y + 0.05, 0.12, 0.26, 0.08, 0.13, 0.06, 0x3b2e26)
}

function hound(p: Paint, g: Game, b: Prop, fade: number) {
  const awake = barking(g, b)
  const a = b.angle ?? noise(b.x, b.y) * tau
  const lunge = awake ? Math.max(0, Math.sin(p.seconds * 7)) * 0.22 : 0
  const x = b.x + Math.cos(a) * lunge,
    y = b.y + Math.sin(a) * lunge
  // 杭から首輪までの鎖。吠えている間は張り、伏せている間は床に落ちる。
  const px = b.x - Math.cos(a) * 1.05,
    py = b.y - Math.sin(a) * 1.05
  p.box(px, py, 0, 0.13, 0.13, 0.62, 0x3b2e24, mat.wood)
  p.ground(b.x, b.y, 0.003, 2.6, 2.3, 0x2a231d, mat.leaf, a)
  for (let k = 0; k < 9; k++) {
    const t = k / 9
    p.rod(
      px + (x - px) * t,
      py + (y - py) * t,
      (awake ? 0.42 : 0.04) + (awake ? Math.sin(t * 3.1) * -0.08 : 0),
      (x - px) / 11,
      (y - py) / 11,
      0,
      k % 2 ? 0.045 : 0.07,
      iron,
    )
  }
  const dog = likely(b)
  Object.assign(dog, { hp: awake ? 20 : 0, x, y, angle: a })
  figure(p, g, dog, true, dog, 0, undefined, fade)
}
