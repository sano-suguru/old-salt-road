import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { actions, keyGuide } from '../src/app/settings.ts'
import { keysOf, tableOf } from '../src/core/keys.ts'
import { brief, types } from '../tools/playtest/brief.ts'
import { parse } from '../tools/playtest/command.ts'
import { blocked, type Spot } from '../tools/playtest/session.ts'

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
  for (const [names] of keyGuide(keys, true).flatMap((page) => page.rows))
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
it('壁に止められるか横へ流されて、押した向きへ進めない時だけ、歩けていないと見なす', () => {
  const was: Spot = {
    place: '地上',
    x: 0,
    y: 0,
    vx: 3,
    vy: 0,
    hp: 100,
    held: false,
    able: true,
    done: false,
  }
  const [walk, run, other] = parse('hold D 1, hold D+Shift 1, hold E 1')
  const moved = (x: number, y: number, o: Partial<Spot> = {}) =>
    blocked(walk!, 0.5, was, { ...was, x, y, ...o })
  expect(moved(0, 0)).toBe(true)
  expect(moved(0.3, 0.7)).toBe(true)
  expect(moved(1.1, 0.6)).toBe(false)
  expect(blocked(run!, 0.5, was, was)).toBe(true)
  // 画面を開いている間や、手当ての最中は、歩けなくて当然。
  expect(moved(0, 0, { able: false })).toBe(false)
  expect(moved(0, 0, { place: '都の地下水路' })).toBe(false)
  expect(blocked(other!, 0.5, was, was)).toBe(false)
  expect(blocked(walk!, 0.1, was, was)).toBe(false)
})
it('操作の一覧は墓荒らしの戦闘にだけ鉤を載せ、変更したショートカットを順に示す', () => {
  const keys = tableOf(keysOf(actions), (k) => actions[k][1])
  const ordinary = keyGuide(keys, false)
  expect(ordinary.flatMap((page) => page.rows)).not.toContainEqual(['H', '鉤を投げる'])
  const pages = keyGuide({ ...keys, quick2: 'KeyP' }, true)
  expect(pages.find((page) => page.title === '戦闘')?.rows).toContainEqual(['H', '鉤を投げる'])
  expect(pages.find((page) => page.title === '道具')?.rows.map(([name]) => name)).toContain(
    '1 P 3 4',
  )
})
