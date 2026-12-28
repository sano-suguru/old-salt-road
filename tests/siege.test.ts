import { describe, expect, it } from 'vitest'
import { board, boardsMost, doorState, middle, outward, touchDoor } from '../src/sim/doors.ts'
import type { Game } from '../src/sim/game.ts'
import { rate } from '../src/sim/state.ts'
import { hunting, put, reload, run, village } from './sim-arena.ts'

// 夜、薬屋に籠もった主人公を、外の者が追ってくる。昼の死者は、戸を閉められると諦める。
const calmSky = (g: Game) => {
  g.state.time = 47
  g.state.beat.next = 1e6
  g.state.night.day = 99
  g.state.weather = { kind: 'clear', until: 1e6, last: 'clear', since: 0, wind: 0.2 }
}
const shut = (g: Game, id: string, planks: number) => {
  const d = g.site.doors.find((o) => o.id === id)!
  Object.assign(touchDoor(g, d), { open: false, locked: false })
  for (let i = 0; i < planks; i++) board(g, d)
}
function besieged(kind: string, planks: number) {
  const g = village()
  calmSky(g)
  const house = g.site.houses.find((h) => h.name === '薬屋')!
  const doors = g.site.doors.filter((d) => d.house === house)
  const door = doors.find((d) => d.kind === 'door' && g.space.free(0, ...front(g, d)))!
  for (const d of doors) shut(g, d.id, d === door ? planks : boardsMost)
  const m = middle(door),
    out = outward(door),
    { hero } = g.state
  Object.assign(hero, { x: m.x - Math.cos(out) * 2, y: m.y - Math.sin(out) * 2, z: door.z })
  hero.z = g.space.stand(0, hero.x, hero.y, door.z + 0.3)
  run(g, 2, { crouch: true })
  g.active = []
  g.state.foes = []
  const f = put(g, kind, Math.cos(out) * 4.2, Math.sin(out) * 4.2, hunting(g))
  return { g, door, f }
}
const front = (g: Game, d: Game['site']['doors'][number]) => {
  const m = middle(d),
    x = m.x + Math.cos(outward(d)) * 2,
    y = m.y + Math.sin(outward(d)) * 2
  return [x, y, g.space.stand(0, x, y, d.z + 0.3), 0.3] as const
}
// 中の物音で、居場所を知られ続ける。
const broken = (g: Game, door: Game['site']['doors'][number], seconds: number) => {
  const from = g.tick
  run(
    g,
    seconds * rate,
    () => {
      if (g.tick % 30 === 0) g.sound('step', { ...g.state.hero }, 9, { by: 'hero' })
      g.state.hero.hp = 100
      return { crouch: true }
    },
    () => doorState(g, door).hp <= 0,
  )
  return (g.tick - from) / rate
}
describe('閉じた戸', () => {
  it('死者は叩いて壊し、壊した所から入ってくる', () => {
    const { g, door, f } = besieged('walker', 0)
    const time = broken(g, door, 90)
    expect(doorState(g, door).hp).toBeLessThanOrEqual(0)
    expect(time).toBeGreaterThan(3)
    run(
      g,
      12 * rate,
      () => {
        g.state.hero.hp = 100
        return { crouch: true }
      },
      () => g.site.room({ ...f, z: f.z + 0.2 })?.house.name === '薬屋',
    )
    expect(g.site.room({ ...f, z: f.z + 0.2 })?.house.name).toBe('薬屋')
  })
  it('板を打つと長く保ち、板から先に割れる', () => {
    const bare = besieged('walker', 0),
      nailed = besieged('walker', 2)
    const time = broken(bare.g, bare.door, 90)
    broken(nailed.g, nailed.door, time + 1)
    expect(doorState(nailed.g, nailed.door).hp).toBeGreaterThan(0)
    broken(nailed.g, nailed.door, 240)
    expect(doorState(nailed.g, nailed.door)).toMatchObject({ boards: 0 })
    expect(doorState(nailed.g, nailed.door).hp).toBeLessThanOrEqual(0)
  })
  it('壊れた戸と打った板は、保存して読み込んでも同じ通行になる', () => {
    const { g, door } = besieged('walker', 0)
    broken(g, door, 90)
    const other = g.site.doors.find((d) => d !== door && doorState(g, d).boards > 0)!
    const next = reload(g)
    expect(doorState(next, door)).toEqual(doorState(g, door))
    expect(doorState(next, other)).toEqual(doorState(g, other))
    for (const d of [door, other]) {
      const m = middle(d)
      expect(next.space.free(0, m.x, m.y, d.z + 0.05, 0.05)).toBe(
        g.space.free(0, m.x, m.y, d.z + 0.05, 0.05),
      )
    }
    const m = middle(door)
    expect(next.space.free(0, m.x, m.y, door.z + 0.05, 0.05)).toBe(true)
  })
})
