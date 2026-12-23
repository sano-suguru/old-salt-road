import { expect, test } from 'vitest'
import { preview } from '../src/game/build'
import { kit } from '../src/game/items'
import { pos, uid } from '../src/game/model'
import { respawn, start, step } from '../src/game/simulation'
import { canLeave } from '../src/game/refuge'
import { addProp, blocked, move } from '../src/world/space'
import { parse } from '../src/save/check'
import { at, water } from '../src/world/terrain'
import { valley518 } from './valleyFixture'
import { riverBank } from './riverBank'
import { savedVillage } from './saveFixture'

test.each(['bend', 'straight'] as const)(
  '11・11B　川と壁に挟まれた寝具を最後の木壁で閉じ込めない（%s）',
  (layout) => {
    const g = start(valley518(), 518, '工兵')
    const { site, bed, turn, idle } = riverBank(g, layout)
    expect(g.player.bed).toBe(bed.id)
    expect(canLeave(g, bed)).toBe(true)
    expect(preview(g, 'door', site, turn).error).toBe('')
    const wall = preview(g, 'wall', site, turn)
    expect(wall.error).toContain('退路')
    expect(canLeave(g, bed, wall.b)).toBe(false)
    // 以前の版で閉ざした寝具も読込時に同じ道を検査する。
    addProp(g, { ...wall.b, id: uid(g) })
    for (const y of layout === 'straight' ? [391, 416] : [388, 419]) {
      expect(water(435.3, y, g.template)).toBe('river')
      expect(blocked(g, at(435.3, y))).toBe(true)
      expect(blocked(g, at(435.1, y))).toBe(true)
    }
    Object.assign(g.player, { hp: 1, bleeding: true, bleedTicks: 89 })
    step(g, idle)
    const loaded = parse(JSON.stringify(g))
    respawn(loaded, '従士')
    expect(pos(loaded.player)).toEqual(g.spawn)
    expect(loaded.player.bed).toBe(bed.id)
  },
)

test('11　同じ川でも、対岸へ歩ける橋や浅瀬は出口になる', () => {
  const g = savedVillage()
  g.player.job = '工兵'
  g.player.items = kit('工兵')
  g.props = []
  g.actors = []
  const { bed, site, turn } = riverBank(g, 'bridges')
  const wall = preview(g, 'wall', site, turn)
  expect(wall.error).toBe('')
  addProp(g, { ...wall.b, id: uid(g) })
  expect(canLeave(g, bed)).toBe(true)
  for (const y of [468, 477]) {
    expect(water(439, y, g.template)).toBe(y === 468 ? 'bridge' : 'ford')
    const p = pos(bed)
    move(g, p, 0, y - bed.y)
    expect(p.y).toBeCloseTo(y)
    move(g, p, 9, 0)
    expect(p.x).toBeCloseTo(444.5)
  }
})
