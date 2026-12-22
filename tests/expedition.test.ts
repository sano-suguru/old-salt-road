import { reedCamp } from './reed'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { it, expect } from 'vitest'
import { residentActions } from '../src/game/village'
import { generate } from '../src/world/land'
import { start, step as advance, type Controls } from '../src/game/simulation'
import { distance, pos, type Pos, type Prop } from '../src/game/model'
import { at, centre } from '../src/world/terrain'
import { blocked, nearby } from '../src/world/space'
import { parse } from '../src/save/check'
import { choices, reach } from '../src/ui/interact'
import { equip, recipes, transfer, use, work } from '../src/game/items'

import { pilgrimage } from './pilgrim'

// OSR_LOSS=1 または OSR_PILGRIM=1 を併用すると11A節と01節を別に検証。docs/pilgrim.md。
// OSR_EXPEDITION=1 pnpm test tests/expedition.test.ts
// OSR_CHECKPOINTS=1 で保存。OSR_FROM=CF OSR_THROUGH=CF なら鉱山の探索だけを再試験。
// OSR_FROM=home は教会前から帰宅まで。途中からの再試験は通し検証に含めない。
// 30 Hz の移動入力と画面で選べる操作だけで進める。各地域で同じ枠を保存・再読込する。
it.runIf(process.env.OSR_EXPEDITION === '1')(
  '村から炭焼き林・砦・鉱山・葦原・町をたどって村へ戻る',
  () => {
    const route = ['DA', 'AB', 'BC', 'CF', 'FE', 'ED']
    const beginAt = process.env.OSR_FROM
    const reed = beginAt && /^(shore|fire|inn[0-6]|fog|boat)$/.test(beginAt) ? beginAt : undefined
    const index = reed
      ? route.indexOf('FE')
      : beginAt === 'home'
        ? route.length
        : beginAt
          ? route.indexOf(beginAt)
          : 0
    if (index < 0) throw Error('OSR_FROM は ' + route.join('・') + '・home から指定する')
    const through = process.env.OSR_THROUGH
    if (through && (through === 'shore' ? route.indexOf('FE') : route.indexOf(through)) < index)
      throw Error('OSR_THROUGHが不正')
    const lost = process.env.OSR_LOSS === '1'
    const extended = process.env.OSR_PILGRIM === '1'
    if (((reed && reed !== 'boat') || through === 'shore') && !extended)
      throw Error('葦原での宿泊は巡礼のみ')
    if (reed && through === 'shore') throw Error('宿泊途中からは入宿前へ戻れない')
    if (extended && lost) throw Error('住民死亡と武器の旅は別々に指定')
    const folder = lost ? 'coverage/loss' : extended ? 'coverage/pilgrim' : 'coverage/expedition'
    const pilgrim = extended ? pilgrimage(folder, !beginAt && !through) : undefined
    const file = (leg: string) => folder + '/' + leg + '.json'
    let g = beginAt ? parse(readFileSync(file(beginAt), 'utf8')) : start(generate(518), 518, '従士')
    // 11A節。出発時に3人の死亡だけを与え、以後は通常の保存と移動を使う。
    function residents() {
      const traders = g.actors.filter((a) => a.id.endsWith('-resident'))
      expect(traders.map((a) => a.name).toSorted()).toEqual(['渡守', '炭焼き', '車大工'].toSorted())
      return traders
    }
    function alone() {
      for (const trader of residents()) {
        expect(trader.hp).toBe(0)
        expect(residentActions(g, trader)).toHaveLength(0)
      }
    }
    if (lost && !beginAt) {
      for (const trader of residents()) trader.hp = 0
      reload('全住民死亡')
      expect(g.props.filter((b) => b.kind === 'boat' && b.stage)).toHaveLength(0)
    }
    if (beginAt) console.log('途中からの再試験（通し検証の対象外）', beginAt)
    if (process.env.OSR_CHECKPOINTS) mkdirSync(folder, { recursive: true })
    function checkpoint(name: string) {
      if (process.env.OSR_CHECKPOINTS) writeFileSync(file(name), JSON.stringify(g))
    }
    function reload(name: string) {
      const snapshot = JSON.stringify(g)
      g = parse(snapshot)
      if (lost) alone()
      expect(JSON.stringify(g) === snapshot, name + 'の再読込で状態が変わった').toBe(true)
    }
    function step(game: typeof g, input: Controls) {
      advance(game, input)
      pilgrim?.observe(game)
    }
    let running = false
    const begins = performance.now()
    let metres = 0
    function log(section: string) {
      const p = g.player
      console.log(section, {
        経過秒: Math.round((performance.now() - begins) / 1000),
        距離m: Math.round(metres),
        tick: g.tick,
        時刻: Math.round(g.time / 36) / 100,
        天候: g.weather,
        体力: Math.round(p.hp),
        濡れ: Math.round(p.wet),
        冷え: !!p.cold,
        水分: Math.round(p.water),
        満腹: Math.round(p.food),
      })
    }
    // 街道では5m以内の相手を見て進路を左右にずらす。建物へ逃げ込まないよう道の幅で制限。
    // 地下と戸口の狭い経路は迂回をやめ、詰まったら正面の相手を押し返す。
    function go(dest: Pos, detour = true, stair = false, entrance?: Prop) {
      const p = g.player
      const from = pos(p)
      const timeout = g.tick + Math.ceil(distance(p, dest) * (p.crouch ? 27 : 21)) + 65
      let stalled = 0,
        turn = 0,
        until = 0
      while (distance(p, dest) > 0.115 && g.tick < timeout && p.hp > 0 && stalled < 35) {
        if (
          stair &&
          distance(p, dest) < 3 &&
          reach(g).some((a) => 'kind' in a && a.kind === 'stairs')
        )
          return
        // 住民の前では取っ手から手を離した直後に閉められることがある。
        if (entrance?.hp && !entrance.open && reach(g).includes(entrance))
          act(entrance.name, '開ける')
        if (p.stamina < 28) running = false
        if (p.stamina > 95) running = true
        const angle = Math.atan2(dest.y - p.y, dest.x - p.x)
        const near = g.actors.filter(
          (a) =>
            a.floor === p.floor &&
            !a.z &&
            a.hp > 0 &&
            a.name !== '鬼火' &&
            Math.abs(p.x - a.x) < 5 &&
            Math.abs(p.y - a.y) < 5 &&
            distance(a, p) < 5,
        )
        let dir = angle
        if (near.length && detour) {
          let cost = Infinity
          for (let i = -5; i <= 5; i++) {
            const d = angle + (Math.PI * i) / 12
            let loss = Math.abs(i) + (g.tick < until && turn * i < 0 ? 1 : 0)
            for (const t of [0.4, 0.8, 1.4, 2.4, 3.8]) {
              const q = at(p.x + t * Math.cos(d), p.y + t * Math.sin(d), p.floor)
              if (
                blocked(g, q) ||
                Math.abs((q.x - from.x) * (dest.y - from.y) - (q.y - from.y) * (dest.x - from.x)) >
                  distance(from, dest) * 2.8
              )
                loss += 30 / t
              for (const a of near) loss += (Math.max(0, 1.9 - distance(a, q)) * 5) / t
              if (loss > cost || distance(p, dest) < t) break
            }
            if (loss < cost) {
              cost = loss
              dir = d
            }
          }
          if (g.tick >= until && dir !== angle) {
            turn = dir - angle
            until = g.tick + 10
          }
        }
        const before = pos(p)
        step(g, {
          x: Math.cos(dir),
          y: Math.sin(dir),
          run: running || !!near.length,
          guard: false,
          attack: false,
          push: stalled >= 1,
          aim: near.find((a) => distance(a, p) < 1.1) ?? dest,
        })
        metres += distance(before, p)
        stalled = p.moving ? 0 : stalled + 1
      }
      if (distance(p, dest) > 0.115)
        throw new Error(
          JSON.stringify({
            dest,
            p: pos(p),
            tick: g.tick,
            hp: p.hp,
            notice: g.notice,
            near: g.actors.filter((a) => distance(a, p) < 3).map((a) => [a.name, a.x, a.y]),
            things: nearby(g, p, 1.2).map((a) => [a.name, a.x, a.y, a.w, a.h]),
          }),
        )
    }
    const water = () => {
      const well = g.props.find((b) => b.kind === 'well' && distance(b, g.player) < 6)!
      go(at(well.x + 1.5, well.y + 1))
      const before = g.player.water
      act(well.name, 'その場で水を飲む')
      expect(g.player.water).toBeGreaterThan(before)
    }
    function what(name: string) {
      const b = reach(g).find(
        (a) =>
          'kind' in a &&
          (name !== '木壁' || a.hp > 0) &&
          (name === '階段' ? a.kind === 'stairs' : a.name.includes(name)),
      )
      if (!b || !('kind' in b))
        throw new Error(
          name + 'が届かない' + JSON.stringify(pos(g.player)) + reach(g).map((a) => a.name),
        )
      return b
    }
    function wait(aim: Pos) {
      step(g, { x: 0, y: 0, run: false, guard: false, attack: false, push: false, aim })
    }
    function crouch() {
      // main.ts の KeyC と同じ切り替え。
      g.player.crouch = !g.player.crouch
    }
    function recover() {
      const limit = g.tick + 330
      while (g.player.hp > 0 && g.player.stamina < 98 && g.tick < limit) wait(pos(g.player))
      expect(g.player.hp).toBeGreaterThan(0)
    }
    function act(target: string, action: string) {
      const b = what(target)
      const choice = choices(g, b, () => {}).find((a) => a.name.includes(action))
      if (!choice) throw new Error(target + action)
      choice.start()
      while (work(g) && g.player.hp > 0) wait(pos(b))
      return b
    }
    function stand(ticks: number, retreat = false) {
      const p = g.player
      for (let i = 0; i < ticks && p.hp > 0; i++) {
        const foe = g.actors
          .filter(
            (a) => a.hp > 0 && distance(a, p) < 2.1 && a.name !== '渡守の馬' && a.name !== '鬼火',
          )
          .toSorted((a, b) => distance(a, p) - distance(b, p))[0]
        // 水馬の予告中は次の振りを止め、引きずり込まれる前に正面で受ける。
        const brace = foe?.name === '水馬' && !!foe.windup && foe.windup <= 24
        const back = retreat && foe?.windup && distance(foe, p) < 1.31
        step(g, {
          x: back ? p.x - foe.x : 0,
          y: back ? p.y - foe.y : 0,
          run: false,
          guard: brace,
          attack: !brace && !!foe && distance(foe, p) <= 1.55 && p.stamina >= 16,
          push: false,
          aim: foe ?? pos(p),
        })
      }
    }
    const carrying = (item: string) => g.player.items.find((s) => s.item === item)
    function take(b: Prop, item: string, count?: number) {
      const s = b.items.find((i) => i.item === item)
      if (!s) throw Error(b.name + 'に' + item + 'がない')
      const total = (carrying(item)?.count ?? 0) + (count ?? s.count)
      transfer(g, s.id, b, count)
      expect(
        carrying(item)?.count,
        JSON.stringify([item, g.notice, pos(g.player), g.player.items]),
      ).toBe(total)
    }
    function store(b: Prop, item: string) {
      const s = carrying(item)!
      transfer(g, s.id, b)
      expect(
        b.items.some((i) => i.id === s.id),
        g.notice,
      ).toBe(true)
    }
    function toggle(item: string) {
      const s = carrying(item)!
      equip(g, s.id)
      expect(carrying(item)?.slot, g.notice).not.toBe(s.slot)
    }
    function salvage(count: number, defend = false) {
      toggle('mallet')
      for (let i = 0; i < count; i++) {
        let part = act('木壁', '外す')
        for (let retry = 0; retry < 3 && part.hp > 0; retry++) {
          toggle('sword')
          holdGround()
          toggle('mallet')
          part = act('木壁', '外す')
        }
        expect(part.hp, JSON.stringify([pos(g.player), g.notice, part.id])).toBe(0)
      }
      toggle('mallet')
      if (defend) {
        // 壁を外すと、狭い隙間を一体ずつ抜けてくる。板を持つまでは片手剣を使える。
        const spot = pos(g.player)
        toggle('sword')
        stand(510, true)
        recover()
        go(spot, false)
        toggle('sword')
      }
      for (let i = 0; i < count; i++) take(what('板'), 'plank')
    }
    function holdGround() {
      stand(180)
      recover()
      expect(g.player.hp, g.notice).toBeGreaterThan(0)
    }
    function gate() {
      const p = g.player,
        knight = g.actors.find((a) => a.name === '黒騎士')!
      // 大振りの外を回り、剣を振る持久力を残して背側から当てる。
      for (let i = 0; i < 2300 && p.hp && knight.hp; i++) {
        const d = distance(p, knight)
        const a = Math.atan2(knight.y - p.y, knight.x - p.x)
        const evade = !!knight.windup
        const dir = a - (evade ? Math.PI / 2 - 0.115 : 0)
        const speed = evade || d > 1.3 ? 1 : 0
        step(g, {
          x: speed * Math.cos(dir),
          y: speed * Math.sin(dir),
          attack: !evade && d < 1.53 && p.stamina >= 16,
          guard: false,
          push: false,
          run: evade && p.stamina >= 28,
          aim: knight,
        })
      }
      expect(knight.hp, JSON.stringify([pos(knight), pos(p), p.hp, g.notice])).toBe(0)
      expect(p.hp).toBeGreaterThan(0)
      go(at(1480, 397.95), false)
      expect(act('城門', '閂を引く').open, g.notice).toBe(true)
      log('城門')
    }
    function mill() {
      go(at(569, 1510), false)
      // 水車と石壁の間に入る前に、街道へ寄ってくる元衛兵を広場で迎え撃つ。
      stand(480, true)
      recover()
      // 雨の遠征後は一撃も耐えられないことがある。死者が構えたら
      // 戸口で一歩引き、振り終えてから水車の壁まで戻る。
      go(at(569.64, 1514.92), false)
      stand(240, true)
      go(at(569.64, 1514.92), false)
      recover()
      toggle('mallet')
      expect(act('木壁', '外す').hp, g.notice).toBe(0)
      expect(act('水車', '水車を直す').stage, g.notice).toBe(1)
      toggle('mallet')
      toggle('sword')
      log('水車')
      go(at(569, 1510), false)
    }

    function cart() {
      if (pilgrim) {
        // 石垣の南側へ追い詰められないよう、倒れた荷車の手前で迎え撃つ。
        go(at(561.5, 1510), false)
        stand(510, true)
        recover()
        go(at(546, 1510), false)
        stand(360, true)
        visit('D-h5', 'sword')
        go(at(546, 1510))
      }
      go(at(535, 1510))
      log('橋を渡る')
      stand(450, true)
      go(at(524, 1511.5))
      stand(180)
      log('納屋')
      expect(g.player.hp).toBeGreaterThan(0)
      const wagon = what('荷車')
      store(wagon, 'shield')
      store(wagon, 'flint')
      toggle('sword')
      const aisle = (y: number) => go(at(524, y), false)
      aisle(1513.5)
      if (!what('板戸').open) act('板戸', '開ける')
      aisle(1519.85)
      const shelf = what('道具棚')
      if (pilgrim) collect('D-h1', 'staff')
      if (!carrying('mallet')) take(shelf, 'mallet')
      take(shelf, 'nail')
      take(what('木箱'), 'wheel')
      aisle(1513.5)
      store(wagon, 'wheel')
      aisle(1516.4)
      take(what('薪置き'), 'plank')
      aisle(1513.5)
      expect(act('荷車', '荷車を直す').stage, g.notice).toBe(1)
      act('板戸', '閉める')
      go(at(525.2, 1512.5), false)
      act('荷車', '荷車を握る')
      expect(g.player.ride, g.notice).toBe(wagon.id)
      const from = pos(wagon)
      go(at(525.2, 1510), false)
      go(at(517, 1510), false)
      expect(distance(wagon, from)).toBeGreaterThan(7)
      checkpoint('cart')
      act('荷車', '放す')
      expect(g.player.ride).toBeUndefined()
      take(wagon, 'shield')
      toggle('sword')
      log('荷車')
    }
    function collect(room: string, item: string) {
      const shelf = g.props.find((b) => b.house === room && b.items.some((i) => i.item === item))!
      pilgrim!.collect(g, shelf, item)
    }
    function visit(room: string, item: string, fight = false) {
      const entrance = g.props.find((b) => b.house === room && b.kind === 'door')!
      const shelf = g.props.find((b) => b.house === room && b.items.some((i) => i.item === item))!
      const x = entrance.x
      const outside = entrance.y + Math.sign(entrance.y - shelf.y) * 1.1
      go(at(x, outside), false)
      if (entrance.hp && !entrance.open) act(entrance.name, '開ける')
      if (fight) stand(210, true)
      go(at(x, entrance.y - Math.sign(entrance.y - shelf.y)), false, false, entrance)
      if (fight) stand(210, true)
      go(at(x, shelf.y), false)
      go(at(x + Math.sign(shelf.x - x) * 0.7, shelf.y), false)
      collect(room, item)
      go(at(x, shelf.y), false)
      if (room === 'D-h5') stand(300, true)
      go(at(x, entrance.y - Math.sign(entrance.y - shelf.y)), false)
      // 中にいる間に住民が戸を閉める場合がある。
      if (entrance.hp && !entrance.open) act(entrance.name, '開ける')
      go(at(x, outside), false, false, entrance)
    }
    function cross(id: string) {
      const c = centre(id)
      const path = (...points: [number, number][]) => {
        for (const [x, y] of points) go(at(c.x + x, c.y + y, g.player.floor), false)
      }
      function embark() {
        if (pilgrim) {
          if (!reed) checkpoint('shore')
          if (through === 'shore') return
          if (reed !== 'fog') reedCamp(g, path, wait, act, take, checkpoint, reed)
        }
        const vessel = what('川舟')
        store(vessel, 'flint')
        act('川舟', '舟に乗る')
        expect(g.player.ride, g.notice).toBe(vessel.id)
        checkpoint('boat')
        reload('乗船時')
        expect(g.player.ride).toBe(vessel.id)
        log('出航')
      }
      if (id === 'F' && reed) {
        if (reed !== 'boat') embark()
        return
      }
      if (id === 'A') {
        if (pilgrim) {
          path([-14, 0], [-15, -2.5], [-14, -3.5])
          visit('A-h1', 'club')
          path([-15, -2.5], [-14, 0])
        }
        path([-28, 0], [-28, -3.5])
        if (!what('板戸').open) act('板戸', '開ける')
        path([-28, -8])
        if (pilgrim) {
          path([-28, -10], [-27.3, -10])
          collect('A-h0', 'axe')
          path([-28, -10], [-28, -8])
        }
        act('製材台', '止め木')
        expect(act('製材台', 'ごみ').stage).toBe(2)
        path([-28, 0], [-35, 0], [-35, -15], [-28, -15])
      }
      if (id === 'B') go(at(1466, 383), true, true)
      if (id === 'C') {
        path([-14, 0], [-14, -3.5])
        act('板戸', '開ける')
        path([-14, -9.75])
        if (pilgrim) collect('C-h1', 'hammer')
        take(what('道具棚'), 'nail')
        path([-14, 0], [7, 0], [7, -16], [9.5, -16])
        expect(act('取水板', '閉じる').open).toBe(false)
        path([9, -18], [14, -18], [14, -16])
      }
      if (id === 'F') {
        if (pilgrim) {
          path([14, 0])
          visit('F-h1', 'sling', true)
          path([7, 3], [7, 17], [-14, 17])
          visit('F-h0', 'spear')
          path([-14, 17], [0, 17], [0, 36], [19, 36], [19, 38.3], [19, 36], [0, 36])
        }
        path([0, 34], [-28, 34])
      }
      if (id === 'E') {
        path([0, 68], [14, 68], [14, 71.5])
        act('板戸', '開ける')
        holdGround()
        expect(act('板戸', '外す').hp, g.notice).toBe(0)
        const split = recipes(g).find((a) => a.name.startsWith('薪×2 ← 戸板'))!
        split.start()
        while (work(g) && g.player.hp) wait(pos(g.player))
        expect(carrying('wood')?.count, g.notice).toBe(2)
        path([14, 74.4], [13, 74.4])
        expect(act('炉', '火を起こす').fuel, g.notice).toBeGreaterThan(g.time)
        stand(850)
        expect(g.player.cold).toBe(0)
        log('倉庫の炉')
        if (pilgrim) {
          path([14, 74.4], [14, 78], [14.7, 78])
          collect('E-h2', 'crossbow')
          path([14, 78])
        }
        path([14, 74.4], [14, 68], [0, 68])
      }
      if (id === 'D') {
        path([78, -3])
        act('教会の正門', '開ける')
        if (pilgrim) {
          path([78, -7], [75.5, -7])
          collect('D-h3', 'mace')
          path([78, -7])
        }
        path([78, -12], [75, -13])
      }
      const down = act('階段', '通り抜ける')
      expect(g.player.floor).toBe(-1)
      recover()
      const floor = (...points: [number, number][]) => {
        for (const [x, y] of points) go(at(down.x + x, down.y + y, -1), false)
      }
      if (id === 'A' || id === 'F') {
        if (id === 'F') {
          // 鎖の先の狭い点検廊へ走り込む前に、階段側で間合いを取りながら死者を迎え撃つ。
          stand(300, true)
          floor([-5, 2])
          expect(act('点検廊の鎖', '鎖を外す').open).toBe(true)
          floor([-6, 0])

          floor([-6, -1.5], [0, -2.8])
          if (!carrying('mallet')) take(what('木箱'), 'mallet')
          take(what('木箱'), 'rope')
          // 東の柱を避け、木箱の裏から石壁沿いに抜ける。
          floor([1.25, -3.4], [1.25, -5], [9.5, -5], [10, -2], [11, 0])
        } else floor([-6, -1.5], [8, -1.5], [11, 0])
      }
      if (id === 'B') floor([-2, 2], [2, -2], [7, -2], [11, 0])
      if (id === 'C') {
        floor([-2, 2], [1, -3])
        // 金槌や板で手が塞がる前に、走る死者の後ろから這ってくる相手も迎え撃つ。
        stand(480, true)
        recover()
        floor([1, -3])
        take(what('木箱'), 'mallet')
        take(what('木箱'), 'rope')
        // 工房の四本は巻き上げ機で使い切る。坑道の鉱石箱から
        // 帰りに直す水車の分だけ積み足し、二本は箱へ残す。
        floor([1.65, 2])
        const ore = what('鉱石箱')
        take(ore, 'nail', 2)
        expect(ore.items.find((s) => s.item === 'nail')?.count).toBe(2)
        floor([2, -2], [7, -2], [11, 0])
      }
      if (id === 'E') {
        const door = g.props.find((b) => b.name === '酒場の戸')!
        // 西側だけに足音を聞かせ、東の死者が横木を破る前に隙を作る。
        floor([-5, 0], [-9, 0])
        stand(510, true)
        recover()
        crouch()
        floor([3, 0])
        log('横木前')
        expect(door.hp).toBe(40)
        expect(act('地下倉の横木', '横木を抜く').open).toBe(true)
        expect(door.hp).toBeGreaterThan(0)
        expect(door.open, JSON.stringify([door.hp, g.player.hp, g.notice])).toBe(true)
        crouch()
        floor([11, 0])
      }
      if (id === 'D') {
        path([75, -7], [94, -7], [94, -22], [93, -22])
        expect(act('搬入口の横木', '横木を抜く').open).toBe(true)
      }
      const up = act('から地上へ', '通り抜ける')
      pilgrim?.underground(g, id, down, up)
      if (id === 'B') recover()
      expect(g.player.floor).toBe(0)
      expect(distance(g.player, down)).toBeGreaterThan(5)
      if (id === 'A') {
        path([-7, 0])
        if (pilgrim) {
          path([-7, -20], [-14, -20])
          visit('A-h2', 'bow', true)
          path([-21, -20])
          recover()
          // 猟犬が並ぶ狭い軒下へ押し入らず、足跡から5 m手前で迎え撃つ。
          path([-21, -29.2], [-24, -29.2])
          log('軒下で迎撃')
          stand(300, true)
          recover()
          log('足跡へ')
          path([-29, -29.2])
          pilgrim.pawprints(g, act('二頭分', '調べる'))
          // 雨音の中では足跡を調べている間に猟犬と走る死者が軒下に集まる。
          stand(450, true)
          recover()
          path([-21, -29.2], [-7, -29.2], [-7, 0])
        }
      }
      if (id === 'B') {
        path([-8, 26], [-8, 17], [-7, 17])
        gate()
        path([-7, 17], [-7, 0])
        if (pilgrim) {
          // 正面では五体に退路を塞がれる。北から回り、兵舎の西側で足音を抑える。
          path([0, 0], [0, -17])
          recover()
          path([-20, -17], [-20, -10])
          crouch()
          path([-20, -4], [-14, -4])
          visit('B-h2', 'poleaxe')
          path([-20, -4], [-20, -10])
          crouch()
          path([-20, -17], [7, -17], [14, -10])
          visit('B-h0', 'longbow', true)
          path([7, -4], [7, -17], [14, -17])
          visit('B-h1', 'greatsword')
          path([7, -17], [7, 0])
        }
      }
      if (id === 'C') {
        path([30, -15])
        const upper = what('巻き上げ場')
        store(upper, 'shield')
        path([30, -12.35])
        // 板を持ち上げる前に、巻き上げ機と壁の間で迎え撃つ。
        stand(480, true)
        recover()
        path([30, -12.35])
        salvage(2, true)
        path([30, -15])
        expect(act('巻き上げ場', '巻き上げ機を直す').stage, g.notice).toBe(1)
        take(upper, 'shield')
        if (carrying('shield')?.slot !== 'off') toggle('shield')
        toggle('sword')
        log('坑口')
        store(upper, 'flint')
        act('巻き上げ場', '向こうの箱')
        expect(upper.ready).toBeGreaterThan(g.time)
        checkpoint('lift')
        stand(300)
        path([34, -15])
        act('階段', '通り抜ける')
        path([25, -12])
        const lower = what('巻き上げ場')
        const deadline = g.tick + 375
        while (upper.ready && g.player.hp && g.tick < deadline) stand(15)
        expect(lower.items.find((i) => i.item === 'flint')?.id).toBe('start-flint')
        expect(
          g.player.hp,
          JSON.stringify([pos(g.player), g.notice, upper.items, lower.items, g.time]),
        ).toBeGreaterThan(0)
        take(lower, 'flint')
        expect(upper.items).toHaveLength(0)
        log('巻き上げ場')
        path([25, -15])
        act('階段', '通り抜ける')
        if (pilgrim) {
          // 巻き上げ機の修理に使った坑夫宅の裏壁から道具棚へ入る。
          path([30, -15], [30, -12.35])
          holdGround()
          path([30, -10], [27.8, -10])
          collect('C-h2', 'javelin')
          path([30, -10], [30, -12.35], [20.5, -12.35], [20.5, -15], [30, -15])
        }
        path([35, -15], [35, 0])
      }
      if (id === 'F') {
        crouch()
        path([-7, 37], [-35.8, 37], [-35.8, 40.55])
        // 水馬の攻撃で8秒の操作が中断されるので、先に片手剣で迎撃する。
        log('水門前')
        stand(435)
        log('水馬の迎撃後')
        path([-35.8, 40.55])
        expect(act('堤ハンドル', '回す').open).toBe(true)
        path([-35.5, 37], [0, 37])
        crouch()
        path([0, 43.5])
        const pier = what('川舟')
        store(pier, 'shield')
        path([0, 31], [14, 31], [14, 29.3])
        stand(450, true)
        recover()
        path([14, 29.3])
        salvage(2)
        path([14, 31], [0, 31], [0, 43.5])
        expect(act('川舟', '川舟を直す').stage, g.notice).toBe(1)
        take(pier, 'shield')
        if (carrying('shield')?.slot !== 'off') toggle('shield')
        toggle('sword')
        embark()
        return
      }
      if (id === 'E') {
        path([0, 81])
      }
      if (id === 'D') {
        if (pilgrim) path([93, -20], [77, -20], [93, -20])
        path([93, -18], [99, -18], [99, 0])
        // 巻き上げ機の修理に使った金槌と、坑道の釘を粉屋へ持っていく。
        mill()
        cart()
      }
      go(c)
    }
    for (const leg of route.slice(index)) {
      const resume = leg === 'FE' && reed
      if (!resume) checkpoint(leg)
      running = false
      log(leg)
      const a = centre(leg[0]!),
        b = centre(leg[1]!)
      if (!resume) {
        water()
        if (g.player.food < 31) {
          const before = g.player.food
          use(g, 'start-bread')
          expect(g.player.food).toBeGreaterThan(before)
        }
        go(a)
      }
      if (leg[0] !== 'D') cross(leg[0]!)
      if (leg[0] !== 'D') log(leg + ' 地下通過')
      if (leg === through || (leg === 'FE' && through === 'shore')) {
        log(leg + ' 区間のみ')
        return
      }
      const points = g.roads
        .slice(0, 7)
        .map((r) => r.points)
        .find(
          (l) =>
            (!distance(a, l[0]!) && !distance(b, l.at(-1)!)) ||
            (!distance(b, l[0]!) && !distance(a, l.at(-1)!)),
        )!
      if (leg === 'FE') {
        go(at(1556.72, 1614.5), false)
        const vessel = act('川舟', '桟橋に降りる')
        expect(g.player.ride).toBeUndefined()
        expect(vessel.hp).toBe(60)
        expect(vessel.items.find((i) => i.item === 'flint')?.id).toBe('start-flint')
        take(vessel, 'flint')
        go(at(1550, 1610.3))
        go(b)
      } else
        for (const p of distance(points[0]!, a) ? points.toReversed() : points) {
          if (leg === 'BC' && p === points[1]) {
            go(at(1487, 380))
            go(at(1487, 363), false)
            go(at(1585, 363))
            go(at(1585, 380))
            go(p)
          } else if (leg === 'ED' && p === points.at(-2)) {
            // 西門と軍馬を避けて荷揚げ口側の街路から本線へ戻る。
            go(at(1550, 1564))
            if (pilgrim) {
              // 東の元衛兵の視界を外れ、軍馬に聞かれないよう楡と石垣の間を歩く。
              go(at(1444, 1564))
              go(at(1444, 1533.5))
              crouch()
              go(at(1459.35, 1532.8), false)
              go(at(1462, 1531), false)
              go(at(1466, 1530), false)
              // 門楼の前ではガーゴイルが翼を広げる。ここからは走って出入りする。
              crouch()
              visit('E-h1', 'bill')
              go(at(1466, 1530), false)
              go(at(1462, 1531), false)
              go(at(1459.35, 1532.8), false)
              go(at(1444, 1533.5), false)
              go(at(1444, 1564))
            }
            go(at(1410, 1564))
            // 門楼のガーゴイルに切られたら、往来へ出てから傷を巻く。
            if (pilgrim && g.player.bleeding) {
              use(g, 'start-clean')
              while (work(g) && g.player.hp > 0) wait(pos(g.player))
              expect(g.player.bleeding, g.notice).toBe(false)
            }
            go(p)
          } else if (leg === 'ED' && p === points[0]) {
            go(at(588, 1510))
            break
          } else go(p)
        }
      if (leg === 'ED') break
      expect(distance(g.player, b) < 0.12).toBe(true)
      reload(leg)
    }
    checkpoint('home')
    log('教会の前')
    cross('D')
    if (pilgrim) {
      visit('D-h0', 'knife')
      go(g.spawn)
    }
    expect(distance(g.player, g.spawn)).toBeLessThan(0.12)
    reload('帰宅')
    checkpoint('returned')
    if (!beginAt) {
      const facility = (name: string) =>
        g.props.find((b) => b.kind === 'facility' && b.name === name)
      expect(facility('製材台')?.stage).toBe(2)
      expect(facility('巻き上げ場')?.stage).toBe(1)
      expect(facility('水車')?.stage).toBe(1)
      for (const name of ['城門', '点検廊の鎖', '堤ハンドル', '地下倉の横木', '搬入口の横木'])
        expect(facility(name)?.open, name).toBe(true)
    }
    expect(
      g.props.find((b) => b.kind === 'cart' && distance(b, g.spawn) < 20)?.items.map((s) => s.id),
    ).toContain('start-flint')
    expect(g.player.hp).toBeGreaterThan(0)
    expect(g.player.food).toBeGreaterThan(20)
    expect(g.player.water).toBeGreaterThan(20)
    log('帰宅')
    pilgrim?.finish(g)
    if (lost) {
      go(at(511, 1506.6))
      if (!what('板戸').open) act('板戸', '開ける')
      go(at(511, 1500.6))
      go(at(510, 1500.6))
      const shelf = act('食器棚', '中身を見る')
      take(shelf, 'bread')
      const before = g.player.food
      use(g, carrying('bread')!.id)
      expect(g.player.food).toBeCloseTo(before + 25)
      expect(carrying('bread')).toBeUndefined()
      reload('住民のいない村での食事')
      checkpoint('dinner')
      log('農家での食事')
    }
  },
  900000,
)
