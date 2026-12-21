import { expect, it } from 'vitest'
import { valley518 } from './valleyFixture'
import { start } from '../src/game/simulation'
import { building } from '../src/view/country'
import { Paint } from '../src/view/paint'
import { machine } from '../src/view/mill'

// GPUへの転送形式によらず面の頂点と画面上の高さを調べる。
class Survey extends Paint {
  peak = -Infinity
  span = 0
  upperWidth = 0
  override quad(...args: Parameters<Paint['quad']>) {
    const [x, y, z, ax, ay, az, bx, by, bz] = args
    this.peak = Math.max(this.peak, z, z + az, z + bz, z + az + bz)
    this.span = Math.max(this.span, Math.hypot(ax, ay), Math.hypot(bx, by))
    if (z > 4) this.upperWidth = Math.max(this.upperWidth, Math.hypot(ax, ay), Math.hypot(bx, by))
    if (!Number.isFinite(x + y)) this.span = Infinity
    super.quad(...args)
  }
  reset() {
    this.count = 0
    this.span = 0
    this.peak = -Infinity
    this.upperWidth = 0
  }
}

it('01A・19 全144棟の屋根が四方位から描け、屋内から屋根が退く', () => {
  const { houses } = valley518()
  expect(houses).toHaveLength(144)
  const p = new Survey()
  for (const angle of [30, 120, 210, 300]) {
    p.start({ x: 0, y: 0, angle, k: 16, alpha: 0, low: false }, 0)
    for (const h of houses) {
      p.reset()
      building(p, h, false)
      expect(p.peak, h.id).toBeGreaterThan(3.5)
      expect(p.span, h.id).toBeLessThan(16)
      const exterior = p.peak
      p.reset()
      building(p, h, true)
      expect(p.peak, h.id).toBeLessThan(exterior)
      if (h.id === 'B-h1') {
        // 切取後も止まり場は高さ6mに残るが、階全体を覆う面は退く。
        expect(p.peak).toBeCloseTo(6, 1)
        expect(p.upperWidth).toBeLessThan(h.w / 2)
      } else if (h.id !== 'E-h1' && h.id !== 'E-h2') expect(p.peak, h.id).toBeLessThan(0.1)
      expect(p.count, h.id).toBeGreaterThan(0)
    }
  }
})

it('01C 水車・製材台・織機の動力は加工中だけ回る', () => {
  const g = start(valley518(), 518, '従士')
  const p = new Paint()
  const camera = { x: g.player.x, y: g.player.y, k: 16, angle: 30, alpha: 0, low: false }
  for (const name of ['水車', '製材台', '織機']) {
    const b = g.props.find((a) => a.name === name)!
    b.stage = 2
    const render = (t: number) => {
      p.start(camera, t)
      machine(p, g, b)
      return p.data.slice()
    }
    const still = render(2)
    expect(render(3).every((v, i) => v === still[i])).toBe(true)
    b.ready = g.time + 600
    const changing = render(2)
    expect(render(3).some((v, i) => v !== changing[i])).toBe(true)
    g.time += 600
    const done = render(2)
    expect(render(3).every((v, i) => v === done[i])).toBe(true)
  }
})
