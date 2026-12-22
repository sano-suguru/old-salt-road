import { parish } from './parish'
import assert from 'node:assert/strict'
import { start } from '../src/game/simulation'
import { validLoadout } from '../src/game/catalog'
import design from '../data/design.json'
import ecology from '../data/ecology.json'
import { generateWithSurvey } from '../src/world/land'
import { distance, region } from '../src/game/model'
import { blocked } from '../src/world/space'
import { checkArmory } from './armory'

const loadouts = [
  ['従士', { sword: 1, shield: 1, coat: 1 }],
  ['弓兵', { bow: 1, arrow: 6, knife: 1 }],
  ['工兵', { axe: 1, mallet: 1, nail: 4 }],
  ['修道騎士', { mace: 1, bandage: 2, coat: 1 }],
] as const

// Vitestでの通常試験と生成版ごとの長時間検査で同じ条件を使う。
export function checkValley(count: number) {
  assert(Number.isSafeInteger(count) && count > 0, '検査件数が不正')
  let farWater = 0,
    farFood = 0
  const begins = performance.now()
  const templates = [0, 0, 0]
  const local = parish()
  let minGroups = Infinity,
    maxGroups = 0,
    shortest = Infinity
  const reasons = new Map<string, number>()
  let repairs = 0,
    retries = 0,
    fallbacks = 0
  for (let seed = 0; seed < count; seed++) {
    if (seed && seed % 100 === 0)
      console.log('検査済み', seed, '件', Math.round(performance.now() - begins), 'ms')
    try {
      const { land: g, metrics, lengths, raids, groups } = generateWithSurvey(seed)
      if (count > 3) local.collect(g, raids, metrics.water)
      for (const area of design.regions) {
        const n = groups.filter((group) =>
          group.members[0]!.id.startsWith(area.id + '-dead'),
        ).length
        minGroups = Math.min(minGroups, n)
        maxGroups = Math.max(maxGroups, n)
        assert(n >= 2 && n <= 4, '地域の群れの数')
      }
      for (const [i, group] of groups.entries()) {
        assert(group.members.length >= 2 && group.members.length <= 5)
        for (const other of groups.slice(0, i))
          for (const a of group.members)
            for (const b of other.members) shortest = Math.min(shortest, distance(a, b))
      }
      assert(shortest > 28, '別の群れと昼の視野が重なる')
      checkArmory(g, seed)
      farWater = Math.max(farWater, metrics.water)
      farFood = Math.max(farFood, metrics.food)
      templates[g.template!]!++
      if (g.layoutSeed !== undefined) retries++
      if (g.repairs?.includes('固定案を採用')) fallbacks++
      repairs += g.repairs?.length ?? 0
      for (const issue of g.repairs ?? []) {
        const reason = issue.replace(/^案\d+　/, '').split(' ')[0]!
        reasons.set(reason, (reasons.get(reason) ?? 0) + 1)
      }
      assert.equal(lengths.length, 7)
      for (const [job, supplies] of loadouts) {
        const { player } = start(g, seed, job)
        assert.equal(distance(player, g.spawn), 0)
        assert(validLoadout(player.items))
        const common = { linen: 1, shoes: 1, bag: 1, clean: 1, flask: 1, bread: 1, flint: 1 }
        const expected = { ...common, ...supplies }
        assert.equal(player.items.length, Object.keys(expected).length)
        assert.equal(player.items.find((s) => s.item === 'flask')?.water, 1)
        assert.deepEqual(Object.fromEntries(player.items.map((s) => [s.item, s.count])), expected)
      }
      const objects = [
        ...g.props,
        ...g.houses,
        ...g.actors,
        ...g.props.flatMap((p) => p.items),
        ...g.actors.flatMap((a) => a.items),
      ]
      assert.equal(new Set(objects.map((o) => o.id)).size, objects.length)
      for (const area of design.regions) {
        assert.equal(g.houses.filter((h) => region(h) === area.id).length, area.buildings)
        assert.equal(g.actors.filter((a) => a.id.startsWith(area.id + '-dead')).length, area.undead)
        const props = g.props.filter((p) => region(p) === area.id)
        assert.equal(props.filter((p) => p.kind === 'well' && !p.house).length, 2)
        assert.equal(props.filter((p) => p.kind === 'apple').length, 8)
      }
      for (const { name, count: n } of ecology.species)
        assert.equal(g.actors.filter((a) => a.name === name).length, n)
      assert.equal(
        g.actors.every((a) => distance(a, g.spawn) >= 20),
        true,
      )
      assert.equal(
        g.actors.every((a) => a.name === '鬼火' || !!a.z || !blocked(g, a)),
        true,
      )
    } catch (e) {
      throw new Error('シード ' + seed, { cause: e })
    }
  }
  assert(fallbacks / count < 0.01, '固定案が1%以上')
  if (count > 3)
    console.log({
      count,
      farWater,
      farFood,
      templates,
      minGroups,
      maxGroups,
      shortest,
      village: JSON.stringify(local.report()),
      repairs,
      reasons: Object.fromEntries(reasons),
      retries,
      fallbacks,
      ms: performance.now() - begins,
    })
}
