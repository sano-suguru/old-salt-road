import { expect, test } from 'vitest'
import { valley518 } from './sharedValley'
import { pos, distance, type Actor, type Game } from '../src/game/model'
import { step, start, respawn } from './journey'
import { canTrade } from '../src/game/village'
import { lodging } from '../src/world/shelter'
import { at } from '../src/world/terrain'
import { addProp, blocked, barrier } from '../src/world/space'
import { choices, reach } from '../src/ui/interact'
import { atRisk } from '../src/ui/neighbors'
import { recipes, stack, transfer, work } from '../src/game/items'
import { parse } from '../src/save/check'
import { breakPart } from '../src/game/strikes'

const full = valley518()
const clues = {
  'D-resident': /鐘が鳴る前に、弔いの灯を家に.*一晩に二軒まで/,
  'A-resident': /山の火なら、朝に水車が回ると出るよ。鉱山の炉は、朝から、日が傾くまで/,
  'E-resident': /あの坂は、空の車でも二人で押した。市場から南へ、車道.*荷揚げ場/,
  'F-resident': /舟を出す前に、水を叩いてみな。浅瀬の縄が張ったら、岸/,
}
// 初対面の挨拶に続けて、その土地で役に立つことを話す。
function hear(g: Game, a: Actor) {
  const heard: string[] = []
  for (let i = 0; i < 3; i++) {
    choices(g, a, () => {})[0]!.start()
    heard.push(g.notice)
  }
  return heard.join()
}

// ベルタは内室を夫に譲り、手前の部屋で寝る。
const tenants = lodging.filter(([id]) => id !== 'E-resident')
function home(id: string, archer = false) {
  const house = lodging.find(([key]) => key === id)?.[1] ?? id
  const g = start(
    structuredClone({
      ...full,
      actors: full.actors.filter((a) => a.id === id),
      props: full.props.filter((b) => b.house === house),
    }),
    518,
    archer ? '弓兵' : '従士',
  )
  return g
}
function wait(g: Game, n: number) {
  const idle = {
    x: 0,
    y: 0,
    run: false,
    attack: false,
    push: false,
    guard: false,
    aim: pos(g.player),
  }
  for (let i = 0; i < n; i++) step(g, idle)
}
for (const [id, house] of tenants)
  test(house + ' 作業場、内室の施錠、窓越しの会話と朝の仕事', () => {
    const g = home(id)
    const person = g.actors[0]!
    const side = Math.sign(person.home.x - person.work!.x)
    const window = g.props.find(
      (b) => b.kind === 'window' && Math.sign(b.x - person.work!.x) === side,
    )!
    Object.assign(g.player, at(window.x + side * 0.55, window.y))
    expect(blocked(g, g.player)).toBe(false)
    g.time = 18 * 3600 - 1.6
    const before = pos(person)
    wait(g, 1)
    expect(pos(person)).toEqual(before)
    wait(g, 1)
    expect(g.time).toBe(18 * 3600)
    expect(distance(person, before)).toBeCloseTo(0.06)
    wait(g, 179)
    expect(distance(person, person.home)).toBeLessThan(0.1)
    const inside = g.props.find((b) => b.id === id + '-door')!
    expect(inside.open).toBe(false)
    expect(inside.barred).toBe(true)
    expect(barrier(g, g.player, person)).toBe(window)
    expect(reach(g)[0]).toBe(person)
    expect(canTrade(g, person)).toBe(true)
    expect(hear(g, person)).toMatch(clues[id])
    expect(g.notice).toContain(person.name + '「')
    expect(g.until).toBeGreaterThanOrEqual(g.tick + 150)
    expect(person.traded).toBeUndefined()
    const ask = choices(g, person, () => {})[0]!
    window.barred = true
    ask.start()
    expect(g.notice).toBe('手が届かない')
    expect(reach(g)).not.toContain(person)
    const restored = parse(JSON.stringify(g))
    const resident = restored.actors[0]!
    const indoors = pos(resident)
    restored.time = 86400 + 21600 - 1.6
    wait(restored, 1)
    expect(pos(resident)).toEqual(indoors)
    wait(restored, 1)
    expect(restored.time).toBe(86400 + 21600)
    expect(distance(resident, indoors)).toBeCloseTo(0.06)
    wait(restored, 179)
    expect(distance(resident, resident.work!)).toBeLessThan(0.1)
    expect(restored.props.filter((b) => b.kind === 'door' && b.hp && b.open)).toHaveLength(0)
  })
test('交換の提示中に敵が近づくと交換せず逃げる。敵が離れて10秒後に仕事へ向かう', () => {
  const g = home('F-resident')
  const owner = g.actors[0]!
  Object.assign(g.player, at(owner.x + 1, owner.y))
  const list = () => choices(g, owner, () => {})
  const ask = list()[0]!
  const trade = list().find((v) => v.name.includes('交換'))!
  expect(canTrade(g, owner)).toBe(true)
  const threat: Actor = {
    ...pos(owner),
    x: owner.x - 4,
    id: 'stranger',
    name: '歩く死者',
    hp: 30,
    items: [],
    home: pos(owner),
    angle: 0,
    stun: 500,
  }
  g.actors.push(threat)
  expect(list().map((a) => a.name)).toEqual(['今は逃げろ'])
  ask.start()
  expect(g.notice).toContain('様子が変わった')
  expect(canTrade(g, owner)).toBe(false)
  trade.start()
  expect(g.player.items.some((s) => s.item === 'bread')).toBe(true)
  expect(owner.traded).toBeUndefined()
  wait(g, 180)
  expect(distance(owner, owner.home)).toBeLessThan(0.1)
  threat.hp = 0
  wait(g, 299)
  expect(owner.moving).toBe(false)
  wait(g, 1)
  expect(owner.moving).toBe(true)
})
for (const archer of [false, true])
  test(
    (archer ? '弓' : '片手剣') +
      'で住民を狙うと警告を表示し、攻撃が命中した場合はその日の取引を停止する',
    () => {
      const g = home('F-resident', archer)
      const owner = g.actors[0]!
      Object.assign(g.player, at(owner.x - 1, owner.y))
      const input = {
        x: 0,
        y: 0,
        run: false,
        attack: false,
        push: false,
        guard: archer,
        aim: pos(owner),
      }
      for (let i = 0; i < 24; i++) step(g, input)
      expect(atRisk(g, input.aim)).toBe(owner)
      step(g, { ...input, attack: true })
      wait(g, 30)
      expect(owner.hp).toBeLessThan(60)
      expect(owner.offended).toBe(0)
      expect(choices(g, owner, () => {}).some((o) => o.name.includes('今日は'))).toBe(true)
    },
  )
test('火打ち道具を途中で手放すと薪を消費せず中断。炉へ固定して死亡・読込後も使える', () => {
  const g = home('D-h2')
  const oven = g.props.find((b) => b.kind === 'hearth')!
  Object.assign(
    g.player,
    at(oven.x - Math.sign(oven.x - g.houses.find((h) => h.id === oven.house)!.x), oven.y),
  )
  const light = (world: Game) =>
    recipes(
      world,
      world.props.find((b) => b.id === oven.id),
    )
      .find((o) => o.name.startsWith('炉に火'))!
      .start()
  g.player.items.push(stack('fuel', 'wood'))
  light(g)
  wait(g, 119)
  expect(work(g)?.left).toBe(1)
  transfer(g, 'start-flint', null)
  wait(g, 1)
  expect(oven.fuel).toBeUndefined()
  expect(g.player.items.some((s) => s.item === 'wood')).toBe(true)
  light(g)
  expect(work(g)).toBeUndefined()
  transfer(g, 'start-flint', g.props.at(-1)!)
  recipes(g, oven)
    .find((o) => o.name.includes('炉に固定'))!
    .start()
  transfer(g, 'start-flint', oven)
  expect(oven.items[0]?.id).toBe('start-flint')
  Object.assign(g.player, { bleeding: true, hp: 1, bleedTicks: 89 })
  wait(g, 1)
  respawn(g, '弓兵')
  const loaded = parse(JSON.stringify(g))
  expect(loaded.player.items.map((s) => s.item)).toEqual(['rough', 'bag'])
  const bag = loaded.props.find((b) => b.name === '遺された荷')!
  Object.assign(loaded.player, pos(bag))
  transfer(loaded, 'fuel', bag)
  light(loaded)
  wait(loaded, 120)
  expect(loaded.props.find((b) => b.id === oven.id)!.fuel).toBeGreaterThan(loaded.time + 7199)
  expect(loaded.player.items.some((s) => s.item === 'wood')).toBe(false)
})
test('再出発用に6地域で各一つの炉に備え付け、町では舟着き場の倉庫', () => {
  const ovens = full.props.filter(
    (b) => b.kind === 'hearth' && b.items.some((s) => s.item === 'flint'),
  )
  expect(ovens).toHaveLength(6)
  expect(ovens.map((b) => b.house ?? '').toSorted((a, b) => a.localeCompare(b))).toEqual([
    'A-h0',
    'B-h0',
    'C-h0',
    'D-h0',
    'E-h2',
    'F-h0',
  ])
})

test('ベルタは手前の部屋で寝て、奥の戸を閉めたままにする。夫は鎖の長さから出ない', () => {
  const g = start(
    structuredClone({
      ...full,
      actors: full.actors.filter((a) => a.id.startsWith('E-resident') || a.id === 'E-husband'),
      props: full.props.filter((b) => b.house === 'E-h0'),
    }),
    518,
    '従士',
  )
  const owner = g.actors.find((a) => a.name === 'ベルタ')!
  const kin = g.actors.find((a) => a.id === 'E-husband')!
  const door = g.props.find((b) => b.id === 'E-resident-door')!
  Object.assign(g.player, at(owner.x, owner.y + 6))
  g.time = 18 * 3600
  for (let i = 0; i < 9000; i++) {
    wait(g, 1)
    if (distance(kin, kin.home) > kin.bound! + 1e-9) throw Error('鎖の長さを超えた')
  }
  expect(distance(owner, owner.home)).toBeLessThan(0.1)
  expect(Math.sign(door.x - owner.home.x)).toBe(Math.sign(kin.home.x - door.x))
  expect(door).toMatchObject({ barred: true, open: false, hp: 40 })
  expect(owner.hp).toBe(60)
})
test('住民を失っても四つの作業場と水際で手掛かりが読める', () => {
  const g = start(
    structuredClone({ ...full, actors: full.actors.filter((a) => a.id.endsWith('-resident')) }),
    518,
    '従士',
  )
  for (const resident of g.actors) {
    Object.assign(g.player, at(resident.x - 1, resident.y))
    const ask = choices(g, resident, () => {})[0]!
    resident.hp = 0
    ask.start()
    expect(g.notice).toContain('様子が変わった')
    expect(choices(g, resident, () => {}).some((a) => a.name === '話す')).toBe(false)
  }
  for (const id of [...lodging.map(([key]) => key + '-note'), 'F-water-note']) {
    const note = g.props.find((b) => b.id === id)!
    Object.assign(g.player, at(note.x, note.y - 0.7))
    expect(blocked(g, g.player)).toBe(false)
    expect(reach(g)).toContain(note)
    choices(g, note, () => {})[0]!.start()
    expect(g.notice).toBe(note.name)
  }
})

// 破壊した木製ドアから板1を回収。足元から残りを払い、新しい戸を据える。
function rebuild(id: string) {
  const g = home(id)
  const owner = g.actors[0]!
  const side = Math.sign(owner.home.x - owner.work!.x)
  const door = g.props.find((b) => b.id === id + '-door')!
  const p = g.player
  Object.assign(p, at(door.x - side * 0.9, door.y))
  expect(blocked(g, p)).toBe(false)
  breakPart(g, door, door.hp)
  p.items = [{ ...stack('tool', 'mallet'), slot: 'hand' }]
  addProp(g, {
    ...pos(p),
    items: [stack('extra', 'plank'), stack('nails', 'nail', 2)],
    id: 'supply',
    kind: 'bag',
    name: '置いた荷',
    hp: 1,
    w: 0.35,
    h: 0.35,
  })
  expect(reach(g)).toContain(door)
  choices(g, door, () => {})
    .find((a) => a.name.includes('板戸を新しく付ける'))!
    .start()
  expect(work(g)?.total, g.notice).toBe(120)
  wait(g, 120)
  expect(door.hp, g.notice).toBe(40)
  expect(door.id).not.toBe(id + '-door')
  expect(g.props.some((b) => b.kind === 'bag')).toBe(false)
  const world = parse(JSON.stringify(g))
  return { world, owner: world.actors[0]!, door: world.props.find((b) => b.id === door.id)!, side }
}
for (const [id, house] of tenants)
  test(house + ' 新設した内室の戸も、夜に施錠し翌朝自分で開けて仕事に出る', () => {
    const { world: g, owner, door, side } = rebuild(id)
    const window = g.props.find(
      (b) => b.kind === 'window' && Math.sign(b.x - owner.work!.x) === side,
    )!
    Object.assign(g.player, at(window.x + side * 0.55, window.y))
    g.time = 18 * 3600
    wait(g, 180)
    expect(distance(owner, owner.home)).toBeLessThan(0.1)
    expect(door).toMatchObject({ open: false, barred: true })
    expect(canTrade(g, owner)).toBe(true)
    g.time = 86400 + 21600
    wait(g, 180)
    expect(distance(owner, owner.work!)).toBeLessThan(0.1)
    expect(door).toMatchObject({ open: false, barred: true })
  })
test('遠方でも施錠し、主人公が内室と戸口を出るまで閉めない', () => {
  const { world: g, owner, door, side } = rebuild('F-resident')
  Object.assign(g.player, g.spawn)
  g.time = 18 * 3600
  wait(g, 1)
  expect(pos(owner)).toEqual(owner.home)
  expect(door).toMatchObject({ open: false, barred: true })
  g.time = 86400 + 21600
  Object.assign(g.player, at(door.x + side * 0.64, door.y))
  wait(g, 180)
  expect(door).toMatchObject({ open: true, barred: false })
  Object.assign(g.player, pos(door))
  wait(g, 15)
  expect(door.open).toBe(true)
  g.player.x -= side * 0.8
  wait(g, 15)
  expect(door).toMatchObject({ open: false, barred: true })
})
test('補強した新しい戸は住民にも開かず、死んだ住民は施錠しない', () => {
  const { world: g, owner, door } = rebuild('A-resident')
  Object.assign(door, { barred: true, reinforced: true, hp: 64 })
  g.time = 18 * 3600
  wait(g, 180)
  expect(distance(owner, owner.home)).toBeGreaterThan(1)
  expect(door).toMatchObject({ open: false, barred: true, hp: 64 })
  owner.hp = 0
  Object.assign(door, { barred: false, reinforced: false, open: true, hp: 40 })
  wait(g, 30)
  expect(door.open).toBe(true)
})

test('遠方で朝を迎えても、北の死者が12 m以内に残れば炭焼きは避難を続ける', () => {
  const owner = full.actors.find((a) => a.id === 'A-resident')!
  const g = start(
    structuredClone({
      ...full,
      actors: full.actors.filter((a) => [owner.id, 'A-dead0', 'A-dead1'].includes(a.id)),
      props: full.props.filter((b) => distance(b, owner) < 16),
    }),
    518,
    '従士',
  )
  const a = g.actors.find((b) => b.id === owner.id)!
  Object.assign(g.player, at(a.x + 1, a.y))
  g.player.items.push(stack('payment', 'cooked'))
  const strike = { x: 0, y: 0, aim: pos(a), guard: false, push: false, attack: true, run: false }
  step(g, strike)
  wait(g, 239)
  expect(a.hp).toBe(28)
  expect(a.offended).toBe(0)
  expect(distance(a, a.home)).toBeLessThan(0.1)
  const window = at(461.45, 482)
  const outside = at(530.1, 490.08)
  Object.assign(g.player, outside)
  wait(g, 299)
  const restored = parse(JSON.stringify(g))
  for (const state of [g, restored]) {
    const seller = state.actors.find((b) => b.id === owner.id)!
    const dead = state.actors.filter((b) => b !== seller)
    wait(state, 1)
    expect(distance(seller, seller.home)).toBeLessThan(0.1)
    state.time = 86400 + 21600 - 1.6
    wait(state, 3)
    expect(distance(seller, seller.home)).toBeLessThan(0.1)
    for (const b of dead) {
      expect(distance(b, seller)).toBeLessThan(12)
      expect(barrier(state, b, seller, 'sight')?.kind).toBe('wall')
    }
    Object.assign(state.player, window)
    expect(reach(state)).toContain(seller)
    expect(canTrade(state, seller)).toBe(false)
    expect(choices(state, seller, () => {}).map((o) => o.name)).toEqual(['今は逃げろ'])
    Object.assign(state.player, outside)
    dead[0]!.hp = 0
    wait(state, 301)
    expect(distance(seller, seller.home)).toBeLessThan(0.1)
    // 退いた最後の一体がちょうど12 mまで戻れば、安全だった時間は数え直す。
    const last = dead[1]!
    last.y = seller.y
    last.x = seller.x + 12.01
    last.home = pos(last)
    wait(state, 299)
    expect(seller.refugeUntil).toBe(state.tick + 1)
    last.x = seller.x + 12
    wait(state, 1)
    expect(seller.refugeUntil).toBe(state.tick + 300)
    expect(distance(seller, seller.home)).toBeLessThan(0.1)
    last.hp = 0
    wait(state, 299)
    Object.assign(state.player, window)
    expect(canTrade(state, seller)).toBe(false)
    wait(state, 1)
    expect(canTrade(state, seller)).toBe(true)
    expect(seller.moving).toBe(true)
    const trade = choices(state, seller, () => {})[1]!
    trade.start()
    trade.start()
    expect(seller.traded).toBe(1)
    expect(state.player.items.filter((s) => s.item === 'whetstone').map((s) => s.count)).toEqual([
      1,
    ])
    expect(state.player.items.some((s) => s.item === 'cooked')).toBe(false)
  }
  expect(restored).toEqual(g)
})

test('渡守の前で剣を振ったら交換の確定を止め、空振りなら戻りを終えてから再開する', () => {
  for (const aimAtSeller of [true, false]) {
    const g = home('F-resident')
    const seller = g.actors[0]!
    const p = g.player
    Object.assign(p, at(seller.x + 1, seller.y))
    const list = () => choices(g, seller, () => {})
    const stale = list()[1]!
    expect(stale.name).toContain('パン×1')
    step(g, {
      attack: true,
      run: false,
      guard: false,
      push: false,
      x: 0,
      y: 0,
      aim: aimAtSeller ? pos(seller) : at(p.x + 1, p.y),
    })
    wait(g, 1)
    expect(p.windup).toBe(6)
    expect(canTrade(g, seller)).toBe(false)
    expect(list().map((a) => a.name)).toEqual(['戦闘中は交換できない'])
    stale.start()
    expect(seller.traded).toBeUndefined()
    expect(p.items.some((s) => s.item === 'bread')).toBe(true)
    wait(g, p.cooldown! - 1)
    expect(seller.hp).toBe(aimAtSeller ? 28 : 60)
    expect(canTrade(g, seller)).toBe(false)
    wait(g, 1)
    if (aimAtSeller) {
      expect(list().map((a) => a.name)).toEqual(['今日は顔を見せるな'])
    } else {
      expect(canTrade(g, seller)).toBe(true)
      p.hit = 6
      p.stun = 15
      expect(canTrade(g, seller)).toBe(false)
      wait(g, 6)
      expect(canTrade(g, seller)).toBe(false)
      wait(g, 9)
      list()[1]!.start()
      expect(g.notice).toContain('縄を受け取った')
      expect(g.until).toBe(g.tick + 150)
      const after = list()
      expect(after.map((a) => a.name)).toEqual(['話す', '次は夜が明けてから来てくれ'])
      expect(hear(g, seller)).toMatch(clues['F-resident'])
      expect(p.items.find((s) => s.item === 'rope')?.count).toBe(2)
    }
  }
})

test.each([0, 1])('渡守の窓へ短弓を放つ。命中した日のみ交換を断る（日付 %d）', (after) => {
  const g = home('F-resident', true)
  const a = g.actors[0]!
  // 離れた家で施錠してから窓へ。戦闘は時刻を進める前に解決する。
  g.tick = 45000 - 26 + after
  g.time = 50400 + g.tick * 0.8
  wait(g, 1)
  Object.assign(g.player, at(a.home.x + 1.25, a.home.y))
  expect(reach(g)).toContain(a)
  const draw = { x: 0, y: 0, aim: pos(a), run: false, guard: true, attack: false, push: false }
  for (let i = 0; i < 24; i++) step(g, draw)
  expect(g.time).toBe(after ? 86400 : 86399.2)
  step(g, { ...draw, attack: true })
  expect(a.hp).toBe(18)
  expect(a.offended).toBe(after)
  const restored = parse(JSON.stringify(g))
  for (const run of [g, restored]) {
    const owner = run.actors[0]!
    wait(run, 299)
    expect(canTrade(run, owner)).toBe(false)
    expect(owner.refugeUntil).toBe(run.tick + 1)
    wait(run, 1)
    expect(canTrade(run, owner)).toBe(!after)
    const list = choices(run, owner, () => {})
    if (after) {
      expect(list.map((o) => o.name)).toEqual(['今日は顔を見せるな'])
      expect(owner.traded).toBeUndefined()
    } else {
      const trade = list.find((o) => o.name.includes('を交換'))!
      trade.start()
      trade.start()
      expect(owner.traded).toBe(0)
      expect(run.player.items.filter((s) => s.item === 'rope').map((s) => s.count)).toEqual([2])
    }
  }
  expect(restored).toEqual(g)
})

test.each([false, true])(
  '敵とプレイヤーが同じ tick に渡守を攻撃した場合もプレイヤーの攻撃を記録する（剣 %s）',
  (strike) => {
    const g = home('F-resident')
    const a = g.actors[0]!
    // 逃げる渡守の脇へ死者が回り込んだ場面。攻撃の予約はどちらも通常の処理を通す。
    const dead = structuredClone(
      full.actors.find((b) => b.id.startsWith('F-dead') && b.name === '歩く死者')!,
    )
    const spot = at(a.x - 0.9, a.y + 0.5)
    Object.assign(dead, spot, {
      home: spot,
      angle: Math.atan2(-0.5, 0.9),
      combat: { quarry: a.id },
    })
    g.actors.push(dead)
    Object.assign(g.player, at(a.x + 1, a.y + 0.9))
    // 剣が届くまでの長さだけ残して、同じ tick に当たるように振り始める。
    for (let i = 0; i < 60 && dead.windup !== 10; i++) wait(g, 1)
    expect(dead.windup).toBe(10)
    expect(dead.combat?.victim).toBe(a.id)
    // 渡守は歩き続ける。当たる時にいる所を狙う。
    const ahead = structuredClone(g)
    wait(ahead, 10)
    const aim = pos(ahead.actors[0]!)
    step(g, { x: 0, y: 0, run: false, guard: false, attack: strike, push: false, aim })
    wait(g, 8)
    expect(a.hp).toBe(60)
    expect(dead.windup).toBe(1)
    const restored = parse(JSON.stringify(g))
    for (const run of [g, restored]) {
      const owner = run.actors[0]!
      wait(run, 1)
      expect(owner.hp).toBe(strike ? 12 : 44)
      expect(owner.offended).toBe(strike ? 0 : undefined)
      expect(choices(run, owner, () => {}).map((o) => o.name)).toEqual([
        strike ? '今日は顔を見せるな' : '今は逃げろ',
      ])
    }
    expect(restored).toEqual(g)
  },
)
test('住民が出かけている間は、主人公が開けた表の戸が離れても閉まらない', () => {
  const g = start(valley518(), 518, '従士')
  const gate = g.props.find((b) => b.id === 'D-h1-0')!
  g.player.x = gate.x
  g.player.y = gate.y - 0.6
  gate.open = true
  wait(g, 30)
  g.player.y = gate.y + 3
  wait(g, 90)
  expect(gate.open).toBe(true)
})
