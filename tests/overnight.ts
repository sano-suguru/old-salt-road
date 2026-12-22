import { readFileSync, writeFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import type { Game } from '../src/game/model'
import { parse } from '../src/save/check'
import { generatorVersion } from '../src/world/version'

// 最終日14時に製品版の地図で付けた「家」の印を、翌日の同じ時刻まで引き継ぐ。
export function overnight(place: 'homecoming' | 'camp', advance: (g: Game, day: number) => void) {
  const days = Number(process.env.OSR_REVISIT)
  const forest = place === 'camp'
  it.runIf(!!process.env.OSR_REVISIT)(
    '23・25・27節　配布版で保存した' + (forest ? '炭焼き林' : '石橋村') + 'からさらに一日暮らす',
    () => {
      if (days !== 2 && days !== 30) throw Error('OSR_REVISIT は予行の2か通しの30を指定')
      const file = (stage: string) => 'coverage/' + place + '/' + stage + '-' + days + '.json'
      const source = readFileSync(file('day'), 'utf8')
      const g = parse(readFileSync(file('marked'), 'utf8'))
      expect(g.generatorVersion).toBe(generatorVersion)
      expect(g.marks).toMatchObject([{ kind: '家' }])
      expect(
        JSON.stringify({ ...g, marks: [] }) === source,
        '製品版で付けた印以外は元の記録と一致',
      ).toBe(true)
      // 2日の予行では死亡から48時間で持ち物が「古い包み」に移る。
      // その分は死者と包みを通して座標・品のID・数・状態を追う。
      const retained = (): Record<string, unknown> => {
        const belongings = [
          ...g.actors.filter((a) => a.hp === 0),
          ...g.props.filter((b) => b.name === '古い包み'),
        ]
          .flatMap((b) => b.items.map((s) => JSON.stringify([s.id, b.floor, b.x, b.y, s])))
          .toSorted()
        const storage = g.props.filter(
          (b) => ['boat', 'cart', 'shelf', 'crate'].includes(b.kind) || b.name === '死亡袋',
        )
        const residents = g.actors
          .filter((a) => a.id.endsWith('-resident'))
          .map((a) => [a.id, a.hp, a.diedAt, a.traded, a.items])
        return {
          家の印: g.marks,
          所持品: g.player.items,
          職と帰還先: [g.player.job, g.player.bed],
          家: g.houses,
          道: g.roads,
          収納と荷台: storage,
          死者と包み: belongings,
          住民: residents,
        }
      }
      const before = structuredClone(retained())
      const apples = g.props.filter(
        (b) =>
          b.kind === 'apple' &&
          b.id.startsWith(forest ? 'A-town-' : 'D-town-') &&
          b.ready !== undefined &&
          b.ready > g.time,
      )
      expect(apples).toHaveLength(6)
      const harvest = apples.map((b) => b.ready!)
      expect(g.tick).toBe(days * 108000)
      advance(g, days + 1)
      expect(g.tick).toBe((days + 1) * 108000)
      expect(g.time).toBe(50400 + (days + 1) * 86400)
      expect(apples.map((b) => b.ready)).toEqual(harvest.map((at) => at + 86400))
      const after = retained()
      for (const key of Object.keys(before)) {
        expect(JSON.stringify(after[key]) === JSON.stringify(before[key]), key).toBe(true)
      }
      const text = JSON.stringify(g)
      expect(JSON.stringify(parse(text)) === text, '翌日の全記録').toBe(true)
      writeFileSync(file('tomorrow'), text)
      console.log(
        place,
        g.generatorVersion,
        g.tick,
        g.player.job,
        g.player.hp,
        g.player.bed,
        harvest,
      )
    },
    180000,
  )
}
