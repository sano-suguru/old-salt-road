import { restNames } from '../src/game/life'
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { transfer, use, work } from '../src/game/items'
import { distance, pos, type Game, type Prop } from '../src/game/model'
import { step } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { choices, reach } from '../src/ui/interact'
import { inside, nearby } from '../src/world/space'
import { at } from '../src/world/terrain'
import { generatorVersion } from '../src/world/version'
import { overnight } from './overnight'

// OSR_CAMP には村を出発してからの日数を指定する。テストには coverage/expedition/AB.json を使う。
const days = process.env.OSR_CAMP
const dayTicks = 108000
const folder = 'coverage/camp'

function stay(g: Game, day: number) {
  const base = (day - 1) * dayTicks
  const p = g.player
  const idle = { x: 0, y: 0, guard: false, attack: false, push: false, run: false, aim: g.spawn }
  const prop = (id: string) => g.props.find((b) => b.id === id)!
  const bed = prop('A-h12-33')
  const door = prop('A-h12-0')
  const box = prop('A-h12-34')
  const spare = 'A-h9-30-i0'
  let metres = 0
  function fail(reason: string): never {
    throw Error(
      reason +
        ' ' +
        JSON.stringify({
          day,
          tick: g.tick,
          player: pos(p),
          hp: p.hp,
          notice: g.notice,
          near: nearby(g, p, 1.1).map((b) => [b.name, b.x, b.y]),
          actors: g.actors
            .filter((a) => a.hp && distance(p, a) < 4)
            .map((a) => [a.name, a.x, a.y, a.hp]),
        }),
    )
  }
  function until(tick: number) {
    if (g.tick > tick) fail('予定を超過 ' + tick)
    while (g.tick < tick) {
      step(g, idle)
      if (!p.hp) fail('待機中に死亡')
    }
  }
  function go(x: number, y: number) {
    const goal = at(x, y)
    const deadline = g.tick + 40 + Math.ceil(distance(p, goal) * 15)
    while (distance(p, goal) > 0.08) {
      const before = pos(p)
      step(g, { ...idle, x: x - p.x, y: y - p.y, aim: goal })
      if (!p.hp || g.tick > deadline) fail('歩けない ' + x + ',' + y)
      metres += distance(before, p)
    }
  }
  function act(b: Prop, name: string) {
    if (!reach(g).includes(b)) fail('手が届かない ' + b.id)
    const option = choices(g, b, () => {}).find((o) => o.name.includes(name))
    if (!option) fail('選択肢がない ' + b.name + ' ' + name)
    option.start()
  }
  function sleep(hours: 3 | 6) {
    act(bed, restNames[hours]!)
    if (p.rest !== 4500 * hours) fail('眠れない')
    until(g.tick + p.rest)
    expect(p.rest).toBe(0)
    expect(g.notice).toBe('目が覚めた')
  }
  function eat() {
    for (let i = 0; i < 3; i++) {
      until(g.tick + 1)
      const before = p.food
      use(g, p.items.find((s) => s.item === 'apple')!.id)
      expect(p.food).toBeCloseTo(before + 10)
    }
  }

  let injured
  if (day === 1) {
    // 最初の家で歩く死者と戦う。自然回復と、拾った防具を別の家に預けておけることを確かめる。
    const entrance = prop('A-h9-0')
    const dead = g.actors.find((a) => a.id === 'A-dead22')!
    go(476, 497)
    // 版25では曲がり角で5.14 m先から追われる。小屋へ連れ込まず、同じ間合いで迎える。
    const tail = g.actors.find((a) => a.id === 'A-dead14')!
    expect(tail.combat?.quarry).toBe('player')
    expect(distance(p, tail)).toBeCloseTo(5.135, 3)
    const untilNear = g.tick + 90
    while (g.tick < untilNear && distance(p, tail) >= 3) until(g.tick + 1)
    expect(tail.combat?.quarry).toBe('player')
    expect(distance(p, tail)).toBeLessThan(3)
    const limit = g.tick + 120
    while (g.tick < limit && tail.hp > 0 && p.hp > 0)
      step(g, { ...idle, attack: distance(p, tail) < 1.5, aim: pos(tail) })
    expect(tail.hp).toBe(0)
    expect(p.hp).toBeGreaterThan(0)
    go(476, 509)
    go(466, 510.4)
    act(entrance, '戸を開ける')
    go(466, 513.35)
    const deadline = g.tick + 90
    while (distance(p, dead) > 1.05) {
      if (g.tick > deadline) fail('歩く死者が近づかない')
      until(g.tick + 1)
    }
    for (let i = 0; i < 2; i++) {
      step(g, { ...idle, attack: true, aim: pos(dead) })
      until(g.tick + 23)
    }
    expect(dead.hp).toBe(0)
    injured = p.hp
    expect(injured).toBeLessThan(100)
    expect(p.bleeding).toBe(false)

    go(466, 515.45)
    go(467, 515.45)
    const crate = prop('A-h9-30')
    act(crate, '中身を見る')
    transfer(g, spare, crate)
    expect(p.items.find((s) => s.id === spare)?.item).toBe('coat')
    go(466, 515.45)
    go(466, 510.4)
    act(entrance, '戸を閉める')
    go(476, 510.4)
    go(476, 524)
  } else {
    expect(g.tick).toBe(base)
    go(522, 533.9)
    go(522, 529.6)
    act(door, '戸を開ける')
    go(522, 527.4)
    act(door, '戸を閉める')
    go(522, 525.5)
    go(482.5, 525.5)
  }
  const spring = prop('A-town-1')
  const flask = p.items.find((s) => s.id === 'start-flask')!
  go(482.5, spring.y)
  act(spring, '革袋に水をくむ')
  expect(flask.water).toBe(4)
  for (let i = 0; i < 2 && p.water < 99; i++) {
    until(g.tick + 1)
    act(spring, 'その場で水を飲む')
  }
  expect(p.water).toBeGreaterThan(99)
  go(479, spring.y)
  go(479, 574.5)
  // 同じ六本から毎日収穫。保存をまたいでも24時間たつまでは選択肢が出ない。
  const orchard = g.props
    .filter((b) => b.kind === 'apple' && b.id.startsWith('A-town-'))
    .toSorted((a, b) => b.x - a.x)
    .slice(0, 6)
  expect(orchard).toHaveLength(6)
  for (const [i, b] of orchard.entries()) {
    go(b.x, 574.5)
    go(b.x, b.y + (b.y > 574 ? -1.1 : 1.1))
    const pick = base + 14500 + i * 200
    until(pick - 1)
    if (day > 1) {
      expect(b.ready).toBeGreaterThan(g.time)
      expect(choices(g, b, () => {}).some((o) => o.name.includes('を採る'))).toBe(false)
    }
    until(pick)
    act(b, 'を採る')
    expect(b.ready).toBe(g.time + 86400)
    if (i === 2) eat()
    go(b.x, 574.5)
  }
  go(479, 574.5)
  go(479, 525.5)
  go(522, 525.5)
  go(522, 527.4)
  act(door, '戸を開ける')
  go(522, 529.6)
  act(door, '戸を閉める')
  go(522, 532.45)
  go(523, 532.45)
  act(box, '中身を見る')
  if (day === 1) transfer(g, spare, box)
  expect(box.items.find((s) => s.id === spare)?.item).toBe('coat')
  expect(p.items.some((s) => s.id === spare)).toBe(false)
  go(523, 533.9)
  if (day === 1) act(bed, '帰還先')
  expect(p.bed).toBe(bed.id)
  expect(inside(g, p)?.id).toBe(door.house)
  until(base + 31500)
  sleep(6)
  eat()
  expect(p.items.some((s) => s.item === 'apple')).toBe(false)
  for (let i = 0; i < 2; i++) {
    until(g.tick + 1)
    use(g, flask.id)
  }
  expect(p.items.find((s) => s.id === flask.id)?.water).toBe(2)
  sleep(3)
  until(base + dayTicks)
  expect(g.time).toBe(50400 + day * 86400)
  expect(p.hp).toBe(100)
  expect(p.food).toBeCloseTo(60, 5)
  expect(p.water).toBeGreaterThan(45)
  expect(p.wet).toBe(0)
  expect(p.cold).toBe(0)
  expect(door.open).toBe(false)
  expect(door.hp).toBeGreaterThan(0)
  expect(work(g)).toBeUndefined()
  return { metres, injured }
}

it.runIf(!!days)(
  'ケーラーの森に泊まり、旅先で暮らす',
  () => {
    const last = Number(days)
    if (!Number.isInteger(last) || last < 1 || last > 30)
      throw Error('OSR_CAMP は1〜30の日数を指定')
    const begun = performance.now(),
      cpu = process.threadCpuUsage()
    let g = parse(readFileSync('coverage/expedition/AB.json', 'utf8'))
    expect(g.generatorVersion).toBe(generatorVersion)
    expect(g.seed).toBe(518)
    expect(g.player.job).toBe('従士')
    expect(g.tick).toBe(9794)
    // 版25で村から林への所要時間が1 tick延びた。同じ引き継ぎ地点をmm単位で照合する。
    expect(distance(g.player, at(480, 489.983))).toBeLessThan(0.001)
    expect(g.time).toBeCloseTo(58235.2, 5)
    expect(g.player.hp).toBe(100)
    mkdirSync(folder, { recursive: true })
    const report = folder + '/1-' + last + '.jsonl'
    writeFileSync(report, '')
    let metres = 0
    for (let day = 1; day <= last; day++) {
      const result = stay(g, day)
      metres += result.metres
      const file = folder + '/day-' + day + '.json'
      const snapshot = JSON.stringify(g)
      writeFileSync(file, snapshot)
      g = parse(readFileSync(file, 'utf8'))
      expect(JSON.stringify(g) === snapshot).toBe(true)
      const elapsed = process.threadCpuUsage(cpu)
      const stats = {
        day,
        seed: g.seed,
        version: g.generatorVersion,
        tick: g.tick,
        injured: result.injured,
        hp: g.player.hp,
        water: g.player.water,
        food: g.player.food,
        metres: Math.round(metres),
        weather: g.weather,
        apples: day * 6,
        elapsedMs: Math.round(performance.now() - begun),
        cpuMs: Math.round((elapsed.system + elapsed.user) / 1000),
      }
      appendFileSync(report, JSON.stringify(stats) + '\n')
      console.info(last === 30 ? '旅先通し' : '旅先区間', stats)
    }
  },
  7200000,
)

overnight('camp', stay)
