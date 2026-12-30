import { travellers } from '../../src/sim/data/people.ts'
import { spawn } from '../../src/sim/foes/spawn.ts'
import { Game } from '../../src/sim/game.ts'
import { still } from '../../src/sim/input.ts'
import { settle } from '../../src/sim/journey.ts'
import { isNight, newState, nightOf } from '../../src/sim/state.ts'
import { waking } from '../../src/sim/rise.ts'
import { begin, step } from '../../src/sim/step.ts'
import type { Site } from '../../src/world/site.ts'
import type { Location } from './story.ts'

// 各カットに新しい世界を用意する。セーブや直前のカットの状態は引き継がない。
export function start(o: Location, site?: Site) {
  const { layer = 0, hero = 'knight', aim = 0, weather = 'clear', pre = 60 } = o
  const state = newState(1, hero, { layer, x: o.x, y: o.y, z: 0, turn: aim })
  state.time = o.hour
  Object.assign(state.weather, {
    kind: weather,
    last: weather,
    since: o.hour - 1,
    until: o.hour + 2,
  })
  if (isNight(state)) {
    state.beat.next = o.hour + 0.4
    state.flags['beatNight'] = nightOf(state) + 1
  }
  for (const f of o.flags ?? []) state.flags[f] = 1
  const game = new Game(state, site),
    h = state.hero
  if (layer && !game.site.cave(layer)) throw Error(`地下の階がありません: ${layer}`)
  const floor = (x: number, y: number) =>
    game.space.stand(layer, x, y, game.space.ground(layer, x, y))
  h.z = floor(o.x, o.y)
  begin(game, true)
  // 近くの野営地には、旅の人を来させておく。
  for (const id of travellers) {
    const camp = game.site.posts.find(
      (p) =>
        p.use === 'camp' &&
        p.data?.['who'] === id &&
        p.layer === layer &&
        Math.hypot(p.x - h.x, p.y - h.y) < 16,
    )
    if (camp) settle(game, id, camp)
  }
  const targets = (o.foes ?? []).map(([kind, x, y]) => {
    const goal = { layer, x: h.x, y: h.y, z: h.z }
    return spawn(
      game,
      kind,
      { layer, x, y, z: floor(x, y), turn: Math.atan2(h.y - y, h.x - x) },
      { mind: 'chase', aware: 1, target: 'hero', seen: { ...goal, t: 0 }, goal },
    )
  })
  let freeze = 0
  const advance = (i: number) => {
    if (freeze) {
      freeze--
      return false
    }
    const input = { ...still(), aim }
    for (const [from, to, a, run = false] of o.walk ?? [])
      if (from <= i && i < to) {
        input.mx = Math.cos(a)
        input.my = Math.sin(a)
        input.run = run
      }
    for (const [from, to, key] of o.keys ?? [])
      if (from <= i && i < to)
        if (key !== 'quell') input[key] = true
        else if (i === from) input.commands.push({ do: 'quell' })
    if (o.torch && i === -pre) input.commands.push({ do: 'light' })
    if (o.track) {
      let best = Infinity
      for (const f of targets) {
        const far = Math.hypot(h.x - f.x, h.y - f.y)
        if (f.dead !== undefined || far >= best) continue
        best = far
        Object.assign(input, { aim: Math.atan2(f.y - h.y, f.x - h.x), aimed: true, far })
      }
    }
    step(game, input)
    for (const n of game.news) if (n.kind === 'freeze') freeze = Math.max(freeze, n.ticks)
    return true
  }
  for (let i = -pre; i < 0; i++) advance(i)
  if (o.rise) h.act = { name: 'rise', t: 0, beat: [...waking], struck: [] }
  return { game, advance }
}
