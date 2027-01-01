import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { items } from '../src/sim/data/items.ts'
import { notes } from '../src/sim/data/notes.ts'
import { topics } from '../src/sim/data/talk.ts'
import { arrivals, journeys, travellers } from '../src/sim/data/people.ts'
import { scenes } from '../src/sim/events.ts'
import '../src/sim/scenes/index.ts'
import { classes, newState } from '../src/sim/state.ts'
import { stakeOrder } from '../src/sim/story.ts'
import { begun, done } from '../src/world/fall.ts'
import { dropping, landed } from '../src/world/collapse.ts'
import { collapses } from '../src/world/regions/collapses.ts'
import { falls } from '../src/world/regions/falls.ts'
import { namesIn } from '../src/world/site.ts'
import { villageSite } from './village.ts'

// 旗の名は文字列なので、書き間違えても型では見つからない。
// 立てる所と読む所を、配置、書き置き、会話、処理から集めて突き合わせる。
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((f) =>
    f.isDirectory() ? files(join(dir, f.name)) : f.name.endsWith('.ts') ? [join(dir, f.name)] : [],
  )
const site = villageSite()
const reads = new Map<string, string>(),
  writes = new Map<string, string>()
const read = (when: string, by: string) => namesIn(when).forEach((k) => reads.set(k, by))
for (const p of [
  ...site.items.map((i) => ({ ...i, id: i.part })),
  ...site.doors,
  ...site.stores,
  ...site.seats,
  ...site.posts,
  ...site.passages,
  ...site.zones,
  ...site.shifts,
])
  if (p.when) read(p.when, p.id)
for (const v of site.shifts) {
  writes.set(v.id, v.id)
  // 板を打つだけの変化は、旗を読む物を置かない。
  if (v.boards) reads.set(v.id, v.id)
}
// 抜け落ちる床と橋は、id と同じ名の旗を立てる。
for (const f of site.frail) {
  writes.set(f.id, f.id)
  reads.set(f.id, f.id)
}
// 崩れる施設は、どれか1つの印で崩れ始め、崩れる途中と後の印を立てる。
for (const f of falls) {
  for (const k of f.when) reads.set(k, f.id)
  for (const k of [begun(f), done(f)]) writes.set(k, f.id)
}
for (const c of collapses(site)) {
  if (c.on) reads.set(c.on, c.id)
  for (const k of [dropping(c), landed(c)]) {
    writes.set(k, c.id)
    reads.set(k, c.id)
  }
}
for (const p of site.posts) {
  const need = p.data?.['if'],
    sets = p.data?.['sets']
  if (typeof need === 'string') read(need, p.id)
  if (sets && typeof sets === 'object') for (const k of Object.keys(sets)) writes.set(k, p.id)
}
for (const [id, n] of Object.entries(notes))
  for (const k of n.sets ?? []) writes.set(k, `note:${id}`)
// 旅の人の移る条件と、再会した時のひと言。
for (const id of travellers) {
  for (const v of journeys[id])
    for (const k of [...(v.if ?? []), ...(v.or ?? []), ...(v.lost ?? [])])
      if (!/(>=|<)\d+$/.test(k)) read(k, id)
  for (const [, k] of arrivals[id].flat()) if (k && !/(>=|<)\d+$/.test(k)) read(k, id)
}
// 始める時に、選んだ人の印を立てる。
for (const k of Object.keys(newState(1, 'knight', { layer: 0, x: 0, y: 0, z: 0, turn: 0 }).flags))
  for (const c of classes) writes.set(k.replace('knight', c), 'newState')
// runEvents は登録された場面ごとに、経過時間を同じ旗に読み書きする。
for (const id of scenes.keys()) {
  reads.set(`scene/${id}`, id)
  writes.set(`scene/${id}`, id)
}
const special = /^(hurt|night|note:.*|cls:.*|\w+(>=|<)\d+)$/
for (const t of topics) {
  for (const k of t.if ?? []) if (!special.test(k.replace('!', ''))) read(k, t.id)
  for (const k of t.sets ?? []) writes.set(k, t.id)
}
for (const f of files('src')) {
  const s = readFileSync(f, 'utf8')
  const each = (re: RegExp, to: Map<string, string>) => {
    for (const m of s.matchAll(re)) to.set(m[2]!, f)
  }
  each(/g\.set\(\s*(['`])(.+?)\1/g, writes)
  each(/flags\[(['`])(.+?)\1\] (?:\?\?)?= /g, writes)
  each(/g\.once\(\s*(['`])(.+?)\1/g, writes)
  each(/g\.once\(\s*(['`])(.+?)\1/g, reads)
  each(/g\.flag\(\s*(['`])(.+?)\1/g, reads)
  each(/flags\[(['`])(.+?)\1\](?! = )/g, reads)
  each(/space\.on\((['`])!?(.+?)\1/g, reads)
  // 弁と、鐘楼が踏み抜く家は、旗の名を表に持つ。
  each(/\b(?:id|flag): (['`])((?:shut|crush)\w+)\1/g, writes)
}
// 名の中の ${} は、どの文字列にも当てはまる物として比べる。
const shape = (k: string) =>
  RegExp(
    `^${k
      .split(/\$\{.*?\}/)
      .map((v) => v.replace(/[.*+?^()|[\]\\]/g, '\\$&'))
      .join('.+')}$`,
  )
const plain = (k: string) => k.replace(/\$\{.*?\}/g, '#')
const missing = (from: Map<string, string>, to: Map<string, string>) => {
  // 名のすべてが変わる物は、どれとも合ってしまうので手掛かりにしない。
  const all = [...to.keys()]
    .filter((k) => !k.startsWith('${'))
    .map((k) => [plain(k), shape(k)] as const)
  return [...from]
    .filter(([k]) => !all.some(([p, r]) => r.test(plain(k)) || shape(k).test(p)))
    .map(([k, by]) => `${k} (${by})`)
}
describe('旗のつながり', () => {
  it('読む旗には、立てる所がある', () => {
    expect(missing(reads, writes)).toEqual([])
  })
  it('立てる旗には、読む所がある', () => {
    expect(missing(writes, reads)).toEqual([])
  })
  it('調べて使う設置物は、すべて選べる言葉を持つ', () => {
    expect(site.posts.filter((p) => p.use === 'act' && !p.data?.['verb'])).toEqual([])
    expect(site.posts.filter((p) => p.use === 'sign' && !p.text)).toEqual([])
    expect(
      site.posts.filter((p) => p.use === 'note' && !(String(p.data?.['note']) in notes)),
    ).toEqual([])
  })
})
const at = (who: string, place: string) =>
  site.posts.some((p) => p.use === 'place' && p.data?.['who'] === who && p.data['in'] === place)
describe('会話のつながり', () => {
  const placed = new Set(
    site.stores
      .flatMap((s) => (s.fixed ?? []).map((v) => v.split('*')[0]!))
      .concat(topics.flatMap((t) => (t.gives ?? []).map((v) => v.split('*')[0]!))),
  )
  it('どの話にも、選べる時がある', () => {
    // 進めば必ず満たせる条件だけを使い、話せる物が増えなくなるまで繰り返す。
    const told = new Set<string>(),
      flags = new Set(
        [...writes].filter(([, by]) => !topics.some((t) => t.id === by)).map(([k]) => plain(k)),
      ),
      trust = new Map<string, number>()
    const can = (who: string, c: string): boolean => {
      if (c[0] === '!' || c === 'hurt' || c === 'night' || /<\d+$/.test(c)) return true
      if (c.startsWith('note:')) return c.slice(5) in notes
      if (c.startsWith('cls:'))
        return ['knight', 'headsman', 'hunter', 'robber'].includes(c.slice(4))
      const m = /^(\w+)>=(\d+)$/.exec(c)
      if (!m)
        return flags.has(c) || [...writes.keys()].some((k) => k.includes('$') && shape(k).test(c))
      const n = Number(m[2])
      return m[1] === 'trust'
        ? (trust.get(who) ?? 0) >= n
        : m[1] === 'day' || n <= (m[1] === 'stakes' ? stakeOrder.length : 4)
    }
    for (let n = -1; n !== told.size;) {
      n = told.size
      for (const t of topics) {
        if (told.has(t.id) || !(t.if ?? []).every((c) => can(t.who, c))) continue
        if (t.needs?.some(([id]) => !placed.has(id) && !['herb'].includes(id))) continue
        told.add(t.id)
        for (const k of t.sets ?? []) flags.add(k)
        trust.set(t.who, (trust.get(t.who) ?? 0) + (t.trust ?? 0))
      }
    }
    expect(topics.filter((t) => !told.has(t.id)).map((t) => t.id)).toEqual([])
  })
  it('会話で受け渡す物は、品物の表にある', () => {
    const ids = topics.flatMap((t) =>
      (t.gives ?? []).map((v) => v.split('*')[0]!).concat((t.needs ?? []).map(([id]) => id)),
    )
    expect(ids.filter((id) => !(id in items))).toEqual([])
  })
  it('村の二人は村と避難先に、旅をする人は行く先のすべてに、居場所を持つ', () => {
    expect(['liese', 'till'].filter((id) => !at(id, 'home') || !at(id, 'refuge'))).toEqual([])
    for (const id of travellers)
      for (const leg of journeys[id].keys())
        expect(
          site.posts.some(
            (p) => p.use === 'camp' && p.data?.['who'] === id && p.data['leg'] === leg,
          ),
          `${id} ${leg}`,
        ).toBe(true)
  })
})
