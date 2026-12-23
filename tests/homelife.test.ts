import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { recipes, transfer, use, work } from '../src/game/items'
import { actions } from '../src/game/life'
import { distance, pos, type Game, type Prop } from '../src/game/model'
import { start, step } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { choices, reach } from '../src/ui/interact'
import { generate } from '../src/world/land'
import { inside, nearby } from '../src/world/space'
import { at } from '../src/world/terrain'
import { generatorVersion } from '../src/world/version'
import { deathBag, restart, stored } from './heirlooms'
import { overnight } from './overnight'

// OSR_HOME=1 で初日、30 で通し。OSR_HOME=21 OSR_HOME_FROM=20 なら19日目の終わりから2日。
// OSR_HOME=practice は初日に死と再建だけを予行する。短縮試験を通し試験の合格に数えない。
// OSR_RETURNED=coverage/expedition/returned.json を指定すれば遠征を含めて30日。旅先での経過も初日に数える。
// OSR_HOME=30 nice -n 15 pnpm test --maxWorkers=1 tests/homelife.test.ts
const seed = 518
const dayTicks = 108000
const returned = process.env.OSR_RETURNED
const folder = returned ? 'coverage/homecoming' : 'coverage/homelife'
const orchardDay = returned ? 2 : 1
const file = (day: number) => folder + '/day-' + day + '.json'
const mode = process.env.OSR_HOME

type Retained = { bag?: Prop; stock?: string[] }
function village(g: Game, day: number, practice: boolean, retained: Retained) {
  const base = (day - 1) * dayTicks
  const home = g.props.filter((b) => b.house === 'D-h0')
  const bed = home.find((b) => b.kind === 'bed')!
  const door = home.find((b) => b.kind === 'door')!
  function plots(kind: Prop['kind']) {
    return g.props.filter((b) => b.kind === kind && b.id.startsWith('D-town-'))
  }
  const traders = g.actors.filter((a) => ['車大工', '炭焼き', '渡守'].includes(a.name))
  let metres = 0
  const idle = { x: 0, y: 0, guard: false, attack: false, push: false, run: false, aim: g.spawn }
  function fail(reason: string): never {
    const p = g.player
    throw Error(
      reason +
        ' ' +
        JSON.stringify({
          day,
          tick: g.tick,
          player: pos(p),
          hp: p.hp,
          notice: g.notice,
          items: p.items.map((s) => s.item),
          near: nearby(g, p, 1.1).map((b) => [b.name, b.x, b.y]),
          actors: g.actors.filter((a) => a.hp && distance(p, a) < 4).map((a) => [a.name, a.x, a.y]),
        }),
    )
  }
  function until(tick: number) {
    if (g.tick > tick) fail('予定を超過 ' + tick)
    while (g.tick < tick) {
      step(g, idle)
      if (!g.player.hp) fail('待機中に死亡')
    }
  }
  function go(x: number, y: number) {
    const p = g.player,
      goal = at(x, y)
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
  function count(item: string) {
    return g.player.items.reduce((sum, s) => (s.item === item ? sum + s.count : sum), 0)
  }
  function gather(b: Prop, item: string) {
    const n = count(item)
    act(b, 'を採る')
    if (count(item) !== n + 1) fail('採集失敗 ' + item)
    expect(choices(g, b, () => {}).some((o) => o.name.includes('を採る'))).toBe(false)
  }
  function enter() {
    go(511, 1506.6)
    act(door, '戸を開ける')
    go(511, 1504.4)
    act(door, '戸を閉める')
    go(511, 1500.6)
    go(512, 1500.6)
    act(bed, '帰還先')
    expect(g.player.bed).toBe(bed.id)
    expect(inside(g, g.player)?.id).toBe(door.house)
    expect(door.open).toBe(false)
    expect(door.hp).toBeGreaterThan(0)
  }
  function leave() {
    go(511, 1500.6)
    go(511, 1504.4)
    act(door, '戸を開ける')
    go(511, 1506.6)
    act(door, '戸を閉める')
  }
  function drink() {
    const well = plots('well')[0]!
    go(507.5, 1509)
    act(well, 'その場で水を飲む')
    until(g.tick + 1)
    act(well, 'その場で水を飲む')
    expect(g.player.water).toBeGreaterThan(95)
  }
  function eat() {
    for (let i = 0; i < 3; i++) {
      until(g.tick + 1)
      const before = g.player.food
      use(g, g.player.items.find((s) => s.item === 'apple')!.id)
      expect(g.player.food).toBeCloseTo(before + 10)
    }
  }
  function tools() {
    for (const b of plots('rock').slice(0, 2)) {
      go(b.x, b.y)
      gather(b, 'stone')
    }
    for (const b of plots('branch').slice(0, 5)) {
      go(b.x, b.y)
      gather(b, 'branch')
    }
    for (const name of ['木の金槌', '粗い杖']) {
      recipes(g)
        .find((r) => r.name.includes(name))!
        .start()
      const job = work(g)
      if (!job) fail('手仕事が始まらない ' + name)
      until(g.tick + job.total)
      expect(work(g)).toBeUndefined()
    }
    expect(count('branch') + count('stone')).toBe(0)
    for (const item of ['crudeMallet', 'crudeStaff']) {
      until(g.tick + 1)
      use(g, g.player.items.find((s) => s.item === item)!.id)
      expect(g.player.items.find((s) => s.slot === 'hand')?.item).toBe(item)
    }
    for (const b of plots('straw').slice(3, 5)) {
      go(b.x, b.y)
      gather(b, 'straw')
    }
  }
  function weave() {
    go(504, 1513)
    go(500.3, 1513)
    const loom = plots('loom')[0]!
    act(loom, '布1を織る')
    expect(loom.ready).toBe(g.time + 600)
    expect(count('straw')).toBe(0)
    until(g.tick + 750)
    act(loom, '取り出す')
    expect(loom.ready).toBeUndefined()
    const cloth = g.props.at(-1)!
    expect(reach(g)).toContain(cloth)
    transfer(g, cloth.items[0]!.id, cloth)
    expect(count('cloth')).toBe(1)
    go(505, 1513)
  }
  function sleep(hours: 1 | 3 | 6) {
    act(bed, hours + '時間休む')
    if (g.player.rest !== 4500 * hours) fail('眠れない')
    until(g.tick + g.player.rest)
    expect(g.player.rest).toBe(0)
    expect(g.notice).toBe('目が覚めた')
  }
  if (returned && day === 1) {
    // 遠征帰りは翌朝。再生成や時計の補正をせず、農家でパンを食べて服を乾かす。
    const baseTick = g.tick
    const { hp, food } = g.player
    expect(distance(g.player, g.spawn)).toBeLessThan(0.12)
    expect(g.tick).toBeGreaterThan(0)
    expect(g.time).toBe(50400 + (g.tick * 4) / 5)
    console.info('帰還時', { tick: g.tick, hp, food, water: g.player.water, wet: g.player.wet })
    drink()
    enter()
    const shelf = home.find((b) => b.kind === 'shelf')!
    go(510, 1500.6)
    act(shelf, '中身を見る')
    const bread = shelf.items.find((s) => s.item === 'bread')!
    transfer(g, bread.id, shelf)
    expect(count('bread')).toBe(1)
    until(g.tick + 1)
    use(g, bread.id)
    expect(count('bread')).toBe(0)
    go(512, 1500.6)
    sleep(3)
    until(dayTicks)
    expect(g.player.food).toBeCloseTo(food + 25 - (60 * (dayTicks - baseTick)) / dayTicks, 5)
    expect(g.player.hp).toBeGreaterThan(hp)
    expect(g.player.wet).toBe(0)
    return metres
  }
  expect(g.tick).toBe(base)
  expect(traders).toHaveLength(3)
  if (day === 10 || practice) {
    expect(traders.every((a) => a.hp > 0)).toBe(true)
    for (const trader of traders) trader.hp = 0
  }
  if (day >= 10 || practice) {
    expect(traders.every((a) => a.hp === 0 && !actions(g, a).length)).toBe(true)
    retained.stock ??= stored(g)
  }
  // 区間再試験と配布版からの翌日は、読み込んだ時点の袋を基準にする。
  if (day > 20) retained.bag ??= structuredClone(deathBag(g))
  if (practice) enter()
  const rebuild = day === 20 || practice
  if (rebuild) {
    retained.bag = restart(g, idle)
    expect(stored(g)).toEqual(retained.stock)
    expect(pos(g.player)).toEqual(pos(bed))
  }
  // 作中一日の消費60と果実6個が釣り合う。死亡日は復活直後の満腹から残り時間分を差し引く。
  const foodAtEnd = g.player.food + (60 * (g.tick - base)) / dayTicks
  if (day > 1 || practice) leave()
  drink()
  if (rebuild) tools()
  else {
    go(505, 1513)
    go(505, 1530)
  }
  go(508, 1578)
  go(508, 1594.5)
  // 村外れの果樹園へ歩く。採る時刻を毎日そろえ、24時間の境目を前後から検査。
  const orchard = plots('apple')
    .slice(2)
    .toSorted((a, b) => b.x - a.x)
  expect(orchard).toHaveLength(6)
  for (const [i, b] of orchard.entries()) {
    go(b.x, 1594.5)
    go(b.x, b.y + (b.y > 1594 ? -1.1 : 1.1))
    const pick = base + 3500 + i * 350
    until(pick - 1)
    if (day > orchardDay) {
      expect(b.ready).toBeGreaterThan(g.time)
      expect(choices(g, b, () => {}).some((o) => o.name.includes('を採る'))).toBe(false)
    }
    until(pick)
    gather(b, 'apple')
    expect(b.ready).toBe(g.time + 86400)
    if (i === 2) eat()
    go(b.x, 1594.5)
  }
  expect(count('apple')).toBe(3)
  go(508, 1594.5)
  go(505, 1530)
  go(505, 1513)
  if (rebuild) weave()
  enter()
  if (day >= 20 || practice) {
    expect(g.player.items.map((s) => s.item)).toEqual(
      expect.arrayContaining(['cloth', 'crudeStaff', 'crudeMallet']),
    )
    const bag = deathBag(g)
    expect(bag).toStrictEqual(retained.bag)
    expect(reach(g)).toContain(bag)
  }
  if (practice) {
    sleep(1)
    return metres
  }
  sleep(6)
  until(base + dayTicks / 2)
  eat()
  expect(count('apple')).toBe(0)
  leave()
  drink()
  enter()
  sleep(6)
  until(base + dayTicks)
  expect(g.time).toBe(50400 + day * 86400)
  expect(g.player.food).toBeCloseTo(foodAtEnd, 5)
  expect(g.player.water).toBeGreaterThan(45)
  expect(g.player.hp).toBeGreaterThan(0)
  expect(work(g)).toBeUndefined()
  return metres
}

it.runIf(!!mode)(
  returned
    ? '25・27節　遠征と帰宅後を合わせて30日暮らす'
    : '27節 石橋村で一か月暮らし、商人と装備を失ってから立て直す',
  () => {
    const practice = mode === 'practice'
    if (practice && returned) throw Error('遠征からの再開は OSR_HOME で最終日を指定')
    const last = practice ? 1 : Number(mode)
    const first = Number(process.env.OSR_HOME_FROM ?? 1)
    if (
      !Number.isInteger(first) ||
      !Number.isInteger(last) ||
      first < 1 ||
      last > 30 ||
      first > last
    )
      throw Error('OSR_HOME_FROM と OSR_HOME は1〜30の日数を指定')
    const begun = performance.now(),
      cpu = process.threadCpuUsage()
    const full = first === 1 && last === 30
    let g =
      first > 1
        ? parse(readFileSync(file(first - 1), 'utf8'))
        : returned
          ? parse(readFileSync(returned, 'utf8'))
          : start(generate(seed), seed, '従士')
    expect(g.seed).toBe(seed)
    if (full) expect(g.generatorVersion).toBe(generatorVersion)
    const report = folder + '/' + first + '-' + last + '.jsonl'
    if (!practice) {
      mkdirSync(folder, { recursive: true })
      writeFileSync(report, '')
    }
    let metres = 0
    const weather = new Set<string>()
    const retained: Retained = {}
    for (let day = first; day <= last; day++) {
      const rebuild = day === 20 || practice
      const carrying = structuredClone(g.player.items)
      metres += village(g, day, practice, retained)
      weather.add(g.weather)
      const snapshot = JSON.stringify(g)
      g = parse(snapshot)
      expect(JSON.stringify(g) === snapshot).toBe(true)
      if (retained.stock) {
        expect(stored(g), day + '日目の保管品').toEqual(retained.stock)
        const traders = g.actors.filter((a) => a.id.endsWith('-resident'))
        expect(traders).toHaveLength(3)
        for (const a of traders) {
          expect(a.hp).toBe(0)
          expect(actions(g, a)).toHaveLength(0)
          if (!practice) expect(a.diedAt).toBe(50400 + 9 * 86400 + 0.8)
        }
        if (day >= 20 || practice) expect(deathBag(g)).toStrictEqual(retained.bag)
        else expect(g.props.some((b) => b.name === '死亡袋')).toBe(false)
        if (rebuild) {
          const goods = g.player.items.filter((s) => s.item !== 'apple')
          const apples = g.player.items.filter((s) => s.item === 'apple')
          expect(apples.map((s) => s.count)).toEqual(practice ? [3] : [])
          expect(goods.map((s) => s.item).toSorted()).toEqual([
            'bag',
            'cloth',
            'crudeMallet',
            'crudeStaff',
            'rough',
          ])
          expect(goods.every((s) => s.count === 1)).toBe(true)
        } else expect(g.player.items).toStrictEqual(carrying)
      }
      if (returned) {
        // 遠征の荷と開けた城門は残り、一度食べたパンは棚にも持ち物にも復活しない。
        expect(
          g.props
            .find((b) => b.kind === 'cart' && distance(b, g.spawn) < 20)
            ?.items.some((s) => s.id === 'start-flint'),
        ).toBe(true)
        expect(g.props.find((b) => b.kind === 'facility' && b.name === '城門')?.open).toBe(true)
        expect(
          g.props
            .find((b) => b.house === 'D-h0' && b.kind === 'shelf')
            ?.items.some((s) => s.item === 'bread'),
        ).toBe(false)
        expect(g.player.items.some((s) => s.item === 'bread')).toBe(false)
        expect(g.tick).toBe(day * dayTicks)
        expect(g.time).toBe(50400 + day * 86400)
        if (day >= 3) expect(g.player.hp).toBe(100)
      }
      if (!practice) writeFileSync(file(day), snapshot)
      const elapsed = process.threadCpuUsage(cpu)
      const stats = {
        day,
        seed,
        version: g.generatorVersion,
        tick: g.tick,
        hp: g.player.hp,
        water: g.player.water,
        food: g.player.food,
        metres: Math.round(metres),
        weather: g.weather,
        job: g.player.job,
        apples: (day - Math.max(orchardDay, first) + 1) * 6,
        storedStacks: retained.stock?.length,
        deathBag: retained.bag?.id,
        dropped: rebuild || day === last ? retained.bag?.items : undefined,
        elapsedMs: Math.round(performance.now() - begun),
        cpuMs: Math.round((elapsed.system + elapsed.user) / 1000),
      }
      if (!practice) appendFileSync(report, JSON.stringify(stats) + '\n')
      console.info(full ? '通し' : practice ? '再建予行' : '区間', stats)
    }
    if (full) expect(weather.size).toBe(3)
  },
  7200000,
)

overnight('homecoming', (g, day) => village(g, day, false, {}))
