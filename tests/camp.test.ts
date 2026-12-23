import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { parse } from '../src/save/check'
import { generatorVersion } from '../src/world/version'
import { month } from './month'
import { overnight } from './overnight'
import { settler } from './settler'
import { traveller } from './traveller'

// OSR_CAMP には最終日を指定する。遠征試験が書き出す coverage/expedition/returned.json から始める。
const days = process.env.OSR_CAMP

it.runIf(!!days)(
  'ケーラーの森に泊まり、狩りと果樹で暮らす',
  () => {
    const last = Number(days)
    if (!Number.isInteger(last) || last < 1 || last > 30)
      throw Error('OSR_CAMP は1〜30の日数を指定')
    const g = parse(readFileSync('coverage/expedition/returned.json', 'utf8'))
    expect(g.generatorVersion).toBe(generatorVersion)
    // 森だけでは矢が足りない。遠征で手に入れた投石紐を持って行く。
    const t = traveller(g)
    expect(t.carried('sling')).toBeDefined()
    settler(t, 'D').weapon()
    t.travel('D', 'A')
    month(t.g, { area: 'A', folder: 'coverage/camp', last })
  },
  7200000,
)

overnight('camp', (g, until) => settler(traveller(g), 'A').live(until))
