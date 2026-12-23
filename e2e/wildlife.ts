import type { Scene } from './habitats'
import { actions } from '../src/game/life'
import { stack, transfer, use } from '../src/game/items'
import { distance, pos, type Game, type Pos } from '../src/game/model'
import { start, step, door } from '../tests/journey'
import { breakPart, wound } from '../src/game/strikes'
import { parse } from '../src/save/check'
import { choices } from '../src/ui/interact'
import { addProp, barrier, blocked, gap, relocate } from '../src/world/space'
import { at } from '../src/world/terrain'
import { generate } from '../src/world/land'

// 生成した全域を残し、試験に必要な配置と操作だけを指定する。
// 読込前後の世界を同じ時刻で描画する。試験のためにカメラを主人公から離すことがある。
type Frame = (g: Game, label: string, eye: Pos, angle: number) => void
const actor = (g: Game, id: string) => g.actors.find((a) => a.id === id)!
const prop = (g: Game, id: string) => g.props.find((p) => p.id === id)!
function check(ok: unknown, message: string) {
  if (!ok) throw Error(message)
}
function advance(g: Game, n: number, x = 0, y = 0) {
  const input = { x, y, run: false, attack: false, guard: false, push: false, aim: pos(g.player) }
  for (let i = 0; i < n; i++) step(g, input)
}
function wait(g: Game, ready: () => unknown, limit = 320) {
  for (let i = 0; i < limit && !ready(); i++) advance(g, 1)
  check(ready(), '未到達 ' + g.tick + ' ' + g.notice)
}
function corner(g: Game) {
  const board = prop(g, 'C-screen-portal'),
    snake = actor(g, 'm15')
  for (let n = 0; n < 200; n++) {
    const p = at(board.x - 1.2, board.y - 3 + n * 0.02)
    if (
      !blocked(g, p) &&
      !barrier(g, snake, p, 'sight') &&
      barrier(g, snake, at(p.x, p.y + 0.047), 'sight') === board
    )
      return p
  }
  throw Error('遮蔽板の角')
}
function doors(g: Game) {
  const list = g.props.filter((b) => b.house === 'A-h2' && b.kind === 'door')
  const rear = list.find((b) => b.name === '裏木戸')!
  return { rear, front: list.find((b) => b !== rear)! }
}
function prepare(g: Game, scene: Scene) {
  const p = g.player
  switch (scene) {
    case 'hounds': {
      g.time = 20 * 3600
      Object.assign(actor(g, 'm10'), at(462, 460), { combat: { beast: true } })
      Object.assign(p, at(474, 457))
      g.actors
        .filter((a) => a.name === '死んだ猟犬')
        .forEach((a, i) => Object.assign(a, at(466 + i, 460), { angle: Math.PI }))
      break
    }
    case 'latch':
    case 'hunter': {
      const { rear, front } = doors(g)
      Object.assign(p, at(rear.x, rear.y + 1))
      actions(g, rear)
        .find((o) => o.name === '横木を抜く')!
        .start()
      if (scene === 'hunter')
        actions(g, rear)
          .find((o) => o.name === '横木を掛ける')!
          .start()
      Object.assign(p, at(front.x, front.y - 1))
      door(g, front)
      door(g, front)
      check(
        !front.open && g.props.some((b) => b.house === 'A-h2' && b.kind === 'window' && !b.barred),
        '窓',
      )
      g.time = 20 * 3600
      Object.assign(p, at(480, 490))
      break
    }
    case 'bridge': {
      const giant = actor(g, 'm11')
      const cart = g.props.find((b) => b.kind === 'cart')!
      relocate(g, cart, at(giant.x + 2.1, giant.y + 1.7))
      cart.hp = 60
      cart.items = [stack('cargo', 'fish', 2)]
      Object.assign(p, at(giant.x + 0.6, giant.y))
      p.items.push(stack('lure', 'fish', 3))
      transfer(g, 'lure', null)
      Object.assign(p, at(434, 468))
      Object.assign(actor(g, 'A-dead4'), at(445, 468))
      break
    }
    case 'air':
    case 'outside':
    case 'tie': {
      Object.assign(p, at(1480, 410))
      Object.assign(
        g.actors.find((a) => a.name === '黒騎士')!,
        at(1480, 399),
      )
      Object.assign(actor(g, 'm12'), at(1482, 399), { z: scene === 'air' ? 6 : 0, cooldown: 90 })
      Object.assign(actor(g, 'B-dead0'), at(1480, scene === 'outside' ? 401 : 397), {
        name: '走る死者',
        hp: 44,
        stun: 60,
      })
      break
    }
    case 'gate': {
      g.time = 15 * 3600
      const roof = g.props.find((b) => b.name === '門内の石庇' && b.kind === 'roof')!
      const body = actor(g, 'B-dead0')
      Object.assign(body, at(1480, roof.y))
      wound(g, body, body.hp)
      Object.assign(p, at(1480 + Math.sign(roof.x - 1480) * 1.55, roof.y))
      break
    }
    case 'blink':
    case 'mine': {
      Object.assign(p, corner(g))
      const snake = actor(g, 'm15')
      snake.angle = Math.atan2(p.y - snake.y, p.x - snake.x)
      wait(g, () => snake.combat?.stare === 60, 30)
      const dead = actor(g, 'C-dead0')
      Object.assign(
        dead,
        at(snake.x + 0.61 * Math.cos(snake.angle), snake.y + 0.61 * Math.sin(snake.angle)),
        { angle: snake.angle },
      )
      dead.home = pos(dead)
      dead.target = pos(p)
      dead.search = 180
      break
    }
    case 'bell': {
      const ghoul = actor(g, 'm1'),
        dead = actor(g, 'D-dead2')
      Object.assign(dead, pos(ghoul))
      dead.items = [stack('treasure', 'cloth')]
      wound(g, dead, dead.hp)
      Object.assign(p, at(ghoul.x - 16, ghoul.y))
      wait(g, () => ghoul.combat?.feast)
      // 直後に保存する一時的な飛沫は保存対象外。食事中の回収を比較する。
      advance(g, 26)
      break
    }
    case 'post':
      Object.assign(p, at(1466, 1531))
      advance(g, 30)
      g.time = 20 * 3600
      break
    case 'moon': {
      g.time = 23 * 3600
      g.weather = '霧'
      const light = actor(g, 'F-light')
      Object.assign(p, at(light.x, 1613.55), { angle: Math.PI / 2 })
      p.items = p.items.filter((s) => s.slot !== 'off')
      p.items.push({ ...stack('pine', 'torch'), slot: 'off' })
      advance(g, 1)
      check(light.moving && light.wispStep === 1, '深み')
      break
    }
    case 'reeds':
      g.time = 21600 - 160
      g.weather = '霧'
      Object.assign(p, at(2504.5, 1607))
      p.items = [
        ...p.items.filter((s) => s.slot === 'body' || s.slot === 'bag'),
        { ...stack('sl', 'sling'), slot: 'hand' },
        stack('st', 'stone'),
      ]
      advance(g, 70)
      Object.assign(p, at(2502, 1608.2))
      wait(g, () => actor(g, 'm16').windup, 6)
      break
    case 'pull': {
      g.time = 20 * 3600
      const kelpie = actor(g, 'm16')
      p.items = p.items.filter((s) => s.slot === 'body' || s.slot === 'bag')
      Object.assign(p, at(kelpie.x, kelpie.y - 1.25))
      Object.assign(
        g.actors.find((v) => v.name === '溺死者' && v.x < 2505)!,
        at(kelpie.x - 1, kelpie.y - 0.65),
        { stun: 15 },
      )
      break
    }
    case 'boat': {
      const boat = g.props.find((b) => b.kind === 'boat' && b.x === 2540)!
      boat.stage = 1
      boat.hp = 60
      Object.assign(p, at(boat.x, boat.y - 1))
      choices(g, boat, () => {})
        .find((o) => o.name === '舟に乗る')!
        .start()
      check(p.ride === boat.id, '乗船')
      break
    }
    case 'trade': {
      const keeper = g.actors.find((a) => a.name === 'マティス')!
      Object.assign(p, at(keeper.x + 0.65, keeper.y))
      actions(g, keeper)
        .find((o) => o.name.includes('交換'))!
        .start()
      Object.assign(p, pos(g.spawn))
      advance(g, 40)
      break
    }
    case 'sleep': {
      const snake = actor(g, 'm15')
      g.time = 21 * 3600
      // 寝床まで灯りをたどる死者は除き、蛇が岩へ帰るまで眠り通す。
      g.actors = g.actors.filter((a) => distance(a, g.spawn) > 90)
      Object.assign(snake, pos(snake.work!))
      Object.assign(p, pos(g.props.find((b) => b.name === '取水板')!))
      break
    }
  }
}
function play(g: Game, scene: Scene, record: Frame) {
  const p = g.player
  const see = (name: string, eye: Pos = p, angle = 30) => record(g, name, eye, angle)
  switch (scene) {
    case 'hounds': {
      const ids = g.actors.map((a) => a.id)
      const wolf = actor(g, 'm10')
      see('dogs', wolf)
      advance(g, 8)
      check(
        g.noises.filter((n) => n.name === '吠え声').length === 1 &&
          (wolf.combat?.retreat ?? 0) > g.tick,
        '吠え声',
      )
      see('bark', wolf)
      advance(g, 22)
      see('flee', wolf)
      advance(g, 24)
      check(
        wolf.y < 458 && JSON.stringify(ids) === JSON.stringify(g.actors.map((a) => a.id)),
        '退避',
      )
      see('path', wolf)
      break
    }
    case 'latch':
    case 'hunter': {
      const wolf = actor(g, 'm10')
      const { rear, front } = doors(g)
      const bar = scene === 'hunter'
      see('chain', rear, 210)
      wait(g, () => wolf.combat?.beast)
      see('wolf', rear, 210)
      let checks = 0
      while (g.tick < 230) {
        advance(g, 1)
        if (g.noises.some((n) => n.tick === g.tick && n.name === '窓の外の息')) checks++
        if (g.tick === 110) see('rear', rear, 210)
      }
      check(
        checks === (bar ? 1 : 0) && !!rear.open !== bar && !!front.open === bar,
        '横木 ' + checks,
      )
      see('exit', wolf, bar ? 30 : 210)
      break
    }
    case 'bridge': {
      const troll = actor(g, 'm11'),
        walker = actor(g, 'A-dead4')
      see('lure', troll, 210)
      wait(g, () => troll.combat?.feast)
      see('fish', troll, 210)
      advance(g, 240)
      const stackOf = (id: string) =>
        g.props.flatMap((b) => b.items).find((s) => s.id === id)?.count
      check(stackOf('cargo') === 2 && stackOf('lure') === 2, '魚の所有')
      const hp = walker.hp
      Object.assign(walker, at(troll.x, troll.y - 1.4))
      wait(g, () => troll.windup, 50)
      see('sweep', troll, 210)
      wait(g, () => walker.hp < hp, 45)
      check(hp - walker.hp === 28, '棒の一撃')
      Object.assign(walker, at(434, 468))
      advance(g, 70)
      check(!troll.combat?.quarry && distance(troll, troll.home) < 0.15, '橋')
      see('return', troll, 210)
      break
    }
    case 'air':
    case 'outside':
    case 'tie': {
      const knight = g.actors.find((a) => a.name === '黒騎士')!
      const wing = actor(g, 'm12'),
        runner = actor(g, 'B-dead0')
      const [victim, safe] =
        scene === 'outside' ? ([wing, runner] as const) : ([runner, wing] as const)
      const hp = victim.hp,
        other = safe.hp
      check(
        !g.props.find((b) => b.name === '城門' && b.kind === 'door')!.open &&
          distance(knight, wing) === distance(knight, runner),
        '門内外',
      )
      see('wait', knight, 210)
      advance(g, 5)
      check(knight.combat?.quarry === victim.id, '選択 ' + knight.combat?.quarry)
      see('turn', knight, 210)
      advance(g, 20)
      see('draw', knight, 210)
      advance(g, 10)
      check(hp - victim.hp === 30 && safe.hp === other, '斬撃')
      see('strike', knight, 210)
      break
    }
    case 'gate': {
      const wing = actor(g, 'm12')
      const roof = g.props.find((b) => b.name === '門内の石庇' && b.kind === 'roof')!
      wait(g, () => wing.windup)
      check(wing.combat?.snack === 'B-dead0', '降下先')
      see('shadow')
      advance(g, 22, Math.sign(roof.x - 1480))
      see('run')
      advance(g, 24, Math.sign(roof.x - 1480))
      check(!gap(p, roof), '石庇')
      see('shelter')
      wait(g, () => !wing.z)
      check(p.hp === 100 && wing.combat?.feast === 90, '着地')
      see('landing')
      break
    }
    case 'blink':
    case 'mine': {
      const length = scene === 'blink' ? 17 : 18
      const walker = actor(g, 'C-dead0'),
        before = pos(walker)
      advance(g, length - 1)
      check(!p.slow, '視線')
      see('stare')
      advance(g, 1)
      check(p.combat?.exposed === length && !!p.slow === (length === 18), '減速')
      check(Math.abs(distance(before, walker) - (length * 1.65) / 30) < 0.001, '死者の速度')
      see('corner', p, 120)
      advance(g, 1, 0, 1)
      check(barrier(g, actor(g, 'm15'), p, 'sight')?.name === '坑道の遮蔽板', '遮蔽板')
      advance(g, 28)
      check(!!p.slow === (length === 18), '29')
      see('hide', p, 210)
      advance(g, 1)
      check(!p.slow, '30')
      see('free', p, 300)
      break
    }
    case 'bell': {
      const dead = actor(g, 'D-dead2')
      Object.assign(p, at(dead.x - 0.7, dead.y))
      check(actor(g, 'm1').combat?.feast, '食事')
      see('feast')
      choices(g, dead, (b) => transfer(g, 'treasure', b))[0]!.start()
      const chime = prop(g, 'D-chime')
      Object.assign(p, pos(chime))
      actions(g, chime)
        .find((o) => o.name === '鐘を鳴らす')!
        .start()
      see('chime')
      advance(g, 75)
      see('walk', actor(g, 'm3'))
      advance(g, 205)
      check(
        dead.combat?.eaten &&
          !dead.items.length &&
          p.items.filter((b) => b.id === 'treasure').length === 1,
        '回収',
      )
      check(gap(actor(g, 'm3'), prop(g, 'D-bars')) < 1.1, '格子')
      const upper = actor(g, 'D-dead1')
      check(
        upper.floor === 0 &&
          gap(
            upper,
            g.props.find((b) => b.name === '教会の正門')!,
          ) < 1.2,
        '地上 ' + JSON.stringify(pos(upper)),
      )
      see('bars', actor(g, 'm3'))
      break
    }
    case 'post': {
      const wing = actor(g, 'm13'),
        horse = actor(g, 'm2')
      wait(g, () => wing.windup)
      advance(g, 27)
      see('dive')
      Object.assign(p, at(1479, 1532))
      wait(g, () => !wing.z)
      advance(g, 1)
      check(horse.windup === 30, '着地音')
      const dir = horse.angle
      see('charge', horse, 300)
      advance(g, 33)
      check(horse.angle === dir, '方向')
      wait(g, () => wing.combat?.flight?.phase === 'climb')
      advance(g, 24)
      const posts = g.props.filter((b) => b.kind === 'post' && distance(wing.home, b) < 4)
      for (const post of posts) breakPart(g, post, 100)
      advance(g, 81)
      check(wing.z === 0, '柱')
      see('ground', wing, 30)
      addProp(g, { ...posts[0]!, hp: 60, id: 'new-post' })
      wait(g, () => wing.combat?.flight?.phase === 'climb')
      advance(g, 60)
      check(wing.z === 3.5, '再建')
      see('climb', wing, 300)
      break
    }
    case 'moon': {
      const light = actor(g, 'F-light')
      see('moon')
      use(g, 'pine')
      see('lit')
      // 発光オブジェクトだけを消して、絵の外側の水と岸に差が出ないことを確認する。
      light.moving = false
      see('dark')
      light.moving = true
      advance(g, 8)
      see('wave')
      break
    }
    case 'reeds': {
      const kelpie = actor(g, 'm16')
      see('bite')
      step(g, {
        x: 0,
        y: 0,
        attack: true,
        guard: true,
        push: false,
        run: false,
        aim: at(2500, 1610.3),
      })
      wait(g, () => g.actors.some((a) => a.name === '溺死者' && a.search), 15)
      advance(g, kelpie.windup! - 11)
      see('rope')
      advance(g, 11, -1)
      check(kelpie.cooldown === 90 && p.hp === 100, '横回避')
      const light = g.actors.find((a) => a.name === '鬼火')!
      Object.assign(p, at(light.x, 1613.2))
      advance(g, 1)
      check(light.moving, '鬼火')
      see('wisp')
      wait(g, () => g.time >= 21600)
      check(!light.moving, '朝')
      see('dawn')
      break
    }
    case 'pull': {
      const dead = g.actors.find((v) => v.name === '溺死者' && v.x < 2505)!
      see('shallow')
      wait(g, () => p.combat?.pullUntil, 50)
      const before = pos(p),
        lock = p.combat?.pullUntil
      check(lock === g.tick + 60 && p.wet === 40, '噛みつき')
      see('bite')
      advance(g, 1)
      see('lock')
      wait(g, () => dead.cooldown, 24)
      check(p.hp < 75 && distance(p, before) === 0 && p.combat?.pullUntil === lock, '縄')
      see('rope')
      break
    }
    case 'boat': {
      const boat = prop(g, p.ride!)
      see('aboard')
      advance(g, 105, 1)
      const dead = g.actors.find((a) => a.name === '溺死者' && a.x > 2540)!
      check(dead.search, '櫂の音')
      see('water')
      advance(g, 60)
      see('near')
      advance(g, 28)
      check(distance(dead, p) < 1.4 && p.hp === 100 && boat.hp === 60 && p.ride === boat.id, '舟')
      see('safe')
      break
    }
    case 'trade': {
      const keeper = g.actors.find((a) => a.name === 'マティス')!
      see('away')
      advance(g, 60)
      see('home')
      Object.assign(p, at(keeper.x + 0.65, keeper.y))
      see('back')
      check(
        actions(g, keeper).some((o) => o.name === '次は夜が明けてから来てくれ') &&
          !p.items.some((s) => s.item === 'bread') &&
          p.items.find((s) => s.item === 'rope')?.count === 2,
        '交換',
      )
      see('once', p, 120)
      break
    }
    case 'sleep': {
      const gate = g.props.find((b) => b.name === '取水板')!
      actions(g, gate)
        .find((o) => o.name.includes('閉じる'))!
        .start()
      check(!gate.open, '取水板')
      see('closed')
      const bed = g.props.find((b) => b.house === 'D-h0' && b.kind === 'bed')!
      Object.assign(p, pos(bed))
      const ids = g.actors.map((a) => [a.id, a.hp])
      actions(g, bed)
        .find((o) => o.name === 'うたた寝する')!
        .start()
      advance(g, 4500)
      check(
        g.notice === '目が覚めた' &&
          JSON.stringify(ids) === JSON.stringify(g.actors.map((a) => [a.id, a.hp])),
        '睡眠',
      )
      see('awake')
      Object.assign(p, at(2501, 535))
      const snake = actor(g, 'm15')
      advance(g, 12)
      check(snake.moving && distance(snake.target!, snake.home) === 0, '帰路')
      see('trail', snake)
      advance(g, 180)
      check(distance(snake, snake.home) < 0.13, '岩')
      see('rock', snake)
    }
  }
}
const initial = generate(518)
export function replay(scene: Scene, first: Frame, next: Frame) {
  const g = start(structuredClone(initial), 518, '従士')
  prepare(g, scene)
  const copy = parse(JSON.stringify(g))
  play(g, scene, first)
  play(copy, scene, next)
  check(JSON.stringify(g) === JSON.stringify(copy), scene + 'の全状態')
}
