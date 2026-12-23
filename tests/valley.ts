import { isFolk } from '../src/game/folk'
import { fromLot } from '../src/world/frontage'
import { line } from '../src/world/line'
import { beside, plan } from './stroll'
import { checkWayfarers } from './wayfarers'
import { checkCaches } from './caches'
import { checkCorners } from './corners'
import { checkRations } from './rations'
import { pick, checkOrchards } from './gather'
import { actions } from '../src/game/life'
import { checkKeys, parish } from './parish'
import assert from 'node:assert/strict'
import { accessible, transfer } from '../src/game/inventory'
import { start, targets } from './journey'
import { validLoadout } from '../src/game/catalog'
import design from '../data/design.json' with { type: 'json' }
import ecology from '../data/ecology.json' with { type: 'json' }
import { generateWithSurvey } from '../src/world/land'
import { distance, region, type Land, type Pos, type Prop } from '../src/game/model'
import { barrier, blocked, cartRadius, inside, nearby } from '../src/world/space'
import { lodging } from '../src/world/shelter'
import { at, centre } from '../src/world/terrain'
import { checkArmory } from './armory'

const loadouts = [
  ['従士', { sword: 1, shield: 1, coat: 1 }],
  ['弓兵', { bow: 1, arrow: 6, knife: 1 }],
  ['工兵', { axe: 1, mallet: 1, nail: 4 }],
  ['修道騎士', { mace: 1, bandage: 2, coat: 1 }],
] as const

// 検査対象を別の配列に写さず、設備と資源は一度の走査で地域ごとに数える。
export function checkCounts(g: Land) {
  const ids = new Set<string>()
  const dens: Prop[] = []
  let grain = 0
  const wells = new Map<string, number>(),
    apples = new Map<string, number>()
  let count = g.props.length + g.houses.length + g.actors.length
  for (const p of g.props) {
    ids.add(p.id)
    if (p.kind === 'grain' && p.hp > 0) {
      assert.equal(region(p), 'D')
      grain++
    }
    if (p.kind === 'sign' && p.name === '兎の巣' && p.hp > 0) dens.push(p)
    if (p.kind === 'well' && !p.house) {
      const area = region(p)
      wells.set(area, (wells.get(area) ?? 0) + 1)
    } else if (p.kind === 'apple') {
      const area = region(p)
      apples.set(area, (apples.get(area) ?? 0) + 1)
    }
  }
  for (const h of g.houses) ids.add(h.id)
  for (const a of g.actors) ids.add(a.id)
  for (const list of [g.props, g.actors])
    for (const b of list) {
      count += b.items.length
      for (const item of b.items) ids.add(item.id)
    }
  assert.equal(ids.size, count)
  assert.equal(grain, 6)
  assert.equal(dens.length, 8)
  for (const area of ['A', 'D']) {
    const nests = dens.filter((b) => region(b) === area)
    const hares = g.actors.filter((a) => a.name === '兎' && region(a) === area)
    assert.equal(nests.length, 4)
    assert.equal(hares.length, 4)
    for (const b of nests) {
      assert.equal(
        hares.filter((a) => distance(a.home, b) === 0 && distance(a, b) === 0).length,
        1,
        b.id,
      )
      assert(!blocked(g, b), b.id)
      if (area === 'D') {
        const trees = nearby(g, b, 7).filter(
          (t) => t.kind === 'tree' && t.hp > 0 && t.id.startsWith('D-copse-'),
        )
        assert.equal(trees.length, 3, b.id)
        // 真横に並んだ三本で済ませず、どの方向から来ても奥へ回れること。
        const rays = trees.map((t) => Math.atan2(t.y - b.y, t.x - b.x)).toSorted((a, c) => a - c)
        for (let i = 0; i < rays.length; i++) {
          const next = rays[i + 1] ?? rays[0]! + 2 * Math.PI
          assert(next - rays[i]! < Math.PI, b.id)
        }
      }
    }
  }
  for (const area of design.regions) {
    assert.equal(g.houses.filter((h) => region(h) === area.id).length, area.buildings)
    assert.equal(g.actors.filter((a) => a.id.startsWith(area.id + '-dead')).length, area.undead)
    assert.equal(wells.get(area.id) ?? 0, 2)
    assert.equal(apples.get(area.id) ?? 0, 8)
  }
}

// Vitestでの通常試験と生成版ごとの長時間検査で同じ条件を使う。
export function checkValley(count: number) {
  assert(Number.isSafeInteger(count) && count > 0, '検査件数が不正')
  let farWater = 0,
    farFood = 0
  const longest = {
    water: { seed: 0, m: 0 },
    food: { seed: 0, m: 0 },
    cloth: { seed: 0, m: 0 },
    weapon: { seed: 0, m: 0 },
    bed: { seed: 0, m: 0 },
    branch: { seed: 0, m: 0 },
    rock: { seed: 0, m: 0 },
    apple: { seed: 0, m: 0 },
  }
  const begins = performance.now()
  const templates = [0, 0, 0]
  const benches: Record<string, number> = {}
  const local = parish()
  let minGroups = Infinity,
    maxGroups = 0,
    shortest = Infinity
  const reasons = new Map<string, number>()
  const failures: { seed: number; rejected: string[] }[] = []
  const population = design.regions.map(({ id, undead }) => ({
    id,
    undead,
    min: undead,
    max: 0,
    village: 0,
    facility: 0,
  }))
  let repairs = 0,
    repairedWorlds = 0,
    fallbacks = 0
  for (let seed = 0; seed < count; seed++) {
    if (seed && seed % 100 === 0)
      console.log('検査済み', seed, '件', Math.round(performance.now() - begins), 'ms')
    try {
      const {
        land: g,
        metrics,
        lengths,
        raids,
        groups,
        facilities,
        history,
      } = generateWithSurvey(seed)
      // 種が変わっても、店の数を保ち、市場裏の一軒へ戻れる。
      const shops = g.houses.filter((h) => region(h) === 'E' && h.name === '店')
      assert.equal(shops.length, 14)
      const pubs = shops.filter((h) => h.tavern)
      assert.equal(pubs.length, 1)
      const pub = pubs[0]!
      const house = g.props.filter((b) => b.house === pub.id)
      assert(house.some((b) => b.kind === 'door' && b.name === '裏木戸' && b.barred))
      const upper = house.find((b) => b.kind === 'stairs')
      assert(upper?.to && inside(g, upper) === pub)
      const below = g.props.find((b) => b.kind === 'stairs' && distance(b, upper.to!) === 0)
      assert(below?.to && distance(below.to, upper) === 0)
      assert(!house.some((b) => b.name === '市の染物'))
      // 酒場裏は徒歩の路地。市場から南に延びる車道では中心線の両脇に90cmを確保。
      const market = centre('E')
      const quay = g.props.find((b) => b.id === 'E-cellar-6')!
      const road = g.roads.find(
        (r) =>
          r.points.length === 2 && !distance(r.points[0]!, market) && !distance(r.points[1]!, quay),
      )
      assert(road?.cart && quay.y === market.y + 81 && quay.x === market.x, '南の車道がない')
      for (let y = market.y; y <= quay.y; y += 0.25)
        assert(!blocked(g, at(market.x, y), cartRadius), '市場から南へ荷車を押せない ' + y)
      // 水門側の二棟だけが堤側にも出られる。東の修繕壁は裏口にしない。
      const huts = g.houses.filter((h) => region(h) === 'F')
      assert.equal(huts.filter((h) => h.name === '漁師宅').length, 8)
      assert.equal(huts.filter((h) => h.name === '渡守小屋').length, 2)
      assert.equal(huts.filter((h) => h.name === '舟小屋').length, 6)
      const rear = g.props.filter((p) => p.house?.startsWith('F-h') && p.name === '裏木戸')
      assert.deepEqual(
        rear.map((p) => p.x).toSorted((a, b) => a - b),
        [2498, 2512],
      )
      assert(rear.every((p) => p.kind === 'door' && p.barred && p.y === 1598.5))
      assert(
        g.props.some(
          (p) => p.kind === 'wall' && p.name === '木壁' && p.hp && p.x === 2554 && p.y === 1598.5,
        ),
      )
      const near = checkCorners(g, seed, raids)
      checkKeys(g)
      local.collect(g, raids, metrics.water, near)
      for (const area of population) {
        const village = groups.filter((q) => region(q.center) === area.id)
        const sites = facilities.filter((q) => region(q.center) === area.id)
        const n = village.length
        const villageCount = village.reduce((sum, v) => sum + v.members.length, 0)
        const facilityCount = sites.reduce((sum, v) => sum + v.members.length, 0)
        const used = villageCount + facilityCount
        assert(used <= area.undead / 2, '群れに回す半数を超えた ' + area.id)
        area.min = Math.min(area.min, used)
        area.max = Math.max(area.max, used)
        area.village += villageCount
        area.facility += facilityCount
        minGroups = Math.min(minGroups, n)
        maxGroups = Math.max(maxGroups, n)
        assert(n >= 2 && n <= 4, '集落の群れの数')
      }
      const grouped = new Set<string>()
      const yards = g.props.filter((b) => b.id.startsWith('yard-'))
      assert.equal(yards.length, facilities.length)
      assert.equal(new Set(yards.map((b) => b.house)).size, facilities.length)
      const circles = [...groups, ...facilities]
      const ways = g.roads.map((r) => ({ cart: r.cart, way: line(r.points), r }))
      // 荷車道は閉じた城門のほかで荷車を止めず、小道も家や設備に掛からない。
      for (const { cart, way } of ways)
        for (let m = 1.5; m < way.length - 1.5; m++) {
          const p = way.station(m).side()
          if (!blocked(g, p, cart ? cartRadius : 0.3)) continue
          const wall = nearby(g, p, cart ? cartRadius : 0.3)
          assert(
            wall.some((b) => b.name === '城門' || (!cart && b.kind === 'alarm')),
            `道が塞がれている ${p.x.toFixed(1)},${p.y.toFixed(1)} ` + wall.map((b) => b.id).join(),
          )
        }
      // 仕事場に面した通りの、いちばん近い、体の入る一点。
      const street = (p: Pos) => {
        let best = at(p.x, p.y),
          gap = Infinity
        for (const { r } of ways)
          for (const [i, b] of r.points.entries()) {
            const a = r.points[i - 1]
            if (!a) continue
            const d = distance(a, b)
            const t = Math.max(
              0,
              Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (d * d || 1)),
            )
            const q = at(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)
            if (distance(p, q) >= gap || blocked(g, q, 0.36)) continue
            gap = distance(p, q)
            best = q
          }
        return best
      }
      for (const [i, group] of circles.entries()) {
        assert(group.members.length >= 2 && group.members.length <= 5)
        const place = group.center
        const id = region(place)
        const town = centre(id)
        const work = i >= groups.length
        const lane = street(place)
        if (work) {
          const tool = yards.find((b) => distance(place, b) < 7)
          assert(
            tool?.house &&
              !inside(g, tool) &&
              !blocked(g, tool) &&
              plan(g, lane, beside(g, tool, lane)).length > 0,
            '仕事場の跡を調べられない',
          )
          // 通りを歩いて近づく間に、3 mごとの二か所以上、四分の一以上の地点から一人は見える。
          let open = 0,
            passed = 0
          for (const { way } of ways)
            for (let m = 0; m < way.length; m += 3) {
              const p = way.station(m).side()
              if (distance(p, place) > 14) continue
              passed++
              if (group.members.some((a) => !barrier(g, a, p, 'sight'))) open++
            }
          assert(
            open >= Math.max(2, passed / 4),
            `通りから仕事場の死者が見えない ${open}/${passed}`,
          )
          if (id === 'E' && Math.max(Math.abs(place.x - town.x), Math.abs(place.y - town.y)) > 70)
            assert(group.members.length <= 2, '市の外周に大群')
        }
        // 石橋を守る元衛兵のほかは荷車の通り道を空け、住民は初日から家に避難したままにならない。
        for (const [, home] of lodging)
          if (!work)
            assert(
              distance(
                g.houses.find((h) => h.id === home)!,
                place,
              ) > 16,
              '家のそばに群れ',
            )
        for (const a of group.members) {
          assert(
            a.id === 'D-dead22' || !ways.some(({ cart, way }) => cart && way.near(a, cartRadius)),
            '荷車の通り道に立つ ' + a.id,
          )
          assert(a.id.startsWith(id + '-dead') && region(a) === id, '別地域にいる ' + a.id)
          assert(!grouped.has(a.id), '別の群れにもいる ' + a.id)
          grouped.add(a.id)
          const radius = Math.hypot(a.x - group.center.x, a.y - group.center.y)
          assert(
            a.floor === 0 && radius >= 3 && radius <= 9 && !inside(g, a),
            '屋外の群れを離れた ' + a.id,
          )
          assert(distance(a, a.home) === 0, '群れから帰着先がずれた ' + a.id)
          // 荷車の通行半径の外に人の半身分。
          if (work) {
            assert(
              ways.every(({ cart, way }) => !cart || !way.near(a, 11)),
              '施設の死者が幹線を見張る ' + a.id,
            )
            assert(plan(g, a, lane).length, '仕事場から通りに出られない ' + a.id)
          }
          if (work || inside(g, place))
            assert(
              ways.every(({ cart, way }) => !cart || !way.near(a, cartRadius + 0.55 / 2)),
              '道の中央を塞いだ ' + a.id,
            )
        }
        for (const other of circles.slice(0, i))
          for (const a of group.members)
            for (const b of other.members) shortest = Math.min(shortest, distance(a, b))
      }
      assert(shortest > 28, '別の群れと昼の視野が重なる')
      const doors = new Map(
        g.props.filter((p) => p.house && p.kind === 'door' && !p.barred).map((p) => [p.house, p]),
      )
      const occupied = new Set<string>()
      for (const a of g.actors) {
        if (a.floor || !a.id.includes('-dead')) continue
        const h = inside(g, a)
        const budget = population.find((r) => r.id === a.id[0])!.undead
        if (Number(a.id.slice(6)) < budget / 2) assert(!h, '街路の死者が室内にいる ' + a.id)
        assert(h?.id !== 'A-h2', '人狼のいる小屋に人型を重ねた ' + a.id)
        if (h?.history !== 'intact') continue
        assert(!occupied.has(h.id), '平時の家に二体目がいる ' + h.id)
        occupied.add(h.id)
        const front = doors.get(h.id)!
        assert(fromLot(h, a).depth * fromLot(h, front).depth < 0, '平時の家の奥にいない ' + h.id)
      }
      for (const [room, n] of Object.entries(checkRations(g, seed)))
        benches[room] = (benches[room] ?? 0) + n
      checkCaches(g)
      checkWayfarers(g)
      checkArmory(g, seed)
      checkOrchards(g, seed)
      farWater = Math.max(farWater, metrics.water)
      farFood = Math.max(farFood, metrics.food)
      for (const key of ['water', 'food', 'cloth', 'weapon', 'bed'] as const)
        if (metrics[key] > longest[key].m) longest[key] = { seed, m: metrics[key] }
      for (const key of ['branch', 'rock', 'apple'] as const) {
        const m = metrics.harvest[key].metres
        if (m > longest[key].m) longest[key] = { seed, m }
      }
      const well = g.props.find((b) => b.id === metrics.wellId)!
      const shelf = g.props.find((b) => b.id === metrics.shelfId)!
      const bed = g.props.find((b) => b.id === metrics.bedId)!
      templates[g.template!]!++
      if (history.rejected.length) failures.push({ seed, rejected: history.rejected })
      if (history.fallback) fallbacks++
      if (history.repairs.length) repairedWorlds++
      repairs += history.repairs.length
      for (const issue of history.repairs) {
        const reason = issue.split(' ')[0]!
        reasons.set(reason, (reasons.get(reason) ?? 0) + 1)
      }
      assert.equal(lengths.length, 7)
      for (const [job, supplies] of loadouts) {
        const game = start(g, seed, job)
        const { player } = game
        assert.equal(distance(player, g.spawn), 0)
        assert(validLoadout(player.items))
        const common = { linen: 1, shoes: 1, bag: 1, clean: 1, flask: 1, bread: 1, flint: 1 }
        const expected = { ...common, ...supplies }
        assert.equal(player.items.length, Object.keys(expected).length)
        assert.equal(player.items.find((s) => s.item === 'flask')?.water, 1)
        assert.deepEqual(Object.fromEntries(player.items.map((s) => [s.item, s.count])), expected)
        // 両手を空け、受け取り用の肩袋だけを残す。職ごとに同じ未収穫の地図で操作する。
        const bag = player.items.find((s) => s.slot === 'bag')!
        player.items = [bag]
        for (const kind of ['branch', 'rock', 'apple'] as const) {
          const { prop, stand } = metrics.harvest[kind]
          Object.assign(player, stand)
          assert(!blocked(game, player))
          pick(game, kind, prop)
        }
        // 距離と鍵はsurveyで共通。扉を元に戻した後の寝具で各職が
        // 支給品を全部外したまま休めるか、操作を選んで確かめる。
        player.items = []
        Object.assign(player, metrics.pump)
        assert(targets(game).includes(well) && accessible(game, well))
        const water = player.water
        actions(game, well)
          .find((o) => o.name.includes('その場で水を飲む'))!
          .start()
        assert(player.water > water)
        Object.assign(player, metrics.kitchen)
        assert(targets(game).includes(shelf) && accessible(game, shelf))
        // 手ぶらでの小刀と、空の肩袋での持ち帰りを分ける。次の職のために棚を戻す。
        const stock = shelf.items
        const knife = stock.find((s) => s.item === 'knife')!
        transfer(game, knife.id, shelf)
        assert.deepEqual(player.items, [{ ...knife, slot: 'hand' }], job + ' ' + game.notice)
        assert(!shelf.items.some((s) => s.id === knife.id))
        shelf.items = stock
        player.items = [bag]
        for (const item of ['bread', 'clean', 'cloth', 'knife']) {
          const source = stock.find((s) => s.item === item)!
          transfer(game, source.id, shelf)
          assert.deepEqual(
            player.items.find((s) => s.id === source.id),
            source,
            game.notice,
          )
          assert(!shelf.items.some((s) => s.id === source.id))
        }
        shelf.items = stock
        player.items = []
        Object.assign(player, metrics.bedside)
        assert(targets(game).includes(bed) && accessible(game, bed))
        const nap = actions(game, bed).find((o) => o.name.includes('うたた寝する'))
        assert(nap, job + 'で寝具を調べられない')
        nap.start()
        assert(player.rest > 0, job + 'で休めない ' + game.notice)
      }
      checkCounts(g)
      for (const { name, count: n } of ecology.species)
        assert.equal(g.actors.filter((a) => a.name === name).length, n)
      assert.equal(
        g.actors.every((a) => a.hp <= 0 || isFolk(a.name) || distance(a, g.spawn) >= 20),
        true,
      )
      assert.equal(
        g.actors.every((a) => a.name === '鬼火' || !!a.z || !blocked(g, a)),
        true,
      )
    } catch (e) {
      throw new Error('シード ' + seed, { cause: e })
    }
  }
  if (count > 3)
    console.log({
      count,
      farWater,
      farFood,
      longest,
      templates,
      benches,
      population,
      minGroups,
      maxGroups,
      shortest,
      village: JSON.stringify(local.report()),
      repairs,
      reasons: Object.fromEntries(reasons),
      repairedWorlds,
      retries: failures.length,
      firstFailureRate: failures.length / count,
      failures: JSON.stringify(failures),
      fallbacks,
      ms: performance.now() - begins,
    })
  assert(fallbacks / count < 0.01, '固定案が1%以上')
}
