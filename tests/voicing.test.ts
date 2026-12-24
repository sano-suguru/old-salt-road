import { readFileSync, readdirSync } from 'node:fs'
import { expect, test } from 'vitest'
import ecology from '../data/ecology.json' with { type: 'json' }
import { attackVoice } from '../src/game/combat'
import { murmurs } from '../src/game/murmur'
import { strike, warning } from '../src/view/audio'
import { objects } from '../src/view/ambience'
import { omens, voicing } from '../src/view/voicing'
import { phantomSounds } from '../src/view/whispers'
import table from '../src/view/samples/table.json'
import sources from '../scripts/sources.json'
import { beds, clips } from '../scripts/cuts'

// ゲームの各所が sound() へ直接渡す音名。三項演算子の両側も拾う。
function called() {
  const names = new Set<string>()
  for (const file of readdirSync('src/game')) {
    const text = readFileSync('src/game/' + file, 'utf8')
    for (const { index } of text.matchAll(/(?<!function )\bsound\(/g)) {
      let depth = 0
      let end = index + 5
      do {
        if (text[end] === '(') depth++
        if (text[end] === ')') depth--
        end++
      } while (depth)
      const call = text.slice(index, end).replaceAll(/=== '[^']*'/g, '')
      for (const [, name] of call.matchAll(/'([^']*[぀-ヿ一-鿿][^']*)'/g)) names.add(name!)
    }
  }
  return names
}

const attacks = [
  ...['歩く死者', '這う死者', '走る死者', '元衛兵', ...ecology.species.map((s) => s.name)].map(
    (v) => attackVoice(v),
  ),
  ...(['shift', 'warn', 'sprint', 'leap', 'gaze', 'open', 'climb'] as const).map((v) =>
    attackVoice('', v),
  ),
].filter((v) => v !== undefined)

test('ゲームが鳴らす全ての音名に録音の組み合わせを割り当てる', () => {
  const names = called()
  expect(names.size).toBeGreaterThan(60)
  expect([...names]).toContain('窓が破れる')
  for (const name of [
    ...attacks,
    ...murmurs,
    ...phantomSounds,
    ...strike,
    ...warning.keys(),
    // 変数で渡す名前。打撃と着弾、足運び、設備、格子を通った鐘。
    // prettier-ignore
    '肉を打つ',
    '甲冑が鳴る',
    '甲冑が崩れる',
    '倒れる',
    '石肌が欠ける',
    '石の着水音',
    '石が砕ける',
    '土への着弾',
    '木への着弾',
    '石への着弾',
    '鉄への着弾',
    '足を引きずる',
    '具足の音',
    '駆け足',
    '蹄の音',
    '首輪の音',
    '製材台',
    '水車',
    '織機',
    '前庭の鐘',
    '遠い鐘',
    '格子の小鐘',
    '頭上の鐘',
    '格子下の小鐘',
  ])
    names.add(name)
  expect([...names].filter((name) => !voicing(name)?.length)).toEqual([])
})

test('攻撃の予告は互いに違う録音で始まり、環境の物音とは録音を共有しない', () => {
  const warned = [...strike, ...warning.keys(), '鎖を引く']
  expect(warned.filter((name) => !omens[name])).toEqual([])
  const used = new Set(Object.values(omens).flatMap((v) => v.map((layer) => layer.clip)))
  const distant = Object.values(objects).flatMap((v) => v.map(([clip]) => clip))
  expect(distant.filter((clip) => used.has(clip))).toEqual([])
  // 声の組み合わせが同じ予告はない。
  const mixes = Object.values(omens).map((v) => v.map((l) => l.clip + (l.only ?? '')).join('+'))
  expect(new Set(mixes).size).toBe(mixes.length)
  // 頭の遅れた予告は、避ける時間を奪う。
  for (const layers of Object.values(omens))
    expect(Math.min(...layers.map((l) => l.at ?? 0))).toBe(0)
})

test('口の蝋が割れる音は、人の死者が襲う直前だけに重ねる', () => {
  const dead = ['歩く死者', '這う死者', '走る死者', '元衛兵'].map((v) => attackVoice(v)!)
  for (const name of dead) expect(omens[name]![0]!.clip).toBe('crack')
  for (const name of murmurs)
    expect(voicing(name)!.map((layer) => layer.clip)).not.toContain('crack')
  // 幻に予告と同じ組み合わせを使わない。
  for (const name of phantomSounds) expect(omens[name]).toBeUndefined()
})

test('足音は六つの地面で違う録音を使い、同じ録音を続けないだけの数を持つ', () => {
  const grounds = ['earth', 'mud', 'wood', 'stone', 'grass', 'straw'] as const
  const steps = grounds.map((ground) => voicing('足音', ground)![0]!.clip)
  expect(new Set(steps).size).toBe(6)
  for (const clip of steps) expect(table.clips[clip].length).toBeGreaterThanOrEqual(5)
})

test('切り出しの表、出典、配布する位置の表が一致する', () => {
  expect(Object.keys(table.clips)).toEqual(Object.keys(clips))
  expect(Object.keys(table.beds)).toEqual(Object.keys(beds))
  const known = sources as Record<string, { license: string; page: string; url: string }>
  const guide = readFileSync('docs/audio-sources.md', 'utf8')
  const cut = new Set<string>()
  for (const [name, { cuts }] of [...Object.entries(clips), ...Object.entries(beds)]) {
    const places =
      (table.clips as Record<string, number[][]>)[name] ??
      (table.beds as Record<string, number[][]>)[name]!
    expect(places).toHaveLength(cuts.length)
    for (const [source] of cuts) cut.add(source)
  }
  expect(Object.keys(known).toSorted()).toEqual([...cut].toSorted())
  for (const { license, page, url } of Object.values(known)) {
    expect(license).toBe('CC0 1.0')
    expect(guide).toContain(page)
    expect(guide).toContain(decodeURIComponent(url.split('/').at(-1)!))
  }
})

test('使わない録音を配布しない', () => {
  const text =
    readFileSync('src/view/voicing.ts', 'utf8') + readFileSync('src/view/ambience.ts', 'utf8')
  expect(Object.keys(clips).filter((name) => !text.includes(`'${name}'`))).toEqual([])
})
