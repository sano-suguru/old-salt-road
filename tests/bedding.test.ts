import { expect, it } from 'vitest'
import { savedVillage } from './saveFixture'
import { stack } from '../src/game/catalog'
import { kit } from './journey'
import { actions } from '../src/game/life'
import { pos, type Prop } from '../src/game/model'
import { step } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { asleep, bedding, sleeper } from '../src/view/bedding'
import { Paint } from '../src/view/paint'
import { compose } from '../src/view/scene'

function room() {
  const g = savedVillage()
  const bed: Prop = {
    ...g.spawn,
    x: g.spawn.x + 1,
    name: '寝具',
    kind: 'bed',
    id: 'cot',
    w: 1.1,
    h: 1.8,
    hp: 20,
    items: [],
  }
  g.props = [bed, { ...bed, id: 'home', x: g.spawn.x - 1 }]
  g.player.bed = 'home'
  const idle = { x: 0, y: 0, guard: false, attack: false, push: false, run: false, aim: g.spawn }
  actions(g, bed)[0]!.start()
  return { g, bed, idle }
}

it('休息中の寝床を帰還先と分けて残す。起きる操作で位置と時刻を飛ばさない', () => {
  const { g, idle } = room()
  expect(g.player.rest).toBe(4500)
  expect(g.player.restBed).toBe('cot')
  const record = JSON.stringify(g)
  const loaded = parse(record)
  expect(loaded.player.bed).toBe('home')
  expect(loaded.player.restBed).toBe('cot')
  step(loaded, { ...idle, wake: true })
  expect(loaded.tick).toBe(1)
  expect(loaded.time).toBe(g.time + 0.8)
  expect(pos(loaded.player)).toEqual(g.spawn)
  expect(loaded.player.rest).toBe(0)
  expect(loaded.player.restBed).toBeUndefined()
  expect(loaded.player.restFire).toBeUndefined()
  expect(loaded.player.bed).toBe('home')
  expect(() => parse(record.replace('"restBed":"cot"', '"restBed":7'))).toThrow('体調')
  // 以前の記録には休息時間があり、寝具は割り当てられていない。
  delete g.player.restBed
  expect(parse(JSON.stringify(g)).player.rest).toBe(4500)
})

it('終了、渇き、死亡で寝具との対応を外す', () => {
  for (const cause of ['終了', '渇き', '死亡']) {
    const { g, idle } = room()
    if (cause === '終了') g.player.rest = 1
    if (cause === '渇き') g.player.water = 20.0001
    if (cause === '死亡') {
      g.player.food = 0
      g.player.hp = 0.0005
    }
    step(g, idle)
    expect(g.player.rest, cause).toBe(0)
    expect(g.player.restBed, cause).toBeUndefined()
    expect(g.player.bed, cause).toBe('home')
  }
})

it('四職の寝姿は横向きの寝台と手製の1 m角に収まり、足元の灯りは期限に従う', () => {
  const { g, bed } = room()
  const p = new Paint()
  const models = new Set()
  for (const job of ['従士', '弓兵', '工兵', '修道騎士'] as const) {
    g.player.job = job
    g.player.items = kit(job)
    for (const [w, h] of [
      [1.1, 1.8],
      [1.8, 1.1],
      [1, 1],
    ] as const) {
      Object.assign(bed, { w, h })
      const frame = bedding(bed)
      const model = sleeper(g.player, frame.blanket, frame.h === 1)
      expect(model.layers).toHaveLength(8)
      expect(model.bounds.w).toBeLessThanOrEqual(frame.w)
      expect(model.bounds.h).toBeLessThanOrEqual(frame.h)
      expect(sleeper(g.player, frame.blanket, frame.h === 1)).toBe(model)
      models.add(model.layers.map((layer) => layer.join()).join())
      const [x, y] = frame.point(0, -frame.h * 0.31)
      expect(x !== bed.x).toBe(w > h)
      expect(y !== bed.y).toBe(w <= h)
    }
  }
  expect(models.size).toBe(8)
  const torch = { ...stack('flame', 'torch'), slot: 'off' as const, litUntil: g.time + 1 }
  g.player.items = [torch]
  for (const angle of [30, 120, 210, 300])
    for (const k of [20, 24, 32])
      for (const t of [50400, 50401]) {
        g.time = t
        p.start({ ...g.spawn, angle, k, alpha: 0, low: false }, 0, g)
        asleep(p, g, bed)
        expect(p.volumes.count).toBeGreaterThan(0)
        expect(p.used).toBe(t === 50400 ? 1 : 0)
      }
})

it('休息中の寝具だけ毛布越しの輪郭を消し、起きた時や届かない寝床では元へ戻す', () => {
  const { g, idle } = room()
  const camera = { ...g.spawn, angle: 30, k: 24, alpha: 0, low: false }
  const outlines: boolean[] = []
  const draw = compose(({ outline }) => outlines.push(outline))
  draw(g, camera)
  delete g.player.restBed
  draw(g, camera)
  g.player.restBed = 'far'
  draw(g, camera)
  step(g, { ...idle, wake: true })
  draw(g, camera)
  expect(outlines).toEqual([false, false, true, true])
})
