import { clamp } from '../../core/math.ts'
import { partOf, type Site } from '../site.ts'

// 地下から地上へ出る所の、登り口の形。梯子や坑口が別に置いてある所は含めない。
const ways: Record<string, 'stairOut' | 'rockOut' | 'tearOut' | 'ladder'> = {
  'village/yard': 'stairOut',
  'village/chapel': 'stairOut',
  'village/rock': 'rockOut',
  'field/crypt': 'stairOut',
  'field/known/order': 'stairOut',
  'mine/known/chute': 'rockOut',
  'marsh/drain': 'stairOut',
  'city/mouth': 'stairOut',
  'city/crypt': 'stairOut',
  'city/gate': 'stairOut',
  'city/graves': 'rockOut',
  'city/shaft': 'ladder',
  'forest/square': 'ladder',
  'forest/north': 'rockOut',
  'forest/south': 'rockOut',
  'fortress/drain': 'rockOut',
  'fortress/cliff': 'rockOut',
  'fortress/nerve': 'tearOut',
  'flower/cleft': 'rockOut',
  'flower/gap': 'rockOut',
}
// 通路が続いていて、そこへ置くと塞ぐ側。
const corridor: Record<string, readonly number[]> = {
  'city/crypt': [-Math.PI / 2, Math.PI],
  'flower/cleft': [-Math.PI / 2],
  'flower/gap': [-Math.PI / 2, Math.PI],
}
export function exits(s: Site) {
  for (const p of s.passages) {
    const part = ways[p.id.slice(5)]
    if (!part) continue
    for (const e of [p.a, p.b]) {
      if (!e.layer) continue
      const cave = s.cave(e.layer)!
      const room = (a: number) => {
        let d = 0
        while (d < 4.5 && cave.open(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d) < 0) d += 0.1
        return d
      }
      const foot = (a: number) => clamp(room(a) - 1.5, 0.36, 0.9)
      const taken = (a: number) => {
        const x = e.x + Math.cos(a) * (foot(a) + 0.8),
          y = e.y + Math.sin(a) * (foot(a) + 0.8)
        for (const i of s.itemsNear(e.layer, x - 1, y - 1, x + 1, y + 1, new Set())) {
          const { lo, hi } = partOf(i.part)
          if (hi[2] < 0.5) continue
          const c = Math.cos(i.turn),
            n = Math.sin(i.turn),
            u = ((x - i.x) * c + (y - i.y) * n) / i.size,
            v = ((y - i.y) * c - (x - i.x) * n) / i.size
          const near = Math.hypot(u - clamp(u, lo[0], hi[0]), v - clamp(v, lo[1], hi[1]))
          if (near < 0.75) return true
        }
        return false
      }
      // 初めの向きの画面で段が見える側を選ぶ。塞がっていれば、着いた所の背中側へ置く。
      const back = e.turn + Math.PI
      const a =
        [-Math.PI / 2, Math.PI].find(
          (v) =>
            !corridor[p.id.slice(5)]?.includes(v) && room(v) > 1.15 && room(v) < 4.2 && !taken(v),
        ) ?? back
      // 裂け目は壁に埋め、口だけを見せる。
      const far =
        part === 'ladder'
          ? Math.min(1.1, room(a) - 0.4)
          : part === 'tearOut'
            ? room(a) - 0.6
            : foot(a)
      s.layer = e.layer
      s.put(part, e.x + Math.cos(a) * far, e.y + Math.sin(a) * far, {
        turn: part === 'ladder' ? a + Math.PI / 2 : a + Math.PI,
      })
      s.layer = 0
    }
  }
}
