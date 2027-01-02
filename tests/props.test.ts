import { expect, it } from 'vitest'
import { packs } from '../src/art/parts/index.ts'
import { Game } from '../src/sim/game.ts'
import { newState } from '../src/sim/state.ts'
import { propOf, props } from '../src/ui/props.ts'
import { build } from '../src/world/build.ts'
import { meets } from '../src/world/site.ts'

it('島のどの置き場も、画面にはその場に見えている物を出す', () => {
  const site = build(1),
    g = new Game(newState(1, 'knight', { layer: 0, x: 0, y: 0, z: 0, turn: 0 }), site)
  const odd = site.stores.flatMap((s) => {
    // 起きた出来事によって現れる置き場は、現れた時の様子で調べる。
    const on = s.when?.split('&') ?? []
    site.on = (when) => meets(when, (k) => on.includes(k))
    const name = propOf(g, s.id)
    const seen = site.items.some(
      (o) =>
        o.part === name &&
        o.layer === s.layer &&
        site.shown(o) &&
        Math.hypot(o.x - s.x, o.y - s.y) < 2.4,
    )
    return seen ? [] : [`${s.id} ${s.name} ${name}`]
  })
  expect(odd).toEqual([])
})

it('置き場の物は、どれも部品から描ける', () => {
  const parts = new Set(Object.values(packs).flatMap((p) => Object.keys(p)))
  expect(props.filter((p) => !parts.has(p))).toEqual([])
})
