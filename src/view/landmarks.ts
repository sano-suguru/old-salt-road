import type { Prop } from '../game/model'
import { height } from '../world/elevation'
import { boulder } from './bluffs'
import { mat, noise } from './palette'
import { type Paint, cream, iron, oak, tau, tone, wood } from './paint'
import { taper } from './weather'
import { snag } from './snag'
import { tint } from './anatomy'
import { once } from './carvings'
import { frame } from './rig'
import { join, limb, mottle, sculpt } from './sculpt'

const wax = 0xd0bc92
const rope = 0xd7b985

// 斧で伐った切り株。受け口へ傾いた切り口に年輪が見え、折れ残った縁が立つ。
const stump = (kind: number) =>
  once('stump/' + kind, () => {
    const h = 0.3 + noise(kind, 3) * 0.24,
      r = 0.29 + noise(kind, 5) * 0.07
    const roots = Array.from({ length: 6 }, (_, i) => {
      const a = (i * tau) / 6 + noise(kind, i) * 0.6,
        l = 0.46 + noise(kind, i + 9) * 0.2
      return limb(
        Math.cos(a) * r * 0.5,
        Math.sin(a) * r * 0.5,
        0.15,
        Math.cos(a) * l,
        Math.sin(a) * l,
        -0.06,
        0.1,
        0.035,
      )
    })
    const top = (x: number, y: number) =>
      h +
      0.22 * x +
      0.03 * Math.sin(y * 21 + kind) +
      (x < -r * 0.72 ? 0.1 + 0.05 * Math.sin(y * 40) : 0)
    const bark = join(0.1, limb(0, 0, -0.1, 0, 0, 1, r * 1.12, r * 0.94), ...roots)
    return sculpt(
      1 / 32,
      [-0.7, -0.7, -0.08],
      [0.7, 0.7, 0.76],
      [
        {
          field: (x, y, z) => Math.max(bark(x, y, z), (z - top(x, y)) * 0.7),
          ink: (x, y, z, depth) => {
            const ring = Math.hypot(x - 0.03, y + 0.02) * 46 + mottle(x, y, z, 9, kind) * 2.4
            const core = Math.hypot(x, y) < r * 0.9 && z > top(x, y) - 0.05
            if (core)
              return tint(
                0x5f564a,
                (Math.sin(ring) > 0.35 ? 0.72 : 1) - mottle(x, y, 0, 5, 3) * 0.3,
              )
            const groove = Math.sin(Math.atan2(y, x) * 17 + mottle(x, y, z, 7, kind) * 5)
            return tint(0x352e27, (groove > 0.4 ? 0.62 : 0.98) - (depth > 0.04 ? 0.2 : 0))
          },
        },
      ],
    )
  })

// 地形ごとの目印。どれも動かないので、周りの地面と一緒に焼き付ける。
export function landmark(p: Paint, b: Prop, cut: boolean) {
  const { x, y } = b
  const r = noise(x * 3, y * 5),
    s = noise(y * 7, x * 2)
  // 長い物は、占める長方形の長い辺に沿わせる。
  const turn = b.h > b.w ? Math.PI / 2 : 0,
    long = Math.max(b.w, b.h),
    short = Math.min(b.w, b.h),
    u = Math.cos(turn),
    v = Math.sin(turn)
  switch (b.name) {
    case '切り株': {
      p.ground(x, y, -0.05, 1.7, 1.5, 0x52463b, mat.leaf, r * tau)
      p.volumes.put(
        stump(Math.floor(r * 4)),
        frame(x, y, p.hills ? height(x, y) : 0, s * tau),
        {},
        0.92 + s * 0.22,
      )
      // 伐った斧が、ところどころに刺さったまま残る。
      if (s > 0.86) p.rod(x + 0.1, y, 0.4, -0.36, 0.1, 0.5, 0.06, oak)
      if (s > 0.86) p.box(x + 0.09, y, 0.34, 0.24, 0.05, 0.13, iron)
      return
    }
    case '倒木': {
      const c = tone(0x716050, 0.8 + r * 0.4),
        way = r < 0.5 ? 1 : -1
      p.ground(x, y, -0.05, long * 1.2, 1.2, 0x2b2520, mat.leaf, turn)
      p.rod(
        x - (u * long * way) / 2,
        y - (v * long * way) / 2,
        0.16,
        u * long * way,
        v * long * way,
        0.07,
        0.36,
        c,
      )
      for (let i = 0; i < 5; i++) {
        const t = (i / 5 - 0.32) * long * way,
          a = turn + (i % 2 ? 1 : -1) * (0.7 + noise(i, x) * 0.7) + (way < 0 ? Math.PI : 0),
          l = 0.4 + noise(y, i) * 0.8
        p.rod(
          x + u * t,
          y + v * t,
          0.24,
          Math.cos(a) * l,
          Math.sin(a) * l,
          0.2 + noise(i, y) * 0.6,
          0.075,
          c,
        )
      }
      for (let i = 0; i < 5; i++) {
        const a = (i * tau) / 5
        p.rod(
          x - (u * long * way) / 2,
          y - (v * long * way) / 2,
          0.22,
          -v * Math.cos(a) * 0.5 - u * way * 0.14,
          u * Math.cos(a) * 0.5 - v * way * 0.14,
          Math.max(-0.2, Math.sin(a) * 0.55),
          0.08,
          tone(c, 0.8),
        )
      }
      return
    }
    case '縄の下がる木': {
      snag(p, x, y, 1.12, cut, b)
      if (cut) return
      // 低い横枝に、輪を結んだ縄が残る。輪の下には踏み台の丸太が転がる。
      const a = r * tau,
        cu = Math.cos(a),
        cv = Math.sin(a)
      p.rod(x, y, 2.55, cu * 1.9, cv * 1.9, 0.36, 0.14, 0x65574b)
      const n = 1 + Math.floor(s * 3)
      for (let i = 0; i < n; i++) {
        const t = 1.75 - i * 0.52,
          px = x + cu * t,
          py = y + cv * t,
          top = 2.55 + t * 0.19,
          end = 1.25 + noise(i, x) * 0.6
        p.rod(px, py, top, 0, 0, end - top, 0.04, rope)
        if (noise(y, i) < 0.25) continue
        for (let k = 0; k < 6; k++) {
          const m = (k * tau) / 6,
            q = ((k + 1) * tau) / 6
          p.rod(
            px + Math.sin(m) * 0.13 * p.cos,
            py - Math.sin(m) * 0.13 * p.sin,
            end - 0.17 + Math.cos(m) * 0.17,
            (Math.sin(q) - Math.sin(m)) * 0.13 * p.cos,
            -(Math.sin(q) - Math.sin(m)) * 0.13 * p.sin,
            (Math.cos(q) - Math.cos(m)) * 0.17,
            0.04,
            rope,
          )
        }
      }
      p.box(x + cu * 1.6, y + cv * 1.6 + 0.2, -0.05, 0.42, 0.3, 0.28, 0x867059, mat.shake, r)
      return
    }
    case '空の巣箱': {
      const lean = (r - 0.5) * 0.5
      p.rod(x, y, -0.06, lean, 0, 1.9, 0.1, 0x75624e)
      const px = x + lean
      p.box(px, y, 1.5, 0.34, 0.3, 0.4, tone(oak, 0.75), mat.wood)
      p.box(px, y + 0.155, 1.64, 0.13, 0.01, 0.13, 0x0c0a09)
      p.box(px, y, 1.9, 0.46, 0.44, 0.05, 0x5c4d40, mat.wood)
      // 蓋の外れた箱から、古い巣が垂れている。
      for (let i = 0; i < 4; i++)
        p.rod(
          px - 0.1 + i * 0.07,
          y + 0.17,
          1.62,
          0.02,
          0.03,
          -0.16 - noise(i, x) * 0.18,
          0.025,
          0xbea97e,
        )
      return
    }
    case '大蝋燭': {
      p.ground(x, y, -0.045, 2.1, 1.7, 0xbeab8a, mat.leaf, r * tau)
      p.ground(x, y, -0.035, 1.3, 1.1, 0xb0a082, mat.leaf, s * tau)
      const n = p.simple ? 5 : 9
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + r * tau,
          d = Math.sqrt(i / n) * 0.62,
          px = x + Math.cos(a) * d,
          py = y + Math.sin(a) * d * 0.85,
          h = (0.95 + r * 0.7) * (1 - d * 0.95) * (0.65 + noise(i, x) * 0.5),
          w = 0.13 + noise(y, i) * 0.12
        const c = tone(wax, 0.72 + noise(i, y) * 0.34)
        p.box(px, py, -0.05, w, w, h, c, mat.plaster, a)
        p.box(
          px + w * 0.35,
          py,
          -0.05,
          w * 0.5,
          w * 0.6,
          h * (0.4 + noise(x, i) * 0.4),
          c,
          mat.plaster,
          a,
        )
        p.box(px, py, h - 0.06, 0.03, 0.03, 0.08, 0x17120f)
      }
      return
    }
    case '名を刻んだ石':
      p.box(x, y, -0.06, b.w, b.h, 0.55 + r * 0.45, tone(0xa69b88, 0.8 + s * 0.3), mat.plaster)
      p.box(x, y, 0.46 + r * 0.45, b.w * 0.8, b.h * 0.9, 0.12, 0xbbaf96, mat.plaster)
      for (let i = 0; i < 4; i++) {
        const z = 0.18 + i * 0.09,
          l = long * (0.45 + noise(i, x) * 0.25)
        if (turn) p.box(x + short / 2, y, z, 0.012, l, 0.025, 0x26221d)
        else p.box(x, y + short / 2, z, l, 0.012, 0.025, 0x26221d)
      }
      for (let i = 0; i < 3; i++)
        p.box(
          x - 0.24 + i * 0.22,
          y + b.h / 2 + 0.16,
          -0.05,
          0.08,
          0.08,
          0.1 + noise(i, y) * 0.18,
          wax,
        )
      return
    case '折れた旗': {
      const l = (r - 0.5) * 0.9
      p.rod(x, y, -0.06, l, 0.1, 2.3 - s * 0.7, 0.07, 0x85694e)
      const top = 2.2 - s * 0.7,
        px = x + l * 0.94
      const c = r < 0.4 ? 0x854740 : r < 0.7 ? 0x5e636a : 0x8d7c52
      for (let i = 0; i < 5; i++)
        p.box(
          px + 0.1 + i * 0.12,
          y + 0.1,
          top - 0.5 - i * 0.07 - noise(i, x) * 0.34,
          0.115,
          0.03,
          0.5 + noise(i, x) * 0.34,
          tone(c, 0.75 + noise(y, i) * 0.4),
          mat.plaster,
        )
      return
    }
    case '剣の墓標':
      p.box(x, y - 0.1, -0.06, 1.1, 0.6, 0.13, 0x655447, mat.leaf, r)
      p.rod(x, y, 0.02, (r - 0.5) * 0.2, 0, 0.72, 0.07, 0xc4c4bb)
      p.rod(x + (r - 0.5) * 0.2 - 0.17, y, 0.7, 0.34, 0, (s - 0.5) * 0.1, 0.06, iron)
      p.rod(x + (r - 0.5) * 0.2, y, 0.72, (r - 0.5) * 0.06, 0, 0.2, 0.06, 0x654d3b)
      if (s > 0.5) p.box(x + 0.02, y + 0.03, 0.66, 0.26, 0.24, 0.2, 0x9d9d96)
      return
    case '拒馬': {
      p.rod(x - (u * long) / 2, y - (v * long) / 2, 0.55, u * long, v * long, 0.04, 0.14, oak)
      const n = 7
      for (let i = 0; i < n; i++) {
        const t = ((i + 0.5) / n - 0.5) * long,
          side = i % 2 ? 1 : -1,
          l = noise(i, x) < 0.25 ? 0.5 : 1
        p.rod(
          x + u * t - v * side * -0.45,
          y + v * t + u * side * -0.45,
          -0.05,
          -v * side * 0.95 * l,
          u * side * 0.95 * l,
          1.25 * l,
          0.075,
          tone(wood, 0.9),
        )
      }
      if (r > 0.6) p.box(x, y, 0.28, 0.3, 0.3, 0.4, 0x81443d, mat.plaster, r * 3)
      return
    }
    case '炭焼きの窯跡': {
      // 土を被せた木の山が崩れ、中から焼けた物の骨が見える。
      p.ground(x, y, -0.05, 3.9, 3.5, 0x14110f, mat.leaf, r)
      for (let i = 0; i < 22; i++) {
        const a = i * 2.4,
          d = 1.15 * Math.sqrt(noise(i, 3)),
          open = Math.cos(a - r * tau) > 0.55
        p.rod(
          x + Math.cos(a) * d,
          y + Math.sin(a) * d,
          -0.05,
          -Math.cos(a) * d * 0.72,
          -Math.sin(a) * d * 0.72,
          open ? 0.35 : 1.25 + noise(i, 7) * 0.3,
          0.15,
          tone(0x2b2522, 0.7 + noise(7, i) * 0.8),
        )
      }
      for (let i = 0; i < 10; i++) {
        const a = r * tau + 1.2 + (i / 10) * 4.2
        boulder(p, x + Math.cos(a) * 1.05, y + Math.sin(a) * 1, -0.1, 0.3, 0.42, i, 0.9, 0x3a322b)
      }
      const a = r * tau,
        bx = x + Math.cos(a) * 1.3,
        by = y + Math.sin(a) * 1.3
      p.box(bx, by, -0.03, 0.2, 0.18, 0.18, 0x9d927a, mat.plaster, r)
      for (let i = 0; i < 4; i++)
        p.rod(bx + 0.18 + i * 0.09, by - 0.12, -0.02, 0.05, 0.34, 0.05 + 0.03 * i, 0.04, 0x8d836d)
      return
    }
    case '吊り籠': {
      // 通行税を払えなかった者を入れた鉄の籠。中の体は、骨になっても出されていない。
      p.ground(x, y, -0.05, 1.8, 1.5, 0x241d18, mat.leaf, r)
      p.rod(x - 0.75, y, -0.06, 0, 0, 3.4, 0.2, 0x4d4136)
      p.rod(x - 0.85, y, 3.2, 1.35, 0, 0.05, 0.16, 0x4d4136)
      p.rod(x - 0.75, y, 2.5, 0.6, 0, 0.72, 0.1, 0x4d4136)
      p.rod(x + 0.25, y, 2.75, 0, 0, 0.5, 0.05, iron)
      const cx = x + 0.25
      for (let i = 0; i < 6; i++) {
        const a = (i * tau) / 6 + 0.3
        p.rod(cx + Math.cos(a) * 0.32, y + Math.sin(a) * 0.32, 1.15, 0, 0, 1.25, 0.045, iron)
        p.rod(
          cx + Math.cos(a) * 0.32,
          y + Math.sin(a) * 0.32,
          2.38,
          -Math.cos(a) * 0.3,
          -Math.sin(a) * 0.3,
          0.4,
          0.045,
          iron,
        )
      }
      for (const z of [1.13, 1.75, 2.36]) p.box(cx, y, z, 0.68, 0.68, 0.04, iron)
      p.box(cx, y, 1.2, 0.3, 0.26, 0.62, 0x554537, mat.plaster, 0.3)
      p.box(cx + 0.06, y + 0.06, 1.78, 0.2, 0.2, 0.22, 0xa1957c, mat.plaster, 0.5)
      p.rod(cx - 0.1, y + 0.2, 1.55, -0.12, 0.28, -0.5, 0.06, 0x91866f)
      p.rod(cx + 0.12, y + 0.14, 1.25, 0.05, 0.3, -0.42, 0.07, 0x91866f)
      return
    }
    case '割れた大釜': {
      // 蝋を煮た銅の大釜。横倒しで割れ、固まった蝋の中に髪が混じっている。
      p.ground(x, y, -0.05, 3.2, 2.7, 0x211c18, mat.leaf, r)
      p.ground(x + 0.5, y + 0.6, -0.045, 2.1, 1.4, 0x8d7f63, mat.leaf, 0.4)
      p.ground(x + 0.7, y + 0.7, -0.035, 1.3, 0.9, 0xa39475, mat.leaf, 1.2)
      const copper = 0x5d5a45
      for (let k = 0; k < 4; k++)
        for (let i = 0; i < 13; i++) {
          const a = (i * tau) / 13
          if (k > 1 && i > 7 && i < 11) continue
          const ring = [0.45, 0.82, 0.98, 1.02][k]!,
            along = -0.75 + k * 0.38
          p.box(
            x + along * 0.8 - Math.cos(a) * ring * 0.2,
            y + Math.cos(a) * ring * 0.85 + along * 0.3,
            0.72 + Math.sin(a) * ring * 0.76,
            0.4,
            0.4,
            0.13 + ring * 0.2 * Math.abs(Math.cos(a)),
            tone(i % 4 ? copper : 0x4a6a58, 0.7 + noise(i, k) * 0.5),
            mat.plaster,
            0.35,
          )
        }
      for (let i = 0; i < 6; i++)
        p.rod(
          x + 0.5 + noise(i, 1) * 0.8,
          y + 0.4 + noise(1, i) * 0.6,
          0,
          0.2 * Math.cos(i),
          0.2 * Math.sin(i),
          0.03,
          0.025,
          0x2c231d,
        )
      return
    }
    case '積まれた棺': {
      // 納骨堂に入り切らず、広場に積まれたままの棺。下の蓋は内側から持ち上がっている。
      p.ground(x, y, -0.05, 3.1, 2.6, 0x29221c, mat.leaf, r)
      const put = (along: number, across: number, z: number, a: number, c: number, lid = 0) => {
        p.box(x + along, y + across, z, 1.95, 0.56, 0.4, tone(0x65523f, c), mat.wood, a)
        p.box(
          x + along,
          y + across + lid,
          z + 0.4 + lid * 0.4,
          2.02,
          0.62,
          0.055,
          tone(0x776149, c),
          mat.wood,
          a + lid,
        )
        p.box(x + along, y + across + 0.29, z + 0.17, 0.3, 0.015, 0.05, 0xa89c83, 0, a)
      }
      put(0, -0.62, -0.04, 0.04, 0.8)
      put(0.08, 0.05, -0.04, -0.05, 0.9)
      put(-0.1, 0.72, -0.04, 0.09, 0.75, 0.24)
      put(0.12, -0.3, 0.43, 0.1, 1)
      put(-0.05, 0.36, 0.43, -0.12, 0.85)
      put(0.1, 0, 0.9, 0.3, 0.95)
      // 蓋の隙間から垂れた手。
      p.rod(x + 0.62, y + 1.02, 0.36, 0.06, 0.16, -0.24, 0.07, 0x877a6a)
      p.box(x + 0.69, y + 1.2, 0.03, 0.1, 0.08, 0.13, 0x877a6a)
      return
    }
    case '顔のない像': {
      // 広場の聖人像。顔は削られ、両手は折られ、首に証文の束が掛けられている。
      const stone = 0x857e70
      p.ground(x, y, -0.05, 2.1, 1.9, 0x2a2520, mat.leaf, r)
      p.box(x, y, -0.06, 1.25, 1.25, 0.34, tone(stone, 0.7), mat.stone)
      p.box(x, y, 0.28, 0.92, 0.92, 0.5, tone(stone, 0.85), mat.stone)
      p.box(x, y, 0.78, 1.02, 1.02, 0.1, stone, mat.plaster)
      for (let i = 0; i < 5; i++)
        p.box(
          x,
          y,
          0.88 + i * 0.27,
          0.62 - i * 0.035,
          0.48 - i * 0.02,
          0.28,
          tone(stone, 0.86 + (i % 2) * 0.12),
          mat.plaster,
          0.02 * i,
        )
      for (let i = -2; i < 3; i++)
        p.rod(x + i * 0.12, y + 0.25, 0.9, i * -0.01, -0.02, 1.15, 0.05, tone(stone, 0.68))
      p.box(x, y, 2.2, 0.58, 0.36, 0.18, stone, mat.plaster)
      for (const k of [-1, 1]) p.rod(x + k * 0.3, y, 2.26, k * 0.16, 0.2, -0.3, 0.16, stone)
      p.box(x, y + 0.02, 2.36, 0.3, 0.3, 0.38, tone(stone, 0.95), mat.plaster)
      p.box(x, y + 0.16, 2.4, 0.22, 0.05, 0.27, 0x4a443b, mat.plaster)
      for (let i = 0; i < 6; i++) {
        const a = -1.2 + i * 0.48
        p.box(x + Math.sin(a) * 0.3, y + 0.21, 2.1 - Math.cos(a) * 0.24, 0.13, 0.03, 0.17, 0x9b8d6f)
      }
      return
    }
    case '棺にした舟': {
      // 沈めきれずに残った舟。縄で縛られた布包みが三つ、水に浸かっている。
      p.ground(x, y, -0.05, long * 1.35, short * 2, 0x171a16, mat.leaf, turn)
      const put = (t: number, w: number) => [x + u * t - v * w, y + v * t + u * w] as const
      for (let i = 0; i < 9; i++) {
        const t = (i / 8 - 0.5) * long,
          wide = short * 0.5 * Math.sqrt(1 - (t / (long * 0.54)) ** 2)
        for (const side of [-1, 1]) {
          const [a, b0] = put(t, wide * side)
          p.box(
            a,
            b0,
            -0.06,
            0.38,
            0.12,
            0.42 + Math.abs(t) * 0.12,
            tone(0x4a3e31, 0.8 + noise(i, side) * 0.4),
            mat.wood,
            turn - side * t * 0.35,
          )
        }
      }
      p.ground(x, y, 0.1, long * 0.86, short * 0.8, 0x141915, mat.boards, turn)
      for (let i = 0; i < 3; i++) {
        const [a, b0] = put((i - 1) * 0.74, (noise(i, 5) - 0.5) * 0.2)
        p.box(
          a,
          b0,
          0.08,
          0.56,
          0.42,
          0.3 + noise(i, 2) * 0.12,
          tone(0x8b7f69, 0.65 + noise(2, i) * 0.4),
          mat.plaster,
          turn + 0.2,
        )
        p.box(a, b0, 0.2, 0.09, 0.47, 0.26, 0x4c3f2e, 0, turn + 0.2)
      }
      const [e, f] = put(-long * 0.5, 0)
      p.rod(e, f, 0.4, -u * 1.1, -v * 1.1, -0.42, 0.045, rope)
      return
    }
    case '杭の列': {
      // 騎馬を止めるために斜めに埋めた杭。何本かには、刺さった物が残る。
      p.ground(x, y, -0.05, long * 1.1, 1.1, 0x2b231d, mat.leaf, turn)
      const n = 8
      for (let i = 0; i < n; i++) {
        const t = ((i + 0.5) / n - 0.5) * long,
          q = noise(i, x),
          h = q < 0.2 ? 0.4 : 1.15 + q * 0.55,
          du = (noise(y, i) - 0.5) * 0.3
        p.rod(
          x + u * t,
          y + v * t,
          -0.06,
          u * du - v * 0.62,
          v * du + u * 0.62,
          h,
          0.12,
          tone(0x6f5b48, 0.75 + q * 0.4),
        )
        if (noise(i, y) > 0.84 && h > 1)
          p.box(
            x + u * t - v * 0.34,
            y + v * t + u * 0.34,
            0.5,
            0.36,
            0.3,
            0.42,
            0x5b4038,
            mat.plaster,
            q * 2,
          )
      }
      return
    }
    case '投石機の残骸': {
      // 折れた腕が前へ倒れ、片側の脚だけが立っている。
      const c = 0x71604d,
        put = (t: number, w: number) => [x + u * t - v * w, y + v * t + u * w] as const
      p.ground(x, y, -0.05, long * 1.15, short * 1.3, 0x2a231d, mat.leaf, turn)
      for (const side of [-1, 1]) {
        const [a0, b0] = put(-long * 0.42, side * short * 0.36)
        p.rod(a0, b0, 0.1, u * long * 0.84, v * long * 0.84, 0.03, 0.22, tone(c, 0.9))
        const fallen = side > 0 === r > 0.5
        for (const k of [-1, 1]) {
          const [a1, b1] = put(k * long * 0.24, side * short * 0.36)
          p.rod(
            a1,
            b1,
            0.1,
            fallen ? u * 0.4 : -u * k * long * 0.2,
            fallen ? v * 0.4 : -v * k * long * 0.2,
            fallen ? 0.55 : 2.1,
            0.18,
            c,
          )
        }
      }
      const [e, f] = put(long * 0.06, -short * 0.55)
      p.rod(e, f, 1.75, -v * short * 0.9, u * short * 0.9, -0.95, 0.17, tone(c, 0.8))
      const [m, n] = put(-long * 0.3, 0)
      p.rod(m, n, 1.7, u * long * 0.95, v * long * 0.95, -1.62, 0.2, tone(c, 1.1))
      // 重りの箱は腐って割れ、石がこぼれている。
      p.box(m, n, 0.1, 0.9, 0.8, 0.72, tone(c, 0.7), mat.shake, turn + 0.15)
      for (let i = 0; i < 5; i++) {
        const [a2, b2] = put(-long * 0.3 + (noise(i, x) - 0.5) * 1.8, (noise(y, i) - 0.5) * 1.8)
        boulder(p, a2, b2, -0.08, 0.16 + noise(i, y) * 0.1, 0.24, i)
      }
      const [q, w] = put(long * 0.44, 0.2)
      p.rod(q, w, 0.12, -v * 0.9, u * 0.9, -0.1, 0.045, rope)
      return
    }
    case '破城槌の残骸': {
      const c = 0x6c5a48,
        put = (t: number, w: number) => [x + u * t - v * w, y + v * t + u * w] as const
      p.ground(x, y, -0.05, long * 1.15, short * 1.5, 0x261f1a, mat.leaf, turn)
      const [a0, b0] = put(-long / 2, 0.1)
      p.rod(a0, b0, 0.36, u * long, v * long, -0.12, 0.38, tone(c, 0.9))
      const [a1, b1] = put(long * 0.44, 0.1)
      p.box(a1, b1, 0.1, 0.5, 0.5, 0.42, 0x4e4a45, mat.plaster, turn)
      // 焼けた革張りの覆い。骨だけが残っている。
      for (let i = 0; i < 4; i++) {
        const t = (i / 3 - 0.5) * long * 0.8,
          h = 1.5 - noise(i, x) * 0.8
        for (const side of [-1, 1]) {
          const [a2, b2] = put(t, side * short * 0.6)
          p.rod(
            a2,
            b2,
            -0.05,
            v * side * short * 0.55,
            -u * side * short * 0.55,
            h,
            0.1,
            tone(0x3a312a, 0.8 + noise(i, y) * 0.5),
          )
        }
      }
      for (const [t, w] of [
        [-0.32, -0.62],
        [0.3, 0.66],
      ] as const) {
        const [a3, b3] = put(long * t, short * w)
        for (let i = 0; i < 8; i++) {
          const a = (i * tau) / 8,
            z = ((i + 1) * tau) / 8
          p.rod(
            a3 + u * Math.cos(a) * 0.42,
            b3 + v * Math.cos(a) * 0.42,
            0.38 + Math.sin(a) * 0.42,
            u * (Math.cos(z) - Math.cos(a)) * 0.42,
            v * (Math.cos(z) - Math.cos(a)) * 0.42,
            (Math.sin(z) - Math.sin(a)) * 0.42,
            0.1,
            0x5d4b3a,
          )
        }
      }
      return
    }
    case '荷車の残骸': {
      p.ground(x, y, -0.05, 2.6, 2, 0x2a231d, mat.leaf, turn)
      for (let i = 0; i < 5; i++) {
        const t = (i / 4 - 0.5) * short * 0.85
        if (noise(i, y) < 0.2) continue
        p.rod(
          x - (u * long) / 2 - v * t,
          y - (v * long) / 2 + u * t,
          0.1 + i * 0.09,
          u * long * (0.6 + noise(x, i) * 0.4),
          v * long * (0.6 + noise(x, i) * 0.4),
          0.05,
          0.17,
          tone(0x836950, 0.8 + noise(i, x) * 0.4),
        )
      }
      // 倒れた車輪。輻が数本抜けている。
      const cx = x + u * 0.4 - v * 0.75,
        cy = y + v * 0.4 + u * 0.75
      for (let i = 0; i < 10; i++) {
        const a = (i * tau) / 10,
          q = ((i + 1) * tau) / 10
        p.rod(
          cx + Math.cos(a) * 0.46,
          cy + Math.sin(a) * 0.46,
          0.05 + Math.sin(a) * 0.12 + 0.12,
          (Math.cos(q) - Math.cos(a)) * 0.46,
          (Math.sin(q) - Math.sin(a)) * 0.46,
          (Math.sin(q) - Math.sin(a)) * 0.12,
          0.08,
          0x81674e,
        )
        if (i % 2 && i !== 3)
          p.rod(cx, cy, 0.17, Math.cos(a) * 0.44, Math.sin(a) * 0.44, Math.sin(a) * 0.12, 0.05, oak)
      }
      return
    }
    case '案山子': {
      const l = (r - 0.5) * 0.4
      p.rod(x, y, -0.05, l, 0, 1.95, 0.08, 0x75624e)
      p.rod(x + l * 0.7 - 0.62, y, 1.3, 1.24, 0, (s - 0.5) * 0.3, 0.07, 0x75624e)
      const px = x + l * 0.7
      // 藁ではなく、誰かの服と袋を着せてある。
      p.box(px, y, 0.75, 0.42, 0.26, 0.66, tone(0x836e5e, 0.8 + r * 0.4), mat.plaster)
      for (const k of [-1, 1])
        p.box(px + k * 0.42, y, 1.06 + noise(k, x) * 0.1, 0.42, 0.14, 0.26, 0x786557, mat.plaster)
      for (let i = 0; i < 5; i++)
        p.rod(
          px - 0.18 + i * 0.09,
          y + 0.06,
          0.8,
          0,
          0.02,
          -0.2 - noise(i, y) * 0.3,
          0.05,
          0x69594d,
        )
      p.box(px + l * 0.2, y, 1.46, 0.28, 0.26, 0.32, tone(cream, 0.62), mat.plaster, l)
      p.box(px + l * 0.2, y + 0.135, 1.6, 0.05, 0.012, 0.05, 0x14100e)
      p.box(px + l * 0.2 + 0.1, y + 0.135, 1.59, 0.05, 0.012, 0.05, 0x14100e)
      return
    }
    case '腐った麦束':
      p.ground(x, y, -0.05, 1.3, 1.1, 0x2a251e, mat.leaf, r)
      for (let i = 0; i < 11; i++) {
        const a = i * 2.4,
          d = 0.42
        p.rod(
          x + Math.cos(a) * d,
          y + Math.sin(a) * d,
          -0.05,
          -Math.cos(a) * (0.36 + s * 0.2),
          -Math.sin(a) * (0.36 + s * 0.2),
          0.85 + noise(i, x) * 0.25 - r * 0.3,
          0.14,
          tone(0x887a5e, 0.7 + noise(y, i) * 0.5),
        )
      }
      return
    case '置き去りの棺':
      p.box(x, y, -0.04, b.w * 0.94, b.h * 0.9, 0.44, 0x755e49, mat.wood)
      p.box(
        x + u * 0.12 - v * 0.16,
        y + v * 0.12 + u * 0.16,
        0.4,
        b.w * 0.98,
        b.h,
        0.06,
        0x886e54,
        mat.wood,
        0.12,
      )
      p.box(x, y, 0.41, b.w * 0.8, b.h * 0.72, 0.012, 0x0d0b0a)
      p.rod(x - v * 0.7, y + u * 0.7, -0.03, u * 1.6, v * 1.6, 0.04, 0.045, rope)
      return
    case '積み石':
      for (let i = 0; i < 9; i++) {
        const k = Math.floor(i / 3.4),
          a = i * 2.2 + r * 5,
          d = 0.36 - k * 0.14
        boulder(
          p,
          x + Math.cos(a) * d,
          y + Math.sin(a) * d,
          -0.05 + k * 0.2,
          0.25 - k * 0.03,
          0.24,
          i,
        )
      }
      if (s > 0.6) p.box(x, y, 0.56, 0.06, 0.06, 0.16, wax)
      return
    case '岩':
      boulder(p, x, y, -0.08, b.w * 0.5, 0.6 + r * 0.8, 1, b.h / b.w)
      boulder(p, x + b.w * 0.42, y + b.h * 0.3, -0.08, b.w * 0.24, 0.3 + s * 0.3, 2)
      if (r > 0.4) boulder(p, x - b.w * 0.46, y + b.h * 0.12, -0.08, b.w * 0.2, 0.24, 3)
      return
    case '沈んだ杭':
      p.ground(x, y, -0.05, 1.7, 1.3, 0x1c1f1b, mat.leaf, r)
      for (let i = 0; i < 4; i++)
        p.rod(
          x + (i / 3 - 0.5) * b.w * 1.1,
          y + (i / 3 - 0.5) * b.h * 1.1,
          -0.06,
          (noise(i, x) - 0.5) * 0.4,
          (noise(y, i) - 0.5) * 0.4,
          0.5 + noise(i, y) * 0.8,
          0.13,
          tone(0x5b5044, 0.8 + noise(x, i) * 0.4),
        )
      if (s > 0.55) p.rod(x - b.w / 2, y - b.h / 2, 0.45, b.w, b.h, 0.1, 0.05, rope)
      return
    case '鉱滓の山':
      // 湯口から捨てた滓が、層になって冷えている。割れ目だけが赤錆びる。
      boulder(p, x, y, -0.08, b.w * 0.52, 0.55 + r * 0.4, 1, b.h / b.w, 0x6b5a50)
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + r * 4
        boulder(
          p,
          x + Math.cos(a) * b.w * 0.45,
          y + Math.sin(a) * b.h * 0.45,
          -0.08,
          0.24 + noise(i, x) * 0.24,
          0.2 + noise(y, i) * 0.4,
          i + 2,
          1,
          noise(i, y) > 0.62 ? 0x99553c : 0x64554d,
        )
      }
      return
    case '炉の煙突':
      p.box(x, y, -0.06, 1.3, 1.3, 0.6, 0x7d7466, mat.stone)
      p.box(x, y, 0.5, 1, 1, 2.6, 0x877c6c, mat.stone)
      p.box(x, y, 3, 1.16, 1.16, 0.22, 0x6d6457, mat.stone)
      p.box(x, y, 3.2, 0.66, 0.66, 0.02, 0x0b0908)
      // 縁から垂れて固まった黒い脂。
      for (let i = 0; i < 7; i++)
        p.box(
          x - 0.42 + i * 0.14,
          y + 0.51,
          2.95 - noise(i, 4) * 1.5,
          0.07,
          0.02,
          noise(i, 4) * 1.5,
          0x17110e,
        )
      return
    case '冷えた炉': {
      // 胴の割れた高炉。口の奥に、流れ出たまま固まった鉱滓が詰まる。
      const c = 0x817569
      p.box(x, y, -0.06, 1.8, 1.8, 0.5, tone(c, 0.8), mat.stone)
      p.box(x, y, 0.4, 1.56, 1.56, 0.9, c, mat.stone)
      p.box(x, y, 1.28, 1.26, 1.26, 0.7 + r * 0.5, tone(c, 0.9), mat.stone)
      p.box(x + 0.3, y - 0.2, 1.9 + r * 0.5, 0.6, 0.7, 0.6, tone(c, 1.05), mat.stone)
      p.box(x, y, 1.98 + r * 0.5, 0.8, 0.8, 0.015, 0x0d0b0a)
      p.box(x, y + 0.79, 0.06, 0.66, 0.03, 0.74, 0x0c0a09)
      p.box(x, y + 0.98, -0.05, 0.5, 0.6, 0.16, 0x4e4642, mat.stone)
      p.box(x + 0.1, y + 1.4, -0.05, 0.34, 0.5, 0.08, 0x654b40, mat.stone, 0.3)
      return
    }
    case '沈んだ家': {
      // 泥に呑まれ、屋根と煙突だけが水面に残る。
      p.ground(x, y, -0.05, b.w * 1.7, b.h * 1.8, 0x1c1f1b, mat.leaf, r)
      const roll = (r - 0.5) * 0.7,
        n = 7
      for (const side of [-1, 1])
        for (let i = 0; i < n; i++) {
          if (noise(i + side * 3, x) < 0.2) continue
          const t = ((i + 0.5) / n - 0.5) * long,
            ridge = 1.35 + (i / n - 0.5) * roll
          p.quad(
            x + u * (t - long / n / 2),
            y + v * (t - long / n / 2),
            ridge,
            (u * long) / n,
            (v * long) / n,
            roll / n,
            -v * side * short * 0.55,
            u * side * short * 0.55,
            -ridge - 0.1,
            tone(0x655949, 0.75 + noise(i, y + side) * 0.5),
            mat.straw,
          )
        }
      p.rod(
        x - (u * long) / 2,
        y - (v * long) / 2,
        1.38 - roll / 2,
        u * long,
        v * long,
        roll,
        0.13,
        0x524436,
      )
      for (let i = 0; i <= n; i += 2) {
        const t = (i / n - 0.5) * long
        for (const side of [-1, 1])
          p.rod(
            x + u * t,
            y + v * t,
            1.33,
            -v * side * short * 0.52,
            u * side * short * 0.52,
            -1.35,
            0.08,
            0x524436,
          )
      }
      p.box(
        x + u * long * 0.3,
        y + v * long * 0.3,
        0.2,
        0.6,
        0.6,
        1.9 + s * 0.5,
        0x837a6c,
        mat.stone,
      )
    }
  }
}

// 半分ほどは、まだ火が残っている。誰が替えているのかは分からない。
export function vigil(p: Paint, b: Prop) {
  if (noise(b.x, b.y) > 0.55) return
  const r = noise(b.x * 3, b.y * 5)
  for (let i = 0; i < 3; i++) {
    const a = i * 2.4 + r * tau,
      d = Math.sqrt(i / (p.simple ? 5 : 9)) * 0.62
    const h = (0.95 + r * 0.7) * (1 - d * 0.95) * (0.65 + noise(i, b.x) * 0.5)
    const x = b.x + Math.cos(a) * d,
      y = b.y + Math.sin(a) * d * 0.85
    if (i)
      (p.air ?? p).flame(
        x,
        y,
        h - 0.02,
        0.2,
        0.26,
        mat.wick,
        Math.floor(p.seconds * 9 + i * 5) % 12,
      )
    else taper(p, x, y, h - 0.05, 0.2, b.id)
  }
}

// 薪を足す者がいなくても、煙は昼も夜も止まらない。
export function plume(p: Paint, b: { x: number; y: number }, from = 3.1, scale = 1) {
  const t = p.seconds * 0.16
  for (let i = 0; i < 14; i++) {
    const k = (t + i / 14) % 1,
      size = (0.6 + k * 2.6) * scale
    ;(p.air ?? p).sprite(
      b.x + (k * k * 4.6 + (noise(i, Math.floor(t + i / 14)) - 0.5) * k * 1.4) * scale,
      b.y - k * 1.2 * scale,
      from + k * 4.6,
      size,
      size,
      tone(0x453d36, 1 - k * 0.35),
      mat.smoke,
    )
  }
}
