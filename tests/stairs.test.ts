import { expect, it } from 'vitest'
import { foeOf } from '../src/sim/data/foes.ts'
import { wants } from '../src/sim/foes/move.ts'
import { put, run, village } from './sim-arena.ts'

// 階段のある家をすべて使い、下の階の死者が、見失わずに上の階まで追ってくるかを確かめる。
it('下の階で追っていた死者は、階段を上って上の階まで追ってくる', { timeout: 200_000 }, () => {
  const g = village(),
    { hero } = g.state
  g.state.time = 47
  for (const s of g.site.seats) g.state.spent[s.id] = 1
  for (const f of Object.values(g.state.folk)) f.alive = false
  const lost: string[] = []
  let tried = 0,
    barred = 0
  for (const house of g.site.houses) {
    const low = house.rooms.toSorted((a, b) => a.z - b.z)[0],
      high = house.rooms.find((r) => r.z > (low?.z ?? 0) + 1.8 && r.z < (low?.z ?? 0) + 4.5)
    if (!low || !high) continue
    // 家具のない床を、部屋の中央に近い順に探す。
    const clear = (r: typeof low) => {
      for (let far = 0; far < 3; far += 0.3)
        for (let k = 0; k < 12; k++) {
          const x = r.cx + Math.cos((k * Math.PI) / 6) * far,
            y = r.cy + Math.sin((k * Math.PI) / 6) * far,
            z = g.space.stand(0, x, y, r.z + 0.3)
          if (Math.abs(z - r.z) < 0.15 && g.space.free(0, x, y, z, 0.34, 1.8))
            return { layer: 0, x, y, z }
        }
      return undefined
    }
    const from = clear(low),
      to = clear(high)
    if (!from || !to) continue
    // 梯子だけの家と、家具で仕切られて階段まで行けない所は除く。人が行けるかは、世界の試験で確かめる。
    const end = g.router.find(from, to, { ...wants(foeOf('walker')), most: 20000 })?.at(-1)
    if (!end || Math.abs(end.z - to.z) > 1) {
      barred++
      continue
    }
    tried++
    Object.assign(hero, { ...to, vx: 0, vy: 0, hp: 100, wounds: [] })
    delete hero.held
    g.state.foes = []
    g.active = []
    const f = put(g, 'walker', 0, 0)
    Object.assign(f, from, { home: { ...from, turn: 0 }, mind: 'chase', aware: 1, target: 'hero' })
    f.seen = { layer: 0, x: hero.x, y: hero.y, z: hero.z, t: g.tick }
    let up = false
    run(
      g,
      60 * 30,
      () => {
        g.state.time = 47
        hero.hp = 100
        // 足音を聞き続けている。
        Object.assign(f, { mind: 'chase', aware: 1, seen: { ...to, t: g.tick } })
        return {}
      },
      () => (up = Math.abs(f.z - hero.z) < 0.6 || !!hero.held || hero.hurt === g.tick),
    )
    if (!up) lost.push(`${house.name} (${low.cx.toFixed(0)}, ${low.cy.toFixed(0)})`)
  }
  expect(tried).toBeGreaterThan(50)
  expect(barred).toBeLessThan(5)
  expect(lost).toEqual([])
})
