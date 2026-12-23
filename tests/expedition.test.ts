import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import design from '../data/design.json' with { type: 'json' }
import { start } from '../src/game/simulation'
import { capacity, slots } from '../src/game/catalog'
import { distance, pos, type Actor, type Pos } from '../src/game/model'
import { residentActions } from '../src/game/village'
import { parse } from '../src/save/check'
import { generate } from '../src/world/land'
import { at } from '../src/world/terrain'
import { challenge } from './gate'
import { lodging, provision } from './lodging'
import { pilgrimage } from './pilgrim'
import { traveller } from './traveller'

// OSR_EXPEDITION=1 pnpm test tests/expedition.test.ts
// 初日の夕方に村を出て、六つの地域の地下と設備を巡り、全武器を手に取り、全種類の敵を見て帰る。
// OSR_LOSS=1 では、取引できる住民が三人とも死んだ世界で同じ旅をする。
// 区切りごとの保存を coverage に残す。OSR_FROM=CF のように途中から始めた旅は、通しの検証に含めない。
const legs = ['DA', 'AB', 'BC', 'CF', 'FE', 'ED'] as const

it.runIf(process.env.OSR_EXPEDITION === '1')(
  '村からケーラーの森・砦・鉱山・リート沼・町をたどって村へ戻る',
  () => {
    const lost = process.env.OSR_LOSS === '1'
    const folder = lost ? 'coverage/loss' : 'coverage/expedition'
    const from = process.env.OSR_FROM
    const index = from ? legs.findIndex((l) => l === from) : 0
    if (index < 0) throw Error('OSR_FROM は ' + legs.join('・') + ' から指定する')
    mkdirSync(folder, { recursive: true })
    const log = pilgrimage(folder, !from)
    const file = (name: string) => folder + '/' + name + '.json'
    const world = from ? parse(readFileSync(file(from), 'utf8')) : start(generate(518), 518, '従士')
    if (lost) for (const a of world.actors) if (a.id.endsWith('-resident')) a.hp = 0
    const t = traveller(world, log.observe)
    const { prop, visit } = t
    const begun = performance.now()
    function note(name: string) {
      const p = t.g.player
      console.log(
        [
          Math.round((performance.now() - begun) / 1000) + ' s',
          name,
          Math.floor(t.g.time / 86400) + 1 + '日目 ' + t.clock().toFixed(1) + '時 ' + t.g.weather,
          Math.round(t.metres) + ' m',
          '体力' + Math.round(p.hp) + ' 水' + Math.round(p.water) + ' 食' + Math.round(p.food),
          p.items
            .map((s) => s.item + (s.count > 1 ? s.count : '') + (s.slot ? '/' + s.slot : ''))
            .join(' '),
        ].join('　'),
      )
    }
    function save(name: string) {
      const text = t.reload()
      writeFileSync(file(name), text)
      if (!lost) return
      for (const a of t.g.actors.filter((b) => b.id.endsWith('-resident'))) {
        // 弔われない住民は起き上がるが、取引には応じない。
        expect(residentActions(t.g, a).some((c) => c.name.includes('交換'))).toBe(false)
      }
    }
    const { well, forage, rest, recover, refresh } = lodging(t, (area) => note(area + ' の寝起き'))
    const shelf = (id: string) => prop(id)
    // 武器を手に取り、保存しても手元にあることを確かめてから棚へ戻す。
    function collect(id: string, item: string, wanted = false) {
      const b = shelf(id)
      // 手の武器が折れかけていれば、棚の近接武器に持ち替えて進む。
      const worn = (t.g.player.items.find((s) => s.slot === 'hand')?.wear ?? 0) < 25
      const keep = wanted || (worn && !['knife', 'staff'].includes(item) && t.melee.includes(item))
      t.rally()
      t.sneak(() => t.approach(b))
      // 折れた武器は、次の武器を取る前に置いていく。
      for (const s of t.g.player.items.filter((i) => i.wear === 0)) t.drop(s.item)
      const old = t.g.player.items.find((s) => s.slot === 'hand')
      if (keep && old) t.drop(old.item)
      log.collect(t.g, b, item, keep)
      if (keep) t.wield(item)
      t.leave()
    }
    // ワイバーンは晴れた朝と夕方に砦の上を飛ぶ。その間は家の中で待つ。
    function hide() {
      const hour = t.clock()
      if (hour > 13 || hour < 5) rest('B', 10)
      else if (t.g.weather === '晴れ' && hour < 10) rest('B', 10)
      refresh('B')
    }
    function descend(id: string, down: string, bar: string, up: string, rope?: string) {
      recover(id)
      const a = prop(down),
        b = prop(up)
      t.stairs(a)
      expect(t.g.player.floor).toBe(-1)
      if (id === 'F') visit(prop('F-cellar-16'), '鎖を外す', () => !!prop('F-cellar-16').open)
      visit(prop(bar), '横木を抜く', () => !!prop(bar).open)
      if (rope) t.pickUp(prop(rope), ['rope'])
      // 傷を巻く布が減っていれば、地下の箱から足す。
      const cloths = t.g.player.items.filter((s) => ['clean', 'bandage'].includes(s.item))
      const box = prop(id + '-cellar-8')
      const spare = box.items.some((s) => s.item === 'clean')
      if (spare && cloths.reduce((n, s) => n + s.count, 0) < 3 && t.reachable(box))
        t.take(box, 'clean')
      t.stairs(b)
      expect(t.g.player.floor).toBe(0)
      log.underground(t.g, id, a, b)
      note(id + ' 地下')
      recover(id)
    }
    const actor = (id: string) => t.g.actors.find((a) => a.id === id)!
    function see(...ids: string[]) {
      for (const id of ids) {
        const a: Actor = actor(id)
        if (log.seen(a)) continue
        // 夜と地下では、すぐ近くまで寄らないと見えない。
        t.glimpse(a, a.floor || t.clock() < 7 || t.clock() > 18 ? 7.5 : 13)
        t.wait(8)
        if (!log.seen(a)) throw Error('見届けられない ' + id + a.name)
      }
    }
    const tasks: Record<string, () => void> = {
      D() {
        collect('D-h1-32', 'staff')
        t.swap(prop('D-h1-33'), 'pack')
        t.take(prop('D-h1-32'), 'mallet')
        t.take(prop('D-h1-32'), 'nail', 8)
        collect('D-h0-32', 'knife')
        for (const [id, item] of [
          ['D-h0-32', 'clean'],
          ['D-h4-32', 'clean'],
          ['D-h2-32', 'bandage'],
        ] as const)
          t.pickUp(prop(id), [item])
        const rack = prop('D-h5-32')
        t.approach(rack)
        t.put(rack, 'sword')
        collect('D-h5-32', 'sword', true)
        // 鎧を着た衛兵と黒騎士には、刃より打撃が通る。両手で持つので盾は置いていく。
        t.approach(prop('D-h3-44'))
        t.put(prop('D-h3-44'), 'shield')
        t.put(prop('D-h3-44'), 'sword')
        collect('D-h3-44', 'mace', true)
        rest('D')
      },
      A() {
        collect('A-h0-32', 'axe')
        collect('A-h1-32', 'club')
        collect('A-h2-28', 'bow')
        const saw = prop('A-town-29')
        visit(saw, '止め木を外す', () => saw.stage === 1)
        visit(saw, '水路のごみを払う', () => saw.stage === 2)
        see('m7', 'm8', 'm10', 'm11')
        descend('A', 'A-cellar-4', 'A-cellar-13', 'A-cellar-7')
      },
      B() {
        hide()
        save('knight')
        const knight = actor('m9')
        see('m9', 'm12')
        const gate = prop('B-town-28')
        // 縄張りのすぐ外から誘い、倒してから閂を引く。
        t.walk(at(knight.home.x, knight.home.y - 9), 1)
        t.rally()
        for (let i = 0; i < 4000 && knight.hp > 0; i++) t.tick(challenge(t.g, knight))
        expect(knight.hp).toBe(0)
        visit(gate, '門の閂を引く', () => !!gate.open)
        recover('B')
        collect('B-h0-32', 'longbow')
        collect('B-h1-32', 'greatsword')
        collect('B-h2-32', 'poleaxe')
        t.pickUp(prop('B-h14-28'), ['whetstone'])
        hide()
        descend('B', 'B-cellar-4', 'B-cellar-13', 'B-cellar-7')
      },
      C() {
        collect('C-h1-28', 'hammer')
        // 袋に空きがあれば、釘と二つ目の砥石も足す。
        for (const s of prop('C-h1-28').items.filter((i) => ['nail', 'whetstone'].includes(i.item)))
          t.pick(prop('C-h1-28'), s.id)
        collect('C-h2-32', 'javelin')
        const sluice = prop('C-town-28')
        visit(sluice, '取水板を閉じる', () => !sluice.open)
        see('m15')
        descend('C', 'C-cellar-4', 'C-cellar-13', 'C-cellar-7', 'C-cellar-8')
        const hoist = prop('C-cellar-16')
        t.haul(hoist, 'plank', 2, () => t.timber(hoist))
        visit(hoist, '巻き上げ機を直す', () => !!hoist.stage)
        t.regear()
        t.approach(hoist)
        t.put(hoist, 'flint')
        t.act(hoist, '向こうの箱に送る')
        const lower = prop('C-cellar-17')
        t.stairs(prop('C-cellar-6'))
        t.approach(lower)
        for (let i = 0; i < 40 && hoist.ready; i++) t.wait(15)
        expect(lower.items.map((s) => s.id)).toContain('start-flint')
        t.take(lower, 'flint')
        t.stairs(prop('C-cellar-7'))
      },
      F() {
        collect('F-h0-32', 'spear')
        collect('F-h1-32', 'sling')
        see('m4', 'm5', 'm16')
        descend('F', 'F-cellar-4', 'F-cellar-13', 'F-cellar-7')
        const wheel = prop('F-town-33')
        visit(wheel, '回す', () => !!wheel.open)
        const boat = prop('F-town-35')
        t.gather('rope', 1, boat, 90)
        t.haul(boat, 'plank', 2, () => t.timber(boat))
        visit(boat, '川舟を直す', () => !!boat.stage)
        t.regear()
      },
      E() {
        collect('E-h2-28', 'crossbow')
        collect('E-h1-32', 'bill')
        // 村の水車と荷車の修理には釘が八本要る。
        t.pickUp(prop('E-h37-31'), ['nail'])
        see('m2', 'm13', 'm14')
        descend('E', 'E-cellar-4', 'E-cellar-12', 'E-cellar-7')
        // 天気はシードで決まる。沼には何日も暮らせる食べ物がなく、町は夜の群れが多い。
        // 町で食べ物を集めて沼へ戻り、霧の夜を待つ。
        const light = t.g.actors.find((a) => a.name === '鬼火')!
        t.drink(well('E'))
        forage('E', 10)
        sail(moored)
        while (t.g.time < 7 * 86400 + 21 * 3600) {
          const evening = t.clock() < 12
          // 夜の井戸端には群れがいる。水汲みは朝だけにする。
          if (evening) refresh('F')
          rest('F', evening ? 22 : 8)
          if (evening) writeFileSync(file('inn'), t.reload())
        }
        expect(t.g.weather).toBe('霧')
        see(light.id)
        writeFileSync(file('light'), t.reload())
        rest('F', 8)
        refresh('F')
        // 石を拾って投げられる投石紐は、帰った後の狩りに使う。
        const sling = prop('F-h1-32')
        t.sneak(() => t.approach(sling))
        if (slots(t.g.player.items) >= capacity(t.g.player.items)) t.drop('whetstone')
        t.take(sling, 'sling')
        t.leave()
        sail(quay)
      },
      home() {
        see('m1')
        t.stairs(prop('D-tower'))
        see('m3')
        const bar = prop('D-bar')
        visit(bar, '横木を抜く', () => !!bar.open)
        t.stairs(prop('D-yard-return'))
        log.underground(t.g, 'D', prop('D-tower'), prop('D-yard-return'))
        const mill = prop('D-town-52')
        t.haul(mill, 'plank', 1, () => t.timber(mill))
        visit(mill, '水車を直す', () => !!mill.stage)
        t.regear()
        const cart = prop('D-town-65')
        t.gather('nail', 6, cart, 90)
        const store = prop('D-h1-35')
        t.haul(cart, 'plank', 2, () => store)
        t.haul(cart, 'wheel', 1, () => prop('D-h1-33'))
        visit(cart, '荷車を直す', () => !!cart.stage)
        t.regear()
        t.approach(cart)
        t.put(cart, 'flint')
        const parked = pos(cart)
        t.free()
        visit(cart, '荷車を握る', () => t.g.player.ride === cart.id)
        t.push(cart, at(parked.x - 7, 1510))
        expect(distance(cart, parked)).toBeGreaterThan(5)
        save('cart')
        t.act(cart, '荷車を放す')
        refresh('D')
      },
    }
    const quay = at(1556.72, 1614.5)
    const moored = at(2540, 1614.5)
    // 川舟で沼の本流を行き来し、桟橋に着ける。
    function sail(to: Pos) {
      const boat = prop('F-town-35')
      t.approach(boat)
      t.put(boat, 'flint')
      visit(boat, '舟に乗る', () => t.g.player.ride === boat.id)
      if (to === quay) save('boat')
      t.row(prop('F-town-35'), to)
      const landed = prop('F-town-35')
      t.act(landed, '桟橋に降りる')
      expect(t.g.player.ride).toBeUndefined()
      t.approach(landed)
      t.take(landed, 'flint')
      expect(t.carried('flint')?.id).toBe('start-flint')
    }
    const road = (a: string, b: string) => {
      const l = t.road(a, b)
      return l.slice(1).reduce((n, p, i) => n + distance(l[i]!, p), 0)
    }
    if (!index) tasks.D!()
    for (const leg of legs.slice(index)) {
      const [a, b] = [leg[0]!, leg[1]!]
      if (leg !== from) save(leg)
      note(leg)
      if (a !== 'D') tasks[a]!()
      if (a === 'B') hide()
      t.sharpen()
      refresh(a)
      // 日が落ちるまでに着ける時刻に出る。砦へは、ワイバーンの飛ばない昼の間に着く。
      const spent = road(a, b) / 290
      const early = b === 'B' ? 10.3 - spent : 5
      const late = (b === 'B' ? 14.5 : 17.5) - spent
      if (t.clock() > late || t.clock() < early) rest(a, Math.max(6, early))
      if (leg === 'FE') sail(quay)
      else t.travel(a, b)
      note(b + ' に着いた')
      refresh(b)
      // 日が傾いたか、傷が深ければ、先に休む。
      if (t.clock() > 16.5 || t.clock() < 5 || t.g.player.hp < 65) {
        rest(b)
        refresh(b)
      }
    }
    save('home')
    tasks.home!()
    t.walk(at(t.g.spawn.x, t.g.spawn.y), 0.3)
    expect(distance(t.g.player, t.g.spawn)).toBeLessThan(0.4)
    save('returned')
    note('帰宅')
    if (!from) {
      const facility = (name: string) =>
        t.g.props.filter((b) => b.kind === 'facility' && b.name === name)
      expect(facility('製材台')[0]?.stage).toBe(2)
      expect(facility('巻き上げ場').some((b) => b.stage)).toBe(true)
      expect(facility('水車')[0]?.stage).toBe(1)
      for (const name of ['城門', '点検廊の鎖', '堤ハンドル', '地下倉の横木', '搬入口の横木'])
        expect(facility(name)[0]?.open, name).toBe(true)
      expect(design.weapons).toHaveLength(16)
    }
    expect(prop('D-town-65').items.map((s) => s.id)).toContain('start-flint')
    expect(t.g.player.hp).toBeGreaterThan(0)
    expect(t.g.player.food).toBeGreaterThan(20)
    expect(t.g.player.water).toBeGreaterThan(20)
    log.finish(t.g)
    if (lost) {
      // 満腹で帰ることもあるので、食べた分と持っている分を合わせて比べる。
      const before = provision(t.g)
      forage('D', 6)
      expect(provision(t.g)).toBeGreaterThan(before)
      save('dinner')
      note('農家での食事')
    }
  },
  1_800_000,
)
