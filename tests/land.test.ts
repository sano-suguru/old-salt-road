import { expect, test } from 'vitest'
import design from '../data/design.json'
import ecology from '../data/ecology.json'
import { generate, generateWithSurvey } from '../src/world/land'
import { distance, region } from '../src/game/model'
import { survey } from '../src/world/survey'
import { water } from '../src/world/terrain'
import { blocked } from '../src/world/space'

test('全域の戸口と街道の通行、初動、地域ごとの個体と物資の予算', () => {
  const count = Number(process.env.OSR_SEEDS ?? 1)
  let farWater = 0,
    farFood = 0
  const start = performance.now()
  const templates = [0, 0, 0]
  let repairs = 0,
    retries = 0,
    fallbacks = 0
  for (let seed = 0; seed < count; seed++) {
    if (seed && seed % 100 === 0)
      console.log('検査済み', seed, '件', Math.round(performance.now() - start), 'ms')
    try {
      const { land: g, metrics, lengths } = generateWithSurvey(seed)
      farWater = Math.max(farWater, metrics.water)
      farFood = Math.max(farFood, metrics.food)
      templates[g.template!]!++
      if (g.layoutSeed !== undefined) retries++
      if (g.repairs?.includes('固定案を採用')) fallbacks++
      repairs += g.repairs?.length ?? 0
      expect(lengths).toHaveLength(7)
      const objects = [
        ...g.props,
        ...g.houses,
        ...g.actors,
        ...g.props.flatMap((p) => p.items),
        ...g.actors.flatMap((a) => a.items),
      ]
      expect(new Set(objects.map((o) => o.id)).size).toBe(objects.length)
      for (const area of design.regions) {
        expect(g.houses.filter((h) => region(h) === area.id)).toHaveLength(area.buildings)
        expect(g.actors.filter((a) => a.id.startsWith(area.id + '-dead'))).toHaveLength(area.undead)
        const props = g.props.filter((p) => region(p) === area.id)
        expect(props.filter((p) => p.kind === 'well' && !p.house)).toHaveLength(2)
        expect(props.filter((p) => p.kind === 'apple')).toHaveLength(8)
      }
      for (const { name, count: n } of ecology.species)
        expect(g.actors.filter((a) => a.name === name)).toHaveLength(n)
      expect(g.actors.every((a) => distance(a, g.spawn) >= 20)).toBe(true)
      expect(g.actors.every((a) => a.name === '鬼火' || !!a.z || !blocked(g, a))).toBe(true)
    } catch (e) {
      throw new Error('シード ' + seed, { cause: e })
    }
  }
  expect(fallbacks / count).toBeLessThan(0.01)
  if (count > 3)
    console.log({
      count,
      farWater,
      farFood,
      templates,
      repairs,
      retries,
      fallbacks,
      ms: performance.now() - start,
    })
}, 600000)

test('開始資材を守る戸を外から開けられず、村に入れない配置を検出する', () => {
  const g = generate(10)
  const front = g.props.find((p) => p.house === 'D-h0' && p.kind === 'door')!
  expect(front.open).toBe(false)
  front.barred = true
  expect(() => survey(g)).toThrow('初動')
  front.barred = false
  g.props.push({ ...front, id: 'fall', kind: 'stone', y: front.y + 1, w: 9 })
  expect(() => survey(g)).toThrow('初動経路')
  expect(front.open).toBe(false)
})

test('三案とも二本の渡河路を保つ', () => {
  for (let t = 0; t < 3; t++) {
    expect(water(561, 1510, t)).toBe('bridge')
    expect(water(561, 1540, t)).toBe('ford')
    expect(water(561, 1525, t)).toBe('river')
  }
})
