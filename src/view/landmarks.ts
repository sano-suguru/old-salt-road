import type { Prop } from '../game/model'
import { boulder } from './bluffs'
import { mat, noise } from './palette'
import { type Paint, cream, iron, oak, tau, tone, wood } from './paint'
import { taper } from './weather'
import { snag } from './snag'

const wax = 0xd0bc92
const rope = 0xd7b985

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
      const h = 0.26 + r * 0.34,
        w = 0.44 + s * 0.24,
        c = tone(0x816e5b, 0.8 + r * 0.35)
      p.ground(x, y, -0.05, 1.5, 1.3, 0x52463b, mat.leaf, r * tau)
      p.rod(x, y, -0.06, 0, 0, h, w, c)
      p.box(x, y, h - 0.07, w * 0.7, w * 0.7, 0.035, 0xd5b993, mat.wood, s * 1.5)
      // 受け口を残して倒した側には、裂けた木の縁が立つ。
      p.box(
        x - w * 0.3,
        y,
        h - 0.06,
        0.07,
        w * 0.7,
        0.1 + r * 0.16,
        tone(c, 1.25),
        mat.shake,
        s * 1.5,
      )
      for (let i = 0; i < 5; i++) {
        const a = (i * tau) / 5 + r
        p.rod(x, y, 0.13, Math.cos(a) * 0.62, Math.sin(a) * 0.62, -0.19, 0.13, c)
      }
      if (s > 0.86) p.rod(x + 0.1, y, h, -0.36, 0.1, 0.5, 0.06, oak)
      if (s > 0.86) p.box(x + 0.09, y, h - 0.06, 0.24, 0.05, 0.13, iron)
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
export function plume(p: Paint, b: Prop) {
  const t = p.seconds * 0.16
  for (let i = 0; i < 14; i++) {
    const k = (t + i / 14) % 1,
      size = 0.6 + k * 2.6
    ;(p.air ?? p).sprite(
      b.x + k * k * 4.6 + (noise(i, Math.floor(t + i / 14)) - 0.5) * k * 1.4,
      b.y - k * 1.2,
      3.1 + k * 4.6,
      size,
      size,
      tone(0x453d36, 1 - k * 0.35),
      mat.smoke,
    )
  }
}
