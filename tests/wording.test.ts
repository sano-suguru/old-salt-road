import { expect, test } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import design from '../data/design.json' with { type: 'json' }
import { kit, stack } from '../src/game/catalog'
import { lore } from '../src/game/lore'
import { start } from './journey'
import { valley518 } from './sharedValley'
import * as say from '../src/game/wording'

const files = (dir: string) =>
  readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.ts'))
    .map((f) => [f, readFileSync(join(dir, f), 'utf8')] as const)

test('すべての品に、数値を含まない短い説明がある', () => {
  const source = readFileSync('src/game/catalog.ts', 'utf8')
  const ids = [
    ...design.weapons.map((w) => w.id),
    ...[...source.matchAll(/^ {2}(\w+): defineItem\(/gm)].map((m) => m[1]!),
  ]
  expect(ids.length).toBeGreaterThan(60)
  for (const id of ids) {
    expect(lore(id), id).toMatch(/。$/)
    expect(lore(id).length, id).toBeLessThanOrEqual(34)
    expect(lore(id), id).not.toMatch(/[0-9０-９]|蝋燭の材料|死者の脂/)
  }
  expect(new Set(ids.map(lore)).size).toBe(ids.length)
})

test('重さ、鮮度、傷み、水の量は段階の言葉で伝える', () => {
  const sword = stack('s', 'sword')
  expect(say.condition(sword)).toBe('')
  sword.wear = Math.floor(sword.wear / 2)
  expect(say.condition(sword)).toBe('刃こぼれ')
  sword.wear = 3
  expect(say.condition(sword)).toBe('折れかけ')
  sword.wear = 0
  expect(say.condition(sword)).toBe('壊れている')
  const bread = stack('b', 'bread', 2, 0)
  expect(say.freshness(bread, 3600)).toBe('')
  expect(say.freshness(bread, 40 * 3600)).toBe('傷みかけ')
  bread.expires![0] = 0
  expect(say.freshness(bread, 3600)).toBe('傷み混じり')
  expect(say.freshness(bread, 49 * 3600)).toBe('傷んでいる')
  expect([0, 1, 2, 4].map((n) => say.draught(n))).toEqual([
    '空',
    '水が少し',
    '水',
    '水が満ちている',
  ])
  expect(say.burden(kit('従士'))).toBe('')
  expect(say.burden([...kit('従士'), stack('m', 'mail')])).toBe('荷が重い')
  expect(say.dayPart(17 * 3600)).toBe('一日目の夕方')
  expect(say.dayPart(29 * 86400 + 7 * 3600)).toBe('三十日目の朝')
})

test('噛み傷、骨折の手当て、疲れは、治し方が分かる言葉で一覧に出る', () => {
  const p = start(valley518(), 518, '従士').player
  expect(say.ailments(p)).toEqual([])
  expect(say.ailments({ ...p, bite: 10 })).toEqual(['噛まれた傷を洗っていない'])
  expect(say.ailments({ ...p, fester: true })).toEqual(['傷が熱い'])
  expect(say.ailments({ ...p, leg: 10 })).toEqual(['脚の骨が折れている'])
  expect(say.ailments({ ...p, leg: 10, splint: 'leg' })).toEqual(['脚に添え木を当てている'])
  expect([59, 60, 85].map((tired) => say.ailments({ ...p, tired }))).toEqual([
    [],
    ['体が重い'],
    ['まぶたが落ちる'],
  ])
})

test('画面に出す文章に、重さ・時間・耐久の数値や以前の用語を使わない', () => {
  const banned =
    /(\+|\$\{[^}]*\})\s*'?\s*(kg|秒|分|時間|回|口|枠|打)['`]|体力 '|持久 '|耐久|主手|副手|手仕事|登録品|総重量|clock\(g\.time/
  for (const [file, text] of [...files('src/game'), ...files('src/ui')])
    for (const [i, line] of text.split('\n').entries())
      if (!/^\s*\/\//.test(line) && !/export function clock/.test(line))
        expect(banned.test(line) ? file + ':' + (i + 1) + ' ' + line.trim() : '').toBe('')
})
