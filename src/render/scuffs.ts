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
export function scuffs(set: (x: number, y: number, c: number, a?: number) => void) {
  for (const foot of feet) {
    const at = footFrame(foot),
      lines = shapes[foot],
      wide = Math.max(...lines.map((l) => l.length))
    const x0 = at.x + ((tile.w - wide) >> 1),
      y0 = at.y + ((tile.h - lines.length) >> 1)
    lines.forEach((l, j) => {
      for (let i = 0; i < l.length; i++)
        if (l[i] !== '.') set(x0 + i, y0 + j, 0xffffff, l[i] === 'x' ? 255 : 130)
    })
  }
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
