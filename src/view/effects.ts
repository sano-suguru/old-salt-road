import { clamp, mix } from '../core/math.ts'
import { rng } from '../core/rng.ts'
import type { Air, Puff } from '../render/air.ts'
import type { Sprite } from '../render/sprites.ts'
import { foeOf } from '../sim/data/foes.ts'
import type { Game } from '../sim/game.ts'
import { warmth } from '../sim/elsa.ts'
import { spray } from '../sim/bosses/eye.ts'
import { crossing, ring } from '../sim/bosses/sexton.ts'
import { jolt } from '../sim/story.ts'
import type { Cue } from '../sound/cue.ts'
import { airborne, dropping, landing, start, under, type Collapse } from '../world/collapse.ts'
import type { Fall } from '../world/fall.ts'
import { dry } from '../world/land.ts'
import { collapses, wreckOf } from '../world/regions/collapses.ts'
import { falls } from '../world/regions/falls.ts'
import { tap } from '../world/regions/village/tower.ts'
import { partOf } from '../world/site.ts'
import type { Drift } from './airs.ts'
import { shaken } from './below.ts'
import { gale, gust, heading } from './breeze.ts'
import { wedges } from './welling.ts'

// 火の粉、煙、血、水しぶき、雨、葉。見た目だけの粒で、状態には戻さない。
type Rgb = readonly [number, number, number]
type Grain = {
  what: Sprite
  layer: number
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  t: number
  life: number
  fall: number
  drag: number
  floor: number
  tint: Rgb
  alpha: number
  glow: 0 | 1 | 2 | 3
  // 絵を進める速さ。0なら寿命に合わせる。
  pace: number
  sway: number
  // 風に乗る度合い。1で風と同じ速さになる。
  light: number
  // 風が弱い時に落ちる速さ。
  sink?: number
  // カメラの側へ寄せる距離。組み合った体に隠れてはいけない粒に使う。
  near: number
  // 見えない側でも分かる物。足に伝わる揺れと、風に舞う物。
  felt?: boolean
}
const most = 1500
const red: Rgb = [0.25, 0.02, 0.024],
  dim: Rgb = [0.46, 0.43, 0.42],
  hot: Rgb = [1.4, 0.72, 0.22],
  amber: Rgb = [1.2, 0.5, 0.12]
// 舞う物ごとの、普段と強く吹いた時に1秒で現れる数。kick は地面から舞い上がる勢い。
const drifting: Record<
  Drift,
  { calm: number; lift: number; kick: number; grain: Partial<Grain> & { sink: number } }
> = {
  leaf: { calm: 3.5, lift: 18, kick: 1.9, grain: { sink: 0.9, light: 0.75, pace: 5, life: 7 } },
  petal: {
    calm: 3.5,
    lift: 12,
    kick: 1.5,
    grain: { sink: 0.7, light: 0.85, pace: 5, life: 7, tint: [0.78, 0.55, 0.62] },
  },
  straw: {
    calm: 0.7,
    lift: 7,
    kick: 1.4,
    grain: { sink: 1, light: 0.8, pace: 6, life: 5, tint: [0.66, 0.54, 0.3] },
  },
  ash: {
    calm: 16,
    lift: 8,
    kick: 1,
    grain: { sink: 0.35, light: 0.6, life: 5, tint: [0.66, 0.64, 0.66], alpha: 0.75 },
  },
  fluff: {
    calm: 5,
    lift: 9,
    kick: 0.8,
    grain: { sink: 0.1, light: 0.8, life: 7, pace: 0.2, tint: [0.62, 0.6, 0.52], alpha: 0.8 },
  },
  grit: {
    calm: 3,
    lift: 30,
    kick: 0.7,
    grain: { sink: 0.5, light: 1.3, life: 2.6, tint: [0.72, 0.68, 0.62], alpha: 0.7 },
  },
  foam: {
    calm: 3,
    lift: 9,
    kick: 0.9,
    grain: { sink: 0.5, light: 0.9, life: 5, pace: 0.2, tint: [0.62, 0.66, 0.68], alpha: 0.8 },
  },
  spore: {
    calm: 7,
    lift: 0,
    kick: 0,
    grain: { sink: -0.12, vx: 0.25, life: 5, tint: amber, glow: 1, alpha: 0.85 },
  },
}
export class Effects {
  private list: Grain[] = []
  private r = rng(913, 'effects')
  private rainSeed = 0
  private debt = new Map<string, number>()
  private land?: (x: number, y: number) => number
  // 地下では吹かない。
  private blows: ((x: number, y: number) => number) | undefined
  readonly knocks = new Map<string, number>()
  clear() {
    this.list.length = 0
    this.wave.t = 9
    this.surge.t = 9
    this.debt.clear()
    this.knocks.clear()
  }
  private add(
    what: Sprite,
    p: { layer: number; x: number; y: number; z: number },
    o: Partial<Grain>,
  ) {
    if (this.list.length >= most) this.list.shift()
    this.list.push({
      what,
      layer: p.layer,
      x: p.x,
      y: p.y,
      z: p.z,
      vx: 0,
      vy: 0,
      vz: 0,
      t: 0,
      life: 1,
      fall: 0,
      drag: 0,
      floor: -999,
      tint: [1, 1, 1],
      alpha: 1,
      glow: 0,
      pace: 0,
      sway: 0,
      light: 0,
      near: 0.12,
      ...o,
    })
  }
  private spread(v: number) {
    return (this.r() - 0.5) * 2 * v
  }
  // 一秒あたりの数を、端数を持ち越して個数に直す。
  private due(key: string, rate: number, dt: number) {
    const v = (this.debt.get(key) ?? this.r()) + rate * dt,
      n = Math.floor(v)
    this.debt.set(key, v - n)
    return n
  }
  blood(
    p: { layer: number; x: number; y: number; z: number },
    n: number,
    way?: number,
    floor = p.z - 1,
  ) {
    for (let i = 0; i < n; i++) {
      const a = way === undefined ? this.r() * 6.28 : way + this.spread(0.6),
        v = 0.8 + this.r() * 2.6
      this.add('drop', p, {
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        vz: 0.6 + this.r() * 1.8,
        fall: 9.8,
        life: 0.7,
        floor,
        tint: red,
        pace: 0.01,
      })
    }
  }
  sparks(p: { layer: number; x: number; y: number; z: number }, n: number, power = 1) {
    for (let i = 0; i < n; i++) {
      const a = this.r() * 6.28,
        v = (1 + this.r() * 3) * power
      this.add('dot', p, {
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        vz: 1 + this.r() * 2.4,
        fall: 9.8,
        life: 0.25 + this.r() * 0.35,
        tint: hot,
        glow: 1,
      })
    }
  }
  // 刃が鉄に弾かれた光と火花。体の中に隠れないよう、当たった面から way の側へ散らす。
  private clash(p: { layer: number; x: number; y: number; z: number }, way: number, n: number) {
    const at = { ...p, x: p.x + Math.cos(way) * 0.42, y: p.y + Math.sin(way) * 0.42 }
    this.add('glint', at, { life: 0.13, tint: [1.6, 1.35, 1], glow: 1, near: 1 })
    for (let i = 0; i < n; i++) {
      const a = way + this.spread(1.5),
        v = 1.2 + this.r() * 2.6
      this.add(i % 4 ? 'dot' : 'speck', at, {
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        vz: 0.6 + this.r() * 2.8,
        fall: 9.8,
        life: 0.28 + this.r() * 0.4,
        floor: p.z - 1.2,
        tint: [1.55, 0.88, 0.36],
        glow: 1,
        near: 1,
      })
    }
  }
  // 盾の面から割れて飛ぶ木片。
  private chips(p: { layer: number; x: number; y: number; z: number }, way: number) {
    const at = { ...p, x: p.x + Math.cos(way) * 0.6, y: p.y + Math.sin(way) * 0.6 }
    this.dust(at, 3, 0.15, [0.72, 0.6, 0.44])
    for (let i = 0; i < 11; i++) {
      const a = way + this.spread(1.9),
        v = 0.8 + this.r() * 2.4
      this.add(i % 3 ? 'dot' : 'speck', at, {
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        vz: 1 + this.r() * 2.2,
        fall: 9.8,
        life: 0.5 + this.r() * 0.5,
        floor: p.z - 1.1,
        // 粒は空の光だけを受けて青く寄るので、木の色へ戻す。
        tint: i % 2 ? [1.7, 1.02, 0.44] : [1.2, 0.66, 0.28],
        near: 1,
      })
    }
  }
  dust(
    p: { layer: number; x: number; y: number; z: number },
    n: number,
    wide = 0.3,
    tint: Rgb = dim,
  ) {
    for (let i = 0; i < n; i++)
      this.add(
        'dust',
        { ...p, x: p.x + this.spread(wide), y: p.y + this.spread(wide) },
        {
          vx: this.spread(0.5),
          vy: this.spread(0.5),
          vz: 0.25 + this.r() * 0.5,
          drag: 2,
          life: 0.6 + this.r() * 0.7,
          tint,
          alpha: 0.5,
        },
      )
  }
  // 施設が地面に当たって上がる砂煙と破片。左右へ広がり、数秒かけて薄れる。
  private billow(g: Game, f: Fall) {
    const c = Math.cos(f.turn),
      s = Math.sin(f.turn),
      { from, to, half } = f.hit,
      long = to - from,
      // 倒れた物が残骸に変わるまで形を残す時は、その上まで煙で覆って、変わる所を隠す。
      cover = !!f.settle
    const at = (u: number, v: number) => {
      const x = f.x + c * u - s * v,
        y = f.y + s * u + c * v
      return { layer: 0, x, y, z: g.space.ground(0, x, y) }
    }
    const count = Math.min(cover ? 1250 : 900, Math.round(long * half * (cover ? 40 : 24)))
    for (let i = 0; i < count; i++) {
      // 先へ行くほど速く落ちたので、多く、遠くまで広がる。
      const q = this.r() ** 0.7,
        side = this.r() < 0.5 ? -1 : 1,
        push = side * 4 * this.r() ** 1.6 * (0.4 + 0.6 * q),
        ahead = this.spread(0.8) + (q > 0.8 ? 2.4 * this.r() : 0),
        thick = 0.8 + 0.4 * this.r(),
        life = cover ? 2.4 + this.r() * 2 : 2.6 + this.r() * 3.8,
        p = at(from + long * q, side * half * this.r())
      this.add(
        i % (cover ? 8 : 3) ? 'smoke' : 'dust',
        { ...p, z: p.z + (cover && i % 5 > 1 ? 5.4 * this.r() ** 0.6 : 1.3 * this.r()) },
        {
          vx: c * ahead - s * push,
          vy: s * ahead + c * push,
          vz: 0.2 + this.r() * 1.5,
          drag: 1.5,
          t: cover ? life * 0.3 * this.r() : 0,
          life,
          near: cover ? 0.9 : 0.12,
          sway: 0.16,
          tint: [f.dust[0] * thick, f.dust[1] * thick, f.dust[2] * thick],
          alpha: 0.8,
        },
      )
    }
    for (let i = 0; i < 130; i++) {
      const u = from + long * this.r() ** 0.7,
        way = f.turn + (this.r() < 0.5 ? -1 : 1) * (0.9 + this.spread(0.7)),
        v = 1.6 + this.r() * 4.4,
        p = at(u, this.spread(half * 0.7))
      this.add(
        i % 3 ? 'speck' : 'dot',
        { ...p, z: p.z + 0.3 },
        {
          vx: Math.cos(way) * v,
          vy: Math.sin(way) * v,
          vz: 2 + this.r() * 4.6,
          fall: 9.8,
          life: 1.2 + this.r() * 1.2,
          floor: p.z,
          tint: i % 2 ? [0.92, 0.84, 0.7] : [0.62, 0.42, 0.24],
        },
      )
    }
  }
  // 物が地面に着いて、足元から外へ転がる土煙。水へ落ちた物は、しぶきを上げる。
  private plume(
    g: Game,
    p: { layer: number; x: number; y: number; z: number },
    r: number,
    tint: Rgb,
    // 足元からこの高さまで、一度に包む。
    tall = 0,
  ) {
    const count = Math.round(Math.min(480, 62 * r ** 1.2)),
      // 地下では灯りの照り返しだけを受けるので、暗い色にしないと火の粉に見える。
      dull = p.layer ? 0.36 : 1
    for (let i = 0; i < count; i++) {
      const a = this.r() * 6.283,
        q = Math.sqrt(this.r()),
        life = 1.6 + this.r() * (1.2 + 0.4 * r),
        v = (0.2 + 1.1 * this.r() ** 1.5) * Math.sqrt(r),
        thick = dull * (0.75 + 0.45 * this.r()),
        x = p.x + Math.cos(a) * q * r * 0.6,
        y = p.y + Math.sin(a) * q * r * 0.6,
        at = { layer: p.layer, x, y, z: p.z }
      if (g.space.depth(at) > 0.15) {
        if (i % 3 === 0) this.splash(at, 2)
        continue
      }
      this.add(
        i % 3 ? 'smoke' : 'dust',
        { ...at, z: p.z + (tall ? this.r() * tall : this.r() ** 2 * 0.3 * r) },
        {
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          vz: 0.1 + this.r() * 0.6,
          drag: 1.6,
          // 初めから、広がった煙の絵で出す。
          t: life * 0.16,
          life,
          sway: 0.12,
          tint: [tint[0] * thick, tint[1] * thick, tint[2] * thick],
          alpha: p.layer ? 0.58 : 0.74,
          // 崩れた壁は、見える範囲を求め直すまで、まだ煙を隠してしまう。
          felt: tall > 0,
        },
      )
      if (i % 4) continue
      this.add('speck', at, {
        vx: Math.cos(a) * v * 1.6,
        vy: Math.sin(a) * v * 1.6,
        vz: 1.4 + this.r() * 2.6,
        fall: 9.8,
        life: 0.6 + this.r() * 0.6,
        floor: p.z,
        tint:
          i % 8 ? [0.92 * dull, 0.84 * dull, 0.7 * dull] : [0.4 * dull, 0.27 * dull, 0.16 * dull],
      })
    }
  }
  // 落ちる物が着いた tick に、土煙を上げる。
  private settle(g: Game) {
    const h = g.state.hero
    const run = (c: Collapse, from: number) => {
      const t = g.tick - from
      if (!from || t < 0 || t > 60 || c.layer !== h.layer) return
      if (Math.hypot(c.x - h.x, c.y - h.y) > 30) return
      const base = start(g.space, c),
        { r, tint } = c.dust,
        at = (u: number, v: number) => under(g.space, c, u, v)
      const mid = c.chunks.reduce((s, o) => s + o.to[0], 0) / c.chunks.length
      if (t === 1 && c.bursts) this.plume(g, at(mid, 0), r, tint, c.bursts)
      if (t === landing(c))
        if (c.dust.long) for (let u = 0.5; u < c.dust.long; u += r) this.plume(g, at(u, 0), r, tint)
        else this.plume(g, at(mid, 0), r, tint)
      for (const o of c.chunks) {
        const p = at(o.to[0], o.to[1])
        if (t === Math.ceil(((o.wait ?? 0) + airborne(o, base + o.from[2] - p.z)) * 30))
          this.plume(g, p, 0.35, tint)
      }
    }
    for (const c of collapses(g.site)) run(c, g.flag(dropping(c)))
    for (const w of g.state.wrecks) if (g.tick - w.t < 61) run(wreckOf(w), w.t)
  }
  // 天井の板から筋になって落ちる埃。
  private sift(p: NonNullable<ReturnType<typeof shaken>>, layer: number, floor: number) {
    const spots = Math.ceil(p.force * (p.wide > 0.5 ? 5 : 2))
    for (let i = 0; i < spots; i++) {
      const x = p.x + this.spread(p.wide),
        y = p.y + this.spread(p.wide)
      for (let n = 0; n < 3; n++)
        this.add(
          'dust',
          { layer, x: x + this.spread(0.1), y: y + this.spread(0.1), z: p.z - n * 0.35 },
          { vz: -0.3, life: 1.2 + n * 0.5, tint: dim, alpha: 0.3 + 0.3 * p.force, floor },
        )
      // 粒ごとに落ち始めと速さを変え、細い筋を長く引かせる。
      for (let n = 14 + Math.round(p.force * 14); n > 0; n--)
        this.add(
          this.r() < 0.12 ? 'speck' : 'dot',
          { layer, x: x + this.spread(0.12), y: y + this.spread(0.12), z: p.z - this.r() * 0.3 },
          {
            vz: -this.r() * 0.5,
            fall: 0.5 + this.r() * 2,
            life: 1.8 + this.r() * 1.4,
            sway: 0.1,
            floor,
            tint: [0.62, 0.55, 0.46],
            alpha: 1,
            near: 1,
            // 初めから広がった絵で出し、当たった瞬間に厚く見せる。
            t: 0.8,
          },
        )
    }
  }
  crumbs(p: { layer: number; x: number; y: number; z: number }, n: number) {
    for (let i = 0; i < n; i++)
      this.add(
        i % 3 ? 'dot' : 'dust',
        { ...p, x: p.x + this.spread(0.4), y: p.y + this.spread(0.4) },
        {
          vx: this.spread(0.1),
          vy: this.spread(0.1),
          vz: -this.r() * 0.4,
          fall: i % 3 ? 5 : 0.8,
          life: 0.9 + this.r() * 0.5,
          floor: p.z - 3,
          tint: [0.62, 0.54, 0.42],
          alpha: 0.7,
        },
      )
  }
  splash(p: { layer: number; x: number; y: number; z: number }, n: number, felt = false) {
    this.add('ring', p, { felt, life: 0.7, alpha: 0.5, tint: [0.6, 0.7, 0.8] })
    for (let i = 0; i < n; i++)
      this.add('dot', p, {
        felt,
        vx: this.spread(1.2),
        vy: this.spread(1.2),
        vz: 1 + this.r() * 1.8,
        fall: 9.8,
        life: 0.5,
        floor: p.z,
        tint: [0.62, 0.72, 0.82],
        alpha: 0.8,
      })
  }
  // 床を伝わって広がる打撃。光る輪が、届く範囲の縁で消える。
  private wave = { x: 0, y: 0, z: 0, far: 0, t: 9 }
  get ripple(): readonly [number, number, number, number, number] | undefined {
    const { x, y, z, far, t } = this.wave,
      u = t / crossing
    // 縁では少し留まり、どこまで届いたかを残す。
    if (u >= 2) return undefined
    return [x, y, z, far * Math.min(1, Math.sqrt(u)), u < 1 ? 1 : 2 - u]
  }
  // 水か血に浸かった楔を打った時の波。
  private surge = { x: 0, y: 0, high: 0, t: 9 }
  get heave(): readonly [number, number, number, number] | undefined {
    const { x, y, high, t } = this.surge,
      left = high * Math.exp(-t * 0.75)
    return left < 0.02 ? undefined : [x, y, 0.8 + t * 3, left]
  }
  // 楔の根元の割れ目から、血が重く盛り上がってこぼれる。share は打ち終えるまでの割合。
  private well(g: Game, p: { layer: number; x: number; y: number }, share: number) {
    const w = wedges(g).find((o) => o.layer === p.layer && Math.hypot(o.x - p.x, o.y - p.y) < 6)
    if (!w) return
    const level = g.space.water(w.layer, w.x, w.y),
      z = w.wet ? Math.max(w.z, level) : w.z
    if (w.wet) this.surge = { x: w.x, y: w.y, high: 0.9 + 0.5 * share, t: 0 }
    const n = Math.round(share < 1 ? 14 + 26 * share : 110)
    for (let i = 0; i < n; i++) {
      const a = this.r() * 6.283,
        r = 1.05 + this.r() * 0.9,
        v = 0.15 + this.r() * 0.6,
        thick = 0.7 + this.r() * 0.6
      this.add(
        i % 4 ? 'drop' : 'speck',
        { layer: w.layer, x: w.x + Math.cos(a) * r, y: w.y + Math.sin(a) * r, z: z + 0.05 },
        {
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          vz: 0.7 + this.r() * (0.9 + 1.1 * share),
          fall: 9.8,
          life: 0.45 + this.r() * 0.3,
          floor: z,
          tint: [red[0] * thick, red[1] * thick, red[2] * thick],
          pace: 0.01,
          near: 0.6,
        },
      )
    }
  }
  // 鐘が画面に入らない距離でも、汲み口の左右から噴く血で管の張りが分かる。
  private leak(g: Game) {
    const { hero } = g.state
    if (hero.layer || Math.hypot(hero.x - tap.x, hero.y - tap.y) > 18) return
    const t = g.tick - g.flag('bellAt')
    for (const side of [-1, 1]) {
      const push = Math.max(0, Math.sin((t + side * 3) * 0.21))
      if (!push && t % 4) continue
      this.add(
        'drop',
        { ...tap, x: tap.x + side * 0.13, y: tap.y + 0.34, z: tap.z + 1.12 },
        {
          vx: side * (1.1 + push * 2.2),
          vy: 0.68 + this.spread(0.2),
          vz: 0.45 + push * 1.65 + this.spread(0.16),
          fall: 9.8,
          floor: tap.z,
          life: 0.83,
          pace: 0.01,
          tint: [1.04, 0.1, 0.04],
          glow: 1,
        },
      )
    }
  }
  // その tick に起きたことから粒を出す。
  react(g: Game, cues: readonly Cue[]) {
    this.settle(g)
    if (g.flag('tapDrawn') === 3 && g.flag('tapOpen')) this.leak(g)
    const { hero } = g.state,
      { layer } = hero,
      room = g.site.room({ ...hero, z: hero.z + 0.2 })
    for (const [door, at] of this.knocks) if (g.tick - at >= 9) this.knocks.delete(door)
    for (const c of cues) {
      const p = { layer, x: c.x, y: c.y, z: c.z }
      const far = Math.hypot(c.x - g.state.hero.x, c.y - g.state.hero.y),
        fall = falls.find((f) => f.id === c.who)
      if (far > (fall ? 50 : 24)) continue
      if (fall) {
        if (c.name === 'collapse') this.billow(g, fall)
        // 傾く間は、足元の土と、上から剥がれた屑が落ちる。
        else {
          this.dust(p, 5, 1.4, fall.dust)
          this.crumbs({ ...p, z: p.z + 3 + this.r() * 5 }, 9)
        }
        continue
      }
      switch (c.name) {
        case 'hit':
          if (c.stuff === 'flesh')
            this.blood(p, 16, Math.atan2(c.y - g.state.hero.y, c.x - g.state.hero.x))
          else if (c.stuff === 'metal') this.clash(p, Math.atan2(hero.y - c.y, hero.x - c.x), 16)
          else if (c.stuff === 'wood') this.chips(p, Math.atan2(hero.y - c.y, hero.x - c.x))
          else {
            // 刃が石に負けて弾かれたことを、火花で見せる。
            if (c.stuff === 'stone') this.sparks(p, 9, 0.9)
            this.dust(p, 6, 0.2)
          }
          break
        case 'hurt':
          // 打たれた側へ抜けるように、押された向きへ飛ぶ。
          if (far < 0.1 && c.stuff === 'flesh')
            this.blood({ ...p, z: p.z + 1.15 }, 22, hero.shoved, p.z)
          break
        case 'break':
          // 折れた刃と割れた盾の破片が、手元から散る。
          if (far > 0.1) break
          this.chips({ ...p, z: p.z + 1.1 }, hero.facing)
          if (c.stuff === 'metal') this.clash({ ...p, z: p.z + 1.1 }, hero.facing, 14)
          break
        case 'block':
          // 敵が受けた時は、続く hit の合図で散らす。
          if (Math.hypot(c.x - hero.x, c.y - hero.y) > 0.1) break
          if (c.stuff === 'metal') this.clash({ ...p, z: p.z + 1.1 }, hero.facing, 12)
          else this.chips({ ...p, z: p.z + 1.15 }, hero.facing)
          break
        case 'creak': {
          const over = shaken(room, hero, c)
          if (over) this.sift(over, layer, room!.z)
          break
        }
        case 'step':
        case 'land': {
          const over = shaken(room, hero, c)
          if (over) this.sift(over, layer, room!.z)
          const heavy = c.loud > 14 || c.name === 'land'
          if (c.stuff === 'water') this.splash(p, heavy ? 8 : 2)
          else if (heavy) this.dust(p, 5, 0.4)
          break
        }
        case 'crawl':
        case 'hush':
          // 天井を這う者は、梁の埃をこぼす。
          if (c.stuff === 'ceiling') this.crumbs(p, c.name === 'hush' ? 16 : 6)
          break
        case 'drag':
          // 石を削る鉄は火花を、土を削る鉄は土埃を上げる。
          if (c.stuff === 'stone' || c.stuff === 'metal') this.sparks(p, 5, 0.6)
          this.dust(p, 3, 0.25)
          break
        case 'splash':
          this.splash(p, 9)
          break
        case 'crash':
        case 'collapse':
          this.dust(p, c.name === 'collapse' ? 22 : 10, 0.9)
          break
        case 'pound':
          if (c.door) {
            this.knocks.set(c.door, g.tick)
            // 音を聞き逃しても、戸が破られかけていると分かるように、板から屑と埃を落とす。
            const d = g.doorOf.get(c.door)
            if (d) {
              this.chips({ ...p, z: p.z + d.h * 0.6 }, d.turn - Math.PI / 2)
              this.dust({ ...p, z: p.z + d.h * 0.85 }, 6, 0.3)
            }
          }
          break
        case 'chop':
        case 'splinter':
          if (c.boards !== undefined && c.door) {
            const d = g.doorOf.get(c.door)
            if (d) {
              this.chips({ ...p, z: p.z + d.h * (0.2 + 0.18 * c.boards) }, d.turn - Math.PI / 2)
              break
            }
          }
          this.dust({ ...p, z: p.z + 0.9 }, 4, 0.2, [0.55, 0.42, 0.28])
          break
        case 'burst':
          this.blood({ ...p, z: p.z + 1 }, 34)
          if (c.who === 'eye') {
            this.blood({ ...p, z: p.z + 3 }, 60, undefined, p.z)
            this.wave = { x: c.x, y: c.y, z: p.z, far: spray, t: 0 }
          }
          break
        case 'pot':
          this.dust(p, 5, 0.2, [0.6, 0.45, 0.35])
          break
        case 'ignite':
          this.sparks({ ...p, z: p.z + 0.9 }, 4, 0.5)
          break
        case 'moan':
          if (c.source && g.foe(c.source)?.form['answerAt'] === g.tick) {
            this.crumbs({ ...p, z: p.z + 1.25 }, 9)
            this.dust(p, 8, 0.35, [0.87, 0.66, 0.45])
          }
          break
        case 'stake':
          this.sparks({ ...p, z: p.z + 1.4 }, 26)
          this.dust(p, 20, 1.6)
          this.wave = { x: c.x, y: c.y, z: p.z, far: jolt, t: 0 }
          this.well(g, p, c.vary ?? 0)
          break
        case 'quake':
        case 'fingers':
          if (c.who === 'sexton')
            this.wave = { x: c.x, y: c.y, z: g.space.ground(layer, c.x, c.y), far: ring, t: 0 }
          for (let i = 0; i < 12; i++)
            this.dust(
              {
                ...p,
                x: g.state.hero.x + this.spread(9),
                y: g.state.hero.y + this.spread(6),
                z: g.state.hero.z,
              },
              1,
              0.5,
            )
          break
      }
    }
  }
  // 大きな者と重い一撃は、振る前に踏み込んだ足元の土が散る。
  brace(g: Game, dt: number, sees: (x: number, y: number) => boolean) {
    const h = g.state.hero
    for (const f of g.active) {
      const { act } = f
      if (!act || f.dead !== undefined || f.form['hidden'] || f.layer !== h.layer) continue
      const { size, r, blows } = foeOf(f.kind),
        big = size === 'large' || size === 'boss'
      if (act.t >= act.beat[0] || !(big || act.beat[0] >= 16)) continue
      if (!blows.some((b) => b.name === act.name && (b.harm || b.grip))) continue
      if (Math.hypot(f.x - h.x, f.y - h.y) > 20 || !sees(f.x, f.y) || (f.aloft ?? 0) > 0.3) continue
      const z = g.space.stand(f.layer, f.x, f.y, f.z)
      if (g.space.water(f.layer, f.x, f.y) !== dry) continue
      const spot = () => {
        const a = this.r() * 6.3,
          far = r + this.r() * 0.3
        return { layer: f.layer, x: f.x + Math.cos(a) * far, y: f.y + Math.sin(a) * far, z }
      }
      for (let n = this.due(`${f.id}k`, big ? 70 : 26, dt); n > 0; n--)
        this.add('dot', spot(), {
          vx: this.spread(0.9),
          vy: this.spread(0.9),
          vz: (big ? 1.4 : 0.9) + this.r() * (big ? 1.8 : 0.9),
          fall: 9.8,
          life: 0.7,
          floor: z,
          tint: this.r() < 0.4 ? [0.7, 0.58, 0.44] : [0.3, 0.23, 0.18],
          alpha: 1,
        })
      for (let n = this.due(`${f.id}b`, big ? 14 : 5, dt); n > 0; n--)
        this.add('dust', spot(), {
          vz: 0.25 + this.r() * 0.4,
          drag: 2,
          life: 0.5 + this.r() * 0.5,
          tint: dim,
          alpha: 0.5,
        })
    }
  }
  // 浴びた神の血は、乾くまで服から滴り、熱い湯気を上げる。湯気の濃さで、匂いの残りが分かる。
  reek(g: Game, dt: number) {
    const h = g.state.hero,
      left = h.soaked - g.state.time
    if (left <= 0 || h.dead !== undefined || h.hidden) return
    const k = Math.min(1, 0.35 + left * 0.6),
      floor = g.space.stand(h.layer, h.x, h.y, h.z),
      spot = (z: number) => ({
        layer: h.layer,
        x: h.x + this.spread(0.24),
        y: h.y + this.spread(0.24),
        z: h.z + z * (h.crouch ? 0.65 : 1),
      })
    for (let n = this.due('reekDrop', 22 * k, dt); n > 0; n--)
      this.add('drop', spot(0.6 + this.r() * 0.6), {
        fall: 9.8,
        life: 0.7,
        floor,
        tint: red,
        pace: 0.01,
      })
    for (let n = this.due('reekSteam', 15 * k, dt); n > 0; n--)
      this.add('smoke', spot(1 + this.r() * 0.6), {
        vx: this.spread(0.08),
        vy: this.spread(0.08),
        vz: 0.4 + this.r() * 0.25,
        life: 1.1 + this.r() * 0.7,
        tint: [1.7, 1.3, 1.1],
        alpha: 0.55,
        near: 0.6,
      })
  }
  // 地面の下を進む者。土か水面が筋になって持ち上がり、突き上げる前は足元で激しく跳ねる。
  burrows(g: Game, dt: number, sees: (x: number, y: number) => boolean) {
    const h = g.state.hero
    for (const f of g.active) {
      if (f.kind !== 'bowel' || !f.form['hidden'] || f.dead !== undefined) continue
      const far = Math.hypot(f.x - h.x, f.y - h.y),
        near = f.form['wait'] ?? 0
      if (f.layer !== h.layer || far > 24 || (far > 7 && !sees(f.x, f.y))) continue
      const moving = Math.hypot(f.vx, f.vy) > 0.3
      if (!moving && !near) continue
      const z = g.space.stand(f.layer, f.x, f.y, f.z),
        w = g.space.water(f.layer, f.x, f.y),
        wet = w !== dry && w > z + 0.05,
        wide = near ? 0.9 : 0.4,
        p = { layer: f.layer, z: wet ? w : z }
      const spot = () => ({ ...p, x: f.x + this.spread(wide), y: f.y + this.spread(wide) })
      if (wet)
        for (let n = this.due(`${f.id}w`, near ? 26 : 9, dt); n > 0; n--)
          this.splash(spot(), 3, true)
      else {
        for (let n = this.due(`${f.id}c`, near ? 90 : 46, dt); n > 0; n--)
          this.add('dot', spot(), {
            vx: this.spread(0.7),
            vy: this.spread(0.7),
            vz: 1.8 + this.r() * (near ? 3 : 1.6),
            fall: 9.8,
            felt: true,
            life: 0.9,
            floor: p.z,
            tint: this.r() < 0.4 ? [0.7, 0.58, 0.44] : [0.3, 0.23, 0.18],
            alpha: 1,
          })
        for (let n = this.due(`${f.id}d`, near ? 24 : 12, dt); n > 0; n--)
          this.add('dust', spot(), {
            vz: 0.3 + this.r() * 0.6,
            drag: 2,
            life: 0.7 + this.r() * 0.7,
            tint: dim,
            alpha: 0.6,
            felt: true,
          })
      }
    }
  }
  // 灯っている火から、火の粉と煙を立てる。
  fires(g: Game, dt: number, sees: (x: number, y: number) => boolean) {
    for (const l of g.lamps) {
      if (
        l.kind === 'window' ||
        l.kind === 'sky' ||
        l.kind === 'blood' ||
        l.kind === 'candle' ||
        l.kind === 'lantern'
      )
        continue
      if (l.kind === 'fire' && !l.by && !l.layer) this.chimney(g, l, dt)
      const big = l.kind === 'blaze' ? 2.5 : l.kind === 'fire' ? (l.flame > 0.25 ? 1 : 0) : 0.4
      if (!big || Math.hypot(l.x - g.state.hero.x, l.y - g.state.hero.y) > 18 || !sees(l.x, l.y))
        continue
      const key = l.by ?? `i${l.item ?? `${l.x.toFixed(1)}/${l.y.toFixed(1)}`}`
      const p = { layer: l.layer, x: l.x, y: l.y, z: l.z + 0.3 * big },
        // 屋根の下の煙は流れない。
        light = l.layer || g.site.room(l) ? 0 : 0.45
      for (let n = this.due(`${key}s`, 5 * big, dt); n > 0; n--)
        this.add(
          'dot',
          { ...p, x: p.x + this.spread(0.12 * big), y: p.y + this.spread(0.12 * big) },
          {
            vx: this.spread(0.25),
            vy: this.spread(0.25),
            vz: 0.8 + this.r() * 1.3,
            life: 0.5 + this.r() * 1.1,
            sway: 0.7,
            light: light * 0.8,
            tint: hot,
            glow: 1,
          },
        )
      for (let n = this.due(`${key}m`, 1.7 * big, dt); n > 0; n--)
        this.add(
          'smoke',
          { ...p, z: p.z + 0.4 },
          {
            vx: this.spread(0.1) + 0.12,
            vy: this.spread(0.1),
            vz: 0.55 + this.r() * 0.3,
            life: 1.9 + this.r(),
            tint: [0.3, 0.29, 0.33],
            alpha: 0.3,
            light,
          },
        )
    }
  }
  // 消したばかりの蝋燭。芯の赤い間は、細い煙が立つ。
  wick(g: Game, dt: number) {
    const left = (g.flag('elsaWarm') - g.state.time) / warmth
    if (left <= 0) return
    const h = g.state.hero
    for (const i of g.glowsNear(h, 24)) {
      const l = g.site.glows[i]!
      if (!l.when?.startsWith('elsa/') || l.layer !== h.layer || !g.space.alive(l)) continue
      if ((g.state.fires[l.item] ?? 0) > g.state.time) continue
      for (let n = this.due(`wick${i}`, 0.6 + left * 1.1, dt); n > 0; n--)
        this.add('smoke', l, {
          vx: this.spread(0.03),
          vy: this.spread(0.03),
          vz: 0.4 + this.r() * 0.15,
          life: 1.6 + left * 1.2,
          tint: [0.72, 0.72, 0.8],
          alpha: 0.2 + left * 0.25,
          light: 0.25,
        })
      if (this.due(`coal${i}`, 9, dt))
        this.add('dot', l, { life: 0.16, tint: [1.4, 0.42, 0.12], alpha: left, glow: 1 })
    }
  }
  // 炉に火のある家は、煙突の煙で遠くからも分かる。
  private chimney(g: Game, l: { layer: number; x: number; y: number; z: number }, dt: number) {
    const item = g.site.room(l)?.house.item,
      stack = item && partOf(item.part).stack
    if (!stack || Math.hypot(l.x - g.state.hero.x, l.y - g.state.hero.y) > 40) return
    const c = Math.cos(item.turn),
      s = Math.sin(item.turn)
    for (let n = this.due(`stack${item.id}`, 4, dt); n > 0; n--)
      this.add(
        'smoke',
        {
          layer: 0,
          x: item.x + stack.x * c - stack.y * s + this.spread(0.1),
          y: item.y + stack.x * s + stack.y * c + this.spread(0.1),
          z: item.z + stack.z,
        },
        {
          vx: 0.25 + this.spread(0.08),
          vy: this.spread(0.08),
          light: 0.5,
          vz: 0.75 + this.r() * 0.25,
          life: 4.5 + this.r() * 2,
          tint: [0.95, 0.93, 0.95],
          alpha: 0.7,
          felt: true,
          glow: 3,
        },
      )
  }
  // 雨は画面に沿って降らせ、葉と灰は風に乗せる。
  weather(g: Game, seconds: number, dt: number, open: boolean, drift: readonly Drift[]) {
    const h = g.state.hero,
      { weather } = g.state
    if (open && (weather.kind === 'rain' || weather.kind === 'storm')) {
      const hard = weather.kind === 'storm' ? 1.7 : 1
      for (let n = this.due('rain', 1050 * hard, dt); n > 0; n--) {
        const x = h.x + this.spread(15),
          y = h.y + this.spread(14)
        if (g.site.room({ layer: 0, x, y, z: g.space.ground(0, x, y) + 0.3 })) continue
        const z = g.space.ground(h.layer, x, y),
          w = g.space.water(h.layer, x, y)
        const floor = w !== dry && w > z ? w : z
        if (this.rainSeed++ % 4 === 0) {
          if (w !== dry && w > z)
            this.add(
              'ring',
              { layer: h.layer, x, y, z: floor },
              { life: 0.5, alpha: 0.35, tint: [0.6, 0.7, 0.82] },
            )
          else
            this.add(
              'splash',
              { layer: h.layer, x, y, z: floor },
              { life: 0.22, alpha: 0.5, tint: [0.62, 0.7, 0.82] },
            )
        } else
          this.add(
            'rain',
            { layer: h.layer, x, y, z: floor + 3 + this.r() * 5 },
            {
              vz: -17,
              vx: 1.6 * weather.wind,
              life: 0.42,
              floor,
              alpha: 0.3 + 0.32 * this.r(),
              tint: [0.74, 0.84, 1],
            },
          )
      }
    }
    this.land = (x, y) => {
      const ground = g.space.ground(h.layer, x, y),
        water = g.space.water(h.layer, x, y)
      return water !== dry && water > ground ? water : ground
    }
    this.blows = h.layer ? undefined : (x, y) => gale(seconds, weather.wind, x, y)
    for (const kind of drift) {
      // 坑の中まで漂うのは、灰と胞子だけ。
      if (h.layer && kind !== 'ash' && kind !== 'spore') continue
      // 濡れた砂は舞わない。
      if (kind === 'grit' && (weather.kind === 'rain' || weather.kind === 'storm')) continue
      const { calm, lift, kick } = drifting[kind],
        grain = { glow: 3 as const, felt: true, ...drifting[kind].grain },
        // 晴れの日でも、強まった時には舞い上がる。
        blow = clamp(
          Math.max(
            gust(seconds, h.x, h.y) * 1.2 - 0.2,
            (gale(seconds, h.layer ? 0 : weather.wind, h.x, h.y) - 0.25) / 0.35,
          ),
        )
      const place = () => {
        const x = h.x + this.spread(13),
          y = h.y + this.spread(11)
        if (!h.layer && g.site.room({ layer: 0, x, y, z: h.z + 0.5 })) return undefined
        const z = this.land!(x, y)
        // 泡は水面からだけ立つ。
        if (kind === 'foam' && z <= g.space.ground(h.layer, x, y)) return undefined
        return { x, y, layer: h.layer, z }
      }
      const what =
        kind === 'leaf' || kind === 'petal' || kind === 'straw'
          ? ('leaf' as const)
          : kind === 'fluff' || kind === 'foam'
            ? ('fluff' as const)
            : ('dot' as const)
      const tint = () =>
        grain.tint ?? (this.r() < 0.5 ? ([0.74, 0.35, 0.2] as const) : ([0.8, 0.6, 0.34] as const))
      for (let n = this.due(kind, calm, dt); n > 0; n--) {
        const p = place()
        if (!p) continue
        const high = kind === 'leaf' || kind === 'petal' ? 3 + this.r() * 3 : 0.4 + this.r() * 4
        this.add(
          what,
          { ...p, z: p.z + high },
          {
            ...grain,
            vz: -grain.sink,
            sway: 0.8,
            floor: p.z,
            tint: tint(),
          },
        )
      }
      // 強く吹いた時は、地面に積もった物が舞い上がる。
      for (let n = this.due(`${kind}/up`, lift * blow, dt); n > 0; n--) {
        const p = place()
        if (!p) continue
        // 砂は、地面を這う薄い煙の帯に見せる。
        if (kind === 'grit' && this.r() < 0.5) {
          for (let i = 0; i < 7; i++) {
            const off = this.spread(1.6),
              side = this.spread(0.25)
            this.add(
              'smoke',
              {
                ...p,
                x: p.x + heading[0] * off - heading[1] * side,
                y: p.y + heading[1] * off + heading[0] * side,
                z: p.z + 0.2 + this.r() * 0.3,
              },
              {
                ...grain,
                sink: 0,
                vz: 0.12,
                vx: 2.5 * (this.blows?.(p.x, p.y) ?? 0),
                life: 2 + this.r() * 0.8,
                near: 0.6,
                tint: [1.8, 1.45, 1.05],
                alpha: 0.4,
              },
            )
          }
          continue
        }
        // 数枚ずつ、ひとかたまりで舞い上がる。
        for (let i = 0; i < 4; i++)
          this.add(
            what,
            { ...p, x: p.x + this.spread(0.7), y: p.y + this.spread(0.7), z: p.z + 0.06 },
            {
              ...grain,
              sway: 0.9,
              floor: p.z,
              tint: tint(),
              vz: kick * (0.6 + this.r() * 0.9),
              life: (grain.life ?? 5) * (0.5 + 0.4 * this.r()),
            },
          )
      }
    }
  }
  step(dt: number, layer: number) {
    this.wave.t += dt
    this.surge.t += dt
    let n = 0
    for (const p of this.list) {
      p.t += dt
      if (p.t >= p.life || p.layer !== layer) continue
      p.vz -= p.fall * dt
      const k = Math.exp(-p.drag * dt)
      p.vx *= k
      p.vy *= k
      if (p.light && this.blows) {
        const s = this.blows(p.x, p.y),
          near = 1 - Math.exp(-2.4 * dt),
          // 地面に落ちた物は、強く吹くまで動かない。
          v = p.z <= p.floor && s < 0.35 ? 0 : 4.2 * s * p.light
        p.vx += (v * heading[0] - p.vx) * near
        p.vy += (v * heading[1] - p.vy) * near
        if (p.sink !== undefined) p.vz += (Math.max(0, s - 0.4) * 2 - p.sink - p.vz) * near * 0.6
        if (this.land && p.floor > -90) p.floor = Math.max(p.floor - dt, this.land(p.x, p.y))
      }
      p.x += (p.vx + Math.sin(p.t * 3 + p.life * 40) * p.sway) * dt
      p.y += (p.vy + Math.cos(p.t * 2.3 + p.life * 31) * p.sway) * dt
      p.z += p.vz * dt
      if (p.z < p.floor) {
        p.z = p.floor
        p.vx = p.vy = p.vz = 0
        p.sway = 0
        if (p.what === 'rain') continue
      }
      this.list[n++] = p
    }
    this.list.length = n
  }
  draw(air: Air, sees: (x: number, y: number) => boolean) {
    for (const p of this.list) {
      const u = p.t / p.life,
        frames = p.pace ? p.t * p.pace * 10 : u * 7.99
      if (p.what !== 'rain' && !p.felt && !sees(p.x, p.y)) continue
      const fade =
        p.what === 'smoke' || p.what === 'dust'
          ? Math.sin(Math.min(1, u * 1.1 + 0.08) * 3.14)
          : clamp((1 - u) * 4)
      const puff: Puff = {
        tint: p.glow === 1 ? [p.tint[0], p.tint[1] * mix(1, 0.6, u), p.tint[2] * (1 - u)] : p.tint,
        alpha: p.alpha * fade,
        glow: p.glow,
        near: p.near,
      }
      air.put(
        p.what,
        p.what === 'dust'
          ? u * 5.99
          : p.what === 'ring'
            ? u * 4.99
            : p.what === 'splash'
              ? u * 3.99
              : p.what === 'glint'
                ? u * 1.99
                : frames,
        p.x,
        p.y,
        p.z,
        puff,
      )
    }
  }
}
