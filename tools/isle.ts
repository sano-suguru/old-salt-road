// タイトルの遠景を描く。海の上に見える島の、肋骨のアーチと、その足元の都。
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { clamp, mix, smooth } from '../src/core/math.ts'
import { isle } from '../src/render/isle.ts'
import { png } from './png.ts'
import {
  arches,
  cloud3,
  develop,
  dot,
  egg,
  fract,
  hash2,
  heart,
  heaven,
  limb,
  melt,
  mist,
  noise3,
  ribBig,
  ribLean,
  ribX,
  spires,
  unit,
  type V,
} from './sculpt.ts'
import { stale } from './stale.ts'
import { usage } from './usage.ts'

usage(`node tools/isle.ts
public/packs へ isle.png（光る前の絵）と isleGlow.png を描く。
isleGlow.png の上半分は、赤が胸の光、緑が窓の灯り、青が空。下半分は岩を走る血管で、赤が濃さ、
緑が根元から光が届くまでの時間。`)

const { w: W, row, moon, focal } = isle
const cr = Math.cos(0.62),
  sr = Math.sin(0.62)
const spin = (x: number, y: number, z: number): V => [cr * x - sr * z, y, sr * x + cr * z]
const back = (x: number, y: number, z: number): V => [cr * x + sr * z, y, -sr * x + cr * z]
const ground = 1,
  bone = 2,
  tower = 4
let kind = 0
function map(wx: number, wy: number, wz: number) {
  const x = cr * wx - sr * wz,
    y = wy,
    z = sr * wx + cr * wz
  // 岩山。横たわる体だとは分からないよう、大きく崩しておく。
  let d = egg(x, y, z, -1.2, -0.1, 0, 2.2, 0.92, 1.35)
  d = melt(d, egg(x, y, z, -4.65, 0.42, 0, 1.08, 0.92, 0.95), 0.5)
  d = melt(d, egg(x, y, z, -4.6, 1.3, 0.1, 0.17, 0.36, 0.2), 0.42)
  d = melt(d, egg(x, y, z, -3.92, 0.98, 0.1, 0.2, 0.27, 0.3), 0.35)
  d = melt(d, limb(x, y, z, [-3.8, 0.35, 0], [-2.7, 0.35, 0], 0.5, 0.6), 0.5)
  d = melt(d, egg(x, y, z, 1.2, -0.15, 0, 1.7, 0.66, 1.1), 0.7)
  d = melt(d, limb(x, y, z, [2.1, 0.25, 0.2], [3.75, 1.95, 0.1], 0.62, 0.34), 0.7)
  d = melt(d, limb(x, y, z, [3.75, 1.95, 0.1], [5, -0.1, 0.2], 0.34, 0.36), 0.35)
  d = melt(d, limb(x, y, z, [3.2, 0, 0.2], [4.4, 0.2, 0.2], 0.5, 0.5), 0.5)
  d = melt(d, limb(x, y, z, [2, 0.1, -0.7], [6.4, 0, -0.5], 0.5, 0.3), 0.6)
  d = melt(d, egg(x, y, z, -0.4, -0.55, 0.5, 6.6, 0.72, 1.9), 0.5)
  if (d < 0.75) {
    const rock = cloud3(x * 1.6, y * 2.2, z * 1.6),
      ridge = 1 - Math.abs(2 * noise3(x * 3.6 + 5, y * 1.2 + 5, z * 3.6 + 5) - 1)
    d += (0.5 - rock) * 0.6 - ridge * 0.1 * smooth(-0.1, 0.6, y)
  } else d -= 0.3
  // 胸に開いた口。奥で赤く光る。
  const gx = x - heart[0],
    gy = y - heart[1] - 0.05,
    gz = z - heart[2] - 0.72
  if (gx * gx + gy * gy + gz * gz < 4)
    d = Math.max(
      d,
      0.34 - Math.hypot(gx * (0.62 + 0.4 * noise3(x * 4, y * 4, z * 4)), gy * 1.7, gz),
    )
  let near = d * 0.62
  kind = ground
  const e = spires(x, y, z)
  if (e < near) {
    near = e
    kind = tower
  }
  const r = arches(x, y, z, near)
  if (r < near) {
    near = r
    kind = bone
  }
  return near
}
const eye: V = [0, 0.09, 12]
const look = (px: number, py: number) => unit((px - W / 2) / focal, (row - py) / focal, -1)
const toMoon = look(moon.x, moon.y),
  light = unit(toMoon[0], toMoon[1] + 0.12, toMoon[2])
// 1画素。光る前の色と、胸の光、窓の灯り、岩を走る血管、空かどうかを返す。
function pixel(x: number, y: number) {
  const d = look(x + 0.5, y + 0.5),
    sky = heaven(d, x, y, moon)
  let t = 7,
    hit = false,
    haze = 0
  for (let i = 0; i < 230; i++) {
    const px = eye[0] + d[0] * t,
      py = eye[1] + d[1] * t,
      pz = eye[2] + d[2] * t
    if (py < -0.02 || (py > 3.4 && d[1] >= 0) || t > 22) break
    const r = map(px, py, pz),
      s = spin(px, py, pz),
      g = Math.hypot(s[0] - heart[0], s[1] - heart[1] - 0.05, s[2] - heart[2] - 0.75)
    haze += (0.002 / (0.03 + g * g)) * Math.min(r, 0.15) * 6
    if (r < 0.0014 * t) {
      hit = true
      break
    }
    t += r * 0.8
  }
  if (!hit) return { c: sky, red: haze, window: 0, vein: 0, open: 1 }
  const p: V = [eye[0] + d[0] * t, eye[1] + d[1] * t, eye[2] + d[2] * t]
  map(...p)
  const what = kind
  const e = 0.012,
    a = map(p[0] + e, p[1] - e, p[2] - e),
    b = map(p[0] - e, p[1] - e, p[2] + e),
    q = map(p[0] - e, p[1] + e, p[2] - e),
    f = map(p[0] + e, p[1] + e, p[2] + e)
  const n = unit(a - b - q + f, q + f - a - b, b + f - a - q)
  const along = (k: number) => map(p[0] + n[0] * k, p[1] + n[1] * k, p[2] + n[2] * k)
  const shut = clamp(along(0.12) / 0.12) * 0.6 + clamp(along(0.4) / 0.4) * 0.4
  let shade = 1,
    s = 0.05
  for (let i = 0; i < 22 && shade > 0.01; i++) {
    const k = map(p[0] + light[0] * s, p[1] + light[1] * s, p[2] + light[2] * s)
    shade = Math.min(shade, (8 * k) / s)
    s += clamp(k, 0.05, 0.3)
  }
  shade = clamp(shade)
  const tex = cloud3(p[0] * 11, p[1] * 11, p[2] * 11),
    beds = cloud3(p[0] * 3, p[1] * 14, p[2] * 3),
    sp = spin(...p)
  let own: V
  if (what === bone) {
    // 縦に走る深い筋と、横に入った割れ、根元の苔。
    const streak = 0.42 + 0.58 * smooth(0.3, 0.62, noise3(sp[0] * 34, sp[1] * 1.7, sp[2] * 5)),
      split = Math.abs(noise3(sp[0] * 5, sp[1] * 7 + 0.8 * tex, sp[2] * 5) - 0.5),
      moss = smooth(0.1, 1.2, sp[1] + 0.5 * tex),
      v = (0.3 + 1.1 * tex) * streak * (split < 0.022 ? 0.45 : 1)
    own = [0.6 * v * mix(0.5, 1, moss), 0.56 * v * mix(0.6, 1, moss), 0.48 * v * mix(0.5, 1, moss)]
  } else {
    const v = 0.6 + 0.8 * tex
    own = [mix(0.17, 0.3, beds) * v, mix(0.17, 0.28, beds) * v, mix(0.19, 0.28, beds) * v]
    if (n[1] > 0.55) {
      const grass = smooth(0.45, 0.6, cloud3(p[0] * 4, p[1] * 4, p[2] * 4)) * 0.8
      own = [mix(own[0], 0.09, grass), mix(own[1], 0.11, grass), mix(own[2], 0.1, grass)]
    }
  }
  const rim = Math.pow(1 - Math.max(-dot(n, d), 0), 3) * Math.max(0, dot(light, d) * 0.5 + 0.5),
    sun = Math.max(dot(n, light), 0) * shade * 1.25,
    fill = (0.45 + 0.55 * n[1]) * shut * 1.5,
    side = Math.max(0, (-0.5 * n[0] + 0.35 * n[1] + 0.8 * n[2]) / 1.0062) * shut * 0.95,
    edge = rim * shade * 0.75 * (what === bone ? 1.3 : 1)
  let c: V = [
    own[0] * (0.95 * sun + 0.105 * fill + 0.13 * side) + 0.5 * edge,
    own[1] * (1.05 * sun + 0.135 * fill + 0.16 * side) + 0.56 * edge,
    own[2] * (1.25 * sun + 0.215 * fill + 0.23 * side) + 0.66 * edge,
  ]
  // 胸の光は、骨の内側と周りの岩を下から照らす。
  const hx = heart[0] - sp[0],
    hy = heart[1] + 0.12 - sp[1],
    hz = heart[2] + 0.75 - sp[2],
    far = Math.hypot(hx, hy, hz),
    m = spin(...n)
  let red =
    haze * 0.5 +
    (own[0] * 2.1 * (Math.max(0, (m[0] * hx + m[1] * hy + m[2] * hz) / far) + 0.18)) /
      (0.35 + far * far * 1.5)
  let window = 0,
    vein = 0
  if (what === ground) {
    // 血管を描ける所。谷の陰では土に沈む。
    vein = 0.45 + 0.55 * shut
  }
  if (what === tower) {
    const v = 0.3 + 0.7 * shut
    c = [0.05 * v + 0.24 * rim, 0.055 * v + 0.28 * rim, 0.075 * v + 0.34 * rim]
    red = haze * 0.5 + 0.17 / (0.3 + far * far)
    const u = (sp[0] + sp[2]) * 26,
      w = sp[1] * 22,
      fu = fract(u),
      fw = fract(w)
    if (
      hash2(Math.floor(u), Math.floor(w)) > 0.7 &&
      fu > 0.22 &&
      fu < 0.82 &&
      fw > 0.18 &&
      fw < 0.78 &&
      Math.abs(n[1]) < 0.4
    )
      window = 0.45 + 0.55 * hash2(Math.floor(u) + 3, Math.floor(w) + 3)
  }
  const bank = cloud3(p[0] * 0.7, p[1] * 2.6, p[2] * 0.4 + 2),
    fog =
      Math.max(
        1 - Math.exp(-t * 0.03),
        smooth(0.75, -0.05, p[1] + 0.55 * (bank - 0.5)) * (t > 8 ? 0.8 : 0.35),
      ) * 0.64,
    grey = mist(x, y, moon, row)
  return {
    c: [mix(c[0], grey[0], fog), mix(c[1], grey[1], fog), mix(c[2], grey[2], fog)] as V,
    red: red * (1 - fog),
    window: window * (1 - fog * 0.5),
    vein: vein * (1 - fog * 0.8),
    open: 0,
  }
}
// 肋骨から肋骨へ渡した綱と、そこに吊った灯り。都の人が張った物なので、手前の肋骨どうしだけを結ぶ。
const ropes = [
  [0, 1.2, 1, 1.5, 0.3],
  [1, 1.05, 2, 1.32, 0.34],
  [2, 1.6, 4, 1.42, 0.5],
  [2, 0.92, 4, 0.8, 0.42],
  [4, 1.1, 5, 1.22, 0.3],
  [5, 0.8, 6, 0.95, 0.24],
] as const
const onRib = (i: number, t: number): V => {
  const big = ribBig(i),
    y = 0.05 + Math.sin(t) * big * 1.2,
    x = ribX(i) + ribLean(i) * (y - 0.05) + 0.1 * Math.sin((y - 0.05) * 1.7 + i)
  return [x, y, Math.cos(t) * big * 0.86 + 0.08]
}
const spot = (v: V) => {
  const [x, y, z] = back(...v),
    k = focal / (eye[2] - z)
  return [W / 2 + (x - eye[0]) * k, row - (y - eye[1]) * k] as const
}
// 肋骨の根元から左右の岩へ、稲妻のように枝分かれして伸びる血管。画面の上で育て、岩に重なる所だけを残す。
function growVeins() {
  const field = new Float32Array(W * row),
    reach = new Float32Array(W * row)
  let seed = 0
  const roll = () => hash2(seed++, 17.3)
  const dab = (x: number, y: number, k: number, wide: number, when: number) => {
    for (let j = Math.floor(y) - 4; j <= y + 4; j++)
      for (let i = Math.floor(x) - 4; i <= x + 4; i++) {
        if (i < 0 || j < 0 || i >= W || j >= row) continue
        const d = Math.hypot(i + 0.5 - x, j + 0.5 - y),
          v = k * Math.max(smooth(wide + 0.5, wide - 0.3, d), 0.2 * smooth(4, 0.5, d))
        if (v <= field[j * W + i]!) continue
        field[j * W + i] = v
        reach[j * W + i] = when
      }
  }
  const grow = (x: number, y: number, aim: number, long: number, k: number, start: number) => {
    // 枝ごとに、光の進む速さを少し変える。
    const pace = 0.8 + 0.45 * hash2(seed, 5.1)
    let turn = aim,
      fork = 7 + roll() * 10
    for (let s = 0; s < long;) {
      // 短い折れ線をつないで、角のある道筋にする。
      const step = 3 + roll() * 7
      turn = aim + (roll() - 0.5) * 1.7
      for (let q = 0; q < step; q += 0.4)
        dab(
          x + Math.cos(turn) * q,
          y + Math.sin(turn) * q,
          k * mix(1, 0.45, (s + q) / long),
          mix(0.75, 0.3, (s + q) / long) * Math.min(1, k + 0.15),
          start + (s + q) * pace,
        )
      x += Math.cos(turn) * step
      y += Math.sin(turn) * step
      s += step
      fork -= step
      if (fork < 0 && k > 0.3) {
        fork = 9 + roll() * 16
        grow(
          x,
          y,
          aim + (roll() < 0.5 ? -1 : 1) * (0.5 + roll() * 0.6),
          (long - s) * (0.35 + 0.35 * roll()),
          k * 0.68,
          start + s * pace,
        )
      }
    }
  }
  for (const [x, y, tx, ty, start] of trunks)
    grow(x, y, Math.atan2(ty - y, tx - x), Math.hypot(tx - x, ty - y) * 1.25, 1, start)
  return { field, reach }
}
// 根元、伸びる先、根元に光が届くまでの道のり。
const trunks = [
  [250, 226, 30, 122, 0],
  [240, 230, 0, 196, 10],
  [170, 206, 92, 128, 82],
  [372, 228, 500, 132, 12],
  [360, 232, 540, 214, 0],
] as const

if (isMainThread) {
  const job = stale(
    'isle',
    ['tools/isle.ts', 'tools/sculpt.ts', 'src/render/isle.ts'],
    ['public/packs/isle.png', 'public/packs/isleGlow.png'],
  )
  if (!job.same) {
    const base = new Float32Array(W * row * 3),
      glow = new Float32Array(W * row * 3)
    let next = 0
    await Promise.all(
      Array.from(
        { length: Math.max(1, Math.min(8, os.availableParallelism())) },
        () =>
          new Promise<void>((ok, no) => {
            const w = new Worker(new URL(import.meta.url), { workerData: 'isle' })
            const send = () => (next < row ? w.postMessage(next++) : (void w.terminate(), ok()))
            w.on('error', no)
            w.on('message', (m: { y: number; base: Float32Array; glow: Float32Array }) => {
              base.set(m.base, m.y * W * 3)
              glow.set(m.glow, m.y * W * 3)
              send()
            })
            send()
          }),
      ),
    )
    // 綱と灯り。
    const put = (x: number, y: number, k: number, lamp: number) => {
      const i = (Math.round(y) * W + Math.round(x)) * 3
      if (x < 0 || y < 0 || x >= W || y >= row || i < 0 || i >= base.length) return
      for (let q = 0; q < 3; q++) base[i + q] = mix(base[i + q]!, [0.16, 0.17, 0.22][q]!, k)
      if (lamp) glow[i + 1] = Math.max(glow[i + 1]!, lamp)
    }
    for (const [i, s, j, t, sag] of ropes) {
      const a = onRib(i, s),
        b = onRib(j, t)
      for (let k = 0; k <= 260; k++) {
        const u = k / 260,
          v: V = [
            mix(a[0], b[0], u),
            mix(a[1], b[1], u) - sag * 4 * u * (1 - u),
            mix(a[2], b[2], u),
          ],
          [x, y] = spot(v)
        put(x, y, 0.75, 0)
        if (k % 26 === 13) {
          put(x, y + 1, 0.8, 0)
          put(x, y + 2, 0.8, 0.95)
          put(x, y + 3, 0.8, 0.7)
        }
      }
    }
    // 岩に隠れずに残った血管。左右それぞれ、見えている根元で光り始め、先まで同じ時間で届くようにそろえる。
    const { field, reach } = growVeins(),
      veins = new Float32Array(W * row * 3),
      seen: [number[], number[]] = [[], []]
    const side = (i: number) => (i % W < W / 2 ? 0 : 1)
    for (let i = 0; i < field.length; i++) {
      const rock = glow[i * 3 + 2]!
      if (rock === 1) continue
      glow[i * 3 + 2] = 0
      veins[i * 3] = rock * field[i]! ** 0.7
      if (veins[i * 3]! > 0.1) seen[side(i)].push(reach[i]!)
    }
    const spans = seen.map((v) => {
      v.sort((a, b) => a - b)
      return [v[Math.floor(v.length * 0.03)]!, v[Math.floor(v.length * 0.99)]!] as const
    })
    for (let i = 0; i < field.length; i++)
      if (veins[i * 3]!) {
        const [from, to] = spans[side(i)]!
        veins[i * 3 + 1] = clamp((reach[i]! - from) / (to - from))
      }
    const out = path.resolve(import.meta.dirname, '../public/packs')
    fs.mkdirSync(out, { recursive: true })
    const save = (name: string, v: Float32Array) =>
      fs.writeFileSync(
        path.join(out, `${name}.png`),
        png(
          W,
          v.length / W / 3,
          Uint8Array.from(v, (c) => clamp(Math.round(c * 255), 0, 255)),
        ),
      )
    save('isle', base)
    const both = new Float32Array(glow.length * 2)
    both.set(glow)
    both.set(veins, glow.length)
    save('isleGlow', both)
    job.done()
  }
} else if (workerData === 'isle')
  parentPort!.on('message', (y: number) => {
    const base = new Float32Array(W * 3),
      glow = new Float32Array(W * 3)
    for (let x = 0; x < W; x++) {
      const v = pixel(x, y)
      base.set(develop(v.c, x, y), x * 3)
      glow.set([Math.min(1, Math.sqrt(v.red) * 0.7), v.window, v.open || v.vein * 0.99], x * 3)
    }
    parentPort!.postMessage({ y, base, glow })
  })
