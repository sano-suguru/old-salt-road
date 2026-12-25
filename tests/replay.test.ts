import { describe, expect, it } from 'vitest'
import { rng } from '../src/core/rng.ts'
import type { Game } from '../src/sim/game.ts'
import type { Input } from '../src/sim/input.ts'
import { offers } from '../src/sim/offers.ts'
import { step } from '../src/sim/step.ts'
import {
  arena,
  carry,
  go,
  hunting,
  input,
  order,
  press,
  put,
  reload,
  run,
  village,
} from './sim-arena.ts'

// 歩く、走る、攻撃する、しゃがむ、避けるを混ぜた、決まった入力の並び。
function script(seed: number, ticks: number): Input[] {
  const r = rng(seed, 'test/input'),
    out: Input[] = []
  while (out.length < ticks) {
    const turn = r.range(-Math.PI, Math.PI),
      kind = r.int(7),
      long = 5 + r.int(35)
    for (let t = 0; t < long; t++)
      out.push(
        kind === 0
          ? input({ aim: turn, aimed: true, attack: t % 12 === 0 })
          : go(turn, {
              aim: turn,
              aimed: kind > 4,
              run: kind === 1 || kind === 2,
              crouch: kind === 3,
              guard: kind === 4,
              dodge: kind === 5 && t === 0,
              shove: kind === 6 && t === 0,
            }),
      )
  }
  return out.slice(0, ticks)
}
const play = (g: Game, list: readonly Input[]) => {
  for (const i of list) step(g, structuredClone(i))
  return g
}
const shot = (g: Game): unknown => JSON.parse(JSON.stringify(g.state))
const kinds = ['walker', 'runner', 'hound', 'ghoul', 'crawler', 'paired', 'headless', 'harpy']
// 夜に追われながら渡し場を動く。敵、灯り、戸、足音をまとめて使う。
function chased(seed: number) {
  const g = village('hunter'),
    r = rng(seed, 'test/foes')
  Object.assign(g.state.hero, { x: 131, y: 317, z: g.space.stand(0, 131, 317, 3) })
  g.state.time = 21
  for (let i = 0; i < 4; i++) put(g, r.pick(kinds), r.range(-14, 14), r.range(-14, 14), hunting(g))
  return g
}

const later = (extra: number) => {
  const g = arena({ time: 14, sky: true })
  for (let i = 0; i < extra; i++) g.random('ai')()
  run(g, 9000)
  return [g.state.weather, g.state.night]
}

const when = (cut: boolean) => {
  let g = arena({ lay: (s) => s.door('a', 200.35, 900, 0) })
  order(g, { do: 'use', act: 'door', target: g.site.doors[0]!.id })
  if (cut) g = reload(g)
  run(g, 60, go(0))
  return g.state.hero.x
}

const steps = (cut: boolean) => {
  let g = arena()
  run(g, 17, go(0))
  if (cut) g = reload(g)
  return run(g, 60, go(0))
    .cues.filter((c) => c.name === 'step')
    .map((c) => c.t)
}

describe('決定性', () => {
  it('同じ種と同じ入力から、同じ世界になる', () => {
    const list = script(4, 900)
    expect(shot(play(chased(4), list))).toEqual(shot(play(chased(4), list)))
  })
  it.each([1, 2, 3, 4])(
    '追われている途中で保存して読み込んでも、その後が変わらない（%i回目）',
    (seed) => {
      const list = script(seed, 700),
        cut = 150 + seed * 7
      const whole = play(play(chased(seed), list.slice(0, cut)), list.slice(cut))
      const halves = play(reload(play(chased(seed), list.slice(0, cut))), list.slice(cut))
      expect(shot(halves)).toEqual(shot(whole))
    },
  )
  it('歩いている途中で保存しても、足音の鳴る時がずれない', () => {
    expect(steps(true)).toEqual(steps(false))
  })
  it('戸が開いている途中で保存しても、同じ時に通れるようになる', () => {
    expect(when(false), '戸を通り抜けている').toBeGreaterThan(201)
    expect(when(true)).toBe(when(false))
  })
  it('火を持って戦っている途中で保存しても、結果が変わらない', () => {
    const start = () => {
      const g = arena({ time: 47 })
      carry(g, 'torch', 'firepot*3')
      press(g, { commands: [{ do: 'equip', index: 0, hand: 'left' }] })
      put(g, 'walker', 4, 0, hunting(g))
      put(g, 'walker', 6, 2, hunting(g))
      return play(g, script(9, 47))
    }
    const rest = script(10, 400)
    expect(shot(play(reload(start()), rest))).toEqual(shot(play(start(), rest)))
  })
  it('画面が行動の一覧を調べても、世界は変わらない', () => {
    const g = village()
    for (const p of g.site.posts) {
      if (p.layer !== 0) continue
      Object.assign(g.state.hero, { x: p.x, y: p.y, z: p.z })
      const before = shot(g)
      offers(g)
      expect(shot(g), `${p.id}の前で一覧を見た後`).toEqual(before)
    }
  })
  it('敵の抽選が増えても、天気と夜の抽選は変わらない', () => {
    expect(later(7)).toEqual(later(0))
  })
})
