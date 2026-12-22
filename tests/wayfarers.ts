import assert from 'node:assert/strict'
import design from '../data/design.json'
import { label, validStack } from '../src/game/catalog'
import { distance, region, type Land, type Pos, type Prop } from '../src/game/model'
import { blocked, inside, fireBarrier, nearby, barrier } from '../src/world/space'
import { water } from '../src/world/terrain'

// 起点の東西に置いただけでは曲がり角や南北の街道を外す。全区間の線分へ垂線を下ろす。
function gap(p: Pos, points: Pos[]) {
  let best = Infinity
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!,
      b = points[i]!,
      dx = b.x - a.x,
      dy = b.y - a.y
    const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)))
    best = Math.min(best, Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy))
  }
  return best
}

// 01B・16A。配達先の決定関数は使わず、往復両側の現物から荷と見張りを数え直す。
export function checkWayfarers(g: Land) {
  const signs = new Map<string, Prop>(),
    forks = new Map<string, number>()
  const crates: Prop[] = [],
    racks: Prop[] = []
  for (const b of g.props) {
    if (b.kind === 'hearth' && b.name === '干し場') racks.push(b)
    if (b.kind !== 'sign' && b.kind !== 'crate') continue
    if (!b.id.startsWith('road-')) continue
    if (b.kind === 'crate') crates.push(b)
    else {
      signs.set(b.id, b)
      if (b.id.endsWith('-cut-trace')) forks.set(b.id.slice(5, 7), Number(b.id.split('-')[2]))
    }
  }
  // 日常の生成を増やさず、1,000世界で各道標の手前と倒木の向こうの火床を調べる。
  for (const b of signs.values()) {
    if (!b.id.endsWith('-sign')) continue
    const trace = signs.get(b.id.replace(/sign$/, 'trace'))!
    const spot = { floor: trace.floor, x: (b.x + trace.x) / 2, y: (b.y + trace.y) / 2 }
    assert(!blocked(g, spot) && distance(b, spot) <= 1.5 && !barrier(g, spot, b, 'sight'), b.id)
  }
  const sides = [
    [0, -1],
    [1, 0],
    [-1, 0],
    [0, 1],
  ] as const
  assert(racks.length >= 2)
  for (const b of racks) {
    assert(
      nearby(g, b, 0).some((p) => p.kind === 'roof' && p.hp > 0),
      b.id,
    )
    assert(
      sides.some(([x, y]) => {
        const spot = { x: b.x + x, y: b.y + y, floor: b.floor }
        return !blocked(g, spot) && !fireBarrier(g, spot, b)
      }),
      '火床に手が届かない ' + b.id,
    )
  }
  assert.equal(crates.length, 14)
  const watchers = new Set<string>()
  const expected: Record<string, string[]> = {
    DA: ['wood', 'plank'],
    AB: ['leather', 'arrow'],
    BC: ['iron', 'rope'],
    BE: ['rope', 'straw'],
    DE: ['cloth', 'wheel'],
    EF: ['plank', 'rope'],
    CF: ['iron', 'nail'],
  }
  const counts: Record<string, number> = { arrow: 4, straw: 2, nail: 2 }
  for (const { ends } of design.roads) {
    const road = ends.join(''),
      prefix = 'road-' + road + '-'
    const pair = crates.filter((b) => b.id.startsWith(prefix))
    assert.deepEqual(pair.map(region).toSorted(), ends.toSorted(), '荷の地域 ' + road)
    assert.deepEqual(
      pair.map((b) => b.items[0]!.item).toSorted(),
      expected[road]!.toSorted(),
      '積み荷 ' + road,
    )
    const fork = forks.get(road)
    assert(fork, '分岐がない ' + road)
    let cargo = ''
    for (const b of pair) {
      const s = b.items[0]!
      assert(
        b.items.length === 1 && validStack(s) && s.count === (counts[s.item] ?? 1),
        '荷の数 ' + b.id,
      )
      if (s.item === 'leather') assert(s.wear >= 10 && s.wear <= 26, b.id)
      const byway = b.id.endsWith('-cut-chest')
      if (byway) assert(s.item !== 'plank' && s.item !== 'wheel', b.id)
      if (byway || Number(b.id.split('-')[2]) === fork + 1) {
        assert(!cargo, '同じ分岐を二つの荷が指す ' + road)
        cargo = (byway ? '' : '街道') + 'に' + label(s.item) + 'の荷札'
      }
      const trace = signs.get(b.id.replace(/chest$/, 'trace'))!
      const group = g.actors.filter(
        (a) =>
          Math.abs(a.x - trace.x) < 7 &&
          Math.abs(a.y - trace.y) < 7 &&
          a.id.includes('-dead') &&
          distance(a, trace) < 7,
      )
      assert(group.length >= 1 && group.length <= 3, b.id)
      for (const a of group) {
        assert(
          !watchers.has(a.id) &&
            region(a) === region(b) &&
            distance(b, a) >= 3 &&
            distance(b, a) <= 9,
          a.id,
        )
        watchers.add(a.id)
      }
    }
    const posts = [fork, fork + 2].map((n) =>
      signs
        .get(prefix + n + '-sign')!
        .name.split('　')
        .at(-1)!,
    )
    assert.equal(posts[0], posts[1], '往路と復路 ' + road)
    if (cargo)
      assert(
        posts[0]!.endsWith(cargo) && posts[0]!.startsWith('街道') === cargo.startsWith('街道'),
        '荷札 ' + road,
      )
    else assert(!posts[0]!.endsWith('の荷札'), '空の荷札 ' + road)
  }
  for (const { id, undead } of design.regions) {
    const count = design.roads.filter(({ ends }) => ends.includes(id)).length * 2
    for (let i = 1; i <= count; i++)
      assert(watchers.delete(id + '-dead' + (undead - i)), '街道へ回す人数 ' + id)
  }
  assert.equal(watchers.size, 0)
  const cover = new Map(g.props.filter((b) => b.id.endsWith('-cover')).map((b) => [b.id, b]))
  const stops = [...signs.values()].filter((b) => /^road-[A-F]{2}-\d+-trace$/.test(b.id))
  const census = new Map<string, number>()
  const people = new Map(g.actors.map((a) => [a.id, a]))
  // 16A。荷番28体とは別の35体。配置の割当関数と独立の内訳で数える。
  for (const [id, first, last] of [
    ['A', 25, 27],
    ['B', 46, 51],
    ['C', 35, 39],
    ['D', 36, 41],
    ['E', 69, 81],
    ['F', 22, 23],
  ] as const)
    for (let i = first; i <= last; i++) {
      const key = id + '-dead' + i
      const a = people.get(key)!
      assert(a && a.floor === 0 && region(a) === id && !distance(a.home, a), key)
      assert(
        !blocked(g, a, 0.45) && !inside(g, a) && !water(a.x, a.y, g.template, g.generatorVersion),
        key,
      )
      const gaps = g.roads.map((r) => gap(a, r.points))
      assert(
        Math.min(...gaps) >= 1.8 && Math.min(...gaps.slice(0, design.roads.length)) < 11,
        '街道との距離 ' + key,
      )
      assert(!g.actors.some((b) => a !== b && Math.abs(a.x - b.x) < 2 && distance(a, b) < 2), key)
      const trace = stops.find((b) => Math.abs(a.x - b.x) < 11 && distance(b, a) < 11)
      assert(trace && region(trace) === id, key)
      const shelter = cover.get(trace.id.replace(/trace$/, 'cover'))!
      assert(shelter && distance(a, shelter) >= 3 && distance(a, shelter) <= 9, key)
      assert(!crates.some((b) => distance(b, trace) < 11), key)
      const size = (census.get(trace.id) ?? 0) + 1
      assert(size <= 4, trace.id)
      census.set(trace.id, size)
    }
}
