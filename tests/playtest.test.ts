import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { actions, keyGuide } from '../src/app/settings.ts'
import { keysOf, tableOf } from '../src/core/keys.ts'
import { brief, types } from '../tools/playtest/brief.ts'
import { parse } from '../tools/playtest/command.ts'

it('試遊の命令を読み、間違いがあれば一つも実行せずに断る', () => {
  expect(parse(' hold W+Shift 2, key e ,click right 1.5, mouse 640 300, wheel -1, wait')).toEqual([
    { do: 'hold', codes: ['KeyW', 'ShiftLeft'], seconds: 2 },
    { do: 'key', codes: ['KeyE'] },
    { do: 'click', button: 'right', seconds: 1.5 },
    { do: 'mouse', x: 640, y: 300 },
    { do: 'wheel', by: -1 },
    { do: 'wait', seconds: 1 },
  ])
  expect(parse('key +')).toEqual([{ do: 'key', codes: ['Equal'] }])
  expect(parse('')).toEqual([])
  for (const bad of [
    'jump',
    'key',
    'key Ω',
    'hold W 11',
    'hold W 0',
    'mouse 1280 0',
    'mouse 5',
    'click 1',
    'wheel 2',
    'wait 1 2',
  ])
    expect(() => parse(`key E, ${bad}`), bad).toThrow(bad)
})
it('操作マニュアルに載せたキーは、そのまま命令に使える', () => {
  const keys = tableOf(keysOf(actions), (k) => actions[k][1])
  for (const [names] of keyGuide(keys, true))
    for (const name of names.split(/[ 〜]/))
      if (!/マウス|クリック|ホイール/.test(name))
        expect(() => parse(`key ${name}`), name).not.toThrow()
})
it('担当に渡す文章は、どのタイプでもすべて差し込まれる', () => {
  const form = readFileSync('.claude/skills/playtest/tester.md', 'utf8')
  for (const type of keysOf(types)) {
    const text = brief(form, { type, start: '酒場の厨房にいます。', minutes: 7 })
    expect(text).not.toContain('{{')
    for (const part of [types[type], '酒場の厨房にいます。', '7分', 'node play.mjs'])
      expect(text).toContain(part)
  }
})
