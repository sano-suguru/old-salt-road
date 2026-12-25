import { chance, cloud, fract, step } from '../grain.ts'
import { box, stuff } from '../shapes.ts'
import { Frame, gapInto, type Hole, sill, type Wall } from './fortress-frame.ts'
import { ashlar, type Bond, lay, type Rect, TAU } from './fortress-skin.ts'

const turnOf = (a: number) => ((a % TAU) + TAU) % TAU

export class Walls extends Frame {
  wall(w: Wall) {
    const { a, b, z1 } = w,
      z0 = w.z0 ?? -0.6,
      t = w.t ?? 0.5
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
      c = (b[0] - a[0]) / long,
      s = (b[1] - a[1]) / long,
      mx = (a[0] + b[0]) / 2,
      my = (a[1] + b[1]) / 2
    const flare = w.batter ? w.batter[0] * w.batter[1] + 0.6 * w.batter[1] : 0,
      ex = (Math.abs(c) * long) / 2 + Math.abs(s) * (t / 2 + flare) + 0.12,
      ey = (Math.abs(s) * long) / 2 + Math.abs(c) * (t / 2 + flare) + 0.12,
      face = this.face(w, long)
    this.add([mx - ex, my - ey, z0], [mx + ex, my + ey, z1 + 0.1], (x, y, z) => {
      const dx = x - mx,
        dy = y - my
      face(x, y, z, dx * c + dy * s, dy * c - dx * s)
    })
    if (!w.ghost) this.wallSolids(w, { c, s, mx, my, long, t, z0 })
    return this
  }
  // 円い壁。r は外の半径。穴の u は角度（ラジアン）で書く。
  drum(cx: number, cy: number, r: number, o: Omit<Wall, 'a' | 'b'>) {
    const t = o.t ?? 0.5,
      z0 = o.z0 ?? -0.6,
      mid = r - t / 2,
      turns = TAU * r,
      sides = Math.round(turns / (o.wide ?? 0.96)),
      holes = o.holes ?? []
    const face = this.face(
        {
          ...o,
          a: [0, 0],
          b: [0, 0],
          wide: turns / sides,
          holes: holes.map((h) => ({ ...h, u: h.u * r })),
        },
        1e4,
        turns,
      ),
      flare = o.batter ? (o.batter[0] + 0.6) * o.batter[1] : 0,
      e = r + flare + 0.12
    this.add([cx - e, cy - e, z0], [cx + e, cy + e, o.z1 + 0.1], (x, y, z) => {
      const p = x - cx,
        q = y - cy,
        l = Math.hypot(p, q)
      if (l < r - t - 0.6 || l > e + 0.6) return
      // 円い壁も石一つずつは平らにする。向きが石ごとにそろい、容量も減る。
      const a = Math.atan2(q, p),
        half = Math.PI / sides,
        off = a - (Math.floor(a / half / 2) + 0.5) * half * 2
      face(x, y, z, a * r, l * Math.cos(off) * (1 + half * half * 0.25) - mid)
    })
    if (o.ghost) return this
    const open = holes.filter(gapInto),
      edges = Array.from({ length: 17 }, (_, i) => (i * TAU) / 16)
    for (const h of open) edges.push(turnOf(h.u - h.w / 2 / mid), turnOf(h.u + h.w / 2 / mid))
    edges.sort((p, q) => p - q)
    for (let i = 0; i < edges.length - 1; i++) {
      const a = edges[i]!,
        b = edges[i + 1]!,
        m = (a + b) / 2,
        w = 2 * r * Math.sin((b - a) / 2)
      if (w < 0.05) continue
      const mine = open
        .filter((h) => Math.abs(Math.sin((m - h.u) / 2)) < Math.sin(h.w / 4 / mid))
        .toSorted((g, h) => g.z - h.z)
      let z = z0
      const add = (z1: number) => {
        if (z1 - z > 0.05)
          this.solid({
            x: cx + Math.cos(m) * mid,
            y: cy + Math.sin(m) * mid,
            w: t,
            d: w,
            z0: z,
            z1,
            turn: m,
            stuff: o.stuff ?? 'stone',
          })
      }
      for (const h of mine) {
        add(h.z)
        z = h.z + h.h
      }
      add(o.z1)
    }
    for (const h of open)
      if (sill(h))
        this.floor({
          x: cx + Math.cos(h.u) * mid,
          y: cy + Math.sin(h.u) * mid,
          w: t + 0.3,
          d: h.w,
          z: h.z,
          turn: h.u,
          stuff: 'stone',
        })
    for (const h of open)
      if (h.gap)
        this.gaps.push({
          kind: h.gap,
          x: cx + Math.cos(h.u) * mid,
          y: cy + Math.sin(h.u) * mid,
          z: h.z,
          w: h.w,
          h: h.h,
          turn: h.u,
          ...(h.with ? { fit: h.with } : {}),
        })
    return this
  }
  // 壁の面。u は壁に沿う位置、v は厚みの向きで、正が外。turns は円い壁の周の長さ。
  protected face(w: Wall, long: number, turns = 0) {
    const { z1 } = w,
      z0 = w.z0 ?? -0.6,
      t = w.t ?? 0.5,
      holes = w.holes ?? [],
      seed = w.seed ?? this.seed,
      mid = (z0 + z1) / 2,
      hh = (z1 - z0) / 2
    const bond: Bond = { seed, top: z1, ...w }
    return (x: number, y: number, z: number, u: number, v: number) => {
      const wide = w.batter && v > 0 ? Math.max(0, w.batter[0] - z) * w.batter[1] : 0
      let o = box(u, v, z - mid, long / 2, t / 2 + wide, hh)
      if (o > 0.6) return
      if (w.clip) o = Math.max(o, w.clip(x, y, z))
      if (w.crown) o = Math.max(o, (z - w.crown(u)) * 0.7)
      let hole = 1e9
      const face = Math.abs(v) - t / 2
      for (const q of holes) {
        const du = turns ? u - q.u - Math.round((u - q.u) / turns) * turns : u - q.u,
          dz = z - q.z
        if (Math.abs(du) > q.w / 2 + 0.6 || dz < -0.6 || dz > q.h + 0.6) continue
        const slit = q.fit === 'slit',
          wide2 = slit ? 0.07 + Math.max(0, t / 2 - v) * 0.45 : q.w / 2,
          spring = q.h - q.w / 2
        const e =
          q.top === 'arch' && dz > spring
            ? Math.hypot(du, dz - spring) - q.w / 2
            : Math.max(
                Math.abs(du) - wide2,
                q.top === 'arch' ? -dz : Math.abs(dz - q.h / 2) - q.h / 2,
              )
        const cross = slit ? Math.max(Math.abs(du) - 0.26, Math.abs(dz - q.h * 0.62) - 0.07) : 9
        hole = Math.min(
          hole,
          Math.max(
            Math.min(e, cross),
            q.deep ? (q.deep > 0 ? v + t / 2 - q.deep : t / 2 + q.deep - v) : -1,
          ),
        )
        if (e < 0.42 && q.frame !== false && !(q.deep && v * q.deep > 0)) {
          if (slit) {
            const f = Math.max(Math.abs(du) - 0.36, Math.abs(dz - q.h / 2) - q.h / 2 - 0.16)
            carvedFrame(
              Math.max(f, v - t / 2 - 0.05, t / 2 - 0.2 - v, -Math.min(e, cross)),
              dz,
              q.u,
            )
          } else if (q.top === 'arch') {
            const n =
              dz > spring ? Math.atan2(dz - spring, du) * 3.2 : Math.round(du) * 3 + dz / 0.42
            const r = 0.24 + (Math.floor(n) & 1) * 0.07
            lay(
              Math.max(-e, e - r, face - 0.07, dz < 0 ? -dz : -1),
              stuff.dressed,
              du,
              dz,
              fract(n) < 0.12 ? -1 : chance(Math.floor(n), 4, seed),
            )
          } else {
            // 楣は一本の骨。端が膨らむ。
            const lift = dz - q.h - 0.13,
              sag = Math.abs(du) - q.w / 2 - 0.2
            const beam =
              Math.hypot(Math.max(sag, 0) * 1.1, lift) - 0.14 - 0.05 * step(-0.2, 0.05, sag)
            if (v > -t / 2 - 0.2) lay(Math.max(beam, sag - 0.16, face - 0.08), stuff.bone, du, 1)
            lay(
              Math.max(Math.abs(e) - 0.13, face - 0.05, dz - q.h, -dz),
              stuff.dressed,
              du,
              dz,
              fract(dz / 0.52 + 0.1) < 0.07
                ? -1
                : 0.3 + 0.4 * chance(Math.floor(dz / 0.52 + 0.1), 2, seed),
            )
          }
        }
        if (q.fit && !slit && !q.gap) fitting(q, e, du, dz, v)
      }
      const end = !turns && Math.abs(u) - long / 2 > Math.abs(v) - t / 2 - wide,
        along = end ? v + long : v < 0 ? u + 41 : u
      if (w.skin === 'plaster') {
        const bare = cloud(along * 0.8, z * 0.8, seed) > 0.62
        lay(
          Math.max(o + (cloud(x * 3, y * 3, z * 3) - 0.5) * 0.04 + (bare ? 0.05 : 0), -hole),
          bare ? stuff.stone : stuff.plaster,
          along,
          z,
          bare ? 0.4 : seed,
        )
        const span = fract(u / 1.3 + 0.5) - 0.5
        const frame = Math.min(
          Math.abs(span) * 1.3 - 0.08,
          Math.abs(z - z0 - 0.1) - 0.1,
          Math.abs(z - z0 - 1.1) - 0.06,
          Math.abs(z - z1 + 0.08) - 0.09,
        )
        lay(
          Math.max(o - 0.03, frame, -hole),
          stuff.timber,
          frame === span ? z : u,
          frame === span ? u : z,
          0.6,
        )
      } else if (w.skin === 'plank') {
        const n = Math.floor(u / 0.24)
        lay(
          Math.max(
            o + (fract(u / 0.24) < 0.12 ? 0.04 : 0) + (chance(n, 1, seed) - 0.5) * 0.03,
            -hole,
          ),
          stuff.plank,
          z,
          u,
          chance(n, 2, seed),
        )
      } else ashlar(Math.max(o, -hole), along, z, bond)
    }
  }
  protected wallSolids(
    w: Wall,
    { c, s, mx, my, long, t, z0 }: Record<'c' | 's' | 'mx' | 'my' | 'long' | 't' | 'z0', number>,
  ) {
    const open = (w.holes ?? []).filter(gapInto),
      turn = Math.atan2(s, c),
      cuts = [-long / 2, long / 2]
    for (const h of open) cuts.push(h.u - h.w / 2, h.u + h.w / 2)
    if (this.ruin.length || w.crown)
      for (let u = -long / 2 + 0.8; u < long / 2; u += 0.8) cuts.push(u)
    cuts.sort((p, q) => p - q)
    const add = (p: number, q: number, lo: number, hi: number) => {
      if (q - p < 0.04 || hi - lo < 0.05) return
      const u = (p + q) / 2
      // 崩れた壁は高さも刻み、残った下の段だけを当たり判定にする。
      if (this.ruin.length && hi - lo > 1.3) {
        add(p, q, lo, (lo + hi) / 2)
        add(p, q, (lo + hi) / 2, hi)
        return
      }
      this.solid({
        x: mx + c * u,
        y: my + s * u,
        w: q - p,
        d: t,
        z0: lo,
        z1: hi,
        ...(Math.abs(turn) > 0.01 ? { turn } : {}),
        stuff: w.stuff ?? (w.skin === 'plank' || w.skin === 'plaster' ? 'wood' : 'stone'),
      })
    }
    for (let i = 0; i < cuts.length - 1; i++) {
      const p = cuts[i]!,
        q = cuts[i + 1]!,
        m = (p + q) / 2,
        top = w.crown ? Math.min(w.z1, w.crown(m)) : w.z1
      const mine = open.filter((h) => Math.abs(m - h.u) < h.w / 2).toSorted((e, f) => e.z - f.z)
      let z = z0
      for (const h of mine) {
        add(p, q, z, h.z)
        z = h.z + h.h
      }
      add(p, q, z, top)
    }
    for (const h of open)
      if (sill(h))
        this.floor({
          x: mx + c * h.u,
          y: my + s * h.u,
          w: h.w,
          d: t + 0.2,
          z: h.z,
          ...(Math.abs(turn) > 0.01 ? { turn } : {}),
          stuff: 'stone',
        })
    for (const h of open)
      if (h.gap)
        this.gaps.push({
          kind: h.gap,
          x: mx + c * h.u,
          y: my + s * h.u,
          z: h.z,
          w: h.w,
          h: h.h,
          turn: Math.atan2(h.flip ? -c : c, h.flip ? s : -s),
          ...(h.with ? { fit: h.with } : {}),
        })
  }
  // 四方の壁。外の面が r に揃う。穴の u は、横の壁では y、前後の壁では x で書く。
  shell(
    r: Rect,
    o: Omit<Wall, 'a' | 'b' | 'holes'>,
    sides: Partial<Record<'front' | 'back' | 'left' | 'right', readonly Hole[] | false>> = {},
  ) {
    const t = (o.t ?? 0.5) / 2,
      { x0, x1, y0, y1 } = r,
      cx = (x0 + x1) / 2,
      cy = (y0 + y1) / 2
    const seed = o.seed ?? this.seed
    const side = (
      name: 'front' | 'back' | 'left' | 'right',
      a: readonly [number, number],
      b: readonly [number, number],
      at: (u: number) => number,
      n: number,
    ) => {
      const holes = sides[name]
      if (holes === false) return
      this.wall({
        ...o,
        seed: seed + n,
        a,
        b,
        holes: (holes ?? []).map((h) => Object.assign({}, h, { u: at(h.u) })),
      })
    }
    side('front', [x0, y1 - t], [x1, y1 - t], (u) => u - cx, 0)
    side('back', [x1, y0 + t], [x0, y0 + t], (u) => cx - u, 1)
    side('left', [x0 + t, y0], [x0 + t, y1], (u) => u - cy, 2)
    side('right', [x1 - t, y1], [x1 - t, y0], (u) => cy - u, 3)
    return this
  }
}
const carvedFrame = (d: number, along: number, s: number) =>
  lay(d, stuff.dressed, along, s, fract(along / 0.5) < 0.07 ? -1 : 0.6)
function fitting(q: Hole, e: number, du: number, dz: number, v: number) {
  switch (q.fit) {
    case 'dim':
      lay(Math.max(e, Math.abs(v) - 0.04), stuff.glass, du, dz, q.u)
      return
    case 'lit':
      lay(Math.max(e, Math.abs(v) - 0.04), stuff.pane, du, dz, q.u)
      return
    case 'lead':
      lay(Math.max(e, Math.abs(v) - 0.04), stuff.lead, du, dz)
      return
    case 'bars':
      lay(
        Math.max(e, Math.hypot((fract(du / 0.2 + 0.5) - 0.5) * 0.2, v) - 0.03),
        stuff.iron,
        0,
        0,
        0.5,
      )
      lay(Math.max(e, Math.hypot((fract(dz / 0.5) - 0.5) * 0.5, v) - 0.03), stuff.iron, 0, 0, 0.5)
      return
    case 'board': {
      const r = du * 0.2 + dz
      lay(
        Math.max(e - 0.08, Math.abs(fract(r / 0.32) - 0.5) * 0.32 - 0.13, Math.abs(v) - 0.05),
        stuff.plank,
        du,
        r,
        chance(Math.floor(r / 0.32), 3, 8),
      )
      return
    }
  }
}
