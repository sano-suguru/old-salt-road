import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { it, expect } from 'vitest'
import { generate } from '../src/world/land'
import { start, step } from '../src/game/simulation'
import { distance, pos, type Pos } from '../src/game/model'
import { at, centre } from '../src/world/terrain'
import { blocked, nearby } from '../src/world/space'
import { parse } from '../src/save/check'
import { choices, reach } from '../src/ui/interact'
import { transfer, use, work } from '../src/game/items'

// OSR_EXPEDITION=1 pnpm test tests/expedition.test.ts
// 30 Hz の移動入力と画面で選べる操作だけで進める。各地域で同じ枠を保存・再読込する。
it.runIf(process.env.OSR_EXPEDITION === '1')(
  '村から炭焼き林・砦・鉱山・葦原・町をたどって村へ戻る',
  () => {
    const route = ['DA', 'AB', 'BC', 'CF', 'FE', 'ED']
    const beginAt = process.env.OSR_FROM
    const index = beginAt ? route.indexOf(beginAt) : 0
    if (index < 0) throw Error('OSR_FROM は ' + route.join('・') + 'から指定する')
    const folder = 'coverage/expedition'
    const file = (leg: string) => folder + '/' + leg + '.json'
    let g = beginAt ? parse(readFileSync(file(beginAt), 'utf8')) : start(generate(518), 518, '従士')
    if (beginAt) console.log('途中からの再試験（通し検証の対象外）', beginAt)
    if (process.env.OSR_CHECKPOINTS) mkdirSync(folder, { recursive: true })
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
        水分: Math.round(p.water),
        満腹: Math.round(p.food),
      })
    }
    // 街道では5m以内の相手を見て進路を左右にずらす。建物へ逃げ込まないよう道の幅で制限。
    // 地下と戸口の狭い経路は迂回をやめ、詰まったら正面の相手を押し返す。
    function go(dest: Pos, detour = true, stair = false) {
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
        (a) => 'kind' in a && (name === '階段' ? a.kind === 'stairs' : a.name.includes(name)),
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
    function recover() {
      const limit = g.tick + 330
      while (g.player.hp > 0 && g.player.stamina < 98 && g.tick < limit) wait(pos(g.player))
      expect(g.player.hp).toBeGreaterThan(0)
    }
    function act(target: string, action: string, active = () => true) {
      const b = what(target)
      const choice = choices(g, b, () => {}).find((a) => a.name.includes(action))
      if (!choice) throw new Error(target + action)
      choice.start()
      while (work(g) && g.player.hp > 0 && active()) wait(pos(b))
      return b
    }
    function stand(ticks: number) {
      const p = g.player
      for (let i = 0; i < ticks && p.hp > 0; i++) {
        const foe = g.actors
          .filter(
            (a) => a.hp > 0 && distance(a, p) < 2.1 && a.name !== '渡守の馬' && a.name !== '鬼火',
          )
          .toSorted((a, b) => distance(a, p) - distance(b, p))[0]
        step(g, {
          x: 0,
          y: 0,
          run: false,
          guard: false,
          attack: !!foe && distance(foe, p) <= 1.55 && p.stamina >= 16,
          push: false,
          aim: foe ?? pos(p),
        })
      }
    }
    function cross(id: string) {
      const c = centre(id)
      const path = (...points: [number, number][]) => {
        for (const [x, y] of points) go(at(c.x + x, c.y + y, g.player.floor), false)
      }
      if (id === 'A') {
        path([-28, 0], [-28, -3.5])
        if (!what('板戸').open) act('板戸', '開ける')
        path([-28, -8])
        act('製材台', '止め木')
        expect(act('製材台', 'ごみ').stage).toBe(2)
        path([-28, 0], [-35, 0], [-35, -15], [-28, -15])
      }
      if (id === 'B') go(at(1466, 383), true, true)
      if (id === 'C') {
        path([7, 0], [7, -16], [9.5, -16])
        expect(act('取水板', '閉じる').open).toBe(false)
        path([9, -18], [14, -18], [14, -16])
      }
      if (id === 'F') path([0, 34], [-28, 34])
      if (id === 'E') path([0, 68])
      if (id === 'D') {
        path([78, -3])
        act('教会の正門', '開ける')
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
          floor([-5, 2])
          expect(act('点検廊の鎖', '鎖を外す').open).toBe(true)
          floor([-6, 0])
        }
        floor([-6, -1.5], [8, -1.5], [11, 0])
      }
      if (id === 'B' || id === 'C') floor([-2, 2], [2, -2], [7, -2], [11, 0])
      if (id === 'E') {
        const door = g.props.find((b) => b.name === '酒場の戸')!
        floor([-8, 0])
        stand(100)
        floor([-12, 0], [-12, -5], [-2, -5], [1, -5], [3, 0])
        // 死者が向こうから戸を破った時は横木の作業を中断。いったん列を引き離して出口へ。
        if (door.hp > 0) act('地下倉の横木', '横木を抜く', () => door.hp > 0)
        expect(door.hp === 0 || door.open).toBe(true)
        floor([4, 4], [-1, 5], [-11, 5], [-12, 0], [-12, -5], [1, -5], [4, 0], [11, 0])
      }
      if (id === 'D') {
        path([75, -7], [94, -7], [94, -22], [93, -22])
        expect(act('搬入口の横木', '横木を抜く').open).toBe(true)
      }
      act('から地上へ', '通り抜ける')
      if (id === 'B') recover()
      expect(g.player.floor).toBe(0)
      expect(distance(g.player, down)).toBeGreaterThan(5)
      if (id === 'A') path([-7, 0])
      if (id === 'B') path([-8, 26], [-8, 17], [-7, 17], [-7, 0])
      if (id === 'C') path([35, -15], [35, 0])
      if (id === 'F') {
        g.player.crouch = true
        path([-7, 37], [-35.8, 37], [-35.8, 40.55])
        // 水馬の攻撃で8秒の操作が中断されるので、先に片手剣で迎撃する。
        stand(435)
        path([-35.8, 40.55])
        expect(act('堤ハンドル', '回す').open).toBe(true)
        path([-35.5, 37], [0, 37])
        g.player.crouch = false
      }
      if (id === 'E') {
        // 接岸中の舟から火打石を降ろし、村の荷車に載せ替える。修理と乗車は別の試験。
        path([4, 83.5])
        const boat = what('川舟')
        transfer(g, 'start-flint', boat)
        expect(boat.items.some((s) => s.id === 'start-flint')).toBe(true)
        g = parse(JSON.stringify(g))
        transfer(g, 'start-flint', what('川舟'))
        expect(g.player.items.some((s) => s.id === 'start-flint')).toBe(true)
        path([0, 81])
      }
      if (id === 'D') {
        path([93, -18], [99, -18], [99, 0])
        go(at(524, 1511.5))
        transfer(g, 'start-flint', what('荷車'))
      }
      go(c)
    }
    for (const leg of route.slice(index)) {
      if (process.env.OSR_CHECKPOINTS) writeFileSync(file(leg), JSON.stringify(g))
      running = false
      log(leg)
      const a = centre(leg[0]!),
        b = centre(leg[1]!)
      water()
      if (g.player.food < 31) {
        const before = g.player.food
        use(g, 'start-bread')
        expect(g.player.food).toBeGreaterThan(before)
      }
      go(a)
      if (leg[0] !== 'D') cross(leg[0]!)
      const points = g.roads
        .slice(0, 7)
        .map((r) => r.points)
        .find(
          (l) =>
            (!distance(a, l[0]!) && !distance(b, l.at(-1)!)) ||
            (!distance(b, l[0]!) && !distance(a, l.at(-1)!)),
        )!
      for (const p of distance(points[0]!, a) ? points.toReversed() : points) {
        if (leg === 'FE' && p === points[0]) {
          running = false
          go(at(1760, 1564))
          go(at(1550, 1562))
          go(p)
        } else if (leg === 'BC' && p === points[1]) {
          go(at(1487, 380))
          go(at(1487, 363), false)
          go(at(1585, 363))
          go(at(1585, 380))
          go(p)
        } else if (leg === 'ED' && p === points[0]) {
          go(at(588, 1510))
          cross('D')
        } else go(p)
      }
      expect(distance(g.player, b) < 0.12).toBe(true)
      const snapshot = JSON.stringify(g)
      g = parse(snapshot)
      expect(JSON.stringify(g) === snapshot, leg + 'の再読込で状態が変わった').toBe(true)
    }
    expect(
      g.props.find((b) => b.kind === 'cart' && distance(b, g.spawn) < 20)?.items.map((s) => s.id),
    ).toContain('start-flint')
    expect(g.player.hp).toBeGreaterThan(0)
    expect(g.player.food).toBeGreaterThan(20)
    expect(g.player.water).toBeGreaterThan(20)
    log('帰宅')
  },
  300000,
)
