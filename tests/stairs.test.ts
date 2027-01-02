import { expect, it } from 'vitest'
import { turns } from '../src/core/math.ts'
import { foeOf } from '../src/sim/data/foes.ts'
import { wants } from '../src/sim/foes/move.ts'
import { stairs } from '../src/sim/stairs.ts'
import { Router } from '../src/world/route.ts'
import { partOf } from '../src/world/site.ts'
import { Space } from '../src/world/space.ts'
import { put, run, use, village } from './sim-arena.ts'

it('上の階のどの部屋からも、窓を越えずに下の階へ下りられる', { timeout: 200_000 }, () => {
  const { site } = village(),
    space = new Space(site),
    router = new Router(space)
  const clear = (r: { cx: number; cy: number; z: number }) => {
    const out = []
    for (let far = 0; far < 3.4; far += 0.35)
      for (let k = 0; k < 12; k++) {
        const x = r.cx + Math.cos((k * Math.PI) / 6) * far,
          y = r.cy + Math.sin((k * Math.PI) / 6) * far,
          z = space.stand(0, x, y, r.z + 0.2)
        if (Math.abs(z - r.z) < 0.15 && space.free(0, x, y, z, 0.28, 1.7))
          out.push({ layer: 0, x, y, z })
      }
    return out
  }
  const shut: string[] = []
  let tried = 0
  for (const house of site.houses) {
    const low = Math.min(...house.rooms.map((r) => r.z)),
      ends = house.rooms.filter((r) => r.z < low + 0.6).flatMap((r) => clear(r).slice(0, 1))
    for (const room of house.rooms) {
      if (room.z < low + 1.8) continue
      tried++
      // 家具の間の狭い所から始まることがあるので、離れた所からも試す。
      const ok = clear(room)
        .filter((_, i) => i % 9 === 0)
        .some((from) =>
          ends.some((to) => {
            const end = router
              .find(from, to, {
                r: 0.28,
                tall: 1.7,
                climb: true,
                vault: false,
                swim: true,
                drop: 1,
                most: 30000,
                within: 0.8,
              })
              ?.at(-1)
            return !!end && Math.hypot(end.x - to.x, end.y - to.y, end.z - to.z) < 1.2
          }),
        )
      if (!ok)
        shut.push(`${house.name}の${room.name} (${room.cx.toFixed(0)}, ${room.cy.toFixed(0)})`)
    }
  }
  expect(tried).toBeGreaterThan(100)
  expect(shut).toEqual([])
})

// 口の近くで行動を選べば、手を離していても反対の端まで歩く。
it('どの家でも階段は壁越しに選べず、口からは上り下りできる', { timeout: 200_000 }, () => {
  const g = village(),
    h = g.state.hero
  for (const s of g.site.seats) g.state.spent[s.id] = 1
  for (const f of Object.values(g.state.folk)) f.alive = false
  const bad: string[] = []
  let tried = 0
  for (const { item, name } of g.site.houses)
    for (const f of partOf(item.part).floors ?? []) {
      if (item.layer || !f.rise || f.rise < 1.8 || f.d > 1.6) continue
      const t = f.turn ?? 0,
        c = Math.cos(item.turn),
        s = Math.sin(item.turn)
      for (const end of [-1, 1]) {
        const z = item.z + f.z + (end * f.rise) / 2,
          u = f.x + (Math.cos(t) * end * f.w) / 2,
          v = f.y + (Math.sin(t) * end * f.w) / 2
        const lip = { layer: 0, x: item.x + u * c - v * s, y: item.y + u * s + v * c, z }
        const near = [0.4, 0.7, 1, 1.4, 2, 2.4]
          .flatMap((far) => Array.from({ length: 12 }, (_, k) => ({ far, a: (k * Math.PI) / 6 })))
          .map(({ far, a }) => {
            const x = lip.x + Math.cos(a) * far,
              y = lip.y + Math.sin(a) * far
            return { layer: 0, x, y, z: g.space.stand(0, x, y, z + 0.1) }
          })
          .filter((p) => Math.abs(p.z - z) < 0.2 && g.space.free(0, p.x, p.y, p.z, 0.28))
        for (const p of near) {
          Object.assign(h, p)
          const offered = stairs(g)
          if (offered && !g.space.touch(h, offered.p))
            bad.push(`${name} 壁越し (${p.x.toFixed(1)}, ${p.y.toFixed(1)})`)
          if (offered && offered.up !== offered.to.z > offered.p.z)
            bad.push(`${name} 上りと下りが逆 (${p.x.toFixed(1)}, ${p.y.toFixed(1)})`)
          if (!offered && g.site.room(h)?.house.item === item && g.space.touch(h, lip))
            bad.push(
              `${name} ${end < 0 ? '上り' : '下り'}が出ない (${p.x.toFixed(1)}, ${p.y.toFixed(1)})`,
            )
        }
        const from = near.find((p) => g.space.touch(p, lip))
        if (!from) continue
        Object.assign(h, from, { vx: 0, vy: 0, vz: 0, hp: 100 })
        const way = stairs(g)
        if (!way) continue
        tried++
        use(g, 'stairs', 'stairs')
        run(g, 300, {}, () => !h.led)
        const left = Math.abs(h.z - (z - end * f.rise))
        if (left > 0.4) bad.push(`${name} ${way.up ? '上り' : '下り'} あと${left.toFixed(1)}m`)
      }
    }
  expect(tried).toBeGreaterThan(40)
  expect(bad).toEqual([])
})

const woods = new Set(['oak', 'oakB', 'pine', 'spruce', 'alder', 'willow', 'birch', 'maple'])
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

it('群生の木は、初めの画面の向きで戸口を隠さない', () => {
  const { site } = village(),
    front = [Math.sin(turns), Math.cos(turns)] as const,
    doors = site.doors.filter((d) => !d.layer && d.kind !== 'window')
  const hiding = site.items.filter(
    (i) =>
      !i.layer &&
      woods.has(i.part) &&
      doors.some((d) => {
        const dx = i.x - d.x,
          dy = i.y - d.y,
          near = dx * front[0] + dy * front[1]
        return near > 0 && near < 3 && Math.abs(dx * front[1] - dy * front[0]) < 1.5
      }),
  )
  expect(hiding.map((i) => `${i.part} (${i.x.toFixed(0)}, ${i.y.toFixed(0)})`)).toEqual([])
})
