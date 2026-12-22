import type { Land } from '../src/game/model'
import { start, step } from '../src/game/simulation'
import { stack } from '../src/game/catalog'
import { actions } from '../src/game/life'
import { blocked, barrier } from '../src/world/space'
import { work } from '../src/game/items'

export const jobs = [
  ['saw', '製材台', '丸太1', '製材台', 'log', 1, 750],
  ['gate', '城門', '門の閂', '閂', '', 0, 180],
  ['hoist', '巻き上げ場', '向こう', '滑車', '', 0, 375],
  ['mill', '水車', '穀物', '水車', 'grain', 2, 750],
  ['store', '地下倉の横木', '横木を抜く', '閂', '', 0, 90],
  ['dyke', '堤ハンドル', 'ハンドルを回す', '水門', '', 0, 240],
  ['loom', '織機', '藁束', '織機', 'straw', 2, 750],
] as const

export function workshop(land: Land, job: (typeof jobs)[number]) {
  const [key, name, verb, sound, item, count, duration] = job
  const g = start(structuredClone(land), 518, '工兵')
  g.actors = []
  const b = g.props.find(
    (t) =>
      t.name === name &&
      (t.kind === 'facility' || t.kind === 'loom') &&
      (key !== 'hoist' || t.floor === 0),
  )!
  const p = g.player
  if (key === 'saw') b.stage = 2
  if (key === 'mill' || key === 'hoist') b.stage = 1
  if (key === 'hoist') b.items = [stack('pulley', 'flint')]
  if (key === 'dyke') g.props.find((t) => t.name === '点検廊の鎖')!.open = true
  if (item) p.items = [{ ...stack('feed', item, count), slot: 'hand' }]
  let ok = false
  for (const [dx, dy] of [
    ...(key === 'mill' ? [[-1.12, 0.87] as const] : []),
    [1.25, 0],
    [-1.25, 0],
    [0, -1.25],
    [0, 1.25],
    [0.85, 0.85],
    [-0.85, -0.85],
  ] as const) {
    Object.assign(p, { x: b.x + dx, y: b.y + dy, floor: b.floor, angle: Math.atan2(-dy, -dx) })
    if (!blocked(g, p) && !barrier(g, p, b, 'sight')) {
      ok = true
      break
    }
  }
  if (!ok) throw Error(name + 'の足場')
  const input = { x: 0, y: 0, run: false, attack: false, push: false, guard: false, aim: b }
  const heard: { tick: number; radius: number }[] = []
  function listen() {
    for (const n of g.noises)
      if (n.tick === g.tick && n.name === sound) heard.push({ tick: n.tick, radius: n.radius })
  }
  return {
    g,
    b,
    heard,
    duration,
    start() {
      const choices = actions(g, b)
      const action = choices.find((a) => a.name.includes(verb))
      if (!action) throw Error(name + ' ' + choices.map((c) => c.name).join())
      action.start()
      if (!work(g) && !b.ready) throw Error(name + ' ' + g.notice)
      listen()
    },
    finish() {
      if (work(g)) throw Error(name + ' 作業未完')
      if (key === 'hoist')
        return (
          g.props
            .find((t) => t.name === name && t.floor !== b.floor)
            ?.items.some((i) => i.id === 'pulley') && !b.items.length
        )
      if (!item) return b.open
      const take = actions(g, b).find((a) => a.name.includes('取り出す'))
      if (!take) return false
      take.start()
      const cargo = g.props.at(-1)!
      const product = key === 'mill' ? 'flour' : key === 'saw' ? 'plank' : 'cloth'
      return (
        cargo.kind === 'bag' &&
        cargo.items.filter((i) => i.item === product).reduce((n, i) => n + i.count, 0) ===
          (key === 'mill' ? 2 : key === 'saw' ? 3 : 1)
      )
    },
    advance(tick: number) {
      while (g.tick < tick) {
        step(g, input)
        listen()
      }
    },
  }
}
