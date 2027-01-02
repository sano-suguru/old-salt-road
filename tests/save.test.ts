import { beforeEach, describe, expect, it } from 'vitest'
import { isRecord } from '../src/core/keys.ts'
import { Broken, check, Old } from '../src/save/check.ts'
import { pack, Shelf, slots, unpack } from '../src/save/shelf.ts'
import { Game } from '../src/sim/game.ts'
import { die, wound } from '../src/sim/hurt.ts'
import { newState, type State } from '../src/sim/state.ts'
import { apply, begin } from '../src/sim/step.ts'
import { regionNames } from '../src/ui/words.ts'
import { FakeDb } from './fake-db.ts'
import { arena, calm, carry, copy, go, hunting, plain, put, run } from './sim-arena.ts'

// 記録の読み書き。壊れた記録で世界を失わず、別の世界を巻き込まない事を確かめる。
const played = (cls: Parameters<typeof arena>[0] = {}) => {
  const g = arena(cls)
  put(g, 'walker', 8, 0, hunting(g))
  wound(g, 'cut', 'arm', 0.3)
  run(g, 90, go(0.5))
  return g
}
const from = (s: State) => {
  const g = new Game(s, plain())
  begin(g, false)
  return g
}
let db: FakeDb, shelf: Shelf
beforeEach(() => {
  db = new FakeDb().install()
  shelf = new Shelf()
})
const spoil = (key: string) => {
  const row = db.rows.get(key)!
  db.rows.set(key, { ...row, text: row.text.slice(0, -40) })
}

describe('世界の保存', () => {
  it('ファイルを選ぶ間や削除を確かめる間にほかで保存した旅は残る', async () => {
    const slot = (await shelf.list())[0]!
    const { state } = played()
    await shelf.write(slot.id, 'now', state)
    expect(
      await shelf.edit(slot, () => shelf.write(slot.id, 'now', played({ cls: 'hunter' }).state)),
    ).toBe('changed')
    const marked = (await shelf.list())[0]!
    await shelf.write(slot.id, 'mark', state)
    expect(await shelf.edit(marked, () => shelf.remove(slot.id))).toBe('changed')
    expect((await shelf.read(slot.id, 'now')).state).toEqual(state)
    const current = (await shelf.list())[0]!
    expect(await shelf.edit(current, () => shelf.remove(slot.id))).toBe('done')
    expect((await shelf.list())[0]?.now).toBeUndefined()
  })
  it('着いてすぐに保存しても、居る土地の名を見せられる', async () => {
    const g = new Game(newState(1, 'knight', { layer: 0, x: 0, y: 0, z: 0, turn: 0 }), plain())
    begin(g, true)
    await shelf.write(1, 'now', g.state)
    const [first] = await shelf.list()
    expect(Object.keys(regionNames)).toContain(first!.now!.region)
  })
  it('書いた世界を、同じ形で読み戻せる', async () => {
    const { state } = played()
    await shelf.write(1, 'now', state)
    const got = await shelf.read(1, 'now')
    expect(got.state).toEqual(JSON.parse(JSON.stringify(state)))
    expect(got.older).toBe(false)
  })
  it('三つの世界は、互いに影響しない', async () => {
    await shelf.write(1, 'now', played({ cls: 'knight' }).state)
    await shelf.write(2, 'now', played({ cls: 'hunter' }).state)
    await shelf.write(3, 'now', played({ cls: 'robber' }).state)
    await shelf.write(2, 'mark', played({ cls: 'headsman' }).state)
    await shelf.remove(1)
    await shelf.write(3, 'now', played({ cls: 'headsman' }).state)
    await expect(shelf.read(1, 'now')).rejects.toThrow()
    expect((await shelf.read(2, 'now')).state.hero.cls).toBe('hunter')
    expect((await shelf.read(2, 'mark')).state.hero.cls).toBe('headsman')
    const shown = await shelf.list()
    expect(shown).toHaveLength(slots)
    expect(shown.map((s) => s.now?.cls)).toEqual([undefined, 'hunter', 'headsman'])
  })
  it('消した世界は、一つ前の記録も残らない', async () => {
    const { state } = played()
    await shelf.write(1, 'now', state)
    await shelf.write(1, 'now', state)
    await shelf.write(1, 'mark', state)
    await shelf.write(1, 'mark', state)
    await shelf.remove(1)
    expect([...db.rows.keys()]).toEqual([])
  })
  it('最後の記録が壊れていれば、一つ前の記録で続けられ、その事が分かる', async () => {
    const g = played()
    await shelf.write(1, 'now', g.state)
    const { tick } = g.state
    run(g, 100)
    await shelf.write(1, 'now', g.state)
    spoil('1/now')
    const got = await shelf.read(1, 'now')
    expect(got.older).toBe(true)
    expect(got.state.tick).toBe(tick)
    // 一覧からも、続きとして選べる。
    expect((await shelf.list())[0]!.now).toBeDefined()
  })
  it('壊れた記録の上に書いても、無事な一つ前の記録は消えない', async () => {
    const g = played()
    await shelf.write(1, 'now', g.state)
    run(g, 10)
    await shelf.write(1, 'now', g.state)
    const { tick } = (await shelf.read(1, 'now')).state
    spoil('1/now')
    run(g, 10)
    await shelf.write(1, 'now', g.state)
    spoil('1/now')
    expect((await shelf.read(1, 'now')).state.tick).toBeLessThan(tick)
  })
  it('両方とも壊れていれば、理由を付けて断る', async () => {
    const g = played()
    await shelf.write(1, 'now', g.state)
    await shelf.write(1, 'now', g.state)
    spoil('1/now')
    spoil('1/now/old')
    await expect(shelf.read(1, 'now')).rejects.toBeInstanceOf(Broken)
  })
  it('書き込みに失敗したら知らせ、前の記録はそのまま残る', async () => {
    const g = played()
    await shelf.write(1, 'now', g.state)
    const { tick } = g.state
    run(g, 60)
    db.full = true
    await expect(shelf.write(1, 'now', g.state)).rejects.toThrow()
    db.full = false
    expect((await shelf.read(1, 'now')).state.tick).toBe(tick)
    // 場所が空けば、もう一度書ける。
    await shelf.write(1, 'now', g.state)
    expect((await shelf.read(1, 'now')).state.tick).toBe(g.state.tick)
  })
  it('保存先を開けない時は断り、開けるようになれば使える', async () => {
    const g = played()
    db.shut = true
    await expect(shelf.write(1, 'now', g.state)).rejects.toThrow()
    db.shut = false
    await shelf.write(1, 'now', g.state)
    expect((await shelf.read(1, 'now')).state.tick).toBe(g.state.tick)
  })
  it('書き留めた記録は、続きの保存では変わらず、続きへ戻せる', async () => {
    const g = played()
    await shelf.write(1, 'mark', g.state)
    const { tick } = g.state
    run(g, 30)
    await shelf.write(1, 'now', g.state)
    run(g, 30)
    await shelf.write(1, 'now', g.state)
    expect((await shelf.read(1, 'mark')).state.tick).toBe(tick)
    await shelf.copy(1, 'mark', 'now')
    expect((await shelf.read(1, 'now')).state.tick).toBe(tick)
  })
  it('別の版の記録は、壊れた記録とは別の理由で断り、一つ前の記録で上書きしない', async () => {
    const g = played()
    await shelf.write(1, 'now', g.state)
    await shelf.write(1, 'now', { ...copy(g.state), edition: 999 })
    await expect(shelf.read(1, 'now')).rejects.toBeInstanceOf(Old)
    expect((await shelf.list())[0]!.why).toBeTruthy()
  })
  it('ファイルへ書き出した世界を、読み込める。途中で切れたファイルや、ほかのファイルは断る', () => {
    const { state } = played(),
      file = pack(state)
    expect(unpack(file)).toEqual(JSON.parse(JSON.stringify(state)))
    for (const bad of [
      '',
      '{}',
      'null',
      '[1]',
      'abc',
      file.slice(0, -30),
      file.replace('\\"n\\":1', '\\"n\\":9'),
    ])
      expect(() => unpack(bad), bad.slice(0, 20)).toThrow(Broken)
    expect(() => unpack(file.replace('"herzgrab":1', '"herzgrab":2'))).toThrow(Old)
  })
})

const base = () => part(JSON.parse(JSON.stringify(played().state)))
const part = (v: unknown): Record<string, unknown> => {
  if (isRecord(v)) return v
  // 敵の一覧は、番号を鍵として辿る。
  if (Array.isArray(v)) return Object.fromEntries(v.map((o, i) => [String(i), o]))
  throw Error('辿れない項目')
}
const follow = (s: Record<string, unknown>, path: readonly string[]) =>
  path.reduce((o, k) => part(o[k]), s)
const without = (path: readonly string[]) => {
  const s = base()
  delete follow(s, path.slice(0, -1))[path.at(-1)!]
  return s
}

// 項目が1つ欠けた記録は、読み込みを断るか、欠けたままでも遊べるかのどちらかになる。
const stops = (s: unknown) => {
  let state: State
  try {
    state = check(s)
  } catch (e) {
    expect(e).toBeInstanceOf(Broken)
    return false
  }
  try {
    run(from(state), 40, go(0))
    return false
  } catch {
    return true
  }
}

describe('壊れた記録', () => {
  it.each([
    ['世界', []],
    ['主人公', ['hero']],
    ['敵', ['foes', '0']],
    ['夜', ['night']],
    ['天気', ['weather']],
    ['鼓動', ['beat']],
    ['住民', ['folk', 'liese']],
  ])('%sの項目が欠けた記録で始めて、途中で止まる事はない', (_, path) => {
    expect(Object.keys(follow(base(), path)).filter((k) => stops(without([...path, k])))).toEqual(
      [],
    )
  })
  it.each([
    ['数でない体力', { hp: null }],
    ['世界の外の座標', { x: 1e9 }],
    ['知らない品物', { bag: [{ id: 'なし', n: 1 }] }],
    ['端数の品物', { bag: [{ id: 'bread', n: 0.5 }] }],
    ['無い荷車', { cart: 'v99' }],
    ['知らないクラス', { cls: 'wizard' }],
  ])('%sを持つ記録は断る', (_, set) => {
    const s = base()
    Object.assign(part(s['hero']), set)
    expect(() => check(s)).toThrow(Broken)
  })
})

const count = (v: Game) =>
  [...v.state.hero.bag, ...v.state.vehicles.flatMap((o) => o.load)].reduce(
    (n, s) => n + (s.id === 'wood' ? s.n : 0),
    0,
  )

// 遊んで着く状態は、必ず読み込める。
const saved = (g: Game) => check(JSON.parse(JSON.stringify(g.state)))

describe('遊べる状態の保存', () => {
  it('倒れた直後の世界も保存でき、読み込んでも倒れたままでいる', () => {
    const g = played()
    die(g, { by: 'walker' })
    run(g, 10)
    expect(from(saved(g)).state.hero.dead).toBeDefined()
  })
  it('深手の時に傷んだ物を食べても、その世界を読み込める', () => {
    for (let seed = 0; seed < 12; seed++) {
      const g = arena()
      g.state.seed = seed
      calm(g)
      Object.assign(g.state.hero, { hp: 3, food: 40 })
      carry(g, 'meatRaw')
      g.state.time += 400
      // 持ち物の画面を開いて止めたまま食べ、そこで保存する。
      apply(g, { do: 'consume', index: 0 })
      expect(() => saved(g), `種${seed}`).not.toThrow()
    }
  })
  it('画面を開いて止めている間の操作は、時間を進めない', () => {
    const g = played(),
      old = [g.state.tick, g.state.time]
    apply(g, { do: 'swap' })
    apply(g, { do: 'light' })
    expect([g.state.tick, g.state.time]).toEqual(old)
  })
  it('船や荷車の荷は、保存して読み込むと二つに増えない', () => {
    const g = arena()
    carry(g, 'wood*4')
    g.state.vehicles.push({
      id: 'cart1',
      kind: 'cart',
      layer: 0,
      x: g.state.hero.x + 1.2,
      y: g.state.hero.y,
      z: 0,
      turn: 0,
      load: [],
      hp: 100,
      v: 0,
    })
    apply(g, { do: 'use', act: 'cargo', target: 'cart1' })
    apply(g, { do: 'put', store: 'v/cart1', index: 0, n: 3 })
    expect(count(g)).toBe(4)
    const next = from(saved(g))
    apply(next, { do: 'use', act: 'cargo', target: 'cart1' })
    expect(count(next)).toBe(4)
    apply(next, { do: 'take', store: 'v/cart1', index: 0, n: 3 })
    expect(count(next)).toBe(4)
    // 荷車を離れてからもう一度開いても、取り出した物は戻らない。
    const last = from(saved(next))
    apply(last, { do: 'use', act: 'cargo', target: 'cart1' })
    expect(last.state.vehicles[0]!.load).toEqual([])
    expect(count(last)).toBe(4)
  })
})
