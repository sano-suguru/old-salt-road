import { describe, expect, it } from 'vitest'
import { waveKinds } from '../src/sim/clock.ts'
import { bosses, foeOf, foes, isAnimal, isDead } from '../src/sim/data/foes.ts'
import { allItems, isItem, itemOf } from '../src/sim/data/items.ts'
import { notes } from '../src/sim/data/notes.ts'
import { recipes } from '../src/sim/data/recipes.ts'
import { cropYield, tables } from '../src/sim/data/tables.ts'
import { topics, wares } from '../src/sim/data/talk.ts'
import { crops, folkIds, isFolk } from '../src/sim/state.ts'
import { plans } from '../src/sim/works.ts'
import { textOf } from '../src/world/site.ts'
import { places } from '../src/world/chart.ts'
import { keysOf } from '../src/core/keys.ts'
import { village } from './sim-arena.ts'

// データどうしの参照切れを調べる。名前だけあって中身のない物を、遊んでいる間に見つけない。
const { site } = village()
const lack = (list: readonly string[]) => [...new Set(list.filter((id) => !isItem(id)))]
const bare = (s: string) => s.split('*')[0]!
const strings = (v: unknown): string[] =>
  typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(strings) : []

describe('品物のデータ', () => {
  it('どの品物にも、名前と重さと説明がある', () => {
    for (const id of allItems()) {
      const d = itemOf(id)
      expect(d.name, id).toBeTruthy()
      expect(d.text, id).toBeTruthy()
      expect(d.weight, id).toBeGreaterThanOrEqual(0)
    }
    expect(new Set(allItems().map((id) => itemOf(id).name)).size).toBe(allItems().length)
  })
  it('製作、建築、置き場、作物に、存在しない品物はない', () => {
    expect(
      lack(recipes.flatMap((r) => [r.gives[0], ...r.needs.map(([id]) => id), ...(r.tools ?? [])])),
    ).toEqual([])
    expect(lack(Object.values(plans).flatMap((p) => p.needs.map(([id]) => id)))).toEqual([])
    expect(lack(Object.values(tables).flatMap((t) => t.list.map(([id]) => id)))).toEqual([])
    expect(lack(crops.map((c) => cropYield[c][0]))).toEqual([])
  })
  it('作り方の番号は重ならず、材料を消費して作る', () => {
    expect(new Set(recipes.map((r) => r.id)).size).toBe(recipes.length)
    for (const r of recipes) expect(r.needs.length, r.id).toBeGreaterThan(0)
  })
  it('弾を使う武器の弾は、置き場か製作で手に入る', () => {
    const found = new Set([
      ...Object.values(tables).flatMap((t) => t.list.map(([id]) => id)),
      ...recipes.map((r) => r.gives[0]),
    ])
    for (const id of allItems()) {
      const ammo = itemOf(id).weapon?.shot?.ammo
      if (ammo) expect(found.has(ammo), `${id}の${ammo}`).toBe(true)
    }
  })
  it('作るのに要る材料と道具は、どれも手に入れる方法がある', () => {
    const got = new Set([
      ...Object.values(tables).flatMap((t) => t.list.map(([id]) => id)),
      ...Object.values(wares).flatMap((w) => w.map(([id]) => id)),
      ...recipes.map((r) => r.gives[0]),
      ...crops.map((c) => cropYield[c][0]),
      ...site.stores.flatMap((s) => (s.fixed ?? []).map(bare)),
      ...site.posts.flatMap((p) => strings(p.data?.['gives']).map(bare)),
      // 井戸と川、釣り、木を割る事で手に入る物。
      'waterskin',
      'rawWater',
      'fish',
      'wood',
      'seeds',
    ])
    for (const r of recipes) {
      for (const [id] of r.needs) expect(got.has(id), `${r.id}の${id}`).toBe(true)
      if (r.tools)
        expect(
          r.tools.some((id) => got.has(id)),
          `${r.id}の道具`,
        ).toBe(true)
    }
  })
})

describe('敵のデータ', () => {
  it('攻撃には予備動作と硬直があり、名前は敵ごとに重ならない', () => {
    for (const kind of keysOf(foes)) {
      const { blows } = foeOf(kind)
      for (const b of blows) {
        expect(b.beat[0], `${kind}の${b.name}の予備動作`).toBeGreaterThan(5)
        expect(b.beat[1], `${kind}の${b.name}の有効期間`).toBeGreaterThan(0)
        expect(b.beat[2], `${kind}の${b.name}の硬直`).toBeGreaterThan(0)
      }
      expect(new Set(blows.map((b) => b.name)).size, kind).toBe(blows.length)
    }
  })
  it('遺体から採れる物の表がある', () => {
    const missing = keysOf(foes)
      .map((kind) => foeOf(kind).loot)
      .filter((loot) => loot !== undefined && !tables[loot])
    expect(missing).toEqual([])
  })
  it('夜に流れてくる敵は、どの地域でも実在し、獣の獲物やボスは混ざらない', () => {
    for (const region of [...keysOf(places), 'road'])
      for (const how of ['horde', 'few'])
        for (const kind of waveKinds(region, how)) {
          expect(kind in foes, `${region}の${kind}`).toBe(true)
          expect(isAnimal(kind), kind).toBe(false)
          expect((bosses as readonly string[]).includes(kind), kind).toBe(false)
        }
  })
  it('起き上がるのは人の姿の死者だけで、獣は起き上がらない', () => {
    for (const kind of keysOf(foes)) if (foeOf(kind).rises) expect(isDead(kind), kind).toBe(true)
  })
})

describe('会話と書き置きのデータ', () => {
  it('会話の番号は重ならず、どの住民にも初対面の話が1つだけある', () => {
    expect(new Set(topics.map((t) => t.id)).size).toBe(topics.length)
    for (const id of folkIds)
      expect(
        topics.filter((t) => t.who === id && t.first),
        id,
      ).toHaveLength(1)
    for (const t of topics) {
      expect(isFolk(t.who), t.id).toBe(true)
      expect(t.lines.length, t.id).toBeGreaterThan(0)
      if (!t.first) expect(t.ask, t.id).toBeTruthy()
    }
  })
  it('会話でやり取りする物と、交易の品は、すべて実在する', () => {
    expect(
      lack(
        topics.flatMap((t) => [...(t.gives ?? []).map(bare), ...(t.needs ?? []).map(([i]) => i)]),
      ),
    ).toEqual([])
    expect(lack(Object.values(wares).flatMap((w) => w.map(([id]) => id)))).toEqual([])
  })
  it('会話の条件に出る書き置き、クラス、住民は実在する', () => {
    for (const t of topics)
      for (const c of t.if ?? []) {
        if (c.startsWith('note:')) expect(notes[c.slice(5)], `${t.id}の${c}`).toBeDefined()
        if (c.startsWith('invited/')) expect(isFolk(c.slice(8)), `${t.id}の${c}`).toBe(true)
        const m = /^!?(met|lost|saved)\/(\w+)$/.exec(c)
        if (m) expect(isFolk(m[2]!), `${t.id}の${c}`).toBe(true)
      }
  })
  it('書き置きには、題と書いた人と本文がある', () => {
    for (const [id, n] of Object.entries(notes)) {
      expect(n.title, id).toBeTruthy()
      expect(n.by, id).toBeTruthy()
      expect(n.text.length, id).toBeGreaterThan(0)
    }
  })
})

const ids = (list: readonly { id: string }[]) => list.map((v) => v.id)

describe('配置のデータ', () => {
  it('戸、置き場、敵、仕掛け、通り道の番号は、それぞれ重ならない', () => {
    for (const list of [site.doors, site.stores, site.seats, site.posts, site.passages])
      expect(new Set(ids(list)).size).toBe(list.length)
  })
  it('置き場の表と、決まって入っている品物は実在する', () => {
    for (const s of site.stores) {
      if (s.table) expect(tables[s.table], `${s.id}の${s.table}`).toBeDefined()
      expect(lack((s.fixed ?? []).map(bare)), s.id).toEqual([])
    }
  })
  it('置かれた敵と、その持ち物は実在する', () => {
    for (const s of site.seats) {
      expect(s.kind in foes, `${s.id}の${s.kind}`).toBe(true)
      expect(lack((s.drops ?? []).map(bare)), s.id).toEqual([])
    }
  })
  it('置かれた書き置きは、中身がある', () => {
    const read = site.posts.filter((p) => p.use === 'note')
    expect(read.length).toBeGreaterThan(0)
    for (const p of read) {
      const id = textOf(p, 'note')
      expect(id && notes[id], `${p.id}の${id}`).toBeTruthy()
    }
  })
  it('仕掛けで使い、もらう物は実在する', () => {
    for (const p of site.posts) {
      const need = p.data?.['need']
      const used = [
        ...strings(p.data?.['gives']).map(bare),
        ...strings(p.data?.['tool']),
        ...(Array.isArray(need) ? need.map((n) => strings(n)[0] ?? '') : []),
      ]
      expect(lack(used), p.id).toEqual([])
    }
  })
})
