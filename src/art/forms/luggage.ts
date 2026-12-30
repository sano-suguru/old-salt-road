import { cloud, fract } from '../grain.ts'
import { box, dye, egg, melt, put, rod, slab, spin, stuff, tube } from '../shapes.ts'
import { special, tone } from '../tones.ts'

// 誰かが置いていった荷。中身は取られるので、包んだ形だけを見せる。

// 四角くたたんだ布の四隅を、上で結んだ包み。原点は底の中央。
export function bundle(x: number, y: number, z: number) {
  const fold = 0.014 * Math.sin(x * 19 + y * 11) + 0.02 * (cloud(x * 6, y * 6, z * 6) - 0.5),
    slump = 0.03 * Math.sin(x * 5 + 1),
    body = slab(x, y, z - 0.15 - slump, 0.34, 0.25, 0.16, 0.1) + fold
  // 四隅から結び目へ寄る布の筋
  let pull = 1
  for (const [a, b] of [
    [0.27, 0.18],
    [-0.27, 0.18],
    [0.27, -0.18],
    [-0.27, -0.18],
  ] as const)
    pull = Math.min(pull, rod(x, y, z, [a, b, 0.27], [0.01, 0, 0.36], 0.036, 0.05))
  const d = Math.max(melt(body, pull, 0.05), -z)
  dye(d, tone.drift, pull < 0.03 ? 0.86 : 0.6 + fold * 7 - (z < 0.07 ? 0.2 : 0), 0.3)
  // 結び目と、跳ねた布の端
  dye(egg(x - 0.01, y, z - 0.38, 0.075, 0.06, 0.055), tone.drift, 0.95, 0.1)
  dye(rod(x, y, z, [0.03, 0, 0.39], [0.2, 0.06, 0.45], 0.046, 0.03), tone.drift, 0.86, 0.1)
  dye(rod(x, y, z, [-0.02, 0, 0.39], [-0.17, -0.07, 0.43], 0.046, 0.028), tone.drift, 0.74, 0.1)
  // 横に掛けた綱
  put(Math.max(d - 0.026, Math.abs(z - 0.13 - x * 0.12) - 0.026), stuff.rope, x + y, z)
}

// 背負い革の上に寝具を巻いて縛り、鍋を提げた旅の荷。
export function travelPack(x: number, y: number, z: number) {
  const lean = z * 0.16,
    v = y + lean
  dye(slab(x, v, z - 0.2, 0.27, 0.16, 0.2, 0.07), tone.timber, 0.62, 0.3)
  // 蓋と留め革
  dye(slab(x, v - 0.05, z - 0.36, 0.28, 0.17, 0.05, 0.04), tone.timber, 0.42, 0.2)
  for (const s of [-0.13, 0.13]) {
    dye(box(x - s, v - 0.17, z - 0.24, 0.03, 0.03, 0.14), tone.hay, 0.5)
    dye(box(x - s, v - 0.2, z - 0.17, 0.034, 0.02, 0.03), tone.iron, 0.9, 0)
  }
  // 巻いた毛布
  const l = Math.hypot(v, z - 0.5),
    end = Math.abs(x) > 0.33
  dye(
    Math.max(l - 0.13, Math.abs(x) - 0.37),
    tone.verdigris,
    end ? (fract(l / 0.056) < 0.45 ? 0.16 : 0.52) : 0.5 + 0.1 * Math.sin(x * 40),
    0.12,
  )
  for (const s of [-0.18, 0.2])
    put(Math.max(l - 0.148, Math.abs(x - s) - 0.028), stuff.rope, Math.atan2(z - 0.5, v) * 0.14, s)
  // 脇に提げた鍋
  const u = x - 0.35
  dye(Math.max(egg(u, y - 0.02, z - 0.14, 0.13, 0.13, 0.13), z - 0.2), tone.iron, 0.4, 0.3)
  dye(tube(u, y - 0.02, z - 0.19, 0.095, 0.02), special.cut, 0)
  put(rod(x, y, z, [0.35, 0.02, 0.22], [0.28, 0.02, 0.44], 0.026), stuff.rope, z, 0)
}

// 板へ帆布の包みを載せ、綱で縛った荷。塔へ運び上げる途中で残された。
export function cargo(x: number, y: number, z: number) {
  for (const [v, w, a, b] of [
    [-0.24, 0.032, -0.72, 0.66],
    [0, 0.05, -0.6, 0.78],
    [0.24, 0.032, -0.78, 0.6],
  ] as const) {
    const mid = (a + b) / 2
    put(box(x - mid, y - v, z - w, (b - a) / 2, 0.105, 0.036), stuff.plank, x, y, 0.4 + v)
  }
  const swell = 0.03 * (cloud(x * 5, y * 5, z * 4) - 0.5) + 0.014 * Math.sin(x * 21 + y * 8),
    sheet = slab(x + 0.06, y, z - 0.25, 0.4, 0.27, 0.19, 0.1) + swell,
    bound = [-0.3, -0.02, 0.22].some((s) => Math.abs(x - s) < 0.027) || Math.abs(y + 0.03) < 0.025
  if (bound) put(sheet - 0.022, stuff.rope, x + y, z)
  else dye(sheet, tone.linen, 0.44 + swell * 5 - (z < 0.12 ? 0.14 : 0), 0.34)
  // 包みの端から、鎖の袖が垂れる。
  dye(
    rod(x, y, z, [0.3, 0.1, 0.32], [0.56, 0.2, 0.12], 0.085, 0.07),
    tone.iron,
    0.24 + 0.3 * cloud(x * 14, y * 14, z * 14),
    0.3,
  )
  const l = Math.hypot(x + 0.52, (y - 0.04) * 1.1)
  for (const k of [0, 1])
    put(
      Math.hypot(l - 0.13, z - 0.12 - k * 0.066) - 0.042,
      stuff.rope,
      Math.atan2(y, x + 0.5) * 0.13,
      k,
    )
}

// 蓋がずれた小さな箱。
export function coffer(x: number, y: number, z: number) {
  const wall = Math.max(
    box(x, y, z - 0.13, 0.27, 0.18, 0.13),
    -box(x, y, z - 0.2, 0.225, 0.135, 0.16),
  )
  if (Math.abs(Math.abs(x) - 0.17) < 0.032) dye(wall - 0.014, tone.iron, 0.5, 0.3)
  else put(wall, stuff.wood, x, z, 0.6)
  dye(box(x, y, z - 0.09, 0.22, 0.13, 0.03), special.cut, 0)
  const [a, b] = ajar(x - 0.03, y + 0.04),
    top = z - 0.3 - b * 0.16
  if (Math.abs(Math.abs(a) - 0.17) < 0.032)
    dye(slab(a, b, top, 0.29, 0.19, 0.045, 0.03), tone.iron, 0.6, 0.3)
  else put(slab(a, b, top, 0.28, 0.18, 0.036, 0.02), stuff.wood, a, b, 0.75)
  dye(box(x, y - 0.19, z - 0.17, 0.035, 0.022, 0.045), tone.rust, 0.7, 0)
}
const ajar = spin(0.22)

const wide = (u: number) => 0.27 - 0.2 * Math.max(0, Math.min(1, (u + 0.12) / 0.3))
// 踏み割られた楽器の箱。胴は残り、棹が折れて弦が跳ねている。
export function luteCase(x: number, y: number, z: number) {
  const e =
    Math.max(Math.abs(y) - wide(x), Math.abs(x) - 0.56, Math.hypot(x + 0.28, y) - 0.86) * 0.8
  const hole = x > 0.18 && x < 0.32 && y > -0.02
  if (!hole) {
    dye(
      Math.max(e, z - 0.16, -z, Math.min(-e - 0.045, z - 0.04)),
      tone.timber,
      0.5 + (z > 0.13 ? 0.2 : 0),
      0.3,
    )
    dye(Math.max(e + 0.04, Math.abs(z - 0.05) - 0.014), tone.cloth, 0.42, 0.3)
  }
  // 胴と響き孔
  const l = Math.hypot((x + 0.26) / 1.2, y)
  dye(
    egg(x + 0.26, y, z - 0.08, 0.25, 0.18, 0.09),
    l < 0.055 ? special.cut : tone.hay,
    l < 0.055 ? 0 : l < 0.085 ? 0.36 : 0.76,
    0.12,
  )
  put(rod(x, y, z, [-0.02, 0, 0.12], [0.18, 0.02, 0.14], 0.032), stuff.wood, x, y, 0.2)
  put(rod(x, y, z, [0.26, 0.12, 0.05], [0.5, 0.3, 0.05], 0.032), stuff.wood, x, y, 0.2)
  for (const s of [-0.03, 0.03])
    dye(rod(x, y, z, [-0.1, s, 0.17], [0.24, s * 5, 0.32], 0.012), tone.bone, 0.9, 0)
  // 外れて裏返った蓋
  const [a, b] = flung(x - 0.02, y + 0.46)
  dye(
    Math.max(
      Math.abs(b) - wide(a) * 0.9,
      Math.abs(a) - 0.5,
      Math.abs(z - 0.05 - b * 0.12) - 0.032,
    ) * 0.85,
    tone.timber,
    Math.abs(b) < wide(a) * 0.7 ? 0.24 : 0.6,
    0.3,
  )
}
const flung = spin(0.42)

// 潰れた両替の台。割れた天板、傾いた秤、空いた引き出し。
export function moneyTable(x: number, y: number, z: number) {
  for (const s of [-1, 1]) {
    const u = x * s,
      top = 0.1 + Math.max(0, u) * 0.44,
      jag = 0.04 + 0.05 * fract(y * 5.3 + s * 0.3)
    put(
      Math.max(Math.abs(z - top) - 0.036, Math.abs(y + s * 0.03) - 0.34, u - 0.62, jag - u) * 0.88,
      stuff.plank,
      x,
      y,
      0.6 + s * 0.1,
    )
    put(rod(x, y, z, [s * 0.52, 0.24, 0.02], [s * 0.56, 0.22, 0.3], 0.042), stuff.wood, z, x, 0.3)
    put(rod(x, y, z, [s * 0.5, -0.4, 0.04], [s * 0.2, -0.52, 0.05], 0.042), stuff.wood, x, z, 0.3)
  }
  // 天板に敷いた緑の布が、割れ目へ落ちる。
  dye(
    Math.max(
      Math.abs(z - 0.155 - Math.abs(x) * 0.44) - 0.022,
      Math.abs(y) - 0.2,
      Math.abs(x) - 0.4,
    ),
    tone.verdigris,
    0.36 + 0.1 * Math.sin(x * 23),
    0.3,
  )
  // 傾いた秤
  put(rod(x, y, z, [0.2, 0.02, 0.2], [0.12, 0, 0.6], 0.026), stuff.iron, z, x, 1)
  dye(rod(x, y, z, [-0.12, 0.04, 0.46], [0.36, -0.04, 0.68], 0.022), tone.rust, 0.86, 0)
  dye(tube(x + 0.14, y - 0.05, z - 0.3, 0.1, 0.024), tone.rust, 0.76, 0.2)
  dye(rod(x, y, z, [-0.12, 0.04, 0.46], [-0.14, 0.05, 0.31], 0.012), tone.iron, 0.8, 0)
  // 抜け落ちた引き出し
  const [a, b] = flung(x + 0.36, y - 0.52)
  put(
    Math.max(box(a, b, z - 0.07, 0.2, 0.14, 0.07), -box(a, b, z - 0.12, 0.16, 0.1, 0.08)),
    stuff.wood,
    a,
    z,
    0.8,
  )
}

// 横倒しの背負い籠。口から炭がこぼれる。
export function packBasket(x: number, y: number, z: number) {
  const t = x + 0.06,
    r = 0.23 + 0.05 * t,
    l = Math.hypot(y, z - 0.23),
    a = Math.atan2(z - 0.23, y),
    row = Math.floor(t / 0.066),
    weave = Math.sin(a * 8 + (row & 1) * Math.PI)
  dye(
    Math.max(l - r, Math.abs(t) - 0.36, Math.min(r - 0.045 - l, 0.3 - t)) * 0.9,
    tone.hay,
    0.4 + weave * 0.16,
    0.16,
  )
  dye(Math.max(Math.abs(l - r) - 0.036, Math.abs(t - 0.35) - 0.03), tone.hay, 0.74)
  dye(Math.max(l - r + 0.05, Math.abs(t - 0.3) - 0.03), special.cut, 0)
  // 背負い革
  for (const s of [-0.1, 0.12])
    dye(
      Math.max(
        Math.abs(Math.hypot(t - s * 0.3, z - 0.42) - 0.24) - 0.026,
        Math.abs(y - s) - 0.03,
        0.4 - z,
      ),
      tone.timber,
      0.7,
    )
  for (const [u, v, k] of [
    [0.44, -0.08, 0.09],
    [0.56, 0.08, 0.075],
    [0.42, 0.15, 0.07],
    [0.68, -0.05, 0.06],
    [0.6, -0.2, 0.05],
  ] as const)
    dye(
      slab(x - u, y - v, z - k * 0.7, k, k * 0.76, k * 0.7, 0.02) +
        (cloud(x * 9, y * 9, z * 9) - 0.5) * 0.04,
      tone.cobble,
      0.3 + u * 0.2,
      0.4,
    )
}

// 折れた石の腕。指が袋の口を握ったまま、床に落ちている。
export function stoneGrip(x: number, y: number, z: number) {
  const rough = (cloud(x * 8, y * 8, z * 8) - 0.5) * 0.04
  dye(
    melt(
      rod(x, y, z, [-0.6, -0.1, 0.13], [-0.16, 0.02, 0.19], 0.115, 0.08),
      egg(x + 0.04, y - 0.02, z - 0.22, 0.13, 0.12, 0.11),
      0.06,
    ) + rough,
    tone.stone,
    0.66,
    0.24,
  )
  for (let i = 0; i < 4; i++) {
    const v = -0.09 + i * 0.06
    dye(rod(x, y, z, [-0.02, v, 0.31], [0.12, v + 0.01, 0.2], 0.036, 0.03), tone.stone, 0.82, 0.16)
  }
  dye(Math.hypot(x + 0.64, y + 0.1, z - 0.13) - 0.085, tone.stone, 0.24, 0.4)
  // 握られて、口の締まった袋
  const u = x - 0.32,
    sag = 0.018 * Math.sin(Math.atan2(y - 0.04, u) * 8)
  dye(
    Math.max(
      melt(
        egg(u, y - 0.04, z - 0.16, 0.23, 0.2, 0.18),
        egg(x - 0.12, y - 0.02, z - 0.22, 0.1, 0.07, 0.07),
        0.08,
      ) + sag,
      -z,
    ),
    tone.timber,
    0.72 + sag * 5,
    0.24,
  )
}

// 膝をつき、頬を壁へ当てたまま固まった坑夫。壁は +y の側にある。
export function listener(x: number, y: number, z: number) {
  const cloth = 0.016 * Math.sin(z * 24 + x * 9)
  for (const s of [-1, 1]) {
    const w = s * 0.13
    dye(rod(x, y, z, [w, -0.36, 0.06], [w * 1.1, 0.14, 0.08], 0.07, 0.085), tone.drift, 0.3, 0.2)
    dye(
      rod(x, y, z, [w * 1.1, 0.14, 0.09], [w * 0.8, -0.16, 0.44], 0.09, 0.115) + cloth,
      tone.drift,
      0.4,
      0.2,
    )
    dye(egg(x - w, y + 0.4, z - 0.07, 0.065, 0.1, 0.07), tone.timber, 0.36, 0.2)
    // 両の手を壁へ這わせている。
    dye(
      rod(x, y, z, [s * 0.2, 0.06, 0.9], [s * 0.33, 0.2, 0.98 + s * 0.12], 0.066, 0.056),
      tone.linen,
      0.42,
      0.3,
    )
    dye(
      rod(x, y, z, [s * 0.33, 0.2, 0.98 + s * 0.12], [s * 0.28, 0.4, 1.12 + s * 0.12], 0.05, 0.038),
      tone.pallor,
      0.6,
      0.2,
    )
    for (const k of [-0.04, 0, 0.04])
      dye(
        rod(
          x,
          y,
          z,
          [s * 0.28 + k, 0.41, 1.13 + s * 0.12],
          [s * 0.28 + k * 1.7, 0.45, 1.24 + s * 0.12],
          0.022,
        ),
        tone.pallor,
        0.7,
        0.2,
      )
  }
  dye(
    rod(x, y, z, [0, -0.17, 0.46], [0.01, 0.1, 0.88], 0.16, 0.185) + cloth,
    tone.linen,
    0.36,
    0.34,
  )
  dye(Math.max(rod(x, y, z, [0, -0.17, 0.46], [0.01, -0.12, 0.54], 0.178)), tone.timber, 0.4, 0.1)
  // 頭は横を向き、頬から先が壁の肉へ溶けている。
  dye(egg(x + 0.02, y - 0.27, z - 1.08, 0.11, 0.13, 0.13), tone.pallor, 0.58, 0.2)
  dye(
    Math.max(egg(x + 0.02, y - 0.24, z - 1.13, 0.13, 0.145, 0.12), 1.12 - z),
    tone.timber,
    0.52,
    0.2,
  )
  dye(egg(x + 0.12, y - 0.24, z - 1.08, 0.03, 0.026, 0.02), special.cut, 0)
  dye(
    melt(
      egg(x + 0.02, y - 0.38, z - 1.05, 0.1, 0.09, 0.1),
      egg(x, y - 0.47, z - 1.03, 0.2 + 0.05 * cloud(x * 8, z * 8, 3), 0.035, 0.17),
      0.05,
    ),
    tone.pallor,
    0.34 + 0.3 * cloud(x * 9, 2, z * 9),
    0.3,
  )
}
