import { test, expect } from 'vitest'
import { stack } from '../src/game/catalog'
import { step } from '../src/game/simulation'
import type { Game } from '../src/game/model'
import { parse } from '../src/save/check'
import { room, foe, input } from './ranks'
import { defend } from '../src/game/strikes'
import { swap } from '../src/game/inventory'
import { missile } from '../src/view/aim'
import { grip } from '../src/view/arms'
import { transport } from '../src/game/transport'

function advance(g: Game, n: number) {
  for (let i = 0; i < n; i++) step(g, input)
}
function draw(g: Game, n: number) {
  for (let i = 0; i < n; i++) step(g, { ...input, guard: true })
}
function equipped(weapon: string, ammo?: string) {
  const g = room()
  const tool = { ...stack('equipped', weapon), slot: 'hand' as const }
  g.player.items = [tool, { ...stack('pack', 'bag'), slot: 'bag' }]
  if (ammo) g.player.items.push(stack('shaft', ammo))
  return { g, p: g.player, tool }
}

for (const [name, hp, reduction] of [
  ['元衛兵', 80, 0.5],
  ['黒騎士', 115, 0.75],
] as const)
  test('07A・08C　' + name + 'へ肩をかすめる矢も飛来方向で正面120度を見分ける', () => {
    for (const [weapon, ammo, damage] of [
      ['bow', 'arrow', 42],
      ['longbow', 'arrow', 58],
      ['crossbow', 'bolt', 68],
      ['javelin', undefined, 50],
    ] as const) {
      for (const side of [-1, 1]) {
        const { g } = equipped(weapon, ammo)
        draw(g, 120)
        g.actors.push({ ...foe('sentry', name, 6, side * 0.32), stun: 50, hp })
        step(g, { ...input, guard: true, attack: true })
        expect(g.shots).toHaveLength(1)
        const data = JSON.stringify(g)
        for (const turn of [-90, -60.01, -60, 0, 60, 60.01, 90, 180]) {
          const restored = parse(data)
          const target = restored.actors[0]!
          // 射手は離れ、矢が到着する前に標的の向きが変わる。
          restored.player.y += 14
          target.angle = Math.PI + (turn * Math.PI) / 180
          advance(restored, 12)
          const factor =
            Math.abs(turn) <= 60 ? 1 - reduction * (weapon === 'crossbow' ? 0.5 : 1) : 1
          expect(hp - target.hp, [weapon, turn, side].join('/')).toBe(Math.ceil(factor * damage))
        }
      }
    }
  })
function blow(g: Game) {
  g.actors.push({ ...foe('attacker', '歩く死者', 1), windup: 1, combat: { victim: 'player' } })
}
function reload() {
  const { g, p, tool } = equipped('crossbow', 'bolt')
  draw(g, 95)
  expect(p.combat?.aim).toBe(95)
  expect(tool.loaded).toBeFalsy()
  return { g, p, tool }
}
function unloaded(g: Game) {
  const p = g.player
  expect(p.items.find((s) => s.item === 'crossbow')?.loaded).toBeFalsy()
  expect(p.items.find((s) => s.item === 'bolt')?.count).toBe(1)
  expect(p.guard).toBe(false)
  expect(p.combat?.aim).toBe(0)
  expect(g.notice).not.toBe('太矢を装填した')
}
test('07B・18　96刻目に敵の打撃・崩落を受けると装填を中断し、太矢を残す', () => {
  for (const hit of ['打撃', '崩落']) {
    const { g, p } = reload()
    if (hit === '打撃') blow(g)
    else
      g.props.push({
        x: p.x,
        y: p.y,
        floor: 0,
        id: 'roof',
        kind: 'roof',
        hp: 60,
        supports: [],
        falls: 96,
        w: 1,
        h: 1,
        items: [],
        name: '屋根',
      })
    draw(g, 1)
    expect(p.hp).toBeCloseTo(hit === '打撃' ? 84 : 80)
    unloaded(g)
    unloaded(parse(JSON.stringify(g)))
  }
})
test('07B　95刻目から再開して装填を完了し、次の被弾では太矢を失わない', () => {
  const g = parse(JSON.stringify(reload().g)),
    p = g.player
  draw(g, 1)
  const tool = p.items.find((s) => s.item === 'crossbow')!
  expect(tool.loaded).toBe(true)
  expect(p.items.some((s) => s.item === 'bolt')).toBe(false)
  blow(g)
  draw(g, 1)
  expect(p.hp).toBeCloseTo(84)
  expect(tool.loaded).toBe(true)
})
test('07B　走行開始で装填を中断する。歩きながらの装填や装填後の照準は可能', () => {
  const { g, p, tool } = reload(),
    x = p.x
  step(g, { ...input, guard: true, x: 1, run: true })
  expect(p.x - x).toBeCloseTo(4.3 / 30)
  expect(p.running).toBe(true)
  unloaded(g)
  draw(g, 95)
  expect(tool.loaded).toBeFalsy()
  step(g, { ...input, guard: true, x: 1 })
  expect(tool.loaded).toBe(true)
  step(g, { ...input, guard: true, x: 1, run: true })
  expect(p.running).toBe(false)
  expect(p.guard).toBe(true)
})
test('07B　装填の途中で押し返すと構え直し、硬直の間は装填しない', () => {
  const { g, p, tool } = reload()
  step(g, { ...input, push: true, guard: true })
  unloaded(g)
  expect(p.cooldown).toBe(12)
  draw(g, 12)
  expect(tool.loaded).toBeFalsy()
  expect(p.combat?.aim).toBe(1)
})
test('07B・23　装填完了の直前に倒れたら弩と未使用の太矢が別々に死亡袋へ残る', () => {
  const { g, p } = reload()
  p.hp = 1
  blow(g)
  draw(g, 1)
  const copy = parse(JSON.stringify(g))
  expect(copy.player.hp).toBe(0)
  const bag = copy.props.find((b) => b.name === '死亡袋')!
  expect(bag.items.find((s) => s.item === 'crossbow')?.loaded).toBeFalsy()
  expect(bag.items.find((s) => s.item === 'bolt')?.count).toBe(1)
})

test('07・10A　盾が割れたら剣だけで受け、刃まで壊れたらどちらも使えない', () => {
  for (const shield of ['shield', 'buckler']) {
    const { g, p, tool } = equipped('sword')
    const cover = { ...stack('cover', shield), slot: 'off' as const, wear: 1 }
    p.items.push(cover)
    draw(g, 1)
    const attacker = foe('enemy', '歩く死者', 1)
    expect(defend(g, attacker, 16)).toBe(true)
    expect(cover.wear).toBe(0)
    expect(p.hp).toBe(100)
    expect(p.stamina).toBe(shield === 'shield' ? 85 : 81)
    draw(g, 1)
    expect(defend(g, attacker, 16)).toBe(true)
    expect(p.hp).toBe(92)
    expect(p.stamina).toBe(shield === 'shield' ? 65 : 61)
    expect(grip(p, 'sword').guard).toBe(true)
    tool.wear = 0
    draw(g, 1)
    expect(grip(p, 'sword').guard).toBe(false)
    const hp = p.hp
    expect(defend(g, attacker, 16)).toBe(false)
    expect(hp - p.hp).toBe(16)
  }
})

test('07B　投槍を構えたままなら盾で受け、投げる刻と戻り中は受けられない', () => {
  for (const attack of [0, 1, 2]) {
    const { g, p } = equipped('javelin')
    const cover = { ...stack('cover', 'shield'), slot: 'off' as const, wear: 1 }
    p.items.push(cover)
    draw(g, 19)
    blow(g)
    g.actors[0]!.windup = attack === 2 ? 2 : 1
    step(g, { ...input, guard: true, attack: attack !== 0 })
    if (attack === 2) draw(g, 1)
    expect(cover.wear).toBe(attack ? 1 : 0)
    expect(p.hp).toBe(attack ? 84 : 100)
    expect(p.guard).toBe(!attack)
  }
})
test('07　盾を正面120度の端で崩されると15刻動けず、直後の16刻目に退ける', () => {
  for (const turn of [-60, 60, -60.01, 60.01]) {
    const { g, p } = equipped('sword')
    p.items.push({ ...stack('cover', 'shield'), slot: 'off' })
    draw(g, 1)
    p.stamina = 0
    const angle = (turn * Math.PI) / 180
    defend(g, foe('attacker', '歩く死者', Math.cos(angle), Math.sin(angle)), 16)
    const x = p.x,
      retreat = { ...input, x: -1 }
    if (Math.abs(turn) === 60) {
      expect(p.stun).toBe(15)
      for (let i = 0; i < 15; i++) step(g, retreat)
      expect(p.x).toBe(x)
    }
    step(g, retreat)
    expect(x - p.x).toBeCloseTo(2.2 / 30)
  }
})
test('07B・10A　壊れた射撃武器を持ったまま右を押しても照準や構えが出ない', () => {
  for (const id of ['bow', 'longbow', 'crossbow', 'sling', 'javelin']) {
    const { g, p, tool } = equipped(id)
    expect(missile(p)?.id).toBe(id)
    tool.wear = 0
    draw(g, 1)
    expect(missile(p)).toBeUndefined()
    expect(grip(p, id).guard).toBe(false)
  }
})

test('06・07　振りかぶった直後に武器を交換したら戻りと消費を残し、新しい武器は振りかぶらない', () => {
  const { g, p } = equipped('poleaxe')
  p.items.push({ ...stack('other', 'greatsword'), slot: 'back' })
  const target = { ...foe('foe', '歩く死者', 1), stun: 90 }
  g.actors.push(target)
  step(g, { ...input, attack: true })
  advance(g, 12)
  expect(p.windup).toBe(3)
  const remaining = p.cooldown!,
    stamina = p.stamina
  swap(g)
  expect(p.items.find((s) => s.slot === 'hand')?.item).toBe('greatsword')
  expect(p.combat?.swing).toBeUndefined()
  expect(p.windup).toBe(0)
  expect(p.cooldown).toBe(remaining)
  expect(p.stamina).toBe(stamina)
  const saved = parse(JSON.stringify(g))
  step(saved, { ...input, attack: true })
  expect(saved.player.cooldown).toBe(remaining - 1)
  expect(saved.player.combat?.swing).toBeUndefined()
  advance(saved, remaining - 1)
  expect(saved.actors[0]?.hp).toBe(60)
  expect(saved.player.cooldown).toBe(0)
  step(saved, { ...input, attack: true })
  expect(saved.player.combat?.swing?.id).toBe('other')
})
test('06・10B　振りかぶり中に荷車を握るには一度背にしまう。舟の乗降でも攻撃は再開しない', () => {
  for (const kind of ['cart', 'boat'] as const) {
    const { g, p } = equipped('axe')
    const vehicle = {
      x: p.x + (kind === 'cart' ? 1.25 : 0),
      y: p.y + (kind === 'boat' ? 1 : 0),
      floor: 0,
      id: kind,
      kind,
      name: kind === 'cart' ? '荷車' : '川舟',
      hp: 60,
      w: 1.5,
      h: 1.1,
      items: [],
      stage: 1,
      angle: 0,
    }
    g.props.push(vehicle)
    if (kind === 'boat')
      g.props.push({ ...vehicle, id: 'pier', kind: 'sign', name: '桟橋', y: p.y })
    step(g, { ...input, attack: true })
    expect(p.windup).toBe(10)
    const remaining = p.cooldown
    const board = () => transport(g, vehicle)[0]!.start()
    if (kind === 'cart') {
      board()
      expect(p.ride).toBeUndefined()
      expect(p.windup).toBe(10)
      swap(g)
    }
    board()
    expect(p.ride).toBe(vehicle.id)
    expect(p.combat?.swing).toBeUndefined()
    expect(p.windup).toBe(0)
    expect(p.cooldown).toBe(remaining)
    transport(g, vehicle)[0]!.start()
    expect(p.ride).toBeUndefined()
    // 旧記録で攻撃を取り消した後の振りかぶりが残っていた場合。
    p.windup = 9
    const restored = parse(JSON.stringify(g))
    step(restored, input)
    expect(restored.player.windup).toBe(0)
    expect(restored.player.cooldown).toBe(remaining! - 1)
  }
})
