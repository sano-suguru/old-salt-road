import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { expect } from 'vitest'
import design from '../data/design.json' with { type: 'json' }
import { raycast } from '../src/game/airspace'
import { distance, pos, type Game, type Prop } from '../src/game/model'
import { transfer } from '../src/game/items'
import { human } from '../src/game/strikes'
import { parse } from '../src/save/check'
import { reach, choices } from '../src/ui/interact'
import { barrier } from '../src/world/space'

export function pilgrimage(folder: string, full: boolean) {
  const weapons = new Set<string>()
  const sightings = new Set<string>()
  const regions = new Set<string>()
  const monsters = new Set<string>()
  const journal = folder + (full ? '/journey.jsonl' : '/practice.jsonl')
  mkdirSync(folder, { recursive: true })
  writeFileSync(journal, '')
  function entry(g: Game, detail: object) {
    appendFileSync(
      journal,
      JSON.stringify({ tick: g.tick, player: pos(g.player), hp: g.player.hp, ...detail }) + '\n',
    )
  }
  function observe(g: Game) {
    if (g.tick % 6 !== 0) return
    for (const a of g.actors) {
      const p = g.player
      if (a.floor !== p.floor || !a.hp || Math.abs(p.x - a.x) > 8 || Math.abs(p.y - a.y) > 8)
        continue
      const key = human(a) ? a.name : a.id
      if (sightings.has(key) || (!human(a) && !/^m\d+$/.test(a.id) && a.name !== '鬼火')) continue
      if (a.name === '鬼火' && !a.moving) continue
      if (distance(p, a) > 8 || distance(p, a.home) > 14) continue
      if (a.z ? raycast(g, p, a, 1.6, a.z + 0.8) <= 1 : barrier(g, p, a, 'sight')) continue
      sightings.add(key)
      if (/^m\d+$/.test(a.id)) monsters.add(a.name)
      entry(g, { actor: a.name, id: a.id, at: pos(a), height: a.z ?? 0, home: a.home })
    }
  }
  function collect(g: Game, b: Prop, item: string) {
    if (!reach(g).includes(b)) throw Error('武器に手が届かない ' + b.id)
    const choice = choices(g, b, () => {}).find((o) => o.name === '中身を見る')
    if (!choice) throw Error('開けられない ' + b.id)
    choice.start()
    const s = b.items.find((i) => i.item === item)!
    transfer(g, s.id, b)
    expect(g.player.items.find((i) => i.id === s.id)?.item, g.notice).toBe(item)
    expect(b.items.some((i) => i.id === s.id)).toBe(false)
    const held = parse(JSON.stringify(g))
    expect(held.player.items.find((i) => i.id === s.id)?.item).toBe(item)
    expect(held.props.find((q) => q.id === b.id)?.items.some((i) => i.id === s.id)).toBe(false)
    weapons.add(item)
    entry(g, { weapon: item, id: s.id, from: b.id })
    transfer(g, s.id, b)
    expect(g.player.items.some((i) => i.id === s.id)).toBe(false)
    expect(b.items.find((i) => i.id === s.id)?.item, g.notice).toBe(item)
  }
  function pawprints(g: Game, b: Prop) {
    expect(g.notice).toBe('二頭分の足跡が川へ続く')
    for (const id of ['m7', 'm8']) {
      const dog = g.actors.find((a) => a.id === id)!
      expect(dog.name).toBe('死んだ猟犬')
      expect(distance(dog.home, b)).toBeLessThan(2)
      sightings.add(id)
      monsters.add(dog.name)
    }
    entry(g, { trace: b.name, at: pos(b), ids: ['m7', 'm8'] })
  }
  function underground(g: Game, id: string, down: Prop, up: Prop) {
    expect(down.id).not.toBe(up.id)
    regions.add(id)
    entry(g, { region: id, down: down.id, up: up.id })
  }
  function finish(g: Game) {
    entry(g, {
      weapons: [...weapons],
      sightings: [...sightings],
      monsters: [...monsters],
      regions: [...regions],
    })
    if (full) {
      expect([...regions]).toEqual(['A', 'B', 'C', 'F', 'E', 'D'])
      const missing = g.actors
        .filter((a) => /^m\d+$/.test(a.id) && !sightings.has(a.id))
        .map((a) => a.id + '・' + a.name)
      expect(monsters.size, '未確認の個体 ' + missing.join('、')).toBe(12)
      expect(weapons.size).toBe(16)
      expect([...weapons].toSorted()).toEqual(design.weapons.map((w) => w.id).toSorted())
      expect([...sightings].toSorted()).toEqual(
        [
          '歩く死者',
          '元衛兵',
          '這う死者',
          '走る死者',
          'F-light',
          ...Array.from({ length: 16 }, (_, i) => 'm' + (i + 1)),
        ].toSorted(),
      )
    }
  }
  return { observe, collect, pawprints, underground, finish }
}
