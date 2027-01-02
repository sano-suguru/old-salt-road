import { describe, expect, it } from 'vitest'
import { hit as sample } from '../src/art/bake.ts'
import { looseStakes, relics } from '../src/art/parts/relics.ts'
import { special } from '../src/art/tones.ts'
import { beat } from '../src/body/core/puppet.ts'
import { Cast, Volumes } from '../src/body/index.ts'
import { drive } from '../src/body/motion/heavy.ts'
import { toward } from '../src/core/math.ts'
import { Scuffs } from '../src/render/scuffs.ts'
import type { Game } from '../src/sim/game.ts'
import { rate, welling } from '../src/sim/state.ts'
import { stakeOrder } from '../src/sim/story.ts'
import { heroSubject } from '../src/view/poses.ts'
import { hush, spread, taint, wedges, wells } from '../src/view/welling.ts'
import { strokes } from '../src/world/lay/outside.ts'
import { flood } from '../src/world/regions/marsh/land.ts'
import { calm, carry, order, reload, run, use, village } from './sim-arena.ts'

it('楔の四面とも、打つごとに赤い割れ目が下へ伸び、最後に消える', () => {
  for (let side = 0; side < 4; side++) {
    const depth = (name: string) => {
      const { form } = relics[name]!,
        tilt = name === 'stakeDriven' ? 0 : 0.2
      // 傾いた鉄の表面を、下から一段ずつ横にたどる。
      for (let h = 5; h < 15; h += 0.125) {
        const d = (side % 2 ? 1 : -1) * (0.86 + 0.034 * h - 0.2)
        for (let i = -18; i <= 18; i++) {
          const x = side < 2 ? d : i * 0.05,
            y = side < 2 ? i * 0.05 : d
          form(x * Math.cos(tilt) + h * Math.sin(tilt), y, h * Math.cos(tilt) - x * Math.sin(tilt))
          if (sample.d < 0 && sample.tone >= special.ember && sample.tone <= special.blaze)
            return 15 - h
        }
      }
      return 0
    }
    const depths = looseStakes.map(depth)
    expect(depths[0]).toBe(0)
    for (let i = 1; i < depths.length; i++) expect(depths[i]).toBeGreaterThan(depths[i - 1]!)
    expect(depth('stakeDriven')).toBe(0)
  }
})

// 島の4本の楔を実際に打ち、根元から血が広がる様子を確かめる。
const start = (id: string) => {
  const g = village(),
    p = g.site.posts.find((o) => o.use === 'stake' && o.data?.['id'] === id)!
  g.flood(flood.name, flood.low)
  g.set('marshLow')
  g.set('marshDry')
  // 眼ににらまれると手が止まるので、閉じておく。
  g.set('fortressShut')
  // 打つ音で寄って来た者に止められないよう、敵を除いてから、打ち直しが済むまで続ける。
  const hit = (game = g) => {
    const last = game.flag(welling(id))
    for (let i = 0; i < 4 && game.flag(welling(id)) === last; i++) {
      for (const f of game.state.foes) f.dead = 0
      Object.assign(game.state.hero, {
        layer: p.layer,
        x: p.x,
        y: p.y,
        z: p.z,
        hp: 100,
        stagger: 0,
      })
      calm(game)
      use(game, 'drive', p.id)
    }
    expect(game.flag(welling(id)), id).toBeGreaterThan(last)
  }
  Object.assign(g.state.hero, { layer: p.layer, x: p.x, y: p.y, z: p.z })
  return { g, hit, target: p.id }
}
describe('大槌の動き', () => {
  it.each(stakeOrder)('%s の楔に振り下ろす瞬間に一打が入り、反動の途中でも次を打てる', (id) => {
    const { g, target } = start(id)
    const h = g.state.hero,
      wedge = wedges(g).find((w) => w.id === id)!
    const pose = () => heroSubject(g, { ...h, aloft: 0 }, 0, 0)
    const cast = new Cast()
    const height = () => cast.draw(new Volumes(), pose(), g.tick / rate).tip![2] - h.z
    const stage = () => beat(pose().act!, drive.beat)
    const command = { do: 'use', act: 'drive', target } as const
    const grounded = () =>
      g.site.items.filter(
        (i) =>
          i.part === 'hammerGreat' &&
          i.layer === h.layer &&
          Math.hypot(h.x - i.x, h.y - i.y) < 8 &&
          g.site.shown(i),
      ).length
    for (const f of g.state.foes) f.dead = 0
    calm(g)
    const own = id === 'mine' || id === 'fortress'
    if (own) carry(g, 'greatHammer')
    const need = own ? 62 : 84
    expect(grounded()).toBe(1)
    order(g, command, need - 7)
    expect(g.flag(welling(id))).toBe(0)
    expect(stage()).toBeGreaterThan(drive.beat[0])
    expect(stage()).toBeLessThan(drive.beat[0] + drive.beat[1])
    expect(pose().facing).toBeCloseTo(toward(h, wedge))
    expect(Math.cos(toward(h, pose().look!) - h.facing)).toBeCloseTo(1)
    expect(grounded()).toBe(0)
    const raised = height()
    run(g, 4)
    const falling = height()
    expect(falling).toBeLessThan(raised)
    expect(g.flag(welling(id))).toBe(0)
    const impact = run(g, 2)
    expect(impact.cues.filter((c) => c.name === 'stake')).toHaveLength(1)
    expect(g.flag(welling(id))).toBe(g.tick)
    expect(stage()).toBeCloseTo(drive.beat[0] + drive.beat[1])
    const struck = height()
    expect(struck).toBeLessThan(falling - 0.1)
    expect(grounded()).toBe(0)
    run(g, 3)
    expect(height()).toBeGreaterThan(struck + 0.1)
    expect(stage()).toBeGreaterThan(drive.beat[0] + drive.beat[1])
    order(g, command)
    expect(h.task?.t).toBe(1)
    order(g, { do: 'stop' })
    expect(pose().act?.name).not.toBe('drive')
    expect(grounded()).toBe(1)
  })
})
const later = (g: Game, seconds: number) => g.flag(welling('field')) + seconds * rate - g.tick
const drawn = (g: Game, k = 0, gore = 1) => {
  const out = new Scuffs()
  wells(g, out, k, 0.5, gore)
  return out.count
}
describe('楔の打痕と根元の血', () => {
  it.each(stakeOrder)('%s の楔は打痕と沈んだ深さが一打ずつ変わり、読み直しても残る', (id) => {
    const { g, hit } = start(id),
      point = wedges(g).find((w) => w.id === id)!,
      stages = g.site.items.filter(
        (i) =>
          i.part.startsWith('stake') &&
          i.x === point.x &&
          i.y === point.y &&
          i.layer === point.layer,
      ),
      shown = (game: Game) => stages.filter((i) => game.site.shown(i))
    const first = shown(g)[0]!
    expect(first.part).toBe(looseStakes[0])
    for (let n = 1; n < strokes; n++) {
      hit()
      expect(shown(g)).toHaveLength(1)
      expect(shown(g)[0]!.part).toBe(looseStakes[n])
      expect(shown(g)[0]!.z).toBeCloseTo(first.z - n * 0.9)
    }
    const before = shown(g),
      loaded = reload(g)
    expect(shown(loaded)).toEqual(before)
    hit(loaded)
    expect(shown(loaded).map((i) => i.part)).toEqual(['stakeDriven'])
  })
  it('4本とも、浸かった所は波と濁りで、乾いた所は筋で見せる', () => {
    const { g } = start('field')
    expect(new Set(wedges(g).map((w) => w.id))).toEqual(new Set(stakeOrder))
    const wet = wedges(g).filter((w) => w.wet)
    expect(new Set(wet.map((w) => w.id))).toEqual(new Set(['marsh', 'mine']))
    for (const w of wedges(g)) if (!w.wet) expect(w.runs.flat().length, w.id).toBeGreaterThan(100)
  })
  it('乾いた所では、打つ前は何も出ず、打つたびに長くなり、保存しても残る', () => {
    for (const id of ['field', 'fortress']) {
      const { g, hit } = start(id)
      expect(drawn(g), id).toBe(0)
      let last = 0
      for (let n = 1; n <= strokes; n++) {
        hit()
        const now = drawn(g, 9 * rate)
        expect(now, `${id}/${n}`).toBeGreaterThan(last)
        // 冷えると光る筋が消えるので、最後の一打は光る前と比べない。
        last = n === strokes - 1 ? 0 : now
      }
      expect(g.state.stakes).toEqual([id])
      expect(drawn(reload(g), 60 * rate), id).toBeGreaterThan(100)
      expect(drawn(g, 0, 0), id).toBe(0)
    }
  })
  it('一打の間は途切れずに伸び、次の一打は前の長さから続く', () => {
    for (let n = 1; n <= strokes; n++) {
      let last = spread(n, 0)
      expect(last).toBeCloseTo(n > 1 ? spread(n - 1, 99) : 0)
      for (let t = 0.1; t < 6; t += 0.1) {
        const now = spread(n, t)
        expect(now).toBeGreaterThanOrEqual(last)
        expect(now - last).toBeLessThan(0.5)
        last = now
      }
    }
  })
  it('沼では水へ広がり、水が満ちている間は見えない', () => {
    const { g, hit } = start('marsh')
    expect(taint(g, 0)).toBeUndefined()
    hit()
    const first = taint(g, 5 * rate)!
    hit()
    const second = taint(g, 5 * rate)!
    expect(second[2]).toBeGreaterThan(first[2])
    expect(second[3]).toBe(0)
    for (let n = 2; n < strokes; n++) hit()
    expect(taint(g, 9 * rate)![3]).toBe(1)
    g.flood(flood.name, flood.high)
    expect(taint(g, 0)).toBeUndefined()
  })
  it('打ち終えると、周りの光は根元から外へ順に消える', () => {
    const { g, hit } = start('field')
    for (let n = 0; n < strokes; n++) hit()
    const at = [0, 1.5, 2.5, 5].map((t) => hush(g, 'field', later(g, t)))
    expect(at[0]).toBeLessThan(0.1)
    expect(at).toEqual(at.toSorted((a, b) => a - b))
    expect(at[3]).toBe(48)
    expect(at[1]).toBeLessThan(30)
  })
})
