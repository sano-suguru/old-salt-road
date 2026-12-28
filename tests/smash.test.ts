import { describe, expect, it } from 'vitest'
import { known } from '../src/world/site.ts'
import { brittle, brittles } from '../src/sim/data/brittle.ts'
import { wreck } from '../src/sim/frail.ts'
import { breakable, smash } from '../src/sim/smash.ts'
import type { Game } from '../src/sim/game.ts'
import type { Item } from '../src/world/site.ts'
import { arena, carry, dummy, mid, put, reload, run, village, wall } from './sim-arena.ts'

const lay = (part: string, x = 1.1) => {
  let item!: Item
  const g = arena({
    lay: (s) => {
      item = s.put(part, mid.x + x, mid.y)
    },
  })
  return { g, item }
}
const swing = (g: Game, times = 1) => {
  const cues = []
  for (let i = 0; i < times; i++)
    cues.push(...run(g, 40, (t) => ({ attack: t === 0, aimed: true, aim: 0 })).cues)
  return cues
}

// 壊れるまでに打つ回数。
const count = (id?: string) => {
  const { g, item } = lay('crate')
  if (id) g.state.hero.right = { id, n: 1, wear: 1 }
  else delete g.state.hero.right
  for (let n = 1; n < 30; n++) {
    g.state.hero.breath = 100
    swing(g)
    if (g.space.gone.has(item.id)) return n
  }
  return 99
}

describe('壊れる物', () => {
  it('壊れる物も、壊れた後に残る物も、部品がある', () => {
    for (const name of brittles) {
      expect(known(name), name).toBe(true)
      expect(known(brittle(name)!.left[0]), name).toBe(true)
    }
  })
  it('樽は何度か斬ると割れ、通れるようになり、音で気づかれる', () => {
    const { g, item } = lay('barrel')
    g.state.hero.right = { id: 'sword', n: 1, wear: 1 }
    const at = { x: item.x, y: item.y, z: item.z }
    expect(g.space.free(0, at.x, at.y, at.z, 0.3)).toBe(false)
    swing(g)
    expect(g.space.gone.has(item.id)).toBe(false)
    const cues = swing(g, 5)
    expect(g.space.gone.has(item.id)).toBe(true)
    expect(g.space.free(0, at.x, at.y, at.z, 0.3)).toBe(true)
    expect(
      Math.max(...cues.filter((c) => c.name === 'splinter').map((c) => c.loud)),
    ).toBeGreaterThan(14)
    // 壊れた物は、読み込み直しても戻らない。
    expect(reload(g).space.gone.has(item.id)).toBe(true)
  })
  it('斧なら一打で割れ、素手では何度も要る', () => {
    expect(count('greataxe')).toBeLessThan(3)
    expect(count()).toBeGreaterThan(6)
  })
  it('中の物と、載っていた物は、床へこぼれる', () => {
    let table!: Item, candle!: Item, box!: Item
    const g = arena({
      lay: (s) => {
        table = s.put('table', mid.x + 3, mid.y)
        candle = s.put('candle', mid.x + 3, mid.y, { up: 0.75 })
        box = s.put('crate', mid.x, mid.y + 3)
        s.store('box', '木箱', box, { fixed: ['bandage*2'], reach: 1.5 })
        s.stores.at(-1)!.item = box
      },
    })
    smash(g, table, 999, 'hero')
    expect(g.space.gone.has(candle.id)).toBe(true)
    smash(g, box, 999, 'hero')
    const spilt = g.state.drops.filter((d) => d.stack.id === 'bandage')
    expect(spilt.map((d) => d.stack.n)).toEqual([2])
    expect(Math.abs(spilt[0]!.z - box.z)).toBeLessThan(0.1)
    expect(g.state.stores[g.site.stores.at(-1)!.id]).toEqual([])
  })
  it('敵がそばにいれば、物より敵に当たる。壁の向こうの物には届かない', () => {
    const { g, item } = lay('barrel')
    const f = put(g, 'walker', 1, 0.4, dummy({ hp: 9999 }))
    g.state.hero.right = { id: 'sword', n: 1, wear: 1 }
    swing(g, 2)
    expect(f.hp).toBeLessThan(9999)
    expect(g.state.flags[`chip/${item.id}`]).toBeUndefined()
    const far = lay('barrel', 1.2)
    far.g.space.set('wall', { boxes: [wall(0.6, 0, 0.05, 2)] })
    swing(far.g, 2)
    expect(far.g.state.flags[`chip/${far.item.id}`]).toBeUndefined()
  })
  it('壊れない物は、腰より低くても当たった音がする', () => {
    const g = arena()
    g.space.set('low', { boxes: [wall(0.9, 0, 0.3, 1, { z1: 0.6 })] })
    g.state.hero.right = { id: 'sword', n: 1, wear: 1 }
    expect(swing(g).some((c) => c.name === 'hit')).toBe(true)
  })
  it('巨体の一撃は、周りの柵と家具をまとめて壊す', () => {
    const { g, item } = lay('fenceRail', 2)
    wreck(g, { layer: 0, x: item.x, y: item.y, z: item.z }, 1.2, 26)
    expect(g.space.gone.has(item.id)).toBe(true)
  })
  it('村では、書き置きを載せた家具と鍵の掛かった物は壊れない', () => {
    const g = village()
    carry(g)
    const all = g.site.items.filter((i) => brittle(i.part)),
      open = all.filter((i) => breakable(g, i))
    expect(open.length).toBeGreaterThan(400)
    for (const s of g.site.stores)
      if (s.item && s.lock) expect(open.includes(s.item), s.id).toBe(false)
  })
})
