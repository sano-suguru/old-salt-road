import { describe, expect, it } from 'vitest'
import { rng } from '../src/core/rng.ts'
import { Router } from '../src/world/route.ts'
import { Space } from '../src/world/space.ts'
import { floor, mid, plain, wall } from './sim-arena.ts'
import { villageSite } from './village.ts'

describe('敵と住民の経路', () => {
  it('壁を迂回する候補が重なっても、同じ探索上限で同じ所まで進める', () => {
    const site = plain(),
      space = new Space(site),
      start = { layer: 0, x: mid.x + 0.25, y: mid.y + 0.25, z: 0 },
      goal = { ...start, x: start.x + 6 },
      want = { r: 0.3, tall: 1.7, within: 0.2, most: 55 }
    site.wall(wall(3, 0, 0.1, 2))
    const limited = new Router(space),
      path = limited.find(start, goal, { ...want, most: 54 })
    expect(path?.at(-1)).toEqual({ x: goal.x - 0.5, y: goal.y, z: 0 })
    const router = new Router(space),
      full = router.find(start, goal, want)
    expect(full?.at(-1)).toEqual({ x: goal.x, y: goal.y, z: 0 })
    expect(router.spent).toBe(55)

    // 追加費用の判定は、途中で変わることがあるので同じ回数だけ呼ぶ。
    let calls = 0
    const priced = new Router(space)
    expect(
      priced.find(start, goal, {
        ...want,
        cost: () => {
          calls++
          return 0
        },
      }),
    ).toEqual(full)
    expect(priced.spent).toBe(router.spent)
    expect(calls).toBe(480)
  })

  it('薄い柵や壁をすり抜ける経路を選ばない', () => {
    const space = new Space(villageSite()),
      router = new Router(space),
      r = rng(5, 'test')
    const want = { r: 0.3, tall: 1.7, drop: 1.2, most: 4000, within: 0.7 }
    const spot = () => {
      for (;;) {
        const x = 385 + r() * 90,
          y = 205 + r() * 70,
          z = space.stand(0, x, y, space.ground(0, x, y))
        if (space.free(0, x, y, z, 0.35)) return { layer: 0, x, y, z }
      }
    }
    const through: string[] = []
    let found = 0
    for (let i = 0; i < 80; i++) {
      const a = spot(),
        path = router.find(a, spot(), want)
      if (!path) continue
      found++
      let from: { x: number; y: number; z: number } = a
      for (const p of path) {
        const n = Math.ceil(Math.hypot(p.x - from.x, p.y - from.y) / 0.1)
        let { z } = from,
          deep = 0
        for (let k = 1; k < n; k++) {
          const x = from.x + ((p.x - from.x) * k) / n,
            y = from.y + ((p.y - from.y) * k) / n
          z = space.stand(0, x, y, z)
          // 角をかすめるだけなら、体が押し出されて通れる。
          deep = space.free(0, x, y, z, 0.02) ? 0 : deep + 1
          if (deep > 1) through.push(`${x.toFixed(1)}, ${y.toFixed(1)}`)
        }
        from = p
      }
    }
    expect(found).toBeGreaterThan(60)
    expect(through).toEqual([])
  })
})

describe('経路上の障害物', () => {
  it('重なった戸と床は更新しても先に置いた順に当たり、撤去して置き直すと順が変わる', () => {
    const space = new Space(plain()),
      first = wall(0, 0, 0.1, 1, { item: -2 }),
      next = wall(0, 0, 0.1, 1, { item: -3 }),
      deckA = floor(0, 0, 1),
      deckB = floor(0, 0, 1),
      a = { x: mid.x - 1, y: mid.y, z: 1.5 },
      b = { ...a, x: mid.x + 1 }
    const hit = () => {
      const found: { box?: typeof first } = {}
      space.ray(0, a, b, 'sight', found)
      return found.box
    }
    space.set('a', { boxes: [wall(6, 0, 0.1, 1)], decks: [floor(6, 0, 2)] })
    space.set('b', { boxes: [next], decks: [deckB] })
    expect(space.free(0, mid.x + 6, mid.y, 0, 0.3)).toBe(false)
    space.set('a', { boxes: [first, { ...first }], decks: [deckA] })
    expect(space.free(0, mid.x + 6, mid.y, 0, 0.3)).toBe(true)
    expect(space.stand(0, mid.x + 6, mid.y, 2)).toBe(0)
    expect(hit()).toBe(first)
    expect(space.deck(0, mid.x, mid.y, 1)).toBe(deckA)
    space.set('a', undefined)
    space.set('a', { boxes: [first], decks: [deckA] })
    expect(hit()).toBe(next)
    expect(space.deck(0, mid.x, mid.y, 1)).toBe(deckB)
    expect(space.within(0, mid.x, mid.y, 1, [])).toEqual([next, first])
  })

  it('戸に押されて同じ升の壁に届いたら、壁に沿って止まる', () => {
    const site = plain(),
      space = new Space(site),
      door = wall(1.8, 1.8, 0.05, 0.05),
      side = wall(2.38, 2, 0.05, 1),
      p = { layer: 0, x: mid.x + 2, y: mid.y + 2, z: 0 }
    site.wall(side)
    space.set('door', { boxes: [door] })
    expect(space.push(p, 0.3, 1.7)).toBe(true)
    expect(space.touched).toEqual([door, side])
    expect(p.x).toBeCloseTo(side.x - side.hw - 0.3, 5)
    expect(p.y).toBeGreaterThan(mid.y + 2)
  })

  it('境をまたぐとき、壊せる戸の先にある壁や動かせない物も調べる', () => {
    const site = plain(),
      space = new Space(site),
      pass = () => space.passage(0, mid.x, mid.y, 0, 0.75)
    space.set('door', { boxes: [wall(-0.65, -0.65, 0.04, 0.04, { item: -2 })] })
    expect(pass()).toBe(2)
    expect(space.free(0, mid.x, mid.y, 0, 0.75)).toBe(false)
    space.set('cart', { boxes: [wall(0.65, 0.65, 0.04, 0.04)] })
    expect(pass()).toBe(0)
    space.set('cart', undefined)
    site.wall(wall(0.65, 0.65, 0.04, 0.04, { item: 1 }))
    expect(pass()).toBe(0)
    space.gone.add(1)
    expect(pass()).toBe(2)
    space.set('door', undefined)
    expect(pass()).toBe(1)
  })

  it('同じ升の上下の床を区別し、床が落ちたら経路を調べ直す', () => {
    const space = new Space(plain()),
      router = new Router(space),
      clear = (z: number) =>
        router.clear(0, { ...mid, z }, { x: mid.x + 1, y: mid.y, z }, { r: 0.3, tall: 1.7 })
    space.set('floor', { boxes: [], decks: [floor(0, 0, 3)] })
    expect(clear(0)).toBe(true)
    expect(clear(3)).toBe(true)
    expect(clear(0)).toBe(true)
    space.set('floor', undefined)
    space.version++
    expect(clear(3)).toBe(false)
    expect(clear(0)).toBe(true)
  })

  it('窓を両方向に越えられ、塞がれたら越えられない', () => {
    const site = plain(),
      space = new Space(site),
      router = new Router(space),
      a = { layer: 0, x: mid.x - 0.75, y: mid.y + 0.25, z: 0 },
      b = { ...a, x: mid.x + 0.75 },
      want = { r: 0.3, tall: 1.7, most: 50, within: 0.2, vault: true }
    site.wall(wall(0, 0, 0.06, 10))
    let cost = 4
    space.vaults.push({ id: 'window', layer: 0, a, b, cost: () => cost })
    expect(router.find(a, b, want)?.at(-1)?.x).toBe(b.x)
    expect(router.find(b, a, want)?.at(-1)?.x).toBe(a.x)
    cost = 6
    expect(router.find(a, b, want)?.at(-1)?.x).not.toBe(b.x)
  })
})
