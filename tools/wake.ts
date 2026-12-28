// 結末の絵の一枚。タイトルと同じ沖から見た島が、体を起こしている。
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { clamp, mix, smooth } from '../src/core/math.ts'
import { png } from './png.ts'
import {
  cloud2,
  cloud3,
  develop,
  dot,
  egg,
  hash2,
  heaven,
  limb,
  melt,
  mist,
  noise3,
  spires,
  unit,
  type V,
} from './sculpt.ts'
import { stale } from './stale.ts'
import { usage } from './usage.ts'

usage(`node tools/wake.ts
public/packs へ endWake.png を描く。`)

const W = 640,
  H = 600,
  // 水平線の行。
  row = 474,
  focal = 690,
  moon = { x: 412, y: 122 }
const turn = -0.62,
  ct = Math.cos(turn),
  st = Math.sin(turn)
const spin = (x: number, y: number, z: number): V => [ct * x - st * z, y, st * x + ct * z]
const rock = 1,
  bone = 2,
  tower = 4,
  wood = 5,
  flesh = 6
const spine = (y: number) => 0.28 + 0.62 * ((y - 2.4) / 2.2) ** 2 * (y > 2.4 ? 1 : 0.8)
const heart: V = [1.25, 2.55, 0.05]
// 肋骨の先の折れ方。0は胸の正面。
const tips = [1.15, 0.72, 0.5, 0.86, 0.42, 0.66, 0.95],
  backs = [0.8, 0.95, 0.5, 0.62, 1.2, 0.55, 0.8]
// 顔の向きと、頭の上の向き。空を見上げている。
const fx = 0.78,
  fy = 0.626
const skull: V = [1.05, 5.55, 0]
let kind = 0
function map(wx: number, wy: number, wz: number) {
  const x = ct * wx - st * wz,
    y = wy,
    z = st * wx + ct * wz
  // 起き上がった後に残った岸。
  let d = egg(x, y, z, 0.2, -0.62, 0.2, 6.2, 0.8, 2.1)
  d = melt(d, egg(x, y, z, -3.6, 0, -0.2, 1.5, 0.5, 1.1), 0.6)
  // 腰と脚。
  d = melt(d, egg(x, y, z, 0.75, 0.35, 0, 1.15, 0.95, 1.15), 0.5)
  d = melt(d, limb(x, y, z, [1.1, 0.35, 0.65], [3.3, 1.75, 1], 0.72, 0.46), 0.4)
  d = melt(d, limb(x, y, z, [3.3, 1.75, 1], [4.3, -0.2, 1.1], 0.44, 0.4), 0.25)
  d = melt(d, limb(x, y, z, [1.1, 0.25, -0.65], [4.6, 0.15, -1.3], 0.7, 0.42), 0.4)
  // 腹と背。胸の前は開いている。
  d = melt(d, limb(x, y, z, [0.7, 0.6, 0], [0.5, 1.5, 0], 0.88, 0.72), 0.5)
  for (let i = 0; i < 4; i++) {
    const a = 1.35 + i * 0.72,
      b = a + 0.72
    d = melt(
      d,
      limb(
        x,
        y,
        z,
        [spine(a) - 0.12, a, 0],
        [spine(b) - 0.12, b, 0],
        0.62 - i * 0.03,
        0.6 - i * 0.03,
      ),
      0.25,
    )
  }
  // 肩と首。
  d = melt(d, limb(x, y, z, [0.75, 4.12, -1.35], [0.75, 4.12, 1.35], 0.5, 0.5), 0.35)
  d = melt(d, limb(x, y, z, [0.8, 4.2, 0], [1, 5.1, 0], 0.46, 0.36), 0.3)
  // 手前の腕は地面を突き、奥の腕は何かを握ったまま胸の前へ上げている。
  d = melt(d, limb(x, y, z, [0.75, 4.05, 1.4], [0.1, 2.35, 2.05], 0.48, 0.32), 0.3)
  d = melt(d, limb(x, y, z, [0.1, 2.35, 2.05], [0.75, 0.55, 2.35], 0.33, 0.21), 0.16)
  d = melt(d, limb(x, y, z, [0.75, 0.55, 2.35], [1.05, 0.2, 2.4], 0.25, 0.28), 0.16)
  for (let i = 0; i < 4; i++)
    d = melt(
      d,
      limb(
        x,
        y,
        z,
        [1.1, 0.24, 2.18 + i * 0.16],
        [1.72 - Math.abs(i - 1.3) * 0.09, 0.02, 2.02 + i * 0.28],
        0.11,
        0.07,
      ),
      0.05,
    )
  d = melt(d, limb(x, y, z, [0.75, 4.05, -1.4], [1.9, 2.75, -2.05], 0.48, 0.33), 0.3)
  d = melt(d, limb(x, y, z, [1.9, 2.75, -2.05], [2.35, 4.35, -1.75], 0.33, 0.2), 0.16)
  d = melt(d, egg(x, y, z, 2.4, 4.7, -1.7, 0.36, 0.4, 0.38), 0.12)
  for (let i = 0; i < 4; i++)
    d = melt(
      d,
      limb(
        x,
        y,
        z,
        [2.62, 4.94 - i * 0.03, -1.98 + i * 0.18],
        [2.74, 4.62, -1.96 + i * 0.17],
        0.12,
        0.11,
      ),
      0.03,
    )
  d = melt(d, limb(x, y, z, [2.42, 4.5, -1.32], [2.78, 4.72, -1.45], 0.13, 0.11), 0.04)
  // 頭。横顔が月に掛かる向きへ、首をひねっている。
  let face = 9
  {
    const px = x - skull[0],
      pz = z - skull[2],
      hx = px * 0.86 - pz * 0.51,
      hy = y - skull[1],
      hz = px * 0.51 + pz * 0.86,
      f = hx * fx + hy * fy,
      u = -hx * fy + hy * fx
    // 後ろ頭、額、あごへ細くなる顔。
    face = egg(f, u, hz, -0.12, 0.2, 0, 0.58, 0.54, 0.47)
    face = melt(face, egg(f, u, hz, 0.14, -0.14, 0, 0.34, 0.5, 0.33), 0.12)
    face = melt(face, limb(f, u, hz, [0.4, 0.17, -0.24], [0.4, 0.17, 0.24], 0.09, 0.09), 0.08)
    face = melt(face, limb(f, u, hz, [0.42, 0.18, 0], [0.585, -0.1, 0], 0.05, 0.058), 0.07)
    face = melt(face, limb(f, u, hz, [0.57, -0.11, 0], [0.42, -0.2, 0], 0.055, 0.08), 0.06)
    face = melt(face, limb(f, u, hz, [0.3, -0.1, 0.24], [0.4, -0.14, 0.14], 0.09, 0.07), 0.08)
    face = melt(face, limb(f, u, hz, [0.3, -0.1, -0.24], [0.4, -0.14, -0.14], 0.09, 0.07), 0.08)
    face = melt(face, egg(f, u, hz, 0.46, -0.3, 0, 0.08, 0.045, 0.12), 0.03)
    face = melt(face, egg(f, u, hz, 0.42, -0.42, 0, 0.08, 0.045, 0.11), 0.03)
    face = melt(face, egg(f, u, hz, 0.33, -0.62, 0, 0.11, 0.09, 0.13), 0.06)
    face = melt(face, limb(f, u, hz, [-0.12, -0.42, 0.24], [0.28, -0.62, 0.08], 0.09, 0.07), 0.1)
    face = melt(face, limb(f, u, hz, [-0.12, -0.42, -0.24], [0.28, -0.62, -0.08], 0.09, 0.07), 0.1)
    // 目と、少し開いた口。
    face = Math.max(face, 0.105 - Math.hypot(f - 0.48, u - 0.05, Math.abs(hz) - 0.16))
    face = Math.max(face, 0.035 - Math.hypot((f - 0.52) * 0.45, u + 0.365, hz * 0.3))
    d = melt(d, face, 0.14)
  }
  if (d < 0.6) {
    const body = cloud3(x * 2.3, y * 2.3, z * 2.3),
      ridge = 1 - Math.abs(2 * noise3(x * 4.6 + 5, y * 2.2 + 5, z * 4.6 + 5) - 1),
      calm = 1 - 0.86 * smooth(0.22, 0.04, face)
    d += ((0.5 - body) * 0.42 - ridge * 0.05) * calm
  } else d -= 0.12
  let near = d * 0.62
  kind = rock
  // 背と肩に残った森。寝ていた時に、上を向いていた所ではない。根が垂れている。
  {
    const a = Math.atan2(z, x - 0.4),
      hang = 0.34 * noise3(a * 7, y * 0.8, 3) + 0.2 * noise3(a * 19, y * 1.3, 8) - 0.3
    let e = limb(x, y, z, [0.72, 5.62, 0.1], [0.02, 4.3, 0.2], 0.52, 0.5)
    e = melt(e, limb(x, y, z, [-0.1, 4.2, 0], [-0.38, 2.5, 0], 0.6, 0.34), 0.3)
    e = melt(e, limb(x, y, z, [0.4, 4.5, 1.2], [0.2, 4.4, -1.2], 0.3, 0.3), 0.3)
    e = (e - hang) * 0.5
    if (e < near) {
      near = e
      kind = wood
    }
  }
  // 膝の上に残った都。傾いて、端から滑り落ちかけている。
  {
    const q = -0.12,
      tx = x - 3.3,
      ty = y - 1.98,
      tz = z - 0.95
    if (Math.hypot(tx * 1.1, tz) < 0.5) {
      const e = spires(
        (tx * Math.cos(q) + ty * Math.sin(q)) * 1.1 - 1.2,
        (-tx * Math.sin(q) + ty * Math.cos(q)) * 1.1 + 0.52 + tx * tx * 1.6,
        tz * 1.1 + 0.1,
      )
      if (e < 1e8 && e / 1.1 < near) {
        near = e / 1.1
        kind = tower
      }
    }
  }
  // 肋骨。背骨から前へ回り、正面で折れている。
  for (let i = 0; i < 7; i++) {
    const h = 1.62 + i * 0.36,
      big = 1 - 0.034 * (i - 2.6) ** 2,
      cx = spine(h) + 0.82 * big,
      dx = x - cx,
      py = y - h + 0.26 * dx + 0.05 * Math.sin(z * 2.4 + i)
    if (Math.abs(py) - 0.3 > near) continue
    const A = 0.98 * big,
      B = 1.18 * big,
      a = Math.atan2(z / B, dx / A),
      end = a >= 0 ? tips[i]! : backs[i]!,
      t = Math.sign(a || 1) * Math.max(Math.abs(a), end)
    const thick =
      (0.098 + 0.02 * Math.sin(i * 2.1)) *
      (1 - 0.55 * smooth(end + 0.7, end, Math.abs(t))) *
      (1 + 0.36 * cloud3(x * 6, y * 6, z * 6, 3))
    const e = (Math.hypot(dx - Math.cos(t) * A, py, z - Math.sin(t) * B) - thick) * 0.72
    if (e < near) {
      near = e
      kind = bone
    }
  }
  // 心臓と、肋骨へ伸びる管。
  {
    let e = egg(x, y, z, ...heart, 0.36, 0.46, 0.36) + 0.06 * (noise3(x * 8, y * 8, z * 8) - 0.5)
    for (const [a, b] of pipes) e = Math.min(e, limb(x, y, z, a, b, 0.055, 0.03))
    e *= 0.7
    if (e < near) {
      near = e
      kind = flesh
    }
  }
  return near
}
const pipes: readonly [V, V][] = [
  [heart, [0.6, 4, 0.3]],
  [heart, [0.7, 4, -0.5]],
  [heart, [0.55, 1.5, 0.5]],
  [heart, [0.5, 3, 0.9]],
  [heart, [1.6, 1.6, -0.6]],
  [heart, [0.6, 1.4, -0.3]],
]
const eye: V = [0.35, 0.09, 12]
const look = (px: number, py: number) => unit((px - W / 2) / focal, (row - py) / focal, -1)
const toMoon = look(moon.x, moon.y),
  light = unit(toMoon[0] + 0.1, toMoon[1] + 0.1, toMoon[2])
function pixel(x: number, y: number) {
  const d = look(x + 0.5, y + 0.5),
    sky = heaven([d[0], d[1] * 0.62, d[2]], x, y, moon)
  let t = 7,
    hit = false,
    haze = 0
  for (let i = 0; i < 260; i++) {
    const px = eye[0] + d[0] * t,
      py = eye[1] + d[1] * t,
      pz = eye[2] + d[2] * t
    if (py < -0.02 || (py > 6.7 && d[1] >= 0) || t > 19) break
    const r = map(px, py, pz),
      s = spin(px, py, pz),
      g = Math.hypot(s[0] - heart[0] - 0.2, s[1] - heart[1], s[2] - heart[2])
    haze += (0.002 / (0.03 + g * g)) * Math.min(r, 0.15) * 5
    if (r < 0.0014 * t) {
      hit = true
      break
    }
    t += r * 0.8
  }
  if (!hit) return { c: sky, red: haze, far: 99 }
  const p: V = [eye[0] + d[0] * t, eye[1] + d[1] * t, eye[2] + d[2] * t]
  map(...p)
  const what = kind,
    e = 0.012,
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
    const streak = 0.42 + 0.58 * smooth(0.3, 0.62, noise3(sp[0] * 5, sp[1] * 34, sp[2] * 3)),
      split = Math.abs(noise3(sp[0] * 5, sp[1] * 7 + 0.8 * tex, sp[2] * 5) - 0.5),
      v = (0.36 + 1.1 * tex) * streak * (split < 0.022 ? 0.45 : 1)
    own = [0.62 * v, 0.58 * v, 0.5 * v]
  } else if (what === wood) {
    const v = 0.5 + 0.9 * tex
    own = [0.07 * v, 0.095 * v, 0.085 * v]
  } else if (what === flesh) own = [0.3, 0.05, 0.05]
  else {
    const v = 0.6 + 0.8 * tex
    own = [mix(0.17, 0.32, beds) * v, mix(0.16, 0.28, beds) * v, mix(0.18, 0.27, beds) * v]
    // 上を向いた面には、昨日まで地面だった草が残る。
    const grass = smooth(0.42, 0.75, n[1]) * smooth(0.4, 0.6, cloud3(p[0] * 4, p[1] * 4, p[2] * 4))
    own = [mix(own[0], 0.08, grass), mix(own[1], 0.105, grass), mix(own[2], 0.09, grass)]
  }
  const rim = Math.pow(1 - Math.max(-dot(n, d), 0), 3) * Math.max(0, dot(light, d) * 0.5 + 0.5),
    sun = Math.max(dot(n, light), 0) * shade * 1.25,
    fill = (0.45 + 0.55 * n[1]) * shut * 1.5,
    side = Math.max(0, (-0.5 * n[0] + 0.35 * n[1] + 0.8 * n[2]) / 1.0062) * shut * 1.15,
    edge = rim * shade * 0.75 * (what === bone ? 1.3 : 1)
  let c: V = [
    own[0] * (0.95 * sun + 0.105 * fill + 0.15 * side) + 0.5 * edge,
    own[1] * (1.05 * sun + 0.135 * fill + 0.18 * side) + 0.56 * edge,
    own[2] * (1.25 * sun + 0.215 * fill + 0.26 * side) + 0.66 * edge,
  ]
  const hx = heart[0] + 0.3 - sp[0],
    hy = heart[1] - sp[1],
    hz = heart[2] - sp[2],
    far = Math.hypot(hx, hy, hz),
    m = spin(...n)
  let red =
    haze * 0.5 +
    (own[0] * 2.4 * (Math.max(0, (m[0] * hx + m[1] * hy + m[2] * hz) / far) + 0.14)) /
      (0.3 + far * far * 1.3)
  if (what === flesh)
    red = red * 0.45 + 0.04 + 0.55 * smooth(0.52, 0.3, noise3(sp[0] * 7, sp[1] * 7, sp[2] * 7))
  // 裂けた肌の奥を走る血。
  if (what === rock) {
    const v =
      Math.abs(cloud3(p[0] * 2.3 + 3, p[1] * 2.3 + 3, p[2] * 2.3 + 3) - 0.5) +
      0.12 * Math.abs(noise3(p[0] * 9, p[1] * 9, p[2] * 9) - 0.5)
    red += smooth(0.016, 0.004, v) * smooth(3.4, 0.6, far) * 0.42
  }
  if (what === tower) {
    const v = 0.3 + 0.7 * shut
    c = [0.05 * v + 0.24 * rim, 0.055 * v + 0.28 * rim, 0.075 * v + 0.34 * rim]
    red = haze * 0.5 + 0.12 / (0.3 + far * far)
  }
  const bank = cloud3(p[0] * 0.7, p[1] * 2.6, p[2] * 0.4 + 2),
    fog =
      Math.max(1 - Math.exp(-t * 0.026), smooth(1.1, -0.05, p[1] + 0.7 * (bank - 0.5)) * 0.85) *
      0.64,
    grey = mist(x, y, moon, row)
  return {
    c: [mix(c[0], grey[0], fog), mix(c[1], grey[1], fog), mix(c[2], grey[2], fog)] as V,
    red: red * (1 - fog),
    far: t,
  }
}
if (isMainThread) {
  const job = stale('wake', ['tools/wake.ts', 'tools/sculpt.ts'], ['public/packs/endWake.png'])
  if (!job.same) {
    const base = new Float32Array(W * H * 3),
      depth = new Float32Array(W * row)
    let next = 0
    await Promise.all(
      Array.from(
        { length: Math.max(1, Math.min(8, os.availableParallelism())) },
        () =>
          new Promise<void>((ok, no) => {
            const w = new Worker(new URL(import.meta.url), { workerData: 'wake' })
            const send = () => (next < row ? w.postMessage(next++) : (void w.terminate(), ok()))
            w.on('error', no)
            w.on('message', (m: { y: number; line: Float32Array; far: Float32Array }) => {
              base.set(m.line, m.y * W * 3)
              depth.set(m.far, m.y * W)
              send()
            })
            send()
          }),
      ),
    )
    const blend = (x: number, y: number, c: V, k: number) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return
      const i = (y * W + x) * 3
      for (let q = 0; q < 3; q++) base[i + q] = mix(base[i + q]!, c[q]!, k)
    }
    // 腕と肋骨の下から、土と水が落ち続けている。
    for (let n = 0, left = 330; n < 60000 && left > 0; n++) {
      const x = Math.floor(hash2(n, 1) * W),
        y = Math.floor(hash2(n, 2) * (row - 12)),
        d = depth[y * W + x]!
      if (d > 50 || depth[(y + 2) * W + x]! < d + 0.35) continue
      left--
      const long = 14 + hash2(n, 3) ** 2 * 130,
        wet = hash2(n, 4) > 0.45
      for (let q = 0; q < long && y + q < row - 2; q++) {
        if (hash2(x + n, q) < (wet ? 0.25 : 0.6)) continue
        const k = (wet ? 0.34 : 0.5) * (1 - q / long)
        blend(x + Math.round(q * 0.02), y + q, wet ? [0.56, 0.6, 0.68] : [0.16, 0.16, 0.2], k)
      }
    }
    // 海。立ち上がった体に押された波が、輪になって寄せてくる。
    for (let y = row; y < H; y++)
      for (let x = 0; x < W; x++) {
        const down = y - row + 0.5,
          far = Math.min((focal * 0.09) / down, 60),
          wx = ((x - W / 2) * far) / focal
        const swell = cloud2(wx * 6, far * 14),
          chop = cloud2(wx * 22 + 5, far * 60)
        const u = clamp(x + (swell - 0.5) * down * 0.9 + (chop - 0.5) * 16, 0, W - 1),
          v = clamp(row - 1 - down * (1.5 + swell * 1.6) - chop * 20, 0, row - 1),
          i = (Math.floor(v) * W + Math.floor(u)) * 3
        const near = smooth(0, H - row, down),
          gleam =
            Math.exp(-(((x - moon.x + Math.sin(y * 0.21) * 3) / (16 + down * 0.6)) ** 2)) *
            smooth(0.5, 0.72, cloud2(x * 0.09, y * 0.62)),
          blood =
            Math.exp(-(((x - 372) / (26 + down * 0.5)) ** 2)) *
            smooth(0.46, 0.7, cloud2(x * 0.08 + 9, y * 0.7)),
          foam =
            smooth(0.62, 0.8, chop) *
            smooth(0.8, 0.98, Math.sin(Math.hypot(wx * 7, far * 9) * 4 + swell * 5)) *
            (1 - near * 0.4)
        const k = 0.62 - near * 0.2,
          fog = 0.6 * Math.exp(-down / 6),
          g = mist(x, row, moon, row)
        const c = [0, 1, 2].map((q) => base[i + q]! * k + [0.03, 0.04, 0.062][q]!)
        c[0] = c[0]! + gleam * 0.4 + blood * 0.42 + foam * 0.26
        c[1] = c[1]! + gleam * 0.44 + blood * 0.07 + foam * 0.29
        c[2] = c[2]! + gleam * 0.5 + blood * 0.03 + foam * 0.34
        const at = (y * W + x) * 3
        for (let q = 0; q < 3; q++) base[at + q] = mix(c[q]!, Math.sqrt(g[q]!), fog)
      }
    const out = path.resolve(import.meta.dirname, '../public/packs')
    fs.mkdirSync(out, { recursive: true })
    fs.writeFileSync(
      path.join(out, 'endWake.png'),
      png(
        W,
        H,
        Uint8Array.from(base, (c) => clamp(Math.round(c * 255), 0, 255)),
      ),
    )
    job.done()
  }
} else if (workerData === 'wake')
  parentPort!.on('message', (y: number) => {
    const line = new Float32Array(W * 3),
      far = new Float32Array(W)
    for (let x = 0; x < W; x++) {
      const v = pixel(x, y),
        c = develop(v.c, x, y),
        r = v.red * 0.62
      line.set(
        [
          Math.sqrt(c[0] * c[0] + r),
          Math.sqrt(c[1] * c[1] + r * 0.11),
          Math.sqrt(c[2] * c[2] + r * 0.045),
        ],
        x * 3,
      )
      far[x] = v.far
    }
    parentPort!.postMessage({ y, line, far })
  })
