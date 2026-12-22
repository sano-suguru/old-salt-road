import { expect, test } from 'vitest'
import { pos, type Game, type Job, type Prop, type Pos } from '../src/game/model'
import { equip, stack, transfer, validLoadout } from '../src/game/items'
import { start, step } from '../src/game/simulation'
import { addProp, blocked } from '../src/world/space'
import { FrameClock } from '../src/view/motion'
import { valley518 } from './valleyFixture'

function bridge(job: Job) {
  const g = start(valley518(), 518, job)
  const gate = g.props.find((b) => b.id === 'D-toll-door')!
  const walker = g.actors.find((a) => a.id === 'D-dead20')!
  return { g, gate, walker }
}

function input(aim: Pos, attack = false, guard = false) {
  return { aim: pos(aim), x: 0, y: 0, run: false, push: false, attack, guard }
}

function replay(fps: number) {
  const { g, gate, walker } = bridge('工兵')
  const p = g.player
  Object.assign(p, pos(gate), { y: gate.y + 1 })
  expect(blocked(g, p)).toBe(false)
  const axe = p.items.find((s) => s.item === 'axe')!
  const clock = new FrameClock()
  clock.reset(0)
  const log = []
  for (let frame = 1; frame <= 6 * fps; frame++) {
    for (let n = clock.advance((frame * 1000) / fps); n > 0; n--) {
      const i = g.tick
      const hp = gate.hp,
        wear = axe.wear,
        health = p.hp
      step(g, input(i < 80 ? gate : walker, [0, 28, 56, 84, 112, 140].includes(i)))
      if (axe.wear !== wear || p.hp < health || gate.hp !== hp)
        log.push([g.tick, gate.hp, p.hp, p.stamina, axe.wear, walker.hp])
    }
  }
  expect(g.tick).toBe(180)
  return log
}

test('C01　橋詰の戸への命中、破壊、消耗、死者からの被弾が画面の更新頻度で変わらない', () => {
  const base = replay(30)
  expect(base.map(([tick, hp, life, , wear]) => [tick, hp, life, wear])).toEqual([
    [11, 25, 100, 49],
    [39, 10, 100, 48],
    [67, 0, 100, 47],
    [168, 0, 84, 47],
  ])
  expect(replay(60)).toEqual(base)
  expect(replay(120)).toEqual(base)
})

// 地図の人型、戸、位置と向きは生成したまま。試験用の荷物から取り出す武具だけを変える。
function exchange(g: Game, names: string[]) {
  const p = g.player
  if (p.items.some((s) => s.slot === 'hand' && s.item === names[0])) return
  const bag: Prop = {
    ...pos(p),
    id: 'supply',
    kind: 'bag',
    name: '置いた荷',
    hp: 1,
    w: 0.35,
    h: 0.35,
    items: names.map((item) => stack('spare-' + item, item, item === 'arrow' ? 6 : 1)),
  }
  addProp(g, bag)
  for (const s of p.items)
    if (s.slot === 'hand' || s.slot === 'off' || s.slot === 'back') transfer(g, s.id, bag)
  for (const item of names) {
    const id = 'spare-' + item
    transfer(g, id, bag)
    if (item !== 'arrow') equip(g, id)
  }
}
for (const job of ['従士', '弓兵', '工兵', '修道騎士'] as const)
  test('C03　橋詰で盾、手斧、短弓、鉄槌を持ち替える ' + job, () => {
    for (const name of ['sword', 'axe', 'bow', 'mace']) {
      const { g, gate, walker } = bridge(job)
      const p = g.player
      const distance = name === 'bow' ? 5 : 0.9
      Object.assign(
        p,
        name === 'axe'
          ? { ...pos(gate), y: gate.y + 1 }
          : { ...pos(walker), x: walker.x - distance },
      )
      expect(blocked(g, p)).toBe(false)
      exchange(g, name === 'sword' ? [name, 'shield'] : name === 'bow' ? [name, 'arrow'] : [name])
      expect(validLoadout(p.items)).toBe(true)
      expect(p.items.find((s) => s.slot === 'hand')?.item).toBe(name)
      const arrows = () =>
        p.items.filter((s) => s.item === 'arrow').reduce((n, s) => n + s.count, 0)
      const before = arrows()
      const stable = job === '弓兵' ? 17 : 24
      for (let i = 1; i <= 31; i++) {
        step(
          g,
          input(
            name === 'axe' ? gate : walker,
            name === 'bow' ? i === stable + 1 : name !== 'sword' && i === 1,
            name === 'sword' || (name === 'bow' && i <= stable + 1),
          ),
        )
        if (name === 'bow' && i === stable - 1) expect(p.angle).not.toBe(0)
        // 安定した一枚を見てから放つ。17・24 tick目に初めて水平になる。
        if (name === 'bow' && i === stable) {
          expect(p.angle).toBe(0)
          expect(arrows()).toBe(before)
        }
        if (name === 'bow' && i === stable + 1) {
          expect(p.angle).toBe(0)
          expect(g.shots[0]!.dy).toBe(0)
          expect(arrows()).toBe(before - 1)
          expect(p.stamina).toBe(82)
        }
        if (name === 'mace' && i === 13) {
          expect(walker.hit).toBe(6)
          expect(walker.stun).toBe(job === '修道騎士' ? 24 : 12)
        }
      }
      expect(p.hp).toBe(100)
      if (name === 'sword') {
        expect(p.items.find((s) => s.slot === 'off')?.wear).toBe(39)
        expect(p.stamina).toBe(job === '従士' ? 85 : 80)
      }
      expect(gate.hp).toBe(name === 'axe' ? (job === '工兵' ? 25 : 30) : 40)
      expect(walker.hp).toBe(name === 'mace' ? 20 : name === 'bow' ? 18 : 60)
    }
  })
