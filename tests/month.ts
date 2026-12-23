import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { expect } from 'vitest'
import design from '../data/design.json' with { type: 'json' }
import { pos, type Game } from '../src/game/model'
import { residentActions } from '../src/game/village'
import { deathBag, restart } from './heirlooms'
import { day, settler } from './settler'
import { traveller } from './traveller'

// 作れない品の総数。拾う、置く、落とす、死ぬの間に増えてはいけない。
const lasting = new Set([
  ...design.weapons.map((w) => w.id),
  'coat',
  'mail',
  'helmet',
  'shield',
  'buckler',
  'pack',
  'flint',
  'key',
  'pot',
  'flask',
  'wax',
])
export function census(g: Game) {
  const total = new Map<string, number>()
  const ids = new Set<string>()
  const stacks = [
    ...g.player.items,
    ...g.props.flatMap((b) => b.items),
    ...g.actors.flatMap((a) => a.items),
    ...g.shots.flatMap((s) => s.cargo ?? []),
  ]
  for (const s of stacks) {
    expect(ids.has(s.id), '重複した品 ' + s.id).toBe(false)
    ids.add(s.id)
    if (lasting.has(s.item)) total.set(s.item, (total.get(s.item) ?? 0) + s.count)
  }
  return total
}
const residents = (g: Game) => g.actors.filter((a) => a.id.endsWith('-resident'))
export const land = (g: Game) =>
  JSON.stringify([g.seed, g.generatorVersion, g.roads, g.houses.length])

type Stay = { area: 'A' | 'D'; folder: string; last: number; lossDay?: number; deathDay?: number }
// 一日ごとに保存して読み直し、30日目まで暮らす。10日目に取引を失い、20日目に装備ごと倒れる。
export function month(world: Game, { area, folder, last, lossDay, deathDay }: Stay) {
  const begun = performance.now()
  const t = traveller(world)
  const home = settler(t, area)
  mkdirSync(folder, { recursive: true })
  // 遠征の後から始める時も、着いた日を一日目と数える。
  const start = Math.floor(t.g.tick / day)
  const report = folder + '/1-' + last + '.jsonl'
  writeFileSync(report, '')
  const ground = land(t.g)
  const weather = new Set<string>()
  let held = census(t.g)
  let bag: ReturnType<typeof deathBag> | undefined
  for (let n = 1; n <= last; n++) {
    if (n === lossDay) {
      expect(residents(t.g).every((a) => a.hp > 0)).toBe(true)
      for (const a of residents(t.g)) a.hp = 0
    }
    if (n === deathDay) {
      bag = restart(t.g, {
        x: 0,
        y: 0,
        guard: false,
        attack: false,
        push: false,
        run: false,
        aim: pos(t.g.player),
      })
      console.info('倒れた後', pos(t.g.player), t.clock())
    }
    home.live((start + n) * day)
    const p = t.g.player
    expect(p.hp, n + '日目の体力').toBeGreaterThan(0)
    expect(p.water, n + '日目の水').toBeGreaterThan(20)
    expect(p.food, n + '日目の食べ物').toBeGreaterThan(20)
    expect(land(t.g), '作り直された世界').toBe(ground)
    weather.add(t.g.weather)
    const count = census(t.g)
    for (const [item, total] of count)
      expect(total, n + '日目に増えた品 ' + item).toBeLessThanOrEqual(held.get(item) ?? 0)
    held = count
    if (lossDay && n >= lossDay)
      for (const a of residents(t.g))
        expect(residentActions(t.g, a).some((c) => c.name.includes('交換'))).toBe(false)
    if (bag) expect(t.g.props.find((b) => b.id === bag!.id)?.items).toStrictEqual(bag.items)
    if (n === deathDay) {
      // 装備のない状態から一日で、飲み水、食べ物、布、道具、武器、寝る家を取り戻す。
      const kinds = new Set(p.items.map((s) => s.item))
      const some = (...items: string[]) => items.some((item) => kinds.has(item))
      expect(some('cloth', 'clean', 'bandage'), '布').toBe(true)
      expect(some('mallet', 'crudeMallet'), '工具').toBe(true)
      expect(some(...t.melee), '武器').toBe(true)
      expect(some('flask'), '革袋').toBe(true)
      expect(p.bed, '寝る家').toBeDefined()
    }
    const text = t.reload()
    writeFileSync(folder + '/day-' + n + '.json', text)
    const stats = {
      day: n,
      version: t.g.generatorVersion,
      tick: t.g.tick,
      hp: Math.round(p.hp),
      water: Math.round(p.water),
      food: Math.round(p.food),
      metres: Math.round(t.metres),
      weather: t.g.weather,
      bed: p.bed,
      items: p.items.map((s) => s.item + (s.count > 1 ? s.count : '')).join(' '),
      elapsedMs: Math.round(performance.now() - begun),
    }
    appendFileSync(report, JSON.stringify(stats) + '\n')
    console.info(n + '日目', stats)
  }
  if (last > 15) expect(weather.size).toBe(3)
}
