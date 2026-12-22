import { expect, it } from 'vitest'
import { start } from '../src/game/simulation'
import { valley518 } from './valleyFixture'
import { compose } from '../src/view/scene'
import { Paint } from '../src/view/paint'
import { belfry, pullCord } from '../src/view/belfry'
import { hidesChapel } from '../src/view/church'

it('03 身廊の外でも鐘楼が主人公に重なる方角だけ屋根を退ける', () => {
  const g = start(valley518(), 518, '従士')
  const h = g.houses.find((b) => b.name === '教会')!
  const p = new Paint()
  for (const angle of [30, 120, 210, 300]) {
    p.start({ x: h.x, y: h.y, angle, k: 16, alpha: 0, low: false }, 0)
    const tower = { x: h.x - 3, y: h.y - 1, floor: 0 }
    const side = (d: number) => ({ ...tower, x: tower.x + d * p.sin, y: tower.y + d * p.cos })
    expect(hidesChapel(p, side(-19), h)).toBe(true)
    expect(hidesChapel(p, side(19), h)).toBe(false)
    expect(hidesChapel(p, side(-30), h)).toBe(false)
  }
})

it('04 夕方に錘と歯車が動き、屋根や石畳は描き直さない', () => {
  const g = start(valley518(), 518, '従士')
  const bell = g.props.find((b) => b.name === '前庭の鐘')!
  const camera = { x: bell.x + 1, y: bell.y, k: 24, angle: 30, alpha: 0, low: false }
  Object.assign(g.player, { x: camera.x, y: camera.y })
  g.time = 18.75 * 3600 + 0.8
  bell.stage = 1
  const builds: boolean[] = []
  const draw = compose((_batch, _opaque, _camera, _light, _fog, _lamps, _time, background) => {
    builds.push(!!background)
  })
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

it('08A　前庭の輪は本堂の鐘に合わせて動き、吊り木が折れると垂れ下がる', () => {
  const g = start(structuredClone(valley518()), 518, '従士')
  const bell = g.props.find((b) => b.id === 'D-bell')!
  const cord = g.props.find((b) => b.id === 'D-cord')!
  const p = new Paint()
  const draw = () => {
    p.start({ x: cord.x, y: cord.y, k: 16, angle: 30, alpha: 0, low: false }, 0)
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
