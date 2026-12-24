import { noise } from '../world/noise'
export { noise }
import { foliage } from './foliage'
import { flightShadow } from './membrane'
// 8 m 四方の地面と建材を 1/16 m 単位で焼く。柄は世界座標に固定する。
export const size = 128
export const mat = {
  flat: 0,
  meadow: 1,
  road: 2,
  stone: 3,
  tile: 4,
  wood: 5,
  plaster: 6,
  leaf: 7,
  grass: 8,
  water: 9,
  ring: 10,
  glow: 11,
  beastShadow: 12,
  warning: 13,
  fringe: 14,
  flame: 15,
  smoke: 16,
  wick: 17,
  straw: 18,
  shake: 19,
  outcrop: 20,
  boards: 21,
  scree: 22,
  mud: 23,
  ash: 24,
  blood: 25,
  // 同じ輪でも、皿や滑車や波紋は灯りを受ける。ring は自ら光る予告に使う。
  hoop: 26,
}
function soft(x: number, y: number, s: number) {
  const i = Math.floor(x / s),
    j = Math.floor(y / s),
    a = x / s - i,
    b = y / s - j,
    n = size / s
  return (
    (noise(i, j) * (1 - a) + noise((i + 1) % n, j) * a) * (1 - b) +
    (noise(i, (j + 1) % n) * (1 - a) + noise((i + 1) % n, (j + 1) % n) * a) * b
  )
}
// 松明の色見本と同じ5色で、切れた火の粉と左右へ揺れる先を12コマ用意。
// 根元は全てのコマで同じ幅と高さ。16×16の枠のうち上12行を使う。
const flameColors = [0x8b3c28, 0xcc5726, 0xf58636, 0xf9bf51, 0xffeaa1]
const knots = [0, -1, -2, -1, 0, 1, 2, 1, 0, 1, 0, -1]
function wick(x: number, y: number) {
  const pose = (x >> 4) + 8 * (y >> 4)
  const row = y % 16
  if (pose >= 12 || row >= 12) return 0
  const gap = 11 - row
  const u = (x % 16) - 7.5
  const center = knots[pose]! * (gap / 10) ** 2
  const radius = Math.abs(u - center)
  if (row < 2) return (pose + row) % 3 === 0 && Math.abs(u - center - 2) < 0.6 ? 0xffbf53 : 0
  const flicker = noise(pose, row)
  if (
    row > 4 &&
    row < 10 &&
    Math.abs(u + center * 0.7) > 2.4 &&
    Math.abs(Math.abs(u + center * 0.7) - (gap * 0.65 + 1.7)) < 1.18 &&
    (row > 7 || flicker > 0.55)
  )
    return row > 7 ? 0xf58636 : 0xcc5726
  const width = gap <= 2 ? 2.56 : 3.36 - (gap - 2) * 0.42 + flicker * 0.58
  if (radius > width) return 0
  const heat = 4.85 - radius * 1.1 - Math.abs(1 - gap) * 0.5
  return flameColors[Math.max(0, Math.floor(heat))]!
}
// 地上の部屋。板幅は5〜8画素。継ぎ目をそろえず、木口に打った栓と節の縁を一段沈める。
function floorboards(out: Uint8ClampedArray) {
  const widths = [5, 6, 7, 6, 5, 8, 6, 6, 7, 8, 7, 5, 8, 6, 7, 6, 7, 5, 7, 6]
  let y = 0
  for (const width of widths) {
    const shift = Math.floor(noise(y, 27) * 64)
    for (let x = 0; x < size; x++) {
      const u = (x + shift) % 64,
        board = 2 * y + (((x + shift) % size) >> 6)
      const shade = noise(board, 9)
      const knot = u - 10 - Math.floor(noise(board, 17) * 43)
      for (let i = 0; i < width; i++) {
        const dy = i - (width >> 1)
        const peg = (u === 2 || u === 61) && dy === 0
        const oval = knot * knot + dy * dy * 8
        const grain = noise(board * 11 + i, u >> 3)
        const color =
          i === 0 || u === 0
            ? 0xb4afa1
            : peg || (oval < 5 && shade < 0.36)
              ? 0x887769
              : (i === 1 && grain > 0.18) || (shade < 0.36 && oval < 25)
                ? 0xf4f0e5
                : shade * 0.6 + grain * 0.4 > 0.46
                  ? 0xe6e1d7
                  : 0xd2ccc1
        const offset = 4 * ((mat.boards * size + y + i) * size + x)
        out[offset] = color >> 16
        out[offset + 1] = (color >> 8) & 255
        out[offset + 2] = color & 255
        out[offset + 3] = 255
      }
    }
    y += width
  }
}

// 人物の手前に残す露頭の断面。石の粒とずれた境界は世界の1/16 mに固定する。
function breccia() {
  // 8 m四方、64個の割れ目の中心を繰り返す。長手は0.5ずつ傾けて継ぎ目をずらす。
  const cells = Array.from({ length: 64 }, (_, k) => {
    const u = k & 7,
      v = k >> 3
    return { x: 0.76 * noise(u, v + 91), y: 0.76 * noise(v, u + 51), shade: noise(u + 11, v) }
  })
  return (x: number, y: number, r: number, t: number, g: number, h: number) => {
    const X = (x + (t - 0.5) * 3 + r * 1.2 + (h - 0.5) * 17) / 16
    const Y = (y + 0.5 * x + (soft(x, y, 8) - 0.5) * 7.5 - r * 0.85 + (g - 0.5) * 14) / 16
    let a = Infinity,
      b = Infinity,
      shade = 0,
      edge = 0
    const left = Math.floor(X) - 1,
      top = Math.floor(Y) - 1
    for (let j = top; j < top + 3; j++)
      for (let i = left; i < left + 3; i++) {
        const cell = cells[(i & 7) + 8 * ((j - 4 * (i >> 3)) & 7)]!
        const u = X - i - 0.12 - cell.x
        const v = Y - j - 0.12 - cell.y
        const d = u * u + v * v
        if (d < a) {
          b = a
          a = d
          shade = cell.shade
          edge = u + v
        } else if (d < b) b = d
      }
    const seam = b - a
    const grain = 0.67 + shade * 0.38 + (r - 0.5) * 0.14
    const light =
      grain * (seam < 0.055 && shade < 0.66 ? 0.62 : seam < 0.2 ? (edge < 0 ? 1.19 : 0.84) : 1) +
      (t - 0.5) * 0.25
    return 0.39 + 0.17 * Math.max(0, Math.min(4, Math.round((light - 0.39) / 0.17)))
  }
}
export function palette() {
  const out = new Uint8ClampedArray(size * size * 4 * Object.keys(mat).length)
  foliage(out, size, mat.grass)
  floorboards(out)
  const fracture = breccia()
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      function put(layer: number, c: number, t = 1, a = 1) {
        const i = (x + (y + layer * size) * size) * 4
        out[i] = (c >> 16) * t
        out[i + 1] = ((c >> 8) & 255) * t
        out[i + 2] = (c & 255) * t
        out[i + 3] = a * 255
      }
      const r = noise(x, y),
        f = soft(x, y, 4),
        g = soft(x, y, 16),
        h = soft(x, y, 32),
        v = (r - 0.5) * 0.15
      const moss = g * 0.51 + f * 0.34 + r * 0.15 > 0.604
      put(mat.scree, moss ? 0x8b8770 : 0xfff3ee, fracture(x, y, r, f, g, h))
      put(mat.flat, 0xffffff)
      put(mat.flame, 0xffffff)
      const fire = wick(x, y)
      if (fire) put(mat.wick, fire)
      put(mat.warning, 0xffffff)
      // 草地のαは粗い区画を横切る湿り気。影の閾値以上に保ち、地面の色だけに使う。
      const cover = g * 0.35 + f * 0.4 + r * 0.25
      put(
        mat.meadow,
        cover < 0.28
          ? 0x4c4836
          : cover < 0.38
            ? 0x5d5a42
            : cover < 0.56
              ? 0x6c6749
              : cover < 0.69
                ? 0x7a7352
                : 0x8a8262,
        1 + v,
        0.5 + (h * 0.72 + g * 0.28) * 0.5,
      )
      // 踏み荒らした泥と、降り積もった灰。泥は足跡ほどの窪みに水が残る。
      const pit = soft((x + 40) % size, (y + 24) % size, 8) * 0.6 + f * 0.4
      put(
        mat.mud,
        pit < 0.3 ? 0x2f2a24 : pit < 0.42 ? 0x443a2f : pit < 0.66 ? 0x594c3c : 0x6d5e4a,
        1 + v,
        0.5 + (h * 0.5 + pit * 0.5) * 0.5,
      )
      put(
        mat.ash,
        cover < 0.36 ? 0x33312e : cover < 0.6 ? 0x4a4743 : cover < 0.72 ? 0x5f5b55 : 0x7b766c,
        1 + v * 1.3,
        0.5 + (h * 0.6 + g * 0.4) * 0.5,
      )
      // 道は踏み固められた泥。蹄と車輪に掘られた所へ水が残り、縁は草地へ崩れる。
      const d = Math.abs(y - 64) / 32,
        edge = d + (g - 0.5) * 0.7 + (f - 0.5) * 0.5 + r * 0.2
      const hoof = soft((x + 13) % size, (y + 51) % size, 4)
      put(
        mat.road,
        pit < 0.34 ? 0x37302a : hoof < 0.26 ? 0x3f362d : hoof > 0.76 ? 0x6e6252 : 0x554a3d,
        1 + v + (f - 0.5) * 0.2,
        edge > 0.98 ? 0 : 1,
      )
      const b = (x + ((y >> 2) % 2) * 4) % 8,
        e = y % 4
      // 目地、欠け、石肌、磨いた面、明るい縁。表面の模様はカメラによらない。
      const stone =
        (b === 0 || e === 3 ? 0.47 : e === 0 ? 1 : 0.78) +
        v +
        (noise((x + 4 * ((y >> 2) % 2)) >> 3, y >> 2) - 0.5) * 0.27
      put(
        mat.stone,
        0xffffff,
        0.36 + 0.16 * Math.max(0, Math.min(4, Math.round((stone - 0.36) / 0.16))),
      )
      const i = (x + ((y >> 2) % 2) * 3) % 8
      put(
        mat.tile,
        0xffffff,
        (e === 3 ? 0.54 : i === 0 ? 0.67 : i === 1 ? 1.09 : 0.91) +
          v +
          (noise((x + 3 * ((y >> 2) % 2)) >> 3, y >> 2) - 0.5) * 0.33,
      )
      put(
        mat.wood,
        0xffffff,
        (e === 0 ? 0.59 : e === 1 ? 1 : 0.88) + v + (noise(x >> 4, y) - 0.5) * 0.2,
      )
      // 長い藁の筋と継ぎ目の影。薄い木羽板は一枚ずつ端がささくれ、北側に苔が残る。
      const fibre = noise(x, (y + (x % 3)) >> 4)
      const edgeY = (y + Math.floor(noise(x, 2) * 3)) % 16
      put(
        mat.straw,
        0xffffff,
        0.68 +
          fibre * 0.37 +
          v * 0.68 +
          f * 0.14 +
          (edgeY === 15 ? -0.22 : edgeY === 14 ? 0.13 : 0),
      )
      const slat = x + 2 * ((y >> 3) % 2)
      const grain = noise(slat >> 2, y >> 3)
      const split = (y + Math.floor(grain * 2)) % 8
      put(
        mat.shake,
        f < 0.31 ? 0xd2f3ad : 0xfff5e8,
        (split === 7 ? 0.44 : slat % 4 === 0 ? 0.62 : split === 6 ? 1.09 : 0.86) +
          (grain - 0.5) * 0.32 +
          v,
      )
      // 砂礫の細かな明暗と風化のむら。斜めの割れに沿って日向に白い縁が残る。
      const cleft = soft((x + y) % size, y, 8) * 0.66 + f * 0.24 + r * 0.1
      put(
        mat.outcrop,
        h * 0.76 + f * 0.24 < 0.38 ? 0xe0e6e8 : 0xfff8ee,
        (cleft < 0.27 ? 0.65 : cleft < 0.3 ? 1.13 : g < 0.3 ? 0.83 : 0.97) + v,
        // 影を落とす閾値（0.5）以上に収め、上位半分に鉱物が露出する深さを記録。
        0.5 + (f * 0.29 + g * 0.34 + h * 0.21 + r * 0.16) * 0.5,
      )
      put(mat.plaster, 0xffffff, f < 0.18 ? 0.7 : 0.97 + v * 0.55)
      const u = x / 64 - 1,
        w = y / 64 - 1,
        l = Math.hypot(u, w)
      put(
        mat.leaf,
        0xffffff,
        (f > 0.57 ? 1.12 : f > 0.37 ? 0.95 : 0.76) - w * 0.22 + v,
        l + (0.5 - f) * 0.36 + v < 0.85 ? 1 : 0,
      )
      // 視線を遮る樹冠は芯を抜き、色と位置の変わらない葉の縁だけ残す。
      if (l > 0.65 && l + (0.5 - f) * 0.36 + v < 0.85 && r > 0.49)
        put(mat.fringe, 0xffffff, (f > 0.52 ? 1.13 : 0.86) - w * 0.22)
      // 溜まりと、飛んだ滴。縁ほど乾いて薄い。
      const spot = l * 1.15 + (0.5 - g) * 0.75 + (0.5 - f) * 0.5
      const drop = l < 0.95 && f > 0.78 && r > 0.35
      if (spot < 0.62 || drop) put(mat.blood, 0xffffff, spot < 0.42 ? 0.85 + v : 0.65 + v)
      const a = x % 16,
        j = y % 16
      if (x < 16 && y < 16)
        put(
          mat.grass,
          0xffffff,
          1 - j * 0.036,
          j > 6 + noise(x, y >> 4) * 7 && a > 1 && a < 15 && r > 0.28 ? 1 : 0,
        )
      put(
        mat.water,
        r > 0.93 && f > 0.62 ? 0x6e7468 : noise(x >> 3, y) > 0.77 ? 0x3c443f : 0x272d2b,
        0.86 + g * 0.22,
      )
      const across = (x + 0.5) / size,
        along = (y + 0.5) / size
      if (flightShadow(across, along)) put(mat.beastShadow, 0xffffff)
      for (const m of [mat.ring, mat.hoop]) put(m, 0xffffff, 1, l > 0.81 && l < 0.99 ? 1 : 0)
      // 粒の格子に定着した縁。大きく膨らむほど輪郭の欠けが見える。
      const veil = 1 - l + 0.81 * (g - 0.5) + 0.33 * (f - 0.5)
      put(mat.smoke, 0xffffff, 1, veil > 0.54 ? 0.67 : veil > 0.29 ? 0.48 : veil > 0.13 ? 0.25 : 0)
      // 水に映らない一灯。屍蝋の燐が燃える膿んだ黄緑で、雫形の芯を残し、上の薄い舌だけが左右に曲がる。
      const pose = (x >> 4) + 8 * (y >> 4)
      if (pose < 12) {
        const up = Math.max(0, 9 - j) / 8
        const side = a - 7.5 - knots[pose]! * up * up * 1.35
        const bulb = Math.hypot(side, (j - 9) * 0.937)
        const tongue = Math.abs(side + up * 0.637)
        if (bulb < 1.914) put(mat.glow, 0xf3f2cc)
        else if (bulb < 3.232 || (j < 9 && tongue < 2.02 - 1.5 * up)) put(mat.glow, 0xc6cd7c)
        else if (bulb < 4.213 || (j < 9 && tongue < 3.683 - 2.203 * up))
          put(mat.glow, 0x8c9648, 1, 0.84)
        else if (bulb < 5.621 || (j < 9 && tongue < 5.21 - 2.5 * up))
          put(mat.glow, 0x5f6a34, 1, 0.49)
        else if (bulb < 7.357) put(mat.glow, 0x4c5230, 1, 0.22)
      }
    }
  return new Uint8Array(out.buffer)
}
