import { readFileSync, writeFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import type { Game } from '../src/game/model'
import { parse } from '../src/save/check'
import { generatorVersion } from '../src/world/version'
import { census, land } from './month'

const day = 108000
// 最終日に製品版の地図で付けた「家」の印を、翌日の同じ時刻まで引き継ぐ。
export function overnight(place: 'homecoming' | 'camp', advance: (g: Game, until: number) => void) {
  const days = Number(process.env.OSR_REVISIT)
  it.runIf(!!process.env.OSR_REVISIT)(
    '配布版で保存した' +
      (place === 'camp' ? 'ケーラーの森' : 'アルブルック村') +
      'の家からさらに一日暮らす',
    () => {
      if (days !== 2 && days !== 30) throw Error('OSR_REVISIT は予行の2か通しの30を指定')
      const file = (stage: string) => 'coverage/' + place + '/' + stage + '-' + days + '.json'
      const g = parse(readFileSync(file('marked'), 'utf8'))
      expect(g.generatorVersion).toBe(generatorVersion)
      expect(g.marks).toMatchObject([{ kind: '家' }])
      expect(
        JSON.stringify({ ...g, marks: [] }) === readFileSync(file('day'), 'utf8'),
        '製品版で付けた印以外は元の記録と一致',
      ).toBe(true)
      const marks = structuredClone(g.marks)
      const [held, ground] = [census(g), land(g)]
      const homes = new Set(g.props.filter((b) => b.kind === 'bed').map((b) => b.id))
      const tomorrow = (Math.round(g.tick / day) + 1) * day
      advance(g, tomorrow)
      expect(g.tick).toBeGreaterThanOrEqual(tomorrow)
      expect(g.player.hp).toBeGreaterThan(0)
      expect(homes.has(g.player.bed!)).toBe(true)
      expect(g.marks).toEqual(marks)
      expect(land(g)).toBe(ground)
      for (const [item, total] of census(g))
        expect(total, '増えた品 ' + item).toBeLessThanOrEqual(held.get(item) ?? 0)
      const text = JSON.stringify(g)
      expect(JSON.stringify(parse(text)) === text, '翌日の全記録').toBe(true)
      writeFileSync(file('tomorrow'), text)
      console.info(place, g.generatorVersion, g.tick, g.player.job, g.player.hp, g.player.bed)
    },
    600000,
  )
}
