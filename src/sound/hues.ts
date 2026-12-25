import { rng } from '../core/rng.ts'

// 場所ごとの、旋律のない持続音。すべての高さとうねりを長さの約数に揃え、継ぎ目なく繰り返す。
export const hueRate = 16000
export const hueSeconds = 20

type Voice = 'bow' | 'reed' | 'horn' | 'choir' | 'glass' | 'iron' | 'sub'
type Part = {
  kind: Voice
  // 根の音に対する高さ
  at: number
  gain: number
  // 一巡の間に膨らむ回数。0なら保つ。
  swell?: number
  pan?: number
}
type Hue = { root: number; parts: readonly Part[]; gain: number }
const p = (kind: Voice, at: number, gain: number, swell = 1, pan = 0): Part => ({
  kind,
  at,
  gain,
  swell,
  pan,
})

export const hues = {
  // 題名画面。開いた五度の上に、解けない半音。
  title: {
    root: 55,
    gain: 1,
    parts: [
      p('sub', 1, 0.6, 1),
      p('bow', 1, 0.7, 2, -0.3),
      p('bow', 1.5, 0.45, 1, 0.4),
      p('choir', 2, 0.34, 1, 0.1),
      p('glass', 8.533, 0.1, 1, -0.6),
      p('horn', 3, 0.16, 1, 0.5),
    ],
  },
  ferry: {
    root: 73.42,
    gain: 0.6,
    parts: [
      p('reed', 1, 0.6, 1, -0.4),
      p('reed', 1.3333, 0.35, 2, 0.4),
      p('glass', 4.5, 0.08, 3, 0.6),
    ],
  },
  // 手回しの琴に似た唸り。人の暮らしの名残。
  village: {
    root: 65.41,
    gain: 0.6,
    parts: [
      p('reed', 1, 0.55, 2, -0.2),
      p('reed', 1.5, 0.35, 1, 0.3),
      p('reed', 2, 0.2, 3, 0),
      p('choir', 2.1333, 0.13, 1, 0.6),
    ],
  },
  // 消えない角笛。
  field: {
    root: 58.27,
    gain: 0.8,
    parts: [
      p('horn', 1, 0.6, 1, -0.5),
      p('horn', 1.5, 0.3, 2, 0.5),
      p('horn', 2.12, 0.22, 1, 0.2),
      p('bow', 1.0595, 0.3, 1, 0),
    ],
  },
  // 水の下の声と、濡れた硝子。
  marsh: {
    root: 49,
    gain: 0.75,
    parts: [
      p('choir', 1, 0.5, 2, -0.5),
      p('choir', 1.189, 0.35, 1, 0.5),
      p('glass', 6.34, 0.12, 3, 0.7),
      p('glass', 8.98, 0.09, 2, -0.7),
      p('glass', 9.51, 0.07, 1, 0),
    ],
  },
  mine: {
    root: 41.2,
    gain: 0.85,
    parts: [
      p('sub', 1, 0.7, 4),
      p('iron', 2, 0.35, 1, -0.4),
      p('iron', 2.83, 0.25, 2, 0.5),
      p('bow', 1.415, 0.25, 1, 0.1),
    ],
  },
  // 鳴り終わらない鐘。
  city: {
    root: 61.74,
    gain: 0.75,
    parts: [
      p('iron', 2, 0.45, 2, -0.5),
      p('iron', 2.378, 0.3, 1, 0.5),
      p('bow', 1, 0.35, 1, 0),
      p('choir', 3.02, 0.12, 1, 0.2),
    ],
  },
  forest: {
    root: 82.41,
    gain: 0.6,
    parts: [
      p('choir', 1, 0.4, 1, -0.7),
      p('choir', 1.1225, 0.35, 2, 0.7),
      p('choir', 1.68, 0.25, 1, 0.2),
      p('glass', 5.3, 0.07, 2, -0.3),
    ],
  },
  // 骨の隙間を抜ける高い風の倍音。
  fortress: {
    root: 55,
    gain: 0.75,
    parts: [
      p('bow', 1, 0.45, 1, 0),
      p('bow', 1.415, 0.25, 2, 0.3),
      p('glass', 11.31, 0.14, 3, -0.7),
      p('glass', 12.0, 0.12, 2, 0.7),
      p('glass', 17.0, 0.07, 1, 0.1),
    ],
  },
  // 唯一の協和音。根の音を抜いて、足元がない感じを残す。
  flower: {
    root: 87.31,
    gain: 0.45,
    parts: [
      p('glass', 2.5, 0.35, 1, -0.4),
      p('glass', 3, 0.35, 2, 0.4),
      p('glass', 4.5, 0.18, 3, 0),
      p('choir', 3.75, 0.1, 1, 0.3),
    ],
  },
  heart: {
    root: 36.71,
    gain: 1,
    parts: [
      p('sub', 1, 0.7, 5),
      p('choir', 2, 0.5, 1, -0.5),
      p('choir', 2.1333, 0.4, 1, 0.5),
      p('choir', 3, 0.25, 2, 0),
      p('bow', 1.5, 0.3, 2, 0),
    ],
  },
  road: {
    root: 65.41,
    gain: 0.4,
    parts: [p('bow', 1, 0.4, 1, -0.2), p('glass', 6.03, 0.06, 1, 0.5)],
  },
  // 追われている間。半音と三全音を、弓の速い震えで重ねる。
  chase: {
    root: 43.65,
    gain: 0.95,
    parts: [
      p('bow', 1, 0.55, 40, 0),
      p('bow', 1.0595, 0.4, 53, -0.4),
      p('bow', 2.8284, 0.3, 67, 0.5),
      p('bow', 4.24, 0.16, 80, -0.6),
      p('iron', 3, 0.12, 10, 0.6),
    ],
  },
  // 楔を打つ間。鉄と角笛と声が、低い所から積み上がる。
  stake: {
    root: 32.7,
    gain: 1.1,
    parts: [
      p('sub', 1, 0.8, 10),
      p('iron', 4, 0.4, 5, -0.4),
      p('iron', 4.24, 0.35, 7, 0.4),
      p('horn', 2, 0.4, 2, 0),
      p('horn', 3, 0.25, 3, 0.5),
      p('choir', 4, 0.3, 2, -0.5),
    ],
  },
  // 心臓を止める結末。低い音がすべて抜け、細い五度だけが残る。
  endStop: {
    root: 110,
    gain: 0.55,
    parts: [p('glass', 2, 0.4, 1, -0.3), p('glass', 3, 0.3, 1, 0.3), p('reed', 1, 0.1, 1, 0)],
  },
  // 楔をすべて抜く結末。大勢の声と角笛が、一つの巨大な不協和音になる。
  endWake: {
    root: 36.71,
    gain: 1.15,
    parts: [
      p('sub', 1, 0.8, 3),
      p('horn', 2, 0.5, 2, -0.5),
      p('horn', 2.12, 0.4, 3, 0.5),
      p('horn', 3, 0.3, 1, 0),
      p('choir', 4, 0.4, 2, -0.7),
      p('choir', 6, 0.3, 3, 0.7),
      p('iron', 5.66, 0.2, 1, 0.2),
    ],
  },
  // 番人になる結末。眠りに近い、遅く揺れる長三度。
  endGuard: {
    root: 48.99,
    gain: 0.75,
    parts: [
      p('sub', 1, 0.45, 4),
      p('choir', 2, 0.4, 2, -0.4),
      p('choir', 2.5, 0.3, 1, 0.4),
      p('choir', 3, 0.2, 2, 0),
      p('bow', 1, 0.25, 1, 0),
    ],
  },
} satisfies Record<string, Hue>
export type HueName = keyof typeof hues
const named = (region: string): region is HueName => region in hues
export const hueOf = (region: string): HueName => (named(region) ? region : 'road')

// 声の種類ごとの倍音の並び。
const harmonics: Record<Voice, (hz: number) => readonly (readonly [number, number])[]> = {
  bow: () => Array.from({ length: 9 }, (_, i) => [i + 1, 0.8 / (i + 1) ** 1.15] as const),
  reed: () =>
    Array.from({ length: 8 }, (_, i) => [i + 1, (i % 2 ? 0.45 : 0.85) / (i + 1) ** 0.8] as const),
  horn: () =>
    Array.from({ length: 7 }, (_, i) => [i + 1, [0.7, 1, 0.8, 0.5, 0.3, 0.16, 0.08][i]!] as const),
  // 「お」に近い口の形で倍音を持ち上げる。
  choir: (hz) =>
    Array.from({ length: 12 }, (_, i) => {
      const f = hz * (i + 1)
      const lift = Math.exp(-(((f - 430) / 160) ** 2)) + 0.55 * Math.exp(-(((f - 790) / 150) ** 2))
      return [i + 1, (0.25 / (i + 1) + lift) * 0.7] as const
    }),
  glass: () => [
    [1, 1],
    [2.76, 0.12],
  ],
  iron: () => [
    [0.5, 0.35],
    [1, 0.8],
    [1.19, 0.5],
    [1.5, 0.3],
    [2.01, 0.4],
    [2.67, 0.2],
    [4.1, 0.1],
  ],
  sub: () => [
    [1, 1],
    [2, 0.35],
    [3, 0.16],
  ],
}
// 仲間とのわずかなずれ（一巡あたりの唸りの回数）
const drift: Record<Voice, number> = {
  bow: 9,
  reed: 5,
  horn: 7,
  choir: 14,
  glass: 6,
  iron: 3,
  sub: 1,
}

export type Loop = [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>]
export function paint(name: HueName, rate = hueRate, seconds = hueSeconds): Loop {
  const { root, parts } = hues[name] as Hue
  const n = Math.round(rate * seconds)
  const out: Loop = [new Float32Array(n), new Float32Array(n)]
  const r = rng(root * 100, 'hue:' + name)
  for (const { kind, at, gain, swell = 1, pan = 0 } of parts) {
    const from = r()
    const envelope = new Float32Array(n)
    // 弓の速い震えは浅く、遅い膨らみは無音近くまで引く。
    const depth = swell > 20 ? 0.6 : 0.86
    for (let i = 0; i < n; i++) {
      const s = 0.5 - 0.5 * Math.cos(Math.PI * 2 * (from + (swell * i) / n))
      envelope[i] = 1 - depth + depth * s * s
    }
    for (const [k, amp] of harmonics[kind](root * at)) {
      if (root * at * k > rate * 0.4) continue
      for (const side of [0, 1]) {
        const cycles = Math.round(root * at * k * seconds) + Math.round((r() * 2 - 1) * drift[kind])
        const w = (Math.PI * 2 * cycles) / n
        const lane = Math.sqrt((1 + (side ? pan : -pan)) / 2) * gain * amp
        const c = 2 * Math.cos(w)
        const begin = r() * Math.PI * 2
        let a = Math.sin(begin)
        let b = Math.sin(begin - w)
        // もう一方の側にも少し入れて、片耳だけで鳴らさない。
        const near = out[side]!
        const other = out[1 - side]!
        for (let i = 0; i < n; i++) {
          const v = a * lane * envelope[i]!
          near[i]! += v
          other[i]! += v * 0.35
          const next = c * a - b
          b = a
          a = next
        }
      }
    }
  }
  let sum = 0
  let top = 0
  for (const x of out)
    for (let i = 0; i < n; i++) {
      const v = x[i]!
      sum += v * v
      if (v > top) top = v
      else if (-v > top) top = -v
    }
  const fit = Math.min(0.13 / Math.sqrt(sum / (n * 2)), 0.8 / top)
  for (const x of out) for (let i = 0; i < n; i++) x[i]! *= fit
  return out
}
