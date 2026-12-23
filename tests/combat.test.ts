import { generatorVersion } from '../src/world/version'
import { mkdirSync, writeFileSync } from 'node:fs'
import { afterAll, expect, test } from 'vitest'
import { audibility, fight } from '../src/game/combat'
import { stack } from '../src/game/catalog'
import { kit } from './journey'
import { distance, pos, sound, type Game, type Prop, type Actor } from '../src/game/model'
import design from '../data/design.json' with { type: 'json' }
import ecology from '../data/ecology.json' with { type: 'json' }
const origin = { x: 510, y: 1510, floor: 0 }
const aim = { ...origin, x: 530 }
function game(name = '歩く死者', d = 1): Game {
  const at = { ...origin, x: origin.x + d }
  const actor: Actor = { ...at, home: at, id: 'a', hp: 60, name, angle: Math.PI, items: [] }
  return {
    actors: [actor],
    houses: [],
    props: [],
    roads: [],
    spawn: origin,
    seed: 1,
    schemaVersion: 1,
    generatorVersion,
    tick: 0,
    serial: 0,
    time: 79200,
    weather: '晴れ',
    player: {
      ...origin,
      id: 'p',
      angle: 0,
      job: '従士',
      hp: 100,
      stamina: 100,
      regen: 0,
      water: 65,
      food: 60,
      wet: 0,
      cold: 0,
      bleeding: false,
      crouch: false,
      rest: 0,
      items: kit('従士'),
    },
    noises: [],
    shots: [],
    visited: [],
    marks: [],
    quick: [],
    notice: '',
    until: 0,
  }
}
function advance(
  g: Game,
  n: number,
  input: { attack?: boolean; guard?: boolean; push?: boolean } = {},
) {
  for (let i = 0; i < n; i++) {
    g.tick++
    fight(g, { aim, guard: !!input.guard, attack: !!input.attack && !i, push: !!input.push && !i })
  }
}
function door(g: Game, d = 0.5): Prop {
  const prop: Prop = {
    ...origin,
    id: 'd',
    x: origin.x + d,
    kind: 'door',
    hp: 40,
    name: '戸',
    items: [],
    w: 0.1,
    h: 2,
  }
  g.props.push(prop)
  return prop
}
function equip(g: Game, item: string) {
  const tool = stack('weapon', item)
  tool.slot = 'hand'
  g.player.items = [tool]
  return tool
}
test('予備動作、盾と背後、職の消費を分ける', () => {
  for (const [facing, job, cost] of [
    [true, '従士', 15],
    [true, '工兵', 20],
    [false, '従士', 0],
  ] as const) {
    const g = game()
    g.player.job = job
    advance(g, 19, { guard: true })
    expect(g.player.hp).toBe(100)
    g.tick++
    fight(g, { aim: facing ? aim : { ...origin, x: 500 }, guard: true, push: false, attack: false })
    expect(g.player.stamina).toBe(100 - cost)
    expect(g.player.hp).toBe(facing ? 100 : 87)
  }
})
test('壁越しの打撃を止める。戸の破壊は5回で一度だけ', () => {
  const g = game()
  const gate = door(g)
  advance(g, 32, { attack: true })
  expect(g.player.hp).toBe(100)
  expect(g.actors[0]!.hp).toBe(60)
  for (let i = 0; i < 6; i++) {
    sound(g, g.player, '鐘', 32)
    advance(g, 55)
  }
  expect(gate.hp).toBe(0)
  expect(g.noises.filter((s) => s.name === '板が割れる')).toHaveLength(1)
})
test('音は戸の枚数で減衰し、目撃中は鐘に惑わされない', () => {
  const g = game('歩く死者', 5)
  const a = g.actors[0]!
  sound(g, g.player, '鐘', 32)
  const n = g.noises[0]!
  expect(audibility(g, a, n)).toBe(27)
  const panel = door(g)
  expect(audibility(g, a, n)).toBe(22)
  panel.open = true
  sound(g, { ...origin, x: 521 }, '鐘', 32)
  advance(g, 1)
  expect(a.target).toEqual(pos(g.player))
})
test('片手剣の一振りを保存から再開、各対象の命中は一度、二人目は半減', () => {
  const g = game()
  const a = g.actors[0]!
  g.actors.push({ ...a, id: 'b', x: a.x + 0.2 })
  advance(g, 9, { attack: true })
  const copy = structuredClone(g)
  advance(g, 8, { push: true })
  advance(copy, 8, { push: true })
  expect(copy).toEqual(g)
  expect(g.player.stamina).toBe(84)
  expect(g.actors.map((b) => b.hp)).toEqual([28, 44])
})
test('工兵と修道騎士の補正は指定武器に限定', () => {
  for (const [job, damage, stun] of [
    ['工兵', 15, 12],
    ['修道騎士', 10, 24],
  ] as const) {
    const g = game()
    const panel = door(g)
    g.player.job = job
    equip(g, 'axe')
    advance(g, 14, { attack: true })
    expect(panel.hp).toBe(40 - damage)
    const m = game()
    m.player.job = job
    equip(m, 'mace')
    advance(m, 13, { attack: true })
    expect(m.actors[0]!.stun).toBe(stun)
  }
})
test('弓兵の短弓は17 tickで安定し、放った矢は閉じた扉に止まる', () => {
  const g = game('元衛兵', 8)
  g.player.job = '弓兵'
  g.player.items = kit('弓兵')
  door(g, 3)
  advance(g, 16, { guard: true })
  expect(g.player.angle).not.toBe(0)
  advance(g, 1, { guard: true })
  expect(g.player.angle).toBe(0)
  advance(g, 1, { guard: true, attack: true })
  expect(g.shots[0]!.dy).toBe(0)
  advance(g, 10)
  expect(g.shots).toHaveLength(0)
  expect(g.actors[0]!.hp).toBe(60)
  expect(g.props.filter((b) => b.items[0]?.item === 'arrow')).toHaveLength(1)
  expect(g.noises.map((s) => s.radius)).toEqual(expect.arrayContaining([2, 5]))
})
test('装填と投槍の回収で所有を複製しない', () => {
  const g = game('歩く死者', 10)
  const crossbow = equip(g, 'crossbow')
  g.player.items.push(stack('ammo', 'bolt', 2))
  advance(g, 95, { guard: true })
  expect(crossbow.loaded).toBeFalsy()
  advance(g, 1, { guard: true })
  expect(crossbow.loaded).toBe(true)
  expect(g.player.items[1]!.count).toBe(1)
  advance(g, 20, { guard: true, attack: true })
  expect(crossbow.loaded).toBe(false)
  const j = game()
  const spear = equip(j, 'javelin')
  advance(j, 20, { guard: true, attack: true })
  expect(j.player.items).toHaveLength(0)
  expect(j.props.flatMap((b) => b.items)).toEqual([spear])
  expect(spear.wear).toBe(24)
})
test('軍馬は音の方向へ突進、途中で追尾せず再読込でも二重に衝突しない', () => {
  const g = game('首のない軍馬', 7)
  sound(g, g.player, '着地', 12)
  advance(g, 29)
  const b = structuredClone(g)
  advance(g, 55)
  advance(b, 55)
  expect(b).toEqual(g)
  expect(g.player.hp).toBe(73)
  expect(g.actors[0]!.cooldown).toBeGreaterThan(0)
})
test('視線は18 tick続くと減速、遮蔽30 tickで解除', () => {
  const g = game('バジリスク', 4)
  advance(g, 3 + 24 + 17)
  expect(g.player.slow).toBe(false)
  advance(g, 1)
  expect(g.player.slow).toBe(true)
  door(g)
  advance(g, 29)
  expect(g.player.slow).toBe(true)
  advance(g, 1)
  expect(g.player.slow).toBe(false)
})
test('バジリスクに背を向けていれば、視線を浴びても足は鈍らない', () => {
  const g = game('バジリスク', 4)
  const away = { x: origin.x - 5, y: origin.y, floor: 0 }
  for (let i = 0; i < 60; i++) {
    g.tick++
    fight(g, { aim: away, attack: false, guard: false, push: false })
    g.player.hp = 100
  }
  expect(g.player.slow).toBe(false)
})
test('トロールが食べるのは地面の魚1尾だけ', () => {
  const g = game('トロール', 5)
  for (const kind of ['cart', 'bag'] as const)
    g.props.push({
      ...origin,
      x: 515,
      kind,
      id: kind,
      hp: 60,
      w: 1,
      h: 1,
      name: '荷',
      items: [stack(kind + '-fish', 'fish', 2)],
    })
  advance(g, 9)
  const copy = structuredClone(g)
  advance(copy, 300)
  expect(copy.props.map((p) => p.items[0]!.count)).toEqual([2, 1])
})
const foes = ['歩く死者', '元衛兵', '走る死者', '這う死者', ...ecology.species.map((s) => s.name)]
// 全試行を終えたときだけ、実測した損傷と判定理由を1組1行で残す。
const conditions = ['正面', '側面', '遮蔽', '消耗']
const results: string[][] = []
afterAll(() => {
  if (results.length !== 256) return
  expect(new Set(results.map(([weapon, enemy]) => weapon + '・' + enemy)).size).toBe(256)
  mkdirSync('coverage', { recursive: true })
  const rows = [['武器', '地上の敵', ...conditions], ...results]
  writeFileSync('coverage/combat.csv', rows.map((row) => row.join(',')).join('\n') + '\n')
})
for (const w of design.weapons) {
  test(w.name + ' × 全16種の地上姿勢、正面と側面、戸越し、消費不足', () => {
    for (const name of foes) {
      const row = [w.name, name]
      for (const condition of conditions) {
        const ranged = w.kind === 'ranged'
        const g = game(name, ranged ? 3 : 1),
          a = g.actors[0]!
        a.hp = 200
        a.stun = 200
        if (condition === '側面') a.angle = Math.PI / 2
        const panel = condition === '遮蔽' ? door(g) : undefined
        if (condition === '消耗') g.player.stamina = 0
        const tool = equip(g, w.id)
        if (w.ammo && w.id !== 'javelin') g.player.items.push(stack('ammo', w.ammo))
        if (ranged) advance(g, 150, { guard: true })
        advance(g, 40, { guard: ranged, attack: true })
        const hit = condition === '正面' || condition === '側面'
        const armored = name === '元衛兵' || name === '黒騎士'
        const reduced =
          condition === '正面' &&
          armored &&
          !['hammer', 'mace', 'staff', 'club', 'sling'].includes(w.id)
        const reduction = reduced
          ? (name === '元衛兵' ? 0.5 : 0.75) * (w.id === 'crossbow' ? 0.5 : 1)
          : 0
        const damage = w.id === 'hammer' && name === '元衛兵' ? 44 : w.damage
        const timber = w.id === 'axe' ? 10 : w.id === 'poleaxe' ? 18 : 0
        let cause = '間合い内に命中'
        if (panel) cause = timber ? '戸のみ損傷' + timber : ranged ? '戸に着弾' : '戸が遮る'
        else if (!hit) cause = '持久力不足'
        else if (reduced) cause = '正面の鎧で' + reduction * 100 + '％軽減'
        else if (w.id === 'hammer' && name === '元衛兵') cause = '戦鎚の対衛兵補正'
        else if (armored) cause = condition === '側面' ? '正面の鎧を回避' : '打撃は鎧の軽減なし'
        const reason = [w.name, name, condition, cause].join('・')
        if (panel) expect(panel.hp, reason).toBe(40 - timber)
        if (condition === '消耗') expect(g.notice, reason).toBe('持久力が足りない')
        expect(a.hp, reason).toBe(hit ? 200 - Math.ceil(damage * (1 - reduction)) : 200)
        expect(tool.wear, reason).toBe(
          w.durability -
            (hit || (condition === '遮蔽' && (ranged || ['axe', 'poleaxe'].includes(w.id)))
              ? 1
              : 0),
        )
        const refused = condition === '消耗'
        expect(g.player.stamina, reason).toBe(refused ? 0 : 100 - w.stamina)
        if (ranged) {
          // 装填は弾の移動。投槍は射出後、命中しても実物が一つだけ残る。
          const reserve = g.player.items
            .filter((i) => i.item === w.ammo)
            .reduce((n, s) => n + s.count, tool.loaded ? 1 : 0)
          const recovered = g.props.flatMap((b) => b.items).filter((i) => i.item === w.ammo)
          expect(reserve, reason).toBe(refused ? 1 : 0)
          expect(recovered, reason).toHaveLength(
            !refused && (w.id === 'javelin' || (panel && w.id !== 'sling')) ? 1 : 0,
          )
          expect(g.shots, reason).toHaveLength(0)
        }
        expect(distance(g.player, a)).toBeGreaterThan(0)
        row.push(200 - a.hp + '（' + cause + '）')
      }
      results.push(row)
    }
  })
}
test('這う死者は閉じた戸を避け、迂回中の再開で足元がずれない', () => {
  const g = game('這う死者', 3),
    gate = door(g, 1.5)
  sound(g, g.player, '鐘', 32)
  advance(g, 25)
  const copy = structuredClone(g)
  advance(g, 135)
  advance(copy, 135)
  expect(copy).toEqual(g)
  expect(gate.hp).toBe(40)
  expect(distance(g.player, g.actors[0]!)).toBeLessThanOrEqual(1.1)
})
test('窓の補強だけが外れ、破壊音と戸の回収材はそれぞれ一度だけ', () => {
  const g = game('歩く死者', 20),
    window = door(g, 0.6)
  Object.assign(window, { kind: 'window', hp: 48, barred: true, reinforced: true })
  equip(g, 'axe')
  for (let i = 0; i < 4; i++) {
    g.player.stamina = 100
    advance(g, 35, { attack: true })
  }
  expect(window.hp).toBe(24)
  expect(window.barred).toBe(false)
  expect(g.noises.filter((n) => n.name === '板が割れる')).toHaveLength(1)
  Object.assign(window, { kind: 'door', hp: 10 })
  g.player.stamina = 100
  advance(g, 35, { attack: true })
  expect(g.props.filter((b) => b.items[0]?.item === 'plank')).toHaveLength(1)
})
test('飛び道具を世界の外へ置かない', () => {
  const g = game('歩く死者', 30)
  g.player.x = 0.1
  g.player.items = kit('弓兵')
  g.tick++
  fight(g, { attack: true, guard: true, push: false, aim: { ...origin, x: -1 } })
  expect(g.shots).toHaveLength(0)
  expect(g.props[0]?.x).toBe(0)
})
