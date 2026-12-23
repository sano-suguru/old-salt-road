// 26A 生成済みの壁・扉・庇はそのまま使い、当事者を分けて同じ操作列を比較する。
// 保存の直後から読み直した世界でも、持ち物や攻撃の残り時間まで一致すること。
import { expect, test } from 'vitest'
import { actions } from '../src/game/life'
import { stack, transfer } from '../src/game/items'
import { distance, sound, pos, type Game, type Actor, type Pos } from '../src/game/model'
import { start, step, door } from '../src/game/simulation'
import { breakPart, wound } from '../src/game/strikes'
import { parse } from '../src/save/check'
import { choices } from '../src/ui/interact'
import { listen, restoreAudio } from '../src/view/audio'
import { mat } from '../src/view/palette'
import { Paint } from '../src/view/paint'
import { figure } from '../src/view/figures'
import { projection } from '../src/view/projection'
import { addProp, barrier, blocked, gap, relocate } from '../src/world/space'
import { at } from '../src/world/terrain'
import { valley518 } from './valleyFixture'

const initial = valley518()
function scene(...roles: string[]) {
  if (!roles.length) return start(structuredClone(initial), 518, '従士')
  // 同じ生成地図から当事者とその周囲の地形を切り出す。休止の検査だけ全域を残す。
  const actors = initial.actors.filter((a) => roles.includes(a.name) || roles.includes(a.id))
  const place = actors.find((a) => a.name === roles[0] || a.id === roles[0])!
  const props = initial.props.filter(
    (p) => p.kind === 'cart' || (Math.abs(p.x - place.x) < 78 && Math.abs(p.y - place.y) < 78),
  )
  return start(structuredClone({ ...initial, actors, props }), 518, '従士')
}
const actor = (g: Game, key: string) => g.actors.find((a) => a.id === key || a.name === key)!
const prop = (g: Game, id: string) => g.props.find((b) => b.id === id)!
function replay(g: Game, run: (world: Game) => void) {
  const restored = parse(JSON.stringify(g))
  run(g)
  run(restored)
  expect(JSON.stringify(g) === JSON.stringify(restored)).toBe(true)
}
function ticks(g: Game, n: number, x = 0, y = 0) {
  const input = { aim: pos(g.player), run: false, attack: false, guard: false, push: false, x, y }
  for (let i = 0; i < n; i++) step(g, input)
}
function until(g: Game, fn: () => boolean, limit = 320) {
  for (let i = 0; i < limit && !fn(); i++) ticks(g, 1)
  if (!fn())
    throw Error(JSON.stringify({ tick: g.tick, actors: g.actors.slice(0, 4), notice: g.notice }))
}
function rotate(g: Game, a: Actor) {
  const p = new Paint()
  for (const angle of [30, 120, 210, 300]) {
    p.start({ x: a.x, y: a.y, angle, k: 24, low: false, alpha: 0 }, g.tick / 30)
    figure(p, g, a, true)
    expect(p.count + p.people.count).toBeGreaterThan(0)
    if (a.name === 'ワイバーン') {
      const tiles = Array.from({ length: p.count }, (_, i) => p.data[28 * i + 3])
      expect(tiles).toContain(mat.ring)
      expect(tiles).toContain(mat.beastShadow)
    }
  }
}

test('26A 林の猟師宅　板のない窓、閉じた正面戸、裏木戸の掛け金と横木を区別する', () => {
  for (const bar of [false, true]) {
    const g = scene('人狼')
    const doors = g.props.filter((b) => b.house === 'A-h2' && b.kind === 'door')
    const rear = doors.find((b) => b.name === '裏木戸')!,
      front = doors.find((b) => b !== rear)!
    expect(g.props.some((b) => b.house === rear.house && b.kind === 'window' && !b.barred)).toBe(
      true,
    )
    g.time = 20 * 3600
    Object.assign(g.player, at(rear.x, rear.y + 1))
    actions(g, rear)
      .find((o) => o.name === '横木を抜く')!
      .start()
    if (bar)
      actions(g, rear)
        .find((o) => o.name === '横木を掛ける')!
        .start()
    Object.assign(g.player, at(front.x, front.y - 1))
    door(g, front)
    door(g, front)
    expect(front.open).toBe(false)
    Object.assign(g.player, at(480, 490))
    replay(g, (run) => {
      const wolf = actor(run, '人狼')
      let checks = 0
      for (let i = 0; i < 230; i++) {
        ticks(run, 1)
        if (run.noises.some((n) => n.tick === run.tick && n.name === '窓の外の息')) checks++
      }
      expect(wolf.combat?.beast).toBe(true)
      expect(checks).toBe(bar ? 1 : 0)
      expect(!!prop(run, rear.id).open).toBe(!bar)
      expect(prop(run, front.id).open, JSON.stringify(wolf)).toBe(bar)
    })
  }
})
test('26A 犬の吠え声を聞いて横道に退く。二頭と一人のIDを保つ', () => {
  const g = scene('人狼', '死んだ猟犬')
  const wolf = actor(g, '人狼')
  g.time = 20 * 3600
  wolf.combat = { beast: true }
  Object.assign(wolf, at(462, 460))
  Object.assign(g.player, at(474, 457))
  g.actors
    .filter((a) => a.name === '死んだ猟犬')
    .forEach((a, i) => Object.assign(a, at(466 + i, 460), { angle: Math.PI }))
  const ids = g.actors.map((a) => a.id)
  replay(g, (run) => {
    const hunter = actor(run, '人狼')
    ticks(run, 8)
    expect(run.noises.filter((n) => n.name === '吠え声')).toHaveLength(1)
    expect(hunter.combat?.retreat).toBeGreaterThan(run.tick)
    ticks(run, 46)
    expect(hunter.y).toBeLessThan(458)
    expect(run.actors.map((a) => a.id)).toEqual(ids)
  })
})
test('26A 上流の橋　荷台の魚を残し、地面の束から一尾だけ食べる。橋の外に追わない', () => {
  const g = scene('トロール', 'A-dead4')
  const troll = actor(g, 'トロール')
  const cart = g.props.find((b) => b.kind === 'cart')!
  relocate(g, cart, at(troll.x + 1.4, troll.y))
  cart.hp = 60
  cart.items = [stack('cart-fish', 'fish', 2)]
  Object.assign(g.player, at(troll.x + 0.6, troll.y))
  g.player.items.push(stack('bait', 'fish', 3))
  transfer(g, 'bait', null)
  const pile = g.props.at(-1)!
  Object.assign(g.player, at(434, 468))
  const dead = actor(g, 'A-dead4')
  Object.assign(dead, at(445, 468))
  replay(g, (run) => {
    const giant = actor(run, 'トロール'),
      walker = actor(run, dead.id)
    until(run, () => !!giant.combat?.feast)
    ticks(run, 240)
    expect(prop(run, pile.id).items[0]?.count).toBe(2)
    expect(prop(run, cart.id).items[0]?.count).toBe(2)
    const hp = walker.hp
    Object.assign(walker, at(giant.x, giant.y - 1.4))
    until(run, () => walker.hp < hp, 90)
    expect(hp - walker.hp).toBe(28)
    Object.assign(walker, at(434, 468))
    ticks(run, 70)
    expect(giant.combat?.quarry).toBeUndefined()
    expect(distance(giant, giant.home)).toBeLessThan(0.15)
    expect(prop(run, pile.id).items[0]?.count).toBe(2)
  })
})

test('26A 峠の門　同距離の走者と翼を高度・門内外で選び分ける', () => {
  for (const state of ['air', 'outside', 'tie'] as const) {
    const flying = state === 'air',
      runnerInside = state !== 'outside'
    const g = scene('黒騎士', 'ワイバーン', 'B-dead0')
    const knight = actor(g, '黒騎士'),
      wing = actor(g, 'ワイバーン'),
      runner = actor(g, 'B-dead0')
    const gate = g.props.find((b) => b.name === '城門' && b.kind === 'door')!
    Object.assign(g.player, at(1480, 410))
    Object.assign(knight, at(1480, 399))
    Object.assign(wing, at(1482, 399), { z: flying ? 6 : 0, cooldown: 90 })
    Object.assign(runner, at(1480, runnerInside ? 397 : 401), {
      name: '走る死者',
      hp: 44,
      stun: 60,
    })
    expect(distance(knight, wing)).toBe(distance(knight, runner))
    replay(g, (run) => {
      expect(prop(run, gate.id).open).toBeFalsy()
      const guard = actor(run, knight.id),
        victim = actor(run, runnerInside ? runner.id : wing.id)
      const safe = actor(run, runnerInside ? wing.id : runner.id)
      const hp = victim.hp,
        original = safe.hp
      ticks(run, 5)
      expect(guard.combat?.quarry).toBe(victim.id)
      ticks(run, 30)
      expect(hp - victim.hp).toBe(30)
      expect(safe.hp).toBe(original)
    })
  }
})

test('26A 峠の庇　露天の死体へ降下する影を見て石庇へ逃げる', () => {
  const g = scene('ワイバーン', 'B-dead0')
  g.time = 15 * 3600
  const roof = g.props.find((b) => b.name === '門内の石庇' && b.kind === 'roof')!
  const side = Math.sign(roof.x - 1480)
  const dead = actor(g, 'B-dead0')
  Object.assign(dead, at(1480, roof.y))
  wound(g, dead, dead.hp)
  Object.assign(g.player, at(1480 + side * 1.55, roof.y))
  replay(g, (run) => {
    const w = actor(run, 'ワイバーン')
    until(run, () => !!w.windup)
    expect(w.combat?.snack).toBe(dead.id)
    rotate(run, w)
    ticks(run, 46, side)
    expect(gap(run.player, roof)).toBe(0)
    until(run, () => !w.z)
    expect(run.player.hp).toBe(100)
    expect(w.combat?.feast).toBe(90)
  })
})

// 視線を一歩で切れる遮蔽板の角を実地形から探す。減速中の一歩でも切れる位置を使う。
function edge(g: Game, snake: Actor): Pos {
  const board = prop(g, 'C-screen-portal')
  for (let n = 0; n < 200; n++) {
    const p = at(board.x - 1.2, board.y - 3 + n * 0.02)
    if (blocked(g, p) || barrier(g, snake, p, 'sight')) continue
    if (barrier(g, snake, at(p.x, p.y + 0.047), 'sight') === board) return p
  }
  throw Error('坑口で視線を遮れる点がない')
}
test('26A 坑口　人型が視線を横切る。17/18 tickで遮蔽板に隠れ、向きを変えて30 tick待つ', () => {
  for (const length of [17, 18]) {
    const g = scene('バジリスク', 'C-dead0')
    const snake = actor(g, 'バジリスク')
    Object.assign(g.player, edge(g, snake))
    snake.angle = Math.atan2(g.player.y - snake.y, g.player.x - snake.x)
    const dead = actor(g, 'C-dead0')
    until(g, () => snake.combat?.stare === 60, 30)
    // 死者を同じ視線の中へ。向こう側のプレイヤーを見たまま通常速度で歩く。
    const shift = 0.61
    Object.assign(
      dead,
      at(snake.x + shift * Math.cos(snake.angle), snake.y + shift * Math.sin(snake.angle)),
      { angle: snake.angle },
    )
    dead.home = pos(dead)
    dead.target = pos(g.player)
    dead.search = 180
    expect(blocked(g, dead)).toBe(false)
    replay(g, (run) => {
      const viper = actor(run, snake.id),
        walker = actor(run, dead.id)
      const before = pos(walker)
      ticks(run, length)
      expect(run.player.combat?.exposed).toBe(length)
      expect(run.player.slow).toBe(length === 18)
      expect(distance(before, walker)).toBeCloseTo((length * 1.65) / 30)
      ticks(run, 1, 0, 1)
      expect(barrier(run, viper, run.player, 'sight')?.name).toBe('坑道の遮蔽板')
      rotate(run, viper)
      ticks(run, 28)
      expect(run.player.slow).toBe(length === 18)
      ticks(run, 1)
      expect(run.player.slow).toBe(false)
    })
  }
})
test('08H　石塀の切れ目を抜けた後、確定した跳躍だけが南の小道に届く', () => {
  for (const side of [-1, 1]) {
    const g = start(valley518(), 518, '弓兵')
    const ghoul = actor(g, 'm1')
    Object.assign(g.player, at(586.5, 1487.25))
    function go(world: Game, to: number) {
      while (world.tick < to) {
        const south = world.tick < 23
        step(world, {
          x: south ? 0 : side,
          y: south ? 1 : 0,
          run: world.tick < 99,
          aim: pos(world.player),
          guard: false,
          attack: false,
          push: false,
        })
      }
    }
    go(g, 22)
    expect(g.player.y).toBeGreaterThan(1489.2)
    expect(ghoul.combat?.special).toBe('leap')
    replay(g, (world) => {
      const m = actor(world, 'm1')
      go(world, 45)
      expect(m.y).toBeGreaterThan(1489.2)
      expect(m.cooldown).toBeGreaterThan(0)
      go(world, 274)
      expect(Math.abs(world.player.x - 586.5)).toBeGreaterThan(20)
      expect(m.combat?.quarry).toBeUndefined()
      expect(distance(m, m.home)).toBeLessThan(0.12)
    })
  }
})

test('08H　塀の外で走る人を追わず、隙間から入ると攻撃する', () => {
  const g = scene('m1')
  const m = actor(g, 'm1')
  Object.assign(m, at(586.5, 1487.4))
  m.angle = Math.PI / 2
  Object.assign(g.player, at(586.5, 1490.5))
  expect(barrier(g, m, g.player, 'sight')).toBeFalsy()
  sound(g, g.player, '走行', 10)
  ticks(g, 10)
  expect(m.combat?.quarry).toBeUndefined()
  expect(m.search ?? 0).toBe(0)
  Object.assign(g.player, at(586.5, 1488.9))
  m.angle = Math.PI / 2
  until(g, () => m.combat?.quarry === g.player.id, 8)
})

test('08H　塀の南の死体は同じ階の12 m以内なら調べ、外の主人公は追わない', () => {
  const g = scene('m1', 'D-dead2')
  const m = actor(g, 'm1')
  const body = actor(g, 'D-dead2')
  Object.assign(m, at(586.5, 1487.6))
  Object.assign(body, at(586.5, 1491))
  m.angle = Math.PI / 2
  Object.assign(g.player, at(588, 1491.5))
  expect(barrier(g, m, body, 'sight')).toBeFalsy()
  wound(g, body, body.hp)
  until(g, () => !!m.combat?.feast)
  expect(m.y).toBeGreaterThan(1489.2)
  expect(m.combat?.quarry).toBeUndefined()
  replay(g, (run) => {
    const eater = actor(run, 'm1')
    ticks(run, 120)
    expect(actor(run, body.id).combat?.eaten).toBe(true)
    expect(eater.combat?.quarry).toBeUndefined()
    ticks(run, 160)
    expect(distance(eater, eater.home)).toBeLessThan(0.12)
  })
})

test('08H　以前の記録で塀の外を追跡中なら歩いて戻る。石塀のない旧村では従来どおり', () => {
  for (const version of [5, 6]) {
    const g = scene('m1')
    g.generatorVersion = version
    const m = actor(g, 'm1')
    Object.assign(m, at(589, 1490))
    m.target = at(594.5, 1490)
    m.search = 180
    m.combat = { quarry: g.player.id }
    m.angle = 0
    Object.assign(g.player, at(595, 1490))
    ticks(g, 10)
    if (version === 5) {
      expect(m.x).toBeGreaterThan(589)
      expect(m.combat?.quarry).toBe(g.player.id)
    } else {
      expect(m.combat?.quarry).toBeUndefined()
      expect(distance(m, at(589, 1490))).toBeLessThan(0.71)
      ticks(g, 180)
      expect(distance(m, m.home)).toBeLessThan(0.12)
    }
  }
})

test('08A　杖は跳躍中の食屍鬼を傷つけるが、横へ逸らして接触を消さない', () => {
  for (const weapon of ['staff', 'crudeStaff']) {
    const g = scene()
    const m = actor(g, '食屍鬼')
    Object.assign(g.player, at(m.x, m.y - 3.8))
    g.player.items = [{ ...stack('stick', weapon), slot: 'hand' }]
    const aim = at(g.player.x - 0.52, g.player.y + 1.4)
    ticks(g, 21)
    expect(m.combat?.special).toBe('leap')
    step(g, { x: 0, y: 0, aim, run: false, attack: true, guard: false, push: false })
    for (let i = 0; i < 7; i++)
      step(g, { x: 1, y: 0, aim, run: false, attack: false, guard: false, push: false })
    expect(m.combat?.dash).toBeCloseTo(2)
    expect(m.hp).toBe(72)
    replay(g, (game) => {
      const ghoul = actor(game, '食屍鬼')
      const from = pos(ghoul)
      ticks(game, 1)
      expect(ghoul.hp).toBe(52)
      expect(ghoul.x).toBeCloseTo(from.x)
      expect(ghoul.y).toBeCloseTo(from.y - 1 / 3)
      ticks(game, 4)
      expect(game.player.hp).toBe(82)
      expect(ghoul.combat?.dash).toBeUndefined()
      expect(ghoul.cooldown).toBe(30)
    })
  }
})

test('08A　足の着いた食屍鬼には杖の0.35 mと押し返しの0.8 mが効く', () => {
  for (const push of [true, false]) {
    const g = scene('食屍鬼')
    const m = actor(g, '食屍鬼')
    Object.assign(g.player, at(m.x, m.y - 1))
    g.player.items = [{ ...stack('stick', 'staff'), slot: 'hand' }]
    const from = pos(m)
    step(g, { x: 0, y: 0, aim: from, run: false, attack: !push, guard: false, push })
    if (!push) ticks(g, 8)
    expect(m.hp).toBe(push ? 72 : 52)
    expect(distance(m, from)).toBeCloseTo(push ? 0.8 : 0.35)
  }
})

test('08A　食屍鬼は食事中でも正面の人と背後からの攻撃を優先する', () => {
  for (const behind of [false, true]) {
    const g = scene('m1', 'D-dead2')
    const ghoul = actor(g, 'm1')
    const dead = actor(g, 'D-dead2')
    Object.assign(dead, at(ghoul.x, ghoul.y - 0.3))
    wound(g, dead, dead.hp)
    Object.assign(g.player, at(ghoul.x - 16, ghoul.y))
    until(g, () => !!ghoul.combat?.feast)
    Object.assign(g.player, at(ghoul.x, ghoul.y + (behind ? 1 : -1)))
    expect(blocked(g, g.player)).toBe(false)
    if (behind) {
      ticks(g, 6)
      expect(ghoul.combat?.feast).toBe(114)
      step(g, { aim: pos(ghoul), attack: true, guard: false, push: false, run: false, x: 0, y: 0 })
      until(g, () => !!ghoul.hit, 15)
    }
    replay(g, (run) => {
      const eater = actor(run, 'm1')
      const corpse = actor(run, dead.id)
      until(run, () => !!eater.windup, 3)
      expect(eater.combat?.feast).toBeUndefined()
      expect(eater.combat?.snack).toBeUndefined()
      expect(eater.combat?.quarry).toBe(run.player.id)
      ticks(run, 15)
      expect(run.player.hp).toBeCloseTo(89)
      expect(corpse.combat?.eaten).toBeFalsy()
      Object.assign(run.player, at(eater.x - 16, eater.y))
      until(run, () => !!eater.combat?.feast)
      expect(eater.combat?.feast).toBe(120)
      ticks(run, 120)
      expect(corpse.combat?.eaten).toBe(true)
    })
  }
})

test.each(['接触を保つ', '離れる', '離れて期限切れ'])(
  '08I　食事中の食屍鬼を墓標の間で押し返す（%s）',
  (result) => {
    const g = scene('m1', 'D-dead2')
    const ghoul = actor(g, 'm1')
    const body = actor(g, 'D-dead2')
    const away = result !== '接触を保つ'
    Object.assign(g.player, at(586.2, 1487))
    wound(g, body, body.hp)
    // 押した刻の終わりに2時間経過。既に始めた食事は、届く間だけ続けられる。
    if (result === '離れて期限切れ') g.time += 7200 - 41 * 0.8
    until(g, () => !!ghoul.combat?.feast)
    const began = g.tick
    const aim = pos(ghoul)
    const input = { run: true, aim, attack: false, guard: false, push: false }
    // 背後からShift＋W、次にShift＋W＋A。切り替えを1刻ずらすと死体に届く。
    const view = projection(30, 16)
    const turn = away ? 10 : 11
    for (let i = 0; i < 17; i++) step(g, { ...input, ...view.unproject(i < turn ? 0 : -1, -1, 0) })
    step(g, { ...input, x: 0, y: 0, push: true })
    expect(distance(ghoul, aim)).toBeCloseTo(0.8)
    expect(distance(ghoul, body) >= 1).toBe(away)
    // 18。押した刻の保存にも、中断済みの食事時間を残さない。
    if (away) expect(ghoul.combat?.feast).toBeUndefined()
    else expect(ghoul.combat?.feast).toBe(102)
    // 旧版で食事が残ったままの保存も比較する。
    if (result === '離れて期限切れ') ghoul.combat!.feast = 102
    replay(g, (run) => {
      const eater = actor(run, ghoul.id)
      const corpse = actor(run, body.id)
      ticks(run, 3)
      expect(distance(eater, corpse)).toBeLessThan(1)
      if (result === '離れて期限切れ') {
        expect(eater.combat?.feast).toBeFalsy()
        ticks(run, 120)
        expect(corpse.combat?.eaten).toBeFalsy()
      } else {
        const left = away ? 120 : 120 - (run.tick - began)
        expect(eater.combat?.feast).toBe(left)
        expect(eater.combat?.snack).toBe(corpse.id)
        ticks(run, left - 1)
        expect(corpse.combat?.eaten).toBeFalsy()
        ticks(run, 1)
        expect(corpse.combat?.eaten).toBe(true)
        expect(eater.combat?.snack).toBeUndefined()
      }
      expect(corpse.items).toEqual([stack('D-dead2-shroud', 'cloth')])
    })
  },
)

test('26A 墓地の食事中に荷を回収し小鐘を引く。食事と上下階の反応は一度ずつ', () => {
  const g = scene('m1', 'm3', 'D-dead1', 'D-dead2', 'D-dead23')
  const dead = actor(g, 'D-dead2'),
    ghoul = actor(g, 'm1')
  Object.assign(dead, pos(ghoul))
  dead.items = [stack('treasure', 'cloth')]
  wound(g, dead, dead.hp)
  Object.assign(g.player, at(ghoul.x - 16, ghoul.y))
  until(g, () => !!ghoul.combat?.feast)
  replay(g, (run) => {
    const body = actor(run, dead.id),
      upper = actor(run, 'D-dead1')
    Object.assign(run.player, at(body.x - 0.7, body.y))
    choices(run, body, (b) => transfer(run, 'treasure', b))[0]!.start()
    const chime = prop(run, 'D-chime')
    Object.assign(run.player, pos(chime))
    actions(run, chime)
      .find((o) => o.name === '鐘を鳴らす')!
      .start()
    ticks(run, 280)
    expect(body.combat?.eaten).toBe(true)
    expect(body.items).toHaveLength(0)
    expect(run.player.items.filter((s) => s.id === 'treasure')).toHaveLength(1)
    expect(upper.floor).toBe(0)
    expect(
      gap(
        upper,
        run.props.find((p) => p.name === '教会の正門')!,
      ),
    ).toBeLessThan(1.2)
    expect(gap(actor(run, 'm3'), prop(run, 'D-bars'))).toBeLessThan(1.1)
  })
})

test('26A 西門　夜の着地音で決めた突進方向は変わらず、折れた登り柱の復旧まで飛べない', () => {
  const g = scene('m13', '首のない軍馬')
  Object.assign(g.player, at(1466, 1531))
  ticks(g, 30)
  g.time = 20 * 3600
  replay(g, (run) => {
    const wing = actor(run, 'm13'),
      horse = actor(run, '首のない軍馬')
    until(run, () => !!wing.windup)
    ticks(run, 27)
    Object.assign(run.player, at(1479, 1532))
    until(run, () => !wing.z)
    expect(run.noises.some((n) => n.name === '石畳に着地')).toBe(true)
    ticks(run, 1)
    expect(horse.windup).toBe(30)
    const dir = horse.angle
    rotate(run, horse)
    ticks(run, 33)
    expect(horse.angle).toBe(dir)
    until(run, () => wing.combat?.flight?.phase === 'climb')
    ticks(run, 24)
    const posts = run.props.filter((p) => p.kind === 'post' && distance(wing.home, p) < 4)
    expect(posts.length).toBe(2)
    for (const post of posts) breakPart(run, post, 100)
    ticks(run, 81)
    expect(wing.z).toBe(0)
    addProp(run, { ...posts[0]!, hp: 60, id: 'new-post' })
    until(run, () => wing.combat?.flight?.phase === 'climb')
    ticks(run, 60)
    expect(wing.z).toBe(3.5)
  })
})

test('26A 入り江　噛む一歩前に投石で縄を起こし、横にかわす。夜明けに鬼火だけが消える', () => {
  const g = scene('水馬', '溺死者', '鬼火', '渡守の馬')
  g.time = 21600 - 160
  g.weather = '霧'
  Object.assign(g.player, at(2504.5, 1607))
  g.player.items = [
    ...g.player.items.filter((s) => s.slot === 'body' || s.slot === 'bag'),
    { ...stack('sl', 'sling'), slot: 'hand' },
    stack('st', 'stone'),
  ]
  ticks(g, 70)
  Object.assign(g.player, at(2502, 1608.2))
  until(g, () => !!actor(g, '水馬').windup, 6)
  replay(g, (run) => {
    const kelpie = actor(run, '水馬')
    step(run, {
      x: 0,
      y: 0,
      attack: true,
      guard: true,
      push: false,
      run: false,
      aim: at(2500, 1610.3),
    })
    until(run, () => run.actors.some((a) => a.name === '溺死者' && a.search), 15)
    ticks(run, kelpie.windup! - 11)
    ticks(run, 11, -1)
    expect(kelpie.cooldown).toBe(90)
    expect(run.player.hp).toBe(100)
    const light = actor(run, '鬼火')
    Object.assign(run.player, at(light.x, 1613.2))
    ticks(run, 1)
    expect(light.wispStep).toBe(1)
    expect(light.moving).toBe(true)
    rotate(run, light)
    const ids = run.actors.map((a) => a.id)
    until(run, () => run.time >= 21600)
    expect(light.moving).toBe(false)
    const paint = new Paint()
    figure(paint, run, light, true)
    expect(paint.count + paint.people.count).toBe(0)
    expect(run.actors.map((a) => a.id)).toEqual(ids)
  })
})

test('26A 取水停止と休息　離れた寝具で一時間休み、坑口へ戻ると岩へ這い戻る', () => {
  const g = scene()
  const snake = actor(g, 'バジリスク')
  const intake = g.props.find((p) => p.name === '取水板')!
  g.time = 21 * 3600
  Object.assign(snake, pos(snake.work!))
  Object.assign(g.player, pos(intake))
  replay(g, (run) => {
    const gate = prop(run, intake.id),
      viper = actor(run, snake.id)
    actions(run, gate)
      .find((o) => o.name.includes('閉じる'))!
      .start()
    expect(gate.open).toBe(false)
    const bed = run.props.find((p) => p.house === 'D-h0' && p.kind === 'bed')!
    Object.assign(run.player, pos(bed))
    const ids = run.actors.map((a) => a.id)
    const hp = run.actors.map((a) => a.hp)
    actions(run, bed)
      .find((o) => o.name === '1時間休む')!
      .start()
    expect(run.player.rest).toBe(4500)
    ticks(run, 4500)
    expect(run.notice).toBe('目が覚めた')
    expect(run.actors.map((a) => a.id)).toEqual(ids)
    expect(run.actors.map((a) => a.hp)).toEqual(hp)
    expect(pos(viper)).toEqual(viper.work)
    Object.assign(run.player, at(2501, 535))
    ticks(run, 12)
    expect(viper.moving).toBe(true)
    expect(viper.target).toEqual(viper.home)
    ticks(run, 180)
    expect(distance(viper, viper.home)).toBeLessThan(0.13)
  })
})

test('26A 浅瀬　噛みついた直後に別の縄が当たっても二秒間は再び引かない', () => {
  const g = scene('水馬', '溺死者')
  g.time = 20 * 3600
  const a = actor(g, '水馬'),
    b = g.actors.find((v) => v.name === '溺死者' && v.x < 2505)!
  g.player.items = g.player.items.filter((s) => s.slot === 'body' || s.slot === 'bag')
  Object.assign(g.player, at(a.x, a.y - 1.25))
  Object.assign(b, at(a.x - 1, a.y - 0.65), { stun: 15 })
  replay(g, (run) => {
    const p = run.player
    until(run, () => !!p.combat?.pullUntil, 50)
    expect(p.wet).toBe(40)
    expect(p.y).toBeGreaterThan(a.home.y - 1.25)
    const before = pos(p),
      lock = p.combat!.pullUntil!
    expect(lock).toBe(run.tick + 60)
    until(run, () => !!actor(run, b.id).cooldown, 24)
    expect(p.hp).toBeLessThan(75)
    expect(pos(p)).toEqual(before)
    expect(p.combat?.pullUntil).toBe(lock)
  })
})
test('26A 桟橋　櫂に反応した溺死者のすぐ脇まで漕いでも舟と船頭には損傷がない', () => {
  const g = scene('水馬', '溺死者')
  const boat = g.props.find((b) => b.kind === 'boat')!
  boat.stage = 1
  boat.hp = 60
  Object.assign(g.player, at(boat.x, boat.y - 1))
  choices(g, boat, () => {})
    .find((o) => o.name === '舟に乗る')!
    .start()
  expect(g.player.ride).toBe(boat.id)
  replay(g, (run) => {
    ticks(run, 105, 1)
    const dead = run.actors.find((a) => a.name === '溺死者' && a.x > 2540)!
    expect(dead.search).toBeGreaterThan(0)
    ticks(run, 88)
    expect(distance(dead, run.player)).toBeLessThan(1.4)
    expect(run.player.hp).toBe(100)
    expect(prop(run, boat.id).hp).toBe(60)
    expect(run.player.ride).toBe(boat.id)
  })
})

test('26A 確定した渡守の交換は遠方で保存して戻っても翌朝まで一度だけ', () => {
  const g = scene('渡守')
  const keeper = actor(g, '渡守')
  Object.assign(g.player, at(keeper.x + 0.65, keeper.y))
  actions(g, keeper)
    .find((o) => o.name.includes('交換'))!
    .start()
  Object.assign(g.player, pos(g.spawn))
  ticks(g, 40)
  replay(g, (run) => {
    const person = actor(run, '渡守')
    ticks(run, 60)
    Object.assign(run.player, at(person.x + 0.65, person.y))
    expect(actions(run, person).map((o) => o.name)).toContain('次は朝六時に来てくれ')
    expect(run.player.items.some((s) => s.item === 'bread')).toBe(false)
    expect(run.player.items.find((s) => s.item === 'rope')?.count).toBe(2)
  })
})

test.each([
  ['猟師宅', 68328, at(467, 467.3)],
  ['林の外れ', 68336, at(480, 490)],
] as const)(
  '08G・21B　%sで観察。日没に一度吠えられた人狼は、変身を終えてから裏木戸へ退く',
  (_, time, observer) => {
    // 種518の初期位置。近くの兎は狩猟済み。二頭は自力で獣道を東へ歩く。
    const g = scene('人狼', '死んだ猟犬')
    g.time = time
    Object.assign(g.player, observer)
    const rear = g.props.find((b) => b.house === 'A-h2' && b.name === '裏木戸')!
    rear.barred = false
    rear.open = true
    const wolf = actor(g, '人狼')
    until(g, () => g.noises.some((n) => n.name === '吠え声'))
    expect(wolf.combat?.special).toBe('shift')
    expect(wolf.windup).toBeGreaterThan(1)
    const call = g.noises.find((n) => n.name === '吠え声')!
    expect(distance(wolf, call)).toBeLessThan(10)
    const remaining = wolf.windup!
    ticks(g, 1)
    expect(wolf.windup).toBe(remaining - 1)
    replay(g, (run) => {
      const a = actor(run, '人狼')
      ticks(run, remaining - 2)
      expect(a.windup).toBe(1)
      expect(pos(a)).toEqual(a.home)
      ticks(run, 1)
      expect(a.combat?.beast).toBe(true)
      expect(a.combat?.retreat).toBe(run.tick + 91)
      ticks(run, 1)
      expect(a.moving).toBe(true)
      ticks(run, 79)
      expect(a.y).toBeLessThan(rear.y)
      expect(a.x).toBeLessThan(rear.x)
      expect(a.combat?.victim).toBeUndefined()
      expect(a.hp).toBe(82)
    })
  },
)

test.each(['板戸', '裏木戸'])('08D　閉じた%sの外で掛け金が鳴り、33 tick後に外れる', (name) => {
  const g = scene('人狼')
  const panel = g.props.find((b) => b.name === name && b.kind === 'door' && b.house === 'A-h2')!
  const sign = name === '裏木戸' ? -1 : 1
  if (sign < 0) {
    Object.assign(g.player, at(panel.x, panel.y + 1))
    actions(g, panel)
      .find((a) => a.name === '横木を抜く')!
      .start()
  }
  g.time = 20 * 3600
  Object.assign(g.player, at(panel.x, panel.y + sign * 0.8))
  const wolf = actor(g, '人狼')
  until(g, () => wolf.combat?.special === 'open')
  expect(wolf.windup).toBe(33)
  expect(wolf.combat?.entry).toBe(panel.id)
  expect(panel.open).toBeFalsy()
  const source = g.noises.filter((n) => n.name === '掛け金が鳴る')
  expect(source).toEqual([{ ...pos(wolf), name: '掛け金が鳴る', radius: 6, tick: g.tick }])
  const heard = listen(g, 30, 0, 0, true)
  expect(heard).toContain('掛け金が鳴る')
  expect(listen(g, 30, 0, 0)).toBe(heard)
  // 木戸で5 m減衰し、戸から1 mを超えると聞こえない。
  const outside = structuredClone(g)
  outside.player.y = panel.y + sign * 1.01
  expect(listen(outside, 30, 0, 0)).not.toContain('掛け金が鳴る')
  // 直前の物音の履歴が消えても、前の構えを字幕で引き継ぐ。
  ticks(g, 32)
  const resumed = parse(JSON.stringify(g))
  expect(resumed.noises.some((n) => n.name === '掛け金が鳴る')).toBe(false)
  restoreAudio(resumed, 30)
  expect(listen(resumed, 30, 0, 0)).toBe(heard)
  ticks(resumed, 1)
  expect(prop(resumed, panel.id).open).toBe(true)
  expect(listen(resumed, 30, 0, 0)).toContain('掛け金が外れる')
  expect(listen(resumed, 30, 0, 0, true)).not.toContain('掛け金が鳴る')
})
