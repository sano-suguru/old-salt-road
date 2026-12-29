import { cloud, grain } from '../art/grain.ts'
import { fireAt, fireCell, fireFrames, fireSizes, flameColors } from './fire.ts'
import { scuffs } from './scuffs.ts'
import { hem, wispAt, wispCell, wispFrames, wispSizes } from './wisp.ts'

// 炎、煙、雨など、画面の1画素に合わせて描く小さな絵。
export const sheetWide = 512
export const sheetTall = 960
// 16×16の枠を12コマ。布の束のあちこちで生まれた火が、昇りながら細り、冷えて、ちぎれる。
const flames = [
  '000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000',
  '000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000',
  '000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000',
  '000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000',
  '000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000',
  '000000000010000000000000001000000000000000000000000000000000000000000000003000000000000001200000000000000000000000000000000000000000000000000000000000000100000000000000020000000000000000000000',
  '000000000230000000000000021100000000000000220000000000000130000000000000034000000000000001100000000000000000000000000000000000000000000003000000000000000300000000000000032000000000000002300000',
  '000000000320000000000000012300000000001000300000000000000240000000000000032000000000000000000000000000000000000000000000020000000000000003000000000000000320000000000000023000000000000003300000',
  '000000200223000000000020013200000000010002400000000000000330000000000000001000000000001000000000000000000200000000000020030000000000000004100000000000000330000000000000133000000000000003300000',
  '000000200133100000000020024000000000002003400000000000200320000000000030001000000000000001000000000000201300000000000000141000000000000014300000000000001330000000000000233000000000002003210000',
  '000000300232000000000320134000000000003004200000000001320010000000000020000000000000002013000000000000212410000000000000243000000000000023300000000000012330000000000021133000000000003003230000',
  '000003322340000000000130044000000000024212100000000003422010000000000121230000000000003234100000000000002430000000000001243000000000000233300000000000023430000000000242132300000000003212330000',
  '000003322440000000000242142000000000144320200000000003323300000000000243341000000000002234300000000000023430000000000103344000000000000334410000000003432432000000000243233300000000033323410000',
  '000002422430000000002454322000000000144333100000000003433420000000000243453000000000001335300000000012133441000000000023444100000000024334320000000003433433000000000343334200000000144334500000',
  '000003543320000000000454422000000000034444100000000002444520000000000033453000000000012344300000000002344440000000000134443000000000035434310000000003443331000000000444444000000000034334400000',
  '000000554200000000000044430000000000004444000000000000444400000000000024440000000000003444000000000000344400000000000044440000000000004443000000000000444400000000000044440000000000004444000000',
]
// 蝋燭の火。寄った画面の高さは5画素前後で、先だけが揺れる。引いた画面では3画素と2画素で描く。
function candle(pose: number, u: number, gap: number) {
  const turn = (pose / 12) * Math.PI * 2,
    tall = 5 + Math.round(Math.sin(turn * 2) * 0.7)
  if (gap >= tall) return 0
  // 胴は2画素。明るい芯を片側へ寄せ、反対側だけを橙にする。
  const lean = Math.sin(turn) > 0 ? 1 : 0
  if (gap === tall - 1) return u === lean ? 0xd8601a : 0
  if (gap > 2) return u === lean ? 0xf59a30 : 0
  if (gap === 0) return u === 0 ? 0xf59a30 : 0
  return u === 0 ? 0xffdc86 : u === 1 ? 0xf0862a : 0
}
const spark = (tall: number) => (pose: number, u: number, gap: number) => {
  const up = tall - 1 + (pose % 4 === 1 && tall > 2 ? -1 : 0)
  if (u || gap > up) return 0
  return gap === up ? 0xe07a26 : gap === 0 ? 0xf5a63c : 0xffdc86
}
export type Frame = { x: number; y: number; w: number; h: number; ox: number; oy: number }
// ox と oy は、置く点から絵の左上まで。
const row = (
  x: number,
  y: number,
  w: number,
  h: number,
  ox: number,
  oy: number,
  n: number,
): Frame[] => Array.from({ length: n }, (_, i) => ({ x: x + i * w, y, w, h, ox, oy }))
export const frames = {
  flame: row(0, 0, 16, 16, -8, -15, 12),
  candle: row(0, 16, 16, 16, -8, -15, 12),
  candleMid: row(0, 32, 4, 8, -1, -7, 12),
  candleFar: row(48, 32, 4, 8, -1, -7, 12),
  smoke: row(0, 72, 24, 24, -12, -12, 8),
  dust: row(0, 96, 12, 12, -6, -6, 6),
  splash: row(72, 96, 7, 4, -3, -3, 4),
  ring: row(100, 96, 24, 14, -12, -7, 5),
  rain: row(0, 112, 3, 9, -1, -9, 3),
  leaf: row(16, 112, 4, 3, -2, -1, 6),
  dot: row(48, 112, 1, 1, 0, 0, 1),
  speck: row(50, 112, 2, 2, -1, -1, 1),
  drop: row(56, 112, 2, 3, -1, -2, 2),
  glint: row(64, 112, 7, 7, -3, -3, 2),
  feather: row(80, 112, 4, 4, -2, -2, 4),
  fly: row(100, 112, 3, 2, -1, -1, 2),
  moth: row(110, 112, 3, 2, -1, -1, 3),
  fluff: row(120, 112, 3, 3, -1, -1, 2),
} satisfies Record<string, Frame[]>
export type Sprite = keyof typeof frames
// 焚き火。根元の幅ごとに、炭の面の中央を置く点にする。
let below = 256
const fires = fireSizes.map((wide) => {
  const { w, h } = fireCell(wide),
    per = Math.floor(sheetWide / w),
    top = below
  below += h * Math.ceil(fireFrames / per)
  return Array.from({ length: fireFrames }, (_, i): Frame => ({
    x: (i % per) * w,
    y: top + Math.floor(i / per) * h,
    w,
    h,
    ox: -Math.floor(w / 2),
    oy: Math.round(wide * 0.285) - h,
  }))
})
// 鬼火。膜の裾の中央を置く点にする。
const wisps = wispSizes.map((wide) => {
  const { w, h } = wispCell(wide),
    top = below
  below += h
  return row(0, top, w, h, -Math.floor(w / 2), Math.round(wide * hem) - h, wispFrames)
})
const nearest = (sizes: readonly number[], wide: number) => {
  let best = 0
  for (const [i, s] of sizes.entries())
    if (Math.abs(s - wide) < Math.abs(sizes[best]! - wide)) best = i
  return best
}
// 画面の上の幅（画素）に、いちばん近い大きさの絵。
export const fireOf = (wide: number) => fires[nearest(fireSizes, wide)]!
export const wispOf = (wide: number) => wisps[nearest(wispSizes, wide)]!

export function sprites() {
  const out = new Uint8Array(sheetWide * sheetTall * 4)
  const set = (x: number, y: number, c: number, a = 255) =>
    out.set([(c >> 16) & 255, (c >> 8) & 255, c & 255, a], (x + y * sheetWide) * 4)
  for (let p = 0; p < 12; p++)
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const n = Number(flames[y]![p * 16 + x])
        if (n) set(p * 16 + x, y, flameColors[n - 1]!)
        const c = candle(p, x - 8, 15 - y)
        if (c) set(p * 16 + x, 16 + y, c)
      }
  for (const [name, tall] of [
    ['candleMid', 3],
    ['candleFar', 2],
  ] as const)
    frames[name].forEach((f, p) => {
      for (let y = 0; y < f.h; y++)
        for (let x = 0; x < f.w; x++) {
          const c = spark(tall)(p, x - 1, f.h - 1 - y)
          if (c) set(f.x + x, f.y + y, c)
        }
    })
  for (const [i, wide] of fireSizes.entries())
    fires[i]!.forEach((f, p) => {
      for (let y = 0; y < f.h; y++)
        for (let x = 0; x < f.w; x++) {
          const n = fireAt(wide, p, x, y)
          if (n) set(f.x + x, f.y + y, flameColors[n - 1]!)
        }
    })
  for (const [i, wide] of wispSizes.entries())
    wisps[i]!.forEach((f, p) => {
      for (let y = 0; y < f.h; y++)
        for (let x = 0; x < f.w; x++) {
          const c = wispAt(wide, p, x, y)
          if (c) set(f.x + x, f.y + y, c[0], c[1])
        }
    })
  for (let p = 0; p < 8; p++)
    for (let y = 0; y < 24; y++)
      for (let x = 0; x < 24; x++) {
        const r = Math.hypot(x - 11.5, y - 11.5) / (4.5 + p),
          n = cloud(x * 0.2 + p * 9, y * 0.2, 31)
        const v = 1.15 - r - (n - 0.5) * 1.5 - p * 0.05
        if (v <= 0.15) continue
        const a = v > 0.7 ? 150 : v > 0.4 ? 104 : 58
        // 半透明の面を網点で薄め、輪郭を画素で残す。
        if (v < 0.34 && (x + y) & 1) continue
        set(p * 24 + x, 72 + y, v > 0.62 ? 0xb9b2ac : 0x8c8684, a)
      }
  for (let p = 0; p < 6; p++)
    for (let y = 0; y < 12; y++)
      for (let x = 0; x < 12; x++) {
        const r = Math.hypot(x - 5.5, (y - 5.5) * 1.25) / (1.8 + p * 0.72),
          n = grain(x * 0.6 + p * 7, y * 0.6, 5)
        if (r > 1 || n < 0.22 + p * 0.11) continue
        set(p * 12 + x, 96 + y, 0xffffff, 190 - p * 24)
      }
  const drops = [
    ['...x...', '..xxx..'],
    ['.x...x.', '..x.x..'],
    ['x..x..x', '.......', '.x...x.'],
    ['x.....x'],
  ]
  drops.forEach((lines, p) =>
    lines.forEach((l, j) => {
      for (let i = 0; i < l.length; i++)
        if (l[i] === 'x') set(72 + p * 7 + i, 96 + 4 - lines.length + j, 0xffffff, 200 - p * 30)
    }),
  )
  for (let p = 0; p < 5; p++)
    for (let y = 0; y < 14; y++)
      for (let x = 0; x < 24; x++) {
        const r = Math.hypot((x - 11.5) / 11.5, (y - 6.5) / 6.5),
          at = 0.25 + p * 0.17
        if (Math.abs(r - at) < 0.075) set(100 + p * 24 + x, 96 + y, 0xffffff, 200 - p * 36)
      }
  for (let p = 0; p < 3; p++)
    for (let y = 0; y < 9 - p * 2; y++) set(p * 3 + 1, 112 + p * 2 + y, 0xffffff, 60 + y * 12)
  const leaves = [
    ['.xx.', 'xxx.'],
    ['.x..', 'xxx.', '.x..'],
    ['xx..', '.xxx'],
    ['..x.', '.xx.', '.x..'],
    ['.xx.', '..xx'],
    ['....', 'xxxx'],
  ]
  leaves.forEach((lines, p) =>
    lines.forEach((l, j) => {
      for (let i = 0; i < l.length; i++)
        if (l[i] === 'x') set(16 + p * 4 + i, 112 + j, j ? 0xdddddd : 0xffffff)
    }),
  )
  set(48, 112, 0xffffff)
  for (const [x, y] of [
    [50, 112],
    [51, 112],
    [50, 113],
    [51, 113],
    [56, 112],
    [56, 113],
    [57, 113],
    [56, 114],
    [57, 114],
    [58, 113],
    [59, 113],
    [58, 114],
  ] as const)
    set(x, y, 0xffffff)
  // 刃が鉄に当たった瞬間の、四方へ伸びる光。
  const glints = [
    ['...x...', '...x...', '..xxx..', 'xxxxxxx', '..xxx..', '...x...', '...x...'],
    ['.......', '...x...', '...x...', '.xxxxx.', '...x...', '...x...', '.......'],
  ]
  glints.forEach((lines, p) =>
    lines.forEach((l, j) => {
      for (let i = 0; i < l.length; i++) if (l[i] === 'x') set(64 + p * 7 + i, 112 + j, 0xffffff)
    }),
  )
  const feathers = [
    ['x...', '.x..', '.xx.', '..x.'],
    ['....', 'xxx.', '..xx'],
    ['..x.', '.xx.', '.x..', 'x...'],
    ['....', '..xx', 'xxx.'],
  ]
  feathers.forEach((lines, p) =>
    lines.forEach((l, j) => {
      for (let i = 0; i < l.length; i++) if (l[i] === 'x') set(80 + p * 4 + i, 112 + j, 0xffffff)
    }),
  )
  for (const [x, y] of [
    [100, 112],
    [101, 113],
    [102, 112],
    [103, 113],
    [104, 113],
    [105, 113],
    // 蛾。羽を上げ、開き、畳む。
    [110, 112],
    [111, 113],
    [112, 112],
    [113, 113],
    [114, 113],
    [115, 113],
    [117, 112],
    [117, 113],
  ] as const)
    set(x, y, 0xffffff)
  // 綿毛と泡。縁を透かし、四角い点に見せない。
  const tufts = ['.o.oxo.o.', '..oox.o..']
  tufts.forEach((s, p) => {
    for (let i = 0; i < 9; i++)
      if (s[i] !== '.')
        set(120 + p * 3 + (i % 3), 112 + Math.floor(i / 3), 0xffffff, s[i] === 'x' ? 230 : 80)
  })
  scuffs(set)
  return out
}
