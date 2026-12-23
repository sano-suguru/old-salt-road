import { test, expect } from 'vitest'
import { start } from '../src/game/simulation'
import { bluff } from '../src/view/bluffs'
import { Paint } from '../src/view/paint'
import { mat, palette, size } from '../src/view/palette'
import { scarp } from '../src/world/elevation'
import { compose } from '../src/view/scene'
import { trim } from '../src/view/horizon'
import { valley518 } from './valleyFixture'

const spots = [
  [1852, 318, 16],
  [2499, 510.5, 24],
  [1372, 205, 12],
  [1135, 1812, 12],
  [420, 888, 12],
  [2376, 960, 12],
] as const

function points(p: Paint) {
  const result = []
  for (let i = 0; i < p.count * 28; i += 7) {
    result.push({ x: p.data[i]!, y: p.data[i + 1]!, z: p.data[i + 2]!, material: p.data[i + 3]! })
  }
  return result
}
test('崖を人物の手前で下げると隣接する縁も徐々に低くなる。元の形と世界は変わらない', () => {
  const g = start(valley518(), 518, '従士')
  const bluffs = g.props.filter(scarp)
  const before = structuredClone(bluffs)
  const pit = bluffs.find((b) => b.x === 2500 && b.y === 505)!
  const next = bluffs.find((b) => b.x === 2493.5 && b.y === 505)!
  const p = new Paint()
  bluff(p, g, next, false)
  const intact = points(p)
  expect(Math.max(...intact.filter((a) => a.x === 2496).map((a) => a.z))).toBeGreaterThan(4)
  const hidden = new Set([pit.id])
  p.count = 0
  bluff(p, g, next, false, hidden)
  const cut = points(p)
  const highest = (x: number) => Math.max(...cut.filter((a) => a.x === x).map((a) => a.z))
  expect(highest(2491)).toBeGreaterThan(4)
  expect(highest(2494.75)).toBeGreaterThan(1)
  expect(highest(2494.75)).toBeLessThan(3.1)
  expect(highest(2496)).toBeGreaterThan(0.3)
  expect(highest(2496)).toBeLessThan(0.6)
  p.count = 0
  bluff(p, g, pit, true, hidden)
  expect(Math.max(...points(p).map((a) => a.z))).toBeLessThan(0.6)
  p.start({ x: 2499, y: 510.5, angle: 210, k: 24, low: false, alpha: 0 }, 0, g)
  bluff(p, g, next, false)
  expect(points(p)).toEqual(intact)
  expect(bluffs).toEqual(before)
})
test('切通しの末端は不揃いな節理を持つ。各地方で影の投影用頂点が有限', () => {
  const g = start(valley518(), 518, '従士')
  const bluffs = g.props.filter(scarp)
  const p = new Paint()
  const spur = bluffs.find((b) => b.x === 1863.5 && b.y === 303.5)!
  bluff(p, g, spur, false)
  const ends = points(p).filter((a) => a.material === mat.outcrop && a.x > 1866.5 && a.z < 0)
  expect(new Set(ends.map((a) => a.x)).size).toBeGreaterThan(3)
  for (const b of bluffs) {
    p.count = 0
    bluff(p, g, b, false)
    expect(p.count).toBeGreaterThan(0)
    expect(p.data.subarray(0, p.count * 28).every(Number.isFinite), b.id).toBe(true)
    p.count = 0
    bluff(p, g, b, true)
    let highest = -Infinity,
      stone = false
    for (let i = 0; i < p.count * 28; i += 7) {
      highest = Math.max(highest, p.data[i + 2]!)
      if (p.data[i + 3] === mat.scree) stone = true
    }
    if (!stone || !(highest < 0.6)) throw Error(b.id + ' 切り口の高さ ' + highest)
  }
})

test('露頭は向きを変えても根と影が動かず、省略した遠景から戻っても同じ面に復元する', () => {
  const g = start(valley518(), 518, '従士')
  const b = g.props.find((p) => p.x === 1863.5 && p.y === 303.5)!
  const p = new Paint()
  const draw = (angle: number, low: boolean, cut = false) => {
    p.start({ x: 0, y: 0, angle, k: 12, low, alpha: 0 }, 0, g)
    bluff(p, g, b, cut)
    return p.data.slice(0, p.count * 28)
  }
  const full = draw(30, false)
  expect(draw(120, true).length).toBeLessThan(full.length)
  const cut = draw(30, true, true)
  expect(draw(210, false)).toEqual(full)
  expect(draw(210, false, true)).toEqual(cut)
  expect(draw(300, false)).toEqual(full)
  const tiles = palette()
  const layer = mat.outcrop * size * size * 4
  const alpha = tiles.subarray(layer, layer + size * size * 4).filter((_, i) => i % 4 === 3)
  expect(Math.min(...alpha)).toBeGreaterThanOrEqual(128)
  expect(new Set(alpha).size).toBeGreaterThan(32)
  const offset = mat.scree * size * size * 4
  const face = tiles.subarray(offset, offset + size * size * 4)
  expect(face.every((v, i) => i % 4 !== 3 || v === 255)).toBe(true)
  const shades = [new Set<number>(), new Set<number>()]
  for (let i = 0; i < face.length; i += 4) {
    const r = face[i]!,
      green = face[i + 1]!
    shades[green > r ? 1 : 0]!.add(r)
  }
  expect(shades.map((s) => s.size)).toEqual([5, 5])
})

const time = () => {
  const t = process.threadCpuUsage()
  return t.user + t.system
}
const summary = (samples: number[]) => {
  const a = samples.toSorted((x, y) => x - y)
  return [
    a[Math.floor(a.length * 0.5)],
    a[Math.floor(a.length * 0.95)],
    Math.round(a.reduce((v, x) => v + x) / a.length),
  ]
}
// 予熱後、毎回背景を組み直す。スレッドのCPU時間と発行面数は別に記録。
test.runIf(process.env.OSR_OUTCROP)(
  '崖を含む背景の描画準備にかかるCPU時間と描画対象の面数を計測する',
  () => {
    const g = start(valley518(), 518, '従士')
    let first = 0,
      cost = 0,
      faces = 0
    const draw = compose(
      () => {},
      (bg, x, y, pad) => {
        trim(bg, x, y, pad)
        cost = time() - first
        faces = bg.count
      },
    )
    const angle = [30, 120, 210, 300]
    const durations: number[][] = spots.map(() => []),
      counts: number[][] = spots.map(() => [])
    for (let round = 0; round < 24; round++) {
      for (const [i, [x, y, k]] of spots.entries()) {
        Object.assign(g.player, { x, y })
        const camera = { x, y, k, angle: angle[round % 4]!, low: false, alpha: 0 }
        faces = 0
        first = time()
        draw(g, camera)
        // 短い処理ではCPU時間の差が0になるため、背景の再生成は描画対象の面数で確認する。
        expect(faces).toBeGreaterThan(0)
        expect(cost).toBeGreaterThanOrEqual(0)
        if (round >= 8) {
          durations[i]!.push(cost)
          counts[i]!.push(faces)
        }
      }
    }
    const samples = durations.flat()
    expect(samples.some((v) => v > 0)).toBe(true)
    console.log(
      '背景のCPU時間（μs）と絞り込み後の面数、中央値・95パーセンタイル・平均',
      JSON.stringify({
        spots,
        perSite: durations.map(summary),
        all: summary(samples),
        zeroSamples: samples.filter((v) => v === 0).length,
        counts: counts.map(summary),
        faces: summary(counts.flat()),
      }),
    )
  },
  120000,
)
