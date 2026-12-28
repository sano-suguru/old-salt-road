import { hit, type Form } from '../bake.ts'
import { chance, clamp, cloud, fract, grain, step } from '../grain.ts'
import { box, dye, egg, melt, put, rod, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'

type P = readonly [number, number, number]
const none = -9
const carve = (d: number) => {
  if (d > hit.d) hit.d = d
}
// 叩かれた戸。w, h は戸の大きさ、n は縦板の枚数。
// step 1 はひび、2 は板がずれて隙間が開き、3 は板が抜け、4 は蝶番の側だけが残る。
type Leaf = { w: number; h: number; n: number; seed: number }
export const battered = (base: Form, o: Leaf, stage: 1 | 2 | 3 | 4): Form => {
  const { w, h, n, seed } = o,
    p = w / n,
    // 殴られた所。抜ける板もここを中心にする。
    cx = w * 0.56,
    cz = h * 0.56,
    out = Math.floor(cx / p)
  return (x, y, z) => {
    const i = Math.floor(clamp(x / p, 0, n - 0.01)),
      q = chance(i, 3, seed),
      near = Math.exp(-(((x - cx) / (w * 0.4)) ** 2) - ((z - cz) / (h * 0.36)) ** 2)
    // 板ごとに押し込まれ、わずかに傾く。
    const push = stage > 1 ? 0.075 * near * (0.4 + q) * (stage > 2 ? 1.3 : 1) : 0,
      lean = stage > 1 ? (q - 0.5) * 0.03 * stage : 0
    base(x - lean * (z / h - 0.4), y - push, z + (stage > 1 ? (q - 0.5) * 0.05 : 0))
    if (hit.d > 0.14) return
    const jag = (k: number) =>
      0.13 * (grain(x * 21, k, seed) - 0.5) + 0.1 * (chance(i, k, seed) - 0.5)
    let gone = none
    if (stage > 1)
      // 板の合わせ目が割れて、向こうが見える。
      for (const k of [out, out + 1, Math.max(1, out - 1)]) {
        const at = k * p + 0.02 * Math.sin(z * 9 + k),
          long = h * (0.2 + 0.16 * chance(k, 6, seed)),
          mid = cz + h * 0.16 * (chance(k, 7, seed) - 0.5)
        if (Math.abs(z - mid) < long)
          gone = Math.max(
            gone,
            (0.036 + 0.02 * (stage - 2)) * step(long, long * 0.6, Math.abs(z - mid)) -
              Math.abs(x - at),
          )
      }
    if (stage > 2) {
      // 二枚ぶんの板が抜ける。端は木目に沿って尖って残る。
      const up = cz + h * 0.2 + jag(1),
        low = cz - h * 0.19 + jag(2),
        l = (out - 0.45) * p + 0.02 * Math.sin(z * 13),
        r = (out + 1.35) * p + 0.02 * Math.sin(z * 11)
      gone = Math.max(gone, Math.min(up - z, z - low, x - l, r - x))
    }
    if (stage > 3) {
      const keep = Math.min(
        x - p * (0.9 + 0.8 * chance(Math.floor(z / (h * 0.24)), 4, seed)) - 0.4 * jag(5),
        9,
      )
      gone = Math.max(gone, Math.min(keep, z - h * (0.1 + 0.1 * chance(i, 5, seed)) - jag(6)))
    }
    carve(Math.min(gone, 0.2))
    if (hit.d > 0.02) return
    // 割れ口に、白い生木がのぞく。
    if (gone > -0.03 && grain(z * 13, x * 9, seed) > 0.4)
      dye(hit.d - 0.004, tone.drift, 0.62 + 0.3 * grain(z * 9, x * 20, seed), 0.2)
    // 殴られた所から、木目に沿って走るひび。
    let crack = 9
    for (let k = 0; k < 4 + stage; k++) {
      const s = k & 1 ? 1 : -1,
        v = (z - cz) * s,
        long = h * (0.16 + 0.22 * chance(k, 1, seed)) * (0.7 + 0.2 * stage),
        at =
          cx +
          (chance(k, 2, seed) - 0.5) * w * 0.62 * step(-0.05, 0.3, v) +
          0.035 * Math.sin(z * 14 + k * 2) +
          0.02 * Math.sign(Math.sin(z * 31 + k))
      if (v > -0.04 && v < long)
        crack = Math.min(crack, Math.abs(x - at) - 0.028 * (1 - v / long) - 0.01)
    }
    const dent =
      Math.hypot((x - cx) / 1.1, z - cz) - 0.07 - 0.035 * stage * grain(x * 14, z * 14, seed)
    if (crack < 0) put(hit.d - 0.004, stuff.dark)
    else if (dent < 0) dye(hit.d - 0.004, tone.timber, 0.12 + 0.3 * grain(x * 18, z * 6, seed), 0.2)
  }
}
// 打ち付けた板。step 1 はひび、2 は折れて真ん中が垂れる。
export const splitPlank =
  (stage: 1 | 2): Form =>
  (x, y, z) => {
    const side = x < 0.09 ? -1 : 1,
      sag = stage > 1 ? 0.13 * Math.max(0, 0.55 - Math.abs(x - 0.09)) * (side < 0 ? 1 : 0.7) : 0,
      q = z - 0.1 - x * 0.03 + sag * (side < 0 ? 1 : -0.5),
      jag = 0.05 * (grain(z * 40, 2, 3) - 0.5) + 0.1 * Math.abs(fract(q / 0.09) - 0.5),
      gap = stage > 1 ? 0.045 - Math.abs(x - 0.09 - (z - 0.1) * 0.6) + jag : none
    put(
      Math.max(box(x, y - (stage > 1 ? sag * 0.5 : 0), q, 0.58, 0.042, 0.09), gap),
      gap > -0.05 ? stuff.wood : stuff.plank,
      x,
      q,
      0.75,
    )
    const crack =
      Math.abs(q - 0.02 * Math.sin(x * 17) - 0.012) - 0.018 * step(0.5, 0.1, Math.abs(x))
    if (hit.d < 0.05 && crack < 0) put(hit.d - 0.004, stuff.dark)
    for (const u of [-0.5, 0.48])
      put(box(x - u, y - 0.03, q, 0.03, 0.03, 0.03), stuff.iron, 0, 0, 1)
  }
// 床に落ちた木片。many は板の切れ端の数。
export const splinters = (many: number, seed: number): Form => {
  const bits = Array.from({ length: many + 11 }, (_, i) => {
    const q = (k: number) => chance(i, k, seed),
      big = i < many,
      a = q(1) * 6.283,
      r = big ? 0.12 + 0.36 * q(2) : 0.2 + 0.55 * Math.sqrt(q(2)),
      t = q(3) * 3.14
    return {
      x: Math.cos(a) * r,
      y: Math.sin(a) * r * 0.7,
      c: Math.cos(t),
      s: Math.sin(t),
      l: big ? 0.17 + 0.17 * q(4) : 0.05 + 0.09 * q(4),
      w: big ? 0.075 + 0.02 * q(5) : 0.024,
      z: big ? 0.035 + 0.03 * i : 0.025,
      lean: big ? (q(6) - 0.5) * 0.24 : 0,
      big,
      id: q(7),
    }
  })
  return (x, y, z) => {
    if (z > 0.5) return
    for (const b of bits) {
      const px = x - b.x,
        py = y - b.y,
        u = px * b.c + py * b.s,
        v = py * b.c - px * b.s
      if (Math.abs(u) > b.l + 0.3 || Math.abs(v) > 0.4) continue
      // 片方の端は、折れて尖る。
      const tip = Math.max(0, u / b.l) * b.w * (0.5 + 0.7 * grain(v * 30, b.id * 9, 1))
      const d = Math.max(
        box(u, v, z - b.z - u * b.lean, b.l, b.w, b.big ? 0.028 : 0.026),
        Math.abs(v) - b.w + tip,
      )
      if (u > b.l * 0.72) dye(d, tone.drift, 0.72, 0.2)
      else put(d, b.big ? stuff.plank : stuff.wood, u, v, b.id)
    }
  }
}
// 戸の穴から差し込まれた、死者の腕。原点が穴で、+x へ伸びる。grip は指の曲がり。
export const deadArm = (grip: number): Form => {
  const elbow: P = [0.16, 0, 0.03],
    wrist: P = [0.52, 0.03, -0.05 - 0.03 * grip],
    palm: P = [0.62, 0.035, -0.07 - 0.05 * grip]
  const fingers = [-1.5, -0.5, 0.5, 1.5].map((k, i): readonly [P, P, P] => {
    const y = palm[1] + k * 0.058,
      long = 0.125 - 0.014 * Math.abs(k),
      wide = (1 - 0.5 * grip) * k * 0.05
    return [
      [palm[0] + 0.03, y, palm[2] + 0.01],
      [palm[0] + 0.03 + long * (1 - 0.25 * grip), y + wide, palm[2] + 0.02 - grip * 0.05],
      [
        palm[0] + 0.03 + long * (1.75 - 1.15 * grip),
        y + wide * 1.7,
        palm[2] - 0.02 - 0.12 * grip - 0.02 * (i & 1),
      ],
    ]
  })
  return (x, y, z) => {
    let d = melt(
      rod(x, y, z, [-0.3, -0.02, -0.02], elbow, 0.064, 0.058),
      rod(x, y, z, elbow, wrist, 0.064, 0.04),
      0.02,
    )
    d = melt(d, egg(x - palm[0], y - palm[1], z - palm[2], 0.08, 0.108, 0.044), 0.03)
    for (const [a, b, c] of fingers)
      d = Math.min(d, rod(x, y, z, a, b, 0.029, 0.026), rod(x, y, z, b, c, 0.026, 0.02))
    d = Math.min(
      d,
      rod(
        x,
        y,
        z,
        [palm[0] - 0.02, palm[1] - 0.07, palm[2]],
        [palm[0] + 0.06, palm[1] - 0.15, palm[2] - 0.05 * grip],
        0.026,
        0.018,
      ),
    )
    // 皮が裂けて、骨と血が見える。黒ずんだ指先。
    const rot = cloud(x * 9, y * 9 + 4, z * 9)
    dye(
      d,
      x > 0.77 ? tone.timber : rot > 0.66 ? tone.gore : rot < 0.24 ? tone.drift : tone.pallor,
      x > 0.77 ? 0.2 : 0.46 + 0.3 * (rot - 0.5),
      0.2,
    )
    // 肘までの、破れた袖。
    const l = Math.hypot(y, z - 0.02)
    dye(
      Math.max(
        l - 0.085 - 0.012 * Math.sin(Math.atan2(z, y) * 5),
        -0.3 - x,
        x + 0.12 - 0.12 * grain(Math.atan2(z, y) * 2, 1, 4),
      ),
      tone.drift,
      0.24 + 0.2 * cloud(x * 6, y * 6, z * 6),
      0.3,
    )
    if (x > -0.2 && x < 0.2 && z < 0)
      dye(rod(x, y, z, [-0.06, 0.03, 0], [-0.03, 0.04, -0.2], 0.03, 0.02), tone.drift, 0.2)
  }
}
