import assert from 'node:assert/strict'
import design from '../data/design.json'
import { label, validStack } from '../src/game/catalog'
import { distance, region, type Land, type Prop } from '../src/game/model'

// 01B・16A。配達先の決定関数は使わず、往復両側の現物から荷と見張りを数え直す。
export function checkWayfarers(g: Land) {
  const signs = new Map<string, Prop>(),
    forks = new Map<string, number>()
  const crates: Prop[] = []
  for (const b of g.props) {
    if (b.kind !== 'sign' && b.kind !== 'crate') continue
    if (!b.id.startsWith('road-')) continue
    if (b.kind === 'crate') crates.push(b)
    else {
      signs.set(b.id, b)
      if (b.id.endsWith('-cut-trace')) forks.set(b.id.slice(5, 7), Number(b.id.split('-')[2]))
    }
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
}
