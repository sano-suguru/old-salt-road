import { expect, test } from 'vitest'
import { actions } from '../src/game/life'
import { distance, pos, type Actor, type Game, type Prop } from '../src/game/model'
import { door, start, step } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { audibility } from '../src/world/acoustics'
import { barrier } from '../src/world/space'
import { at } from '../src/world/terrain'

function walker(id: string, x: number, y: number, angle: number): Actor {
  const home = at(x, y)
  return { ...home, home, id, name: '歩く死者', hp: 60, angle, items: [] }
}

// プレイヤーの西側は見通せる。東側は同じ戸越しに、破壊音も届く21mと
// 開口後の鐘しか届かない29mに立たせる。鐘の綱と人物の座標は区別する。
function yard() {
  const gate: Prop = {
    ...at(511, 1510),
    id: 'gate',
    kind: 'door',
    name: '木戸',
    hp: 40,
    open: true,
    w: 0.2,
    h: 2,
    items: [],
  }
  const bell: Prop = {
    ...at(510, 1509.25),
    id: 'bell',
    kind: 'bell',
    name: '前庭の鐘',
    hp: 40,
    w: 0.5,
    h: 0.5,
    items: [],
  }
  const actors = [
    walker('watch2', 500, 1510, 0),
    walker('near5', 531, bell.y, Math.PI),
    walker('far8', 539, bell.y, Math.PI),
  ]
  return start(
    { spawn: at(510, 1510), props: [gate, bell], actors, houses: [], roads: [] },
    518,
    '工兵',
  )
}
function tick(g: Game, attack = false) {
  step(g, { aim: g.props[0]!, x: 0, y: 0, run: false, guard: false, push: false, attack })
}

test('C02　同じ庭で戸を閉めたまま・開け直した時・壊した時の鐘を、追跡者と未発見の死者で比べる', () => {
  const base = yard()
  door(base, base.props[0]!)
  expect(base.noises.at(-1)).toMatchObject({ name: '戸を閉める', radius: 6 })
  for (let i = 0; i < 56; i++) tick(base, i === 0 || i === 28)
  expect(base.props[0]).toMatchObject({ open: false, hp: 10 })
  expect(base.actors[0]!.combat?.quarry).toBe(base.player.id)
  expect(base.actors[1]!.target).toBeUndefined()
  expect(base.actors[2]!.target).toBeUndefined()

  // 同じ2打目の戻りから分岐し、どの回も同じtickに鐘を鳴らす。
  for (const state of ['閉鎖', '開放', '破壊']) {
    const g = structuredClone(base)
    const gate = g.props[0]!,
      bell = g.props[1]!
    const watch = g.actors[0]!,
      near = g.actors[1]!,
      far = g.actors[2]!
    for (let next = 57; next <= 90; next++) {
      tick(g, state === '破壊' && next === 57)
      if (state === '開放' && g.tick === 85) door(g, gate)
      if (g.tick === 67) {
        const cracks = g.noises.filter((n) => n.name === '板が割れる')
        if (state === '破壊') {
          expect(cracks).toEqual([{ ...pos(gate), tick: 67, name: '板が割れる', radius: 22 }])
          expect(audibility(g, near, cracks[0]!)).toBeGreaterThan(0)
          expect(audibility(g, far, cracks[0]!)).toBeLessThan(0)
        } else expect(cracks).toHaveLength(0)
      }
      if (state === '破壊' && g.tick === 68) {
        expect(watch.combat?.quarry).toBe(g.player.id)
        expect(near.target).toEqual(pos(gate))
        expect(near.search).toBe(180)
        expect(far.target).toBeUndefined()
      }
    }
    expect(g.tick).toBe(90)
    expect(gate.hp).toBe(state === '破壊' ? 0 : 10)
    expect(barrier(g, far, bell, 'sight')).toBe(state === '閉鎖' ? gate : undefined)
    expect(barrier(g, watch, g.player, 'sight')).toBeUndefined()
    expect(watch.combat?.quarry).toBe(g.player.id)
    expect(near.combat?.quarry).toBeUndefined()
    expect(far.target).toBeUndefined()
    expect(pos(far)).toEqual(far.home)
    actions(g, bell)
      .find((a) => a.name === '鐘を鳴らす')!
      .start()
    const chime = g.noises.at(-1)!
    expect(chime).toMatchObject({ name: '前庭の鐘', tick: 90, radius: 32 })
    expect(distance(far, chime)).toBe(29)
    expect(audibility(g, far, chime)).toBe(state === '閉鎖' ? -2 : 3)
    expect(audibility(g, watch, chime)).toBeGreaterThan(0)
    // 鐘の発生と意思決定の間で保存しても、音の聞き落としや再発火はない。
    const copy = parse(JSON.stringify(g))
    for (const run of [g, copy]) {
      const watching = run.actors[0]!,
        close = run.actors[1]!,
        distant = run.actors[2]!
      const range = distance(watching, run.player)
      tick(run)
      expect(watching.combat?.quarry).toBe(run.player.id)
      expect(watching.target).toEqual(pos(run.player))
      expect(distance(watching, run.player)).toBeCloseTo(range - 1.65 / 30)
      expect(close.target).toEqual(pos(bell))
      expect(close.search).toBe(360)
      expect(distant.combat?.quarry).toBeUndefined()
      if (state === '閉鎖') expect(distant.target).toBeUndefined()
      else {
        expect(distant.target).toEqual(pos(bell))
        expect(distant.search).toBe(360)
      }
      for (let i = 1; i < 30; i++) tick(run)
      expect(watching.target).toEqual(pos(run.player))
      expect(distance(watching, run.player)).toBeCloseTo(range - 1.65)
      expect(distance(distant, distant.home)).toBeCloseTo(state === '閉鎖' ? 0 : 1.65)
      expect(close.search).toBe(331)
    }
    expect(copy).toEqual(g)
  }
})
