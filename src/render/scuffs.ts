import { grain } from '../art/grain.ts'
import { feet, type Foot } from '../sim/tracks.ts'
import type { Frame } from './sprites.ts'

// 地面に付いた跡。足跡と血痕を、下の起伏に沿って地面の色へ重ねる。
// 絵の右を進む向き、1画素を1/24 mとし、x は窪み、o は浅い窪み。
const shapes: Record<Foot, readonly string[]> = {
  boot: ['.xxx.xxxx.', 'xxxx.xxxxx', 'xxxx.xxxxx', '.xx..xxxx.'],
  bare: ['......ox.x', '.xxoxxxx.x', 'xxxxxxxxx.', '.xx..oxx.x'],
  drag: ['...o.oxxxxxxxx..', 'o.ooxxxxxxxxxxxx', '..oooxxxxxxxxxx.', 'o...o.oxxxoxx...'],
  crawl: [
    '...........xx.x.',
    '..........xxxxx.',
    '...........xx.x.',
    '.o..oo..........',
    'ooxxxooxxxo.....',
    'oxxxxxxxxxxo....',
    'xxxxxxxxxxxxo...',
    'oxxxxxxxxxxo....',
    'ooxxooxxxoo.....',
    '..o..o..........',
    '.....xx.x.......',
    '....xxxxx.......',
    '.....xx.x.......',
  ],
  paw: ['...xx.o', '.o..xx.', 'xxx....', 'xxxxoxxo', 'xxx....', '.o..xx.', '...xx.o'],
  hoof: ['..xxxx.', '.xxxxxx', '.xx.oxxx', '.....oxx', '.xx.oxxx', '.xxxxxx', '..xxxx.'],
  cleft: ['..xxxxo.', 'xxxxxxxo', 'oxxx....', 'xxxxxxxo', '..xxxxo.'],
  claw: [
    '......xxxo.',
    '...oxxx....',
    '.xxxx......',
    'xxxxxoxxxxxo',
    'xxxxxxxxxxxo',
    '.xxxx......',
    '...oxxx....',
    '......xxxo.',
  ],
  bird: ['...x', '..x.', 'xxxxx', '..x.', '...x'],
  hare: [
    '.........xxxxxx',
    '.........oxxxxo',
    '.xx............',
    '......xx.......',
    '.........oxxxxo',
    '.........xxxxxx',
  ],
  giant: [
    '..................oxx.....',
    '..............oo..xxxx....',
    '..oxxxo.....oxxxxo.oxx....',
    '.xxxxxxxo.oxxxxxxxxo..xx..',
    'oxxxxxxxxxxxxxxxxxxxo.xxxx',
    'xxxxxxxxxxxxxxxxxxxxx.oxx.',
    'xxxxxxxxxxxxxxxxxxxxx.....',
    'xxxxxxxxxxxxxxxxxxxxo.xxx.',
    'oxxxxxxxooxxxxxxxxxxo.xxx.',
    '.xxxxxxo....oxxxxxxo......',
    '..oxxo........oxxxo.xxx...',
    '...............ooo..xx....',
  ],
  groove: Array.from({ length: 14 }, (_row, j) =>
    Array.from({ length: 24 }, (_cell, i) => {
      const e = Math.abs(j - 6.5 - Math.sin(i * 0.26) * 1.2)
      return e > 5.6 ? '.' : e > 4.4 ? ((i + j) % 3 ? 'o' : '.') : (i + (j >> 1)) % 6 ? 'x' : 'o'
    }).join(''),
  ),
}
const tile = { w: 32, h: 16 }
const top = 128
export const footFrame = (foot: Foot): Frame => {
  const i = feet.indexOf(foot)
  return {
    x: (i % 8) * tile.w,
    y: top + Math.floor(i / 8) * tile.h,
    ...tile,
    ox: -tile.w / 2,
    oy: -tile.h / 2,
  }
}
// 血の溜まり。小さい順に4つの大きさを、2つずつ用意する。
const pool = 32
const radii = [3.4, 5.6, 9, 13.5] as const
export const blotFrame = (size: number, which: number): Frame => ({
  x: (size * 2 + (which & 1)) * pool,
  y: top + tile.h * 2,
  w: pool,
  h: pool,
  ox: -pool / 2,
  oy: -pool / 2,
})
// 空から降りてくる者の影。絵の右が頭で、左右に翼を広げる。
export const wingFrame: Frame = { x: 0, y: 192, w: 96, h: 64, ox: -48, oy: -32 }
function winged(u: number, v: number) {
  const side = Math.abs(v)
  if (u > 14 && u < 38) return side < 2.2 + Math.max(0, 3 - Math.abs(u - 32) * 0.5)
  if (u < -12) return u > -46 && side < 4 * (1 + (u + 12) / 36)
  if (side < 5) return u <= 14
  // 翼の後ろの縁は、指の骨の間でたるむ。
  const slack = 3.5 * Math.abs(Math.sin(side * 0.36))
  return u < 13 - side * 0.12 && u > -13 + side * 0.42 + slack
}
// 下から突き上げられて、放射に割れた床。
export const crackFrame: Frame = { x: 96, y: 192, w: 64, h: 64, ox: -32, oy: -32 }
// その底で光る、細い筋。
export const seamFrame: Frame = { ...crackFrame, x: 160 }
// 地面の割れ目から押し出されて流れる血。つなげて置くので、縁を濃くせず、飛び散った粒も付けない。
export const flowFrame = (which: number): Frame => ({
  x: 224 + (which & 1) * 32,
  y: 192,
  w: 32,
  h: 32,
  ox: -16,
  oy: -16,
})
// その上を走る、細く光る筋。絵の右が流れる向き。
export const threadFrame: Frame = { ...flowFrame(0), y: 224, h: 16, oy: -8 }
// 土手の泥が削れて顔を出した白い岩。よく踏まれる真ん中は砕けている。
export const chalkFrame: Frame = { ...threadFrame, x: 256 }
const chalk = [
  '......o................ox.....',
  '.........oo..........oxxxo....',
  '...ox..oxxxx...o.....oxxoo..o.',
  '..xxxx.xxxxxo..x..oo...o.xxo..',
  '..oxx.ooxxxoo....oxx...oxxxoo.',
  'o.oo.oxxxo...o...oo...oxxxo...',
  '...oxxxoo..xx......o..ooo..xx.',
  '.oxxooo....oo..o.....xx....oo.',
  '..oo..x............oxxo..o....',
  '......o...o.......ooo.........',
  '.......................x......',
]
// 戸の幅いっぱいに擦れた敷居。出入りで付いた縦の傷は奥と手前に薄れていく。
export const sillFrame: Frame = { x: 288, y: 192, w: 24, h: 40, ox: -12, oy: -20 }
function cracks(thick: number, set: (x: number, y: number) => void) {
  const dig = (x: number, y: number, a: number, long: number, wide: number, seed: number) => {
    let way = a
    for (let i = 0; i < long; i++) {
      // 数画素ごとに折れ曲がり、先ほど細くなる。
      if (i % 4 === 3) way = a + (grain(i * 1.9, seed, 71) - 0.5) * 1.5
      x += Math.cos(way)
      y += Math.sin(way)
      const r = Math.round(wide * thick * (1 - i / long))
      for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) set(x + u * 0.7, y + v * 0.7)
      if (wide > 1 && i === Math.round(long * 0.45))
        dig(x, y, way + (seed % 2 ? 0.8 : -0.8), long * 0.42, 1, seed + 20)
    }
  }
  for (let k = 0; k < 9; k++) {
    const a = ((k + grain(k * 2.3, 1, 72) * 0.7) / 9) * Math.PI * 2
    dig(Math.cos(a) * 4, Math.sin(a) * 4, a, 17 + 9 * grain(k, 7, 73), 2.4, k)
  }
  if (thick < 1) return
  // 割れ目の間をつなぐ輪は、所々で途切れる。
  for (let a = 0; a < 6.28; a += 0.04)
    if (grain(Math.cos(a) * 3, Math.sin(a) * 3, 74) > 0.42) {
      const r = 11 + 2.5 * grain(a * 4, 3, 75)
      set(Math.cos(a) * r, Math.sin(a) * r)
    }
}
export function scuffs(set: (x: number, y: number, c: number, a?: number) => void) {
  for (let x = 0; x < sillFrame.w; x++)
    for (let y = 0; y < sillFrame.h; y++) {
      const u = Math.abs(x + 0.5 + sillFrame.ox),
        v = Math.abs(y + 0.5 + sillFrame.oy),
        wear = grain(x * 1.7, y * 0.17, 76)
      const a = v < 3 ? 0.55 + wear * 0.45 : 1 - (u / 10) ** 2 - v / 20 + (wear - 0.5) * 0.8
      if (a > 0) set(sillFrame.x + x, sillFrame.y + y, 0xffffff, Math.round(Math.min(1, a) * 255))
    }
  const stamp = (at: Frame, lines: readonly string[]) => {
    const wide = Math.max(...lines.map((l) => l.length))
    const x0 = at.x + ((at.w - wide) >> 1),
      y0 = at.y + ((at.h - lines.length) >> 1)
    lines.forEach((l, j) => {
      for (let i = 0; i < l.length; i++)
        if (l[i] !== '.') set(x0 + i, y0 + j, 0xffffff, l[i] === 'x' ? 255 : 130)
    })
  }
  for (const foot of feet) stamp(footFrame(foot), shapes[foot])
  stamp(chalkFrame, chalk)
  for (let y = 0; y < wingFrame.h; y++)
    for (let x = 0; x < wingFrame.w; x++)
      if (winged(x + 0.5 + wingFrame.ox, y + 0.5 + wingFrame.oy))
        set(wingFrame.x + x, wingFrame.y + y, 0xffffff)
  for (const [at, thick] of [
    [crackFrame, 1],
    [seamFrame, 0.2],
  ] as const)
    cracks(thick, (x, y) => {
      const u = Math.floor(x - at.ox),
        v = Math.floor(y - at.oy)
      if (u >= 0 && v >= 0 && u < at.w && v < at.h) set(at.x + u, at.y + v, 0xffffff)
    })
  for (const k of [0, 1]) {
    const at = flowFrame(k)
    for (let y = 0; y < at.h; y++)
      for (let x = 0; x < at.w; x++) {
        const u = x + 0.5 + at.ox,
          v = y + 0.5 + at.oy,
          a = Math.atan2(v, u),
          r = 10.5 * (0.72 + 0.56 * grain(Math.cos(a) * 1.7 + k * 11, Math.sin(a) * 1.7 + 6, 66))
        if (Math.hypot(u, v) < r + 2 * (grain(u * 0.6, v * 0.6, 67 + k) - 0.5))
          set(at.x + x, at.y + y, 0xffffff)
      }
  }
  for (let i = 0; i < 13; i++)
    set(threadFrame.x + 9 + i, threadFrame.y + 8 + Math.round(1.7 * Math.sin(i * 0.55)), 0xffffff)
  radii.forEach((r, size) => {
    for (let k = 0; k < 2; k++) {
      const at = blotFrame(size, k),
        seed = size * 2 + k
      const spots = Array.from({ length: 4 + size * 2 }, (_, i) => {
        const a = grain(i * 3.7, seed, 61) * 14,
          d = r * (1.05 + 0.55 * grain(i, seed * 5.3, 62))
        return { x: Math.cos(a) * d, y: Math.sin(a) * d, r: 0.7 + r * 0.13 * grain(i, seed, 63) }
      })
      for (let y = 0; y < pool; y++)
        for (let x = 0; x < pool; x++) {
          const u = x + 0.5 - pool / 2,
            v = y + 0.5 - pool / 2,
            a = Math.atan2(v, u)
          const edge =
              r *
              (0.62 +
                0.62 * grain(Math.cos(a) * 1.5 + seed * 9, Math.sin(a) * 1.5 + 4, 64) -
                0.14 * grain(u * 0.5, v * 0.5, 65)),
            d = Math.hypot(u, v)
          const drop = spots.some((s) => Math.hypot(u - s.x, v - s.y) < s.r)
          if (d > edge && !drop) continue
          // 縁ほど濃く残り、中ほどは薄く乾く。
          set(at.x + x, at.y + y, 0xffffff, drop || edge - d < 1.3 ? 255 : 205)
        }
    }
  })
}
export type Tint = readonly [number, number, number]
export const scuffStride = 16
export class Scuffs {
  data = new Float32Array(256 * scuffStride)
  count = 0
  clear() {
    this.count = 0
  }
  // rim は窪みの手前の縁に出る明るさ、far は見える遠さ（m）。
  // 負の rim は空からの影で、起伏のある地面にも切れずに落ちる。
  put(
    f: Frame,
    p: { x: number; y: number; z: number; turn: number },
    o: { size: number; flip: boolean; tint: Tint; alpha: number; rim: number; far: number },
  ) {
    if ((this.count + 1) * scuffStride > this.data.length) {
      const next = new Float32Array(this.data.length * 2)
      next.set(this.data)
      this.data = next
    }
    this.data.set(
      [
        p.x,
        p.y,
        p.z,
        p.turn,
        f.x,
        f.y,
        f.w,
        f.h,
        ...o.tint,
        o.alpha,
        o.size,
        o.flip ? -1 : 1,
        o.rim,
        o.far,
      ],
      this.count++ * scuffStride,
    )
  }
}
