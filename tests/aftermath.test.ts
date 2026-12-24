import { expect, test } from 'vitest'
import type { House, Prop } from '../src/game/model'
import { biome } from '../src/world/biome'
import { height } from '../src/world/elevation'
import { centre } from '../src/world/terrain'
import { aftermath } from '../src/view/aftermath'
import { Paint } from '../src/view/paint'
import { figure } from '../src/view/figures'
import { stride } from '../src/view/volume'
import { start } from './journey'
import { valley518 } from './sharedValley'

const land = valley518()
function traces(h: House, props: readonly Prop[] = land.props, angle = 30) {
  const p = new Paint()
  p.start({ x: h.x, y: h.y, k: 32, angle, alpha: 0, low: false }, 0)
  aftermath(p, h, props)
  return p.data.slice(0, p.count * 28)
}
const house = (fits: (h: House) => boolean) => land.houses.find((h) => !h.floor && fits(h))!

test('襲われた家、去った家、立てこもった家、教会、施療棟で、残る跡が違う', () => {
  const farm = house((h) => h.name === '農家')
  const lived = (history: NonNullable<House['history']>) =>
    Object.assign(structuredClone(farm), { history })
  const homes = [lived('raid'), lived('moved'), lived('intact')]
  const seen = [...homes, house((h) => h.name === '教会'), house((h) => h.name === '施療棟')].map(
    (h) => traces(h),
  )
  for (const data of seen) {
    expect(data.length).toBeGreaterThan(28 * 12)
    expect(data.every(Number.isFinite)).toBe(true)
  }
  expect(new Set(seen.map((d) => d.join())).size).toBe(seen.length)
  expect(traces(homes[0]!)).toEqual(traces(homes[0]!))
})

test('床の跡は部屋の中に収まり、壁を壊すとその壁の跡も消える', () => {
  const h = house((b) => b.name === '教会')
  const whole = traces(h)
  for (let i = 0; i < whole.length; i += 7) {
    expect(Math.abs(whole[i]! - h.x)).toBeLessThan(h.w / 2 + 0.6)
    expect(Math.abs(whole[i + 1]! - h.y)).toBeLessThan(h.h / 2 + 0.6)
  }
  const broken = land.props.filter((b) => b.house !== h.id || b.kind !== 'wall')
  expect(traces(h, broken).length).toBeLessThan(whole.length)
})

test('手前に低く切った壁には跡を描かない', () => {
  const h = house((b) => b.name === '教会')
  const high = (angle: number, side: number) => {
    const d = traces(h, land.props, angle)
    let count = 0
    for (let i = 0; i < d.length; i += 7)
      if (
        d[i + 2]! > 1.5 &&
        Math.abs(d[i]! - h.x) < h.w / 2 - 1 &&
        Math.abs(d[i + 1]! - h.y - (side * h.h) / 2) < 0.5
      )
        count++
    return count
  }
  expect(high(30, -1)).toBeGreaterThan(0)
  expect(high(30, 1)).toBe(0)
  expect(high(210, 1)).toBeGreaterThan(0)
  expect(high(210, -1)).toBe(0)
})

test('六つの地域の中心に、それぞれ別の置物がある', () => {
  const marks = land.props.filter((b) => b.id.endsWith('-heart-mark'))
  expect(new Set(marks.map((b) => b.id[0]))).toEqual(new Set(['A', 'B', 'C', 'D', 'E', 'F']))
  expect(new Set(marks.map((b) => b.name)).size).toBe(6)
  for (const b of marks) {
    const c = centre(b.id[0]!)
    expect(Math.hypot(b.x - c.x, b.y - c.y)).toBeLessThan(20)
  }
})

test('燭の丘の蝋燭と弔いの火は、傾斜の上でも地面から浮かない', () => {
  // 高低のある場所を一つ選び、弔った遺体を寝かせる。
  let spot: { x: number; y: number } | undefined
  for (let x = 1200; x < 1270 && !spot; x += 3)
    for (let y = 1420; y < 1490; y += 3)
      if (biome(x, y) === 'candles' && Math.abs(height(x, y)) > 1) {
        spot = { x, y }
        break
      }
  expect(spot).toBeDefined()
  const at = { ...spot!, floor: 0 }
  const g = start(structuredClone(land), 518, '従士')
  g.time = 1000
  const body = {
    ...land.actors.find((a) => a.name === '歩く死者')!,
    ...at,
    hp: 0,
    diedAt: 0,
    vigil: 9000,
    items: [],
  }
  const flame = (hills: boolean) => {
    const p = new Paint()
    const air = new Paint()
    for (const layer of [p, air]) {
      layer.start({ ...at, k: 32, angle: 30, alpha: 0, low: false }, 0)
      layer.hills = hills
      layer.datum = hills ? height(at.x, at.y) : 0
    }
    p.air = air
    figure(p, g, body, false, at)
    const own = air.count ? air : p
    let low = 9
    for (let i = 2; i < own.count * 28; i += 7) low = Math.min(low, own.data[i]!)
    return low
  }
  expect(Math.abs(flame(true) - flame(false))).toBeLessThan(0.35)
})

// 体の各部分の中心と、下端の高さ。
const spans = (draw: (p: Paint) => void) => {
  const p = new Paint()
  p.start({ x: 520, y: 1510, k: 32, angle: 30, alpha: 0, low: false }, 0)
  draw(p)
  return Array.from({ length: p.volumes.count }, (_, i) => {
    const a = p.volumes.data.subarray(i * stride)
    const size = [a[16]!, a[17]!, a[18]!]
    const middle = a[11]! + size.reduce((sum, n, j) => sum + (a[8 + j]! * n) / 2, 0)
    const half = size.reduce((sum, n, j) => sum + Math.abs(a[8 + j]! * n) / 2, 0)
    return { middle, low: middle - half }
  })
}
test('着く前に亡くなったティルの母は、最初の夕方から床に横たわっている', () => {
  const g = start(structuredClone(land), 518, '従士')
  const mother = g.actors.find((a) => a.was === 'ティルの母')!
  expect(mother.diedAt).toBeGreaterThan(g.time)
  const body = spans((p) => figure(p, g, mother, true, mother))
  expect(body.length).toBeGreaterThan(5)
  expect(Math.max(...body.map((b) => b.middle))).toBeLessThan(0.6)
})

test('家の中では床板の上に立ち、足を板へ埋めない', () => {
  const g = start(structuredClone(land), 518, '従士')
  const room = g.houses.find((h) => h.id === 'D-h0')!
  const lowest = (x: number, y: number) =>
    Math.min(...spans((p) => figure(p, g, g.player, false, { x, y })).map((b) => b.low))
  const inside = lowest(room.x, room.y),
    outside = lowest(room.x, room.y + room.h / 2 + 4)
  expect(inside - outside).toBeCloseTo(0.075, 2)
})

test('立てこもった家は窓を内側から塞ぎ、破られた戸口に板の残りを描く', () => {
  const windows = (h: House) => land.props.filter((b) => b.house === h.id && b.kind === 'window')
  const nailed = land.houses.filter((h) => windows(h).some((b) => b.reinforced))
  expect(nailed.length).toBeGreaterThan(2)
  for (const h of nailed) {
    expect(h.history).toBe('raid')
    expect(windows(h).every((b) => b.barred && b.reinforced && b.hp === 48)).toBe(true)
    expect(land.props.some((b) => b.house === h.id && b.kind === 'bed')).toBe(true)
    // 戸は破られているので、板を外さなくても中へ入れる。
    const door = land.props.find((b) => b.house === h.id && b.kind === 'door')!
    expect(door.hp).toBe(0)
    const open = structuredClone(land.props.filter((b) => b.house === h.id))
    for (const b of open) if (b.kind === 'window') b.reinforced = false
    expect(traces(h).length).toBeGreaterThan(traces(h, open).length)
  }
})
