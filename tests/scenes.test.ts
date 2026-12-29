import { describe, expect, it } from 'vitest'
import { scenes, type Scene } from '../src/sim/events.ts'
import type { Game } from '../src/sim/game.ts'
import { describe as caption } from '../src/sound/captions.ts'
import { recipe } from '../src/sound/recipes.ts'
import { along } from '../src/world/lay/wayside.ts'
import { calm, reload, run, village } from './sim-arena.ts'

const stand = (g: Game, s: Scene, x: number, y: number) => {
  const z = g.space.stand(s.layer, x, y, g.space.ground(s.layer, x, y) + 1)
  Object.assign(g.state.hero, { layer: s.layer, x, y, z, vx: 0, vy: 0, hp: 100 })
  calm(g)
  g.active = []
}
const all = [...scenes.values()]
describe('一度だけの出来事', () => {
  it('大聖堂と水の引いた祭壇では祈る息が重なり、ほかの場所のうめきと区別できる', () => {
    const g = village()
    for (const [id, at, name, far] of [
      ['city/hush', 9, 'mutter', 30],
      ['marshNave', 0.8, 'whisper', 20],
      ['fortress/novice', 0.4, 'mutter', 9],
    ] as const) {
      const s = scenes.get(id)!
      stand(g, s, s.x, s.y)
      const n = g.state.noises.length
      const from = g.cues.length
      s.beats.find((b) => b.at === at)!.run(g, g.state.hero)
      expect(g.state.noises).toHaveLength(n)
      expect(g.cues).toHaveLength(from + 1)
      const heard = g.cues[from]!
      expect(heard).toMatchObject({ name, loud: far })
      const clips = recipe(heard).layers.map((l) => l.clip)
      if (id === 'fortress/novice') {
        expect(clips).not.toContain('whisper')
        expect(caption(heard)).toContain('うめき')
      } else {
        expect(clips).toContain('prayer')
        expect(clips).toContain('whisper')
        expect(caption(heard)).toContain('重なる')
        const usual = recipe({ ...heard, stuff: '' })
        expect(usual.layers.some((l) => l.clip === 'prayer')).toBe(false)
        expect(recipe(heard).danger).toBe(usual.danger)
      }
    }
  })
  it('屋内の出来事は、壁の外から近づいても始まらない', () => {
    const g = village(),
      rooms = all.filter((s) => s.indoors)
    expect(rooms.length).toBeGreaterThan(1)
    for (const s of rooms) {
      let tried = 0
      for (let a = 0; a < 48; a++) {
        const x = s.x + Math.cos((a * Math.PI) / 24) * (s.r - 0.1),
          y = s.y + Math.sin((a * Math.PI) / 24) * (s.r - 0.1)
        stand(g, s, x, y)
        const { hero } = g.state
        if (g.site.room(hero) || !g.space.free(0, x, y, hero.z, 0.3, 1.7)) continue
        tried++
        run(g, 1)
        expect(g.state.flags[`scene/${s.id}`], `${s.id} ${x} ${y}`).toBeUndefined()
      }
      expect(tried, s.id).toBeGreaterThan(0)
    }
  })
  it('長い道の出来事は、どちらから来ても、敵が立てる所に現れて動き出す', () => {
    const spots = [
      ['files', 'village-field', 0.13],
      ['wet', 'field-marsh', 0.6],
      ['chase', 'village-city', 0.5],
      ['howls', 'mine-forest', 0.34],
      ['pilgrims', 'mine-flower', 0.36],
      ['dug', 'marsh-mine', 0.52],
      ['rider', 'field-flower', 0.51],
    ] as const
    const stuck: string[] = []
    for (const [id, road, u] of spots)
      for (const way of [-1, 1]) {
        const g = village(),
          s = scenes.get(`road/${id}`)!,
          v = along(road, u),
          far = (s.r - 0.5) * way
        stand(g, s, v.x + Math.cos(v.turn) * far, v.y + Math.sin(v.turn) * far)
        run(g, 1)
        const had = new Set(g.state.foes.map((f) => f.id)),
          from = new Map<string, { x: number; y: number; far: number }>()
        g.state.flags[`scene/road/${id}`] = 0
        run(g, 20 * 30, () => {
          for (const f of g.state.foes) {
            const o = from.get(f.id)
            if (o) o.far = Math.max(o.far, Math.hypot(f.x - o.x, f.y - o.y))
            else if (!had.has(f.id) && !f.seat) {
              from.set(f.id, { x: f.x, y: f.y, far: 0 })
              if (!g.space.free(0, f.x, f.y, f.z, 0.2)) stuck.push(`${id} ${f.kind} 立てない`)
            }
          }
          g.state.hero.hp = 100
          return {}
        })
        if (!from.size) stuck.push(`${id} 現れない`)
        for (const f of g.state.foes) {
          const o = from.get(f.id)
          if (o && f.kind !== 'kelpie' && o.far < 2)
            stuck.push(`${id} ${f.kind} 動かない (${f.x.toFixed(0)}, ${f.y.toFixed(0)})`)
        }
      }
    expect(stuck).toEqual([])
  })
  it('どの出来事も、終わった後はロードしても同じ場所で繰り返さない', () => {
    expect(all.length).toBeGreaterThan(20)
    const g = village()
    for (const s of all) g.state.flags[`scene/${s.id}`] = -1
    const again = reload(g)
    for (const s of all) {
      stand(again, s, s.x, s.y)
      run(again, 1)
      expect(again.state.flags[`scene/${s.id}`], s.id).toBe(-1)
    }
  })
})
