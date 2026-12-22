import { expect, test } from 'vitest'
import ecology from '../data/ecology.json'
import { stack, mass } from '../src/game/catalog'
import { contacts } from '../src/game/contacts'
import { accessible, swap, transfer } from '../src/game/inventory'
import { type Actor, type Game, type Prop, pos } from '../src/game/model'
import { choices } from '../src/ui/interact'
import { step } from '../src/game/simulation'
import { defend, forward, projectiles } from '../src/game/strikes'
import { parse } from '../src/save/check'
import { savedVillage } from './saveFixture'

function field(item: string) {
  const g = savedVillage()
  g.actors = []
  g.props = []
  g.player.items = [
    { ...stack('bag', 'bag'), slot: 'bag' },
    { ...stack('tool', item), slot: 'hand' },
  ]
  return g
}
function run(g: Game, n: number, attack = false, guard = false) {
  for (let tick = 0; tick < n; tick++)
    step(g, {
      x: 0,
      y: 0,
      guard,
      attack: !tick && attack,
      run: false,
      push: false,
      aim: forward(g.player, 0, 4),
    })
}
function foe(g: Game, id: string, d: number, angle = 0) {
  const home = forward(g.player, angle, d)
  const a: Actor = {
    ...home,
    home,
    id,
    angle: Math.PI,
    stun: 100,
    hp: 60,
    name: '歩く死者',
    items: [],
  }
  g.actors.push(a)
  return a
}
function wall(g: Game, kind: Prop['kind'], d = 1) {
  const b: Prop = {
    ...forward(g.player, 0, d),
    kind,
    w: 0.18,
    h: kind === 'post' ? 0.18 : 1.2,
    hp: kind === 'window' ? 48 : 60,
    items: [],
    id: 'wood',
    name: kind,
  }
  if (kind === 'window') b.barred = b.reinforced = true
  g.props.push(b)
  return b
}

test('05・C03　工兵の手斧だけが木戸と木壁に15。耐久は一撃で1', () => {
  for (const job of ['従士', '工兵', '修道騎士', '弓兵'] as const)
    for (const id of ['axe', 'poleaxe'])
      for (const kind of ['door', 'wall', 'window', 'post', 'stone'] as const) {
        const g = field(id)
        g.player.job = job
        const part = wall(g, kind, 0.58)
        const damage =
          kind === 'stone'
            ? 0
            : id === 'poleaxe'
              ? 18
              : job === '工兵' && (kind === 'door' || kind === 'wall')
                ? 15
                : 10
        const hp = part.hp,
          wear = g.player.items[1]!.wear
        run(g, 40, true)
        expect(hp - part.hp, [job, id, kind].join('/')).toBe(damage)
        expect(wear - g.player.items[1]!.wear).toBe(damage ? 1 : 0)
      }
})

test('07　正面の細い支柱は手斧の有効角を跨ぐ。手前の石積みと射程外では当たらない', () => {
  for (const d of [1, 1.43, 1.45]) {
    const g = field('axe')
    const post = wall(g, 'post', d)
    run(g, 30, true)
    expect(post.hp).toBe(d > 1.44 ? 60 : 50)
  }
  const g = field('axe')
  const post = wall(g, 'post')
  const stone = wall(g, 'stone', 0.62)
  stone.id = 'pier'
  run(g, 30, true)
  expect(post.hp).toBe(60)
  expect(stone.hp).toBe(60)
})

for (const [id, damage] of [
  ['sword', 32],
  ['greatsword', 46],
  ['poleaxe', 56],
] as const)
  test('24A　二体なら耐久2、刃の最後の一回は近い相手から　' + id, () => {
    for (const wear of [1, 2, 4])
      for (const tie of [true, false]) {
        const g = field(id)
        const tool = g.player.items[1]!
        tool.wear = wear
        const far = foe(g, tie ? 'z' : 'a', 1.4)
        const near = foe(g, tie ? 'a' : 'z', tie ? 1.4 : 0.78)
        run(g, 40, true)
        expect(near.hp).toBe(60 - damage)
        expect(far.hp).toBe(wear === 1 ? 60 : 60 - damage / 2)
        expect(tool.wear).toBe(Math.max(0, wear - 2))
      }
  })

test('24A　旧記録で一体斬ってから次の有効tickに進む。使い切った刃は復活しない', () => {
  for (const wear of [1, 2]) {
    const g = field('sword')
    const sword = g.player.items[1]!
    sword.wear = wear
    foe(g, 'first', 1, -0.6)
    foe(g, 'next', 1, 0.6)
    run(g, 8, true)
    expect(g.player.combat?.swing?.hits).toEqual(['first'])
    expect(sword.wear).toBe(wear - 1)
    const loaded = parse(JSON.stringify(g))
    run(g, 16)
    run(loaded, 16)
    expect(loaded).toEqual(g)
    expect(loaded.actors.map((a) => a.hp)).toEqual([28, wear === 1 ? 60 : 44])
    expect(sword.wear).toBe(0)
  }
})

test('07B　補強窓の矢と太矢。読み直し後に板を割って回収し、同じ射手から二重取得できない', () => {
  for (const item of ['bow', 'crossbow']) {
    const g = field(item)
    const ammo = item === 'bow' ? 'arrow' : 'bolt'
    g.player.items.push({ ...stack('chop', 'axe'), slot: 'back' }, stack('shaft', ammo, 2))
    wall(g, 'window')
    run(g, item === 'bow' ? 24 : 107, false, true)
    run(g, 1, true, true)
    run(g, 26)
    expect(g.player.items.find((i) => i.item === ammo)?.count).toBe(1)
    const h = parse(JSON.stringify(g))
    const drop = h.props.find((b) => b.pin?.face === 'wood')!
    expect(drop?.shaft).toBe(1)
    expect(accessible(h, drop)).toBe(true)
    swap(h)
    for (let i = 0; i < 3; i++) run(h, 30, true)
    expect(h.props[0]).toMatchObject({ hp: 24, reinforced: false })
    expect(drop.pin).toBeUndefined()
    expect(drop.shaft).toBe(0.13)
    const found = drop.items[0]!
    transfer(h, found.id, drop)
    transfer(h, found.id, drop)
    expect(h.props).not.toContain(drop)
    expect(h.player.items.find((i) => i.item === ammo)?.count).toBe(2)
  }
})

test('07B　窓の上端へ刺さった軸だけは補強を外しても残る', () => {
  const g = field('axe')
  wall(g, 'window')
  g.shots = [{ ...pos(g.player), item: 'bow', z: 2.21, dx: 1, dy: 0, dz: 0, range: 18 }]
  projectiles(g)
  const arrow = g.props[1]!
  for (let i = 0; i < 3; i++) run(g, 30, true)
  expect(g.props[0]!.barred).toBe(false)
  expect(arrow.shaft).toBe(2.21)
  expect(arrow.pin?.face).toBe('wood')
})

test('07B　交換前の弩の装填は破棄し、完了後の太矢は持ち替えと保存で減らない', () => {
  const g = field('crossbow')
  g.player.items.push({ ...stack('backup', 'sword'), slot: 'back' }, stack('ammo', 'bolt'))
  const grams = mass(g.player.items)
  run(g, 95, false, true)
  swap(g)
  swap(g)
  run(g, 95, false, true)
  expect(g.player.items[1]!.loaded).toBeFalsy()
  run(g, 1, false, true)
  expect(g.player.items[1]!.loaded).toBe(true)
  expect(mass(g.player.items)).toBe(grams)
  swap(g)
  const saved = parse(JSON.stringify(g))
  swap(saved)
  run(saved, 11, false, true)
  run(saved, 1, true, true)
  expect(saved.shots).toHaveLength(1)
  expect(mass(saved.player.items)).toBe(grams - 70)
  expect(saved.player.items[1]!.wear).toBe(44)
})

test('07B・24A　投槍の最後の一投で倒した相手の遺品と足元の槍を別々に回収', () => {
  const g = field('javelin')
  g.player.items[1]!.wear = 1
  const body = foe(g, 'runner', 1)
  Object.assign(body, { name: '走る死者', hp: 44, items: [stack('prize', 'knife')] })
  run(g, 18, false, true)
  run(g, 3, true, true)
  expect(body.hp).toBe(0)
  const saved = parse(JSON.stringify(g))
  const drop = saved.props.find((p) => p.shaft)!
  expect(pos(drop)).toEqual(pos(body))
  expect(drop.items[0]).toMatchObject({ id: 'tool', wear: 0 })
  transfer(saved, 'tool', drop)
  const find = choices(saved, saved.actors[0]!, (box) => transfer(saved, 'prize', box))[0]!
  find.start()
  find.start()
  expect(saved.player.items.map((s) => s.id)).toEqual(['bag', 'tool', 'prize'])
  expect(saved.actors[0]!.items).toEqual([])
  expect(saved.props).toEqual([])
  expect(parse(JSON.stringify(saved))).toEqual(saved)
})

test('07・08A・10A　盾と武器受けは正面のみ。重撃の残りと防具の耐久、崩れを区別', () => {
  for (const [shield, arc, cost] of [
    ['shield', 60, 15],
    ['buckler', 40, 19],
    ['', 40, 20],
  ] as const)
    for (const side of [arc, arc + 1])
      for (const heavy of [true, false]) {
        const g = field('sword')
        const p = g.player
        p.items.push(
          { ...stack('shirt', 'linen'), slot: 'body' },
          { ...stack('mail', 'mail'), slot: 'armor' },
          { ...stack('cap', 'helmet'), slot: 'head' },
        )
        if (shield) p.items.push({ ...stack('cover', shield), slot: 'off' })
        const foeAt = foe(g, 'enemy', 1, (side * Math.PI) / 180)
        run(g, 1, false, true)
        const success = side === arc && (!heavy || !!shield)
        expect(defend(g, foeAt, heavy ? 30 : 21, heavy)).toBe(success)
        const blocked = success && !!shield && !heavy
        expect(p.hp).toBe(blocked ? 100 : success ? (heavy ? 94 : 98) : heavy ? 79 : 88)
        expect(p.stamina).toBe(100 - (success ? (heavy ? 40 : cost) : 0))
        expect(p.items.find((s) => s.slot === 'armor')!.wear).toBe(blocked ? 70 : 69)
        expect(p.items.find((s) => s.slot === 'head')!.wear).toBe(blocked ? 45 : 44)
        if (shield)
          expect(p.items.find((s) => s.slot === 'off')!.wear).toBe(
            (shield === 'shield' ? 40 : 28) - Number(success),
          )
      }
  const g = field('sword')
  run(g, 1, false, true)
  g.player.stamina = 19
  expect(defend(g, foe(g, 'enemy', 1), 16)).toBe(false)
  expect(g.player).toMatchObject({ stamina: 19, stun: 15, guard: false, hp: 84, bleeding: true })
})

test('25　複数命中する三武器で16種を一体ずつ倒す手数と耐久', () => {
  const foes = [
    { name: '歩く死者', hp: 60 },
    { name: '走る死者', hp: 44 },
    { name: '這う死者', hp: 32 },
    { name: '元衛兵', hp: 80 },
    ...ecology.species,
  ]
  for (const [id, power] of [
    ['sword', 32],
    ['poleaxe', 56],
    ['greatsword', 46],
  ] as const)
    for (const { name, hp } of foes) {
      const g = field(id),
        a = foe(g, 'foe', 1)
      Object.assign(a, { name, hp, stun: 1000 })
      const hits = Math.ceil(
        hp / Math.ceil(power * (name === '黒騎士' ? 0.25 : name === '元衛兵' ? 0.5 : 1)),
      )
      const weapon = g.player.items[1]!,
        wear = weapon.wear
      for (let i = 0; i < hits; i++) {
        expect(a.hp, id + name).toBeGreaterThan(0)
        g.player.stamina = 100
        run(g, 40, true)
      }
      expect(a.hp, id + name).toBe(0)
      expect(weapon.wear).toBe(wear - hits)
    }
})

test('20C　手斧が角に当たったら、どの向きでも木片は同じ打撃につき一度', () => {
  let missing = 0
  for (let i = 0; i < 36; i++) {
    const g = field('axe'),
      p = g.player
    const post = wall(g, 'post')
    Object.assign(post, forward(p, (i * Math.PI) / 18, 1))
    for (let tick = 0; tick < 15; tick++)
      step(g, {
        x: 0,
        y: 0,
        run: false,
        push: false,
        attack: tick === 0,
        guard: false,
        aim: pos(post),
      })
    expect(post.hp).toBe(50)
    const wood = contacts(g).filter((hit) => hit.material === 'wood')
    if (wood.length !== 1) missing++
    else
      expect(Math.max(Math.abs(wood[0]!.x - post.x), Math.abs(wood[0]!.y - post.y))).toBeCloseTo(
        0.09,
      )
  }
  expect(missing).toBe(0)
})
