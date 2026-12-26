import { describe, expect, it } from 'vitest'
import { topics } from '../src/sim/data/talk.ts'
import type { Game } from '../src/sim/game.ts'
import { folkIds, rate, type FolkId } from '../src/sim/state.ts'
import { topicsFor } from '../src/sim/story.ts'
import type { Path } from '../src/world/space.ts'
import { setDoor } from '../src/sim/doors.ts'
import { calm, order, run, village } from './sim-arena.ts'

// 住民を村へ招いてから、閉じる岩の外へ連れ出すまでを、会話と歩行だけで通す。
const quiet = () => {
  const g = village()
  for (const s of g.site.seats) g.state.spent[s.id] = 1
  g.state.foes = []
  g.active = []
  return g
}
const beside = (g: Game, id: FolkId) => {
  const f = g.state.folk[id]
  Object.assign(g.state.hero, { layer: f.layer, x: f.x + 0.8, y: f.y, z: f.z })
}
const ask = (g: Game, who: FolkId, topic: string) => {
  beside(g, who)
  order(g, { do: 'talk', who, topic })
}
// 話を順に聞き、招ける所まで打ち解ける。
const invite = (g: Game, who: FolkId) => {
  ask(g, who, 'first')
  for (let i = 0; i < 12 && !g.state.folk[who].invited; i++)
    for (const t of topicsFor(g, who)) if (!t.follow) ask(g, who, t.id)
}
// 主人公を、経路に沿って歩かせる。
const lead = (g: Game, to: { x: number; y: number }, until: () => boolean) => {
  const { hero } = g.state
  let path: Path[] = []
  run(
    g,
    240 * rate,
    (t) => {
      calm(g)
      hero.hp = 100
      if (t % 60 === 0)
        path =
          g.router.find(
            hero,
            { ...g.site.at(to.x, to.y), layer: 0 },
            {
              r: 0.3,
              tall: 1.7,
              most: 40000,
              break: 2,
            },
          ) ?? []
      while (path.length > 1 && Math.hypot(path[0]!.x - hero.x, path[0]!.y - hero.y) < 0.3)
        path.shift()
      for (const d of g.site.doors)
        if (Math.hypot(d.x - hero.x, d.y - hero.y) < 2) setDoor(g, d, true)
      const next = path[0]
      if (!next) return {}
      const a = Math.atan2(next.y - hero.y, next.x - hero.x)
      return { mx: Math.cos(a) * 0.8, my: Math.sin(a) * 0.8 }
    },
    until,
  )
}

describe('住民を連れて村を出る', () => {
  it.each(['jost', 'berta', 'mathis'] as const)('%s は、会話で招くと村の家へ移る', (id) => {
    const g = quiet(),
      f = g.state.folk[id]
    g.state.time = 60
    g.set('bertaKnows')
    invite(g, id)
    expect(f.invited).toBe(true)
    expect(f.place).toBe('moving')
    Object.assign(g.state.hero, g.site.at(505, 650), { layer: 0 })
    g.state.time += 8
    run(g, 100)
    expect(f.place).toBe('home')
    expect(Math.hypot(f.x - 431, f.y - 233)).toBeLessThan(60)
  })
  it.each(folkIds)('%s は、岩が寄り始めたら頼みを聞き、後ろを歩いて外まで来る', (id) => {
    const g = quiet(),
      f = g.state.folk[id]
    Object.assign(f, { met: true, invited: true, place: 'home' })
    g.set('closing')
    g.state.time = 60
    g.state.flags['closeAt'] = 80
    // 主人公が離れている間に、家の持ち場へ移る。
    Object.assign(g.state.hero, g.site.at(505, 650), { layer: 0 })
    run(g, 100)
    ask(g, id, topics.find((t) => t.who === id && t.follow)!.id)
    expect(f.follow).toBe(true)
    const from = { x: f.x, y: f.y }
    lead(g, { x: 397, y: 325 }, () => !!g.flag(`saved/${id}`))
    expect(g.flag(`saved/${id}`)).toBe(1)
    expect(f.alive).toBe(true)
    expect(Math.hypot(f.x - from.x, f.y - from.y)).toBeGreaterThan(20)
  })
})
