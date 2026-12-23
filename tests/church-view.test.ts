import { expect, it, vi } from 'vitest'
import { start } from '../src/game/simulation'
import { parts } from './parts'
import { valley518 } from './valleyFixture'
import { asleep, bedding } from '../src/view/bedding'
import { prop } from '../src/view/props'
import { compose } from '../src/view/scene'
import { Paint, white } from '../src/view/paint'
import { belfry, pullCord } from '../src/view/belfry'

it('夕方に錘と歯車が動き、屋根や石畳は描き直さない', () => {
  const g = start(valley518(), 518, '従士')
  const bell = g.props.find((b) => b.name === '前庭の鐘')!
  const camera = { x: bell.x + 1, y: bell.y, k: 24, angle: 30, alpha: 0, low: false }
  Object.assign(g.player, { x: camera.x, y: camera.y })
  g.time = 18.75 * 3600 + 0.8
  bell.stage = 1
  const builds: boolean[] = []
  const draw = compose(({ background }) => builds.push(!!background))
  const p = new Paint()
  const capture = () => {
    draw(g, camera)
    p.start(camera, 0)
    belfry(p, g, bell, false)
    return p.data.slice()
  }
  const initial = capture()
  g.time += 36
  const halfway = capture()
  g.time += 36
  const raised = capture()
  expect(initial.every(Number.isFinite)).toBe(true)
  expect(halfway.some((v, i) => v !== initial[i])).toBe(true)
  expect(raised.some((v, i) => v !== halfway[i])).toBe(true)
  expect(builds).toEqual([true, false, false])
})

it('前庭の輪は本堂の鐘に合わせて動き、吊り木が折れると垂れ下がる', () => {
  const g = start(structuredClone(valley518()), 518, '従士')
  const bell = g.props.find((b) => b.id === 'D-bell')!
  const cord = g.props.find((b) => b.id === 'D-cord')!
  const p = new Paint()
  const draw = () => {
    p.start({ x: cord.x, y: cord.y, k: 24, angle: 30, alpha: 0, low: false }, 0)
    pullCord(p, g, cord)
    expect(p.data.every(Number.isFinite)).toBe(true)
    return p.data.slice()
  }
  const still = draw()
  bell.ready = g.time + 20 * 24
  g.time += 6
  expect(draw()).not.toEqual(still)
  g.time = bell.ready
  expect(draw()).toEqual(still)
  bell.hp = 0
  expect(draw()).not.toEqual(still)
})

it('施療棟の簡易寝台を移しても、白い枕は頭の下、青緑の上掛けは足元に残る', () => {
  const g = start(valley518(), 518, '修道騎士')
  const bed = g.props.find((b) => b.id === 'D-bed')!
  const home = g.houses.find((h) => h.id === bed.house)!
  const paint = new Paint()
  const boxes = vi.spyOn(paint, 'box')
  for (const [x, y, w, h] of [
    [604, 1501, 1.1, 1.8],
    [604, 1499, 1.1, 1.8],
    [603.5, 1500.5, 1.8, 1.1],
    [600.5, 1500.5, 1.8, 1.1],
  ] as const) {
    const b = { ...bed, x, y, w, h }
    const frame = bedding(b, home)
    boxes.mockClear()
    paint.start({ x, y, k: 24, angle: 30, alpha: 0, low: false }, 0, g)
    prop(paint, g, b, home, true)
    const pillow = boxes.mock.calls.find((box) => box[6] === white)!
    const cover = boxes.mock.calls.find((box) => box[6] === 0x548180)!
    expect(pillow[8] ?? 0).toBe(frame.angle)
    expect(cover[8] ?? 0).toBe(frame.angle)
    const [footX, footY] = frame.point(0, 0.625)
    expect(Math.hypot(cover[0] - footX, cover[1] - footY)).toBeLessThan(cover[4] / 2)

    asleep(paint, g, b, home)
    // 上から見た鼻の中心と枕のずれは断面2画素以内。
    const [body] = parts(paint.volumes)
    const { w: width, h: deep, colors } = body!.model
    let nose = [0, 0]
    let n = 0
    const top = deep - 1
    for (let i = 0, v = 0; v < body!.model.d; v++)
      for (let u = 0; u < width; u++, i++)
        if (colors[(top * body!.model.d * width + i) * 4 + 3]) {
          const at = body!.at(u + 0.5, v + 0.5, top + 0.5)
          nose = [nose[0]! + at[0], nose[1]! + at[1]]
          n++
        }
    expect(n).toBeGreaterThan(0)
    expect(Math.hypot(pillow[0] - nose[0]! / n, pillow[1] - nose[1]! / n)).toBeLessThan(2.5 / 16)
  }
})
