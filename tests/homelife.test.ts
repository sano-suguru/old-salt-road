import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { start } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { generate } from '../src/world/land'
import { generatorVersion } from '../src/world/version'
import { month } from './month'
import { overnight } from './overnight'
import { settler } from './settler'
import { traveller } from './traveller'

// OSR_HOME には最終日を指定する。OSR_HOME=practice は一日目に死と再建だけを試す。
// OSR_RETURNED=coverage/expedition/returned.json を指定すると、遠征から帰った日から数える。
const mode = process.env.OSR_HOME
const returned = process.env.OSR_RETURNED

it.runIf(!!mode)(
  'アルブルック村で暮らし、商人と装備を失ってから立て直す',
  () => {
    const practice = mode === 'practice'
    const last = practice ? 1 : Number(mode)
    if (!Number.isInteger(last) || last < 1 || last > 30)
      throw Error('OSR_HOME は1〜30の日数を指定')
    const g = returned ? parse(readFileSync(returned, 'utf8')) : start(generate(518), 518, '従士')
    expect(g.generatorVersion).toBe(generatorVersion)
    month(g, {
      area: 'D',
      folder: returned ? 'coverage/homecoming' : 'coverage/homelife',
      last,
      lossDay: practice ? 1 : 10,
      deathDay: practice ? 1 : 20,
    })
  },
  7200000,
)

overnight('homecoming', (g, until) => settler(traveller(g), 'D').live(until))
