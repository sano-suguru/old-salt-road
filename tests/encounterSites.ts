import assert from 'node:assert/strict'
import { distance, pos, type Actor, type Land, type Pos } from '../src/game/model'
import { human } from '../src/game/strikes'
import type { Group } from '../src/world/clusters'
import { inside } from '../src/world/space'

export type Site = { name: string; center?: Pos; members: Actor[] }
export function encounters(land: Land, groups: Group[], facilities: Group[]) {
  const sites: Site[] = []
  const dead = land.actors.filter(human)
  const beasts = land.actors.filter((a) => /^m\d+$/.test(a.id))
  assert.equal(new Set(dead.map((a) => a.name)).size, 4)
  assert.equal(beasts.length, 16)
  assert.equal(new Set(beasts.map((a) => a.name)).size, 12)
  for (const a of beasts) sites.push({ name: '怪物 ' + a.id, members: [a] })
  for (const group of groups) sites.push({ name: '集落 ' + group.members[0]!.id, ...group })
  for (const group of facilities) sites.push({ name: '仕事場 ' + group.members[0]!.id, ...group })
  // verge.ts の路肩の候補は痕跡から最長約9.9m。荷番も同じ痕跡でまとめる。
  for (const trace of land.props) {
    if (!trace.id.startsWith('road-') || !trace.id.endsWith('-trace')) continue
    const members = dead.filter((a) => distance(trace, a) <= 11)
    if (!members.length) continue
    const chest = trace.id.replace(/trace$/, 'chest')
    const box = land.props.some((b) => b.id === chest)
    sites.push({ name: (box ? '荷番 ' : '路肩 ') + trace.id, center: trace, members })
  }

  // 残りの人型は、室内なら正面の戸ごと、通りと地下に立つ個体は一体ずつ。
  const grouped = new Set(sites.flatMap((s) => s.members.map((a) => a.id)))
  const rooms = new Map<string, Site>()
  for (const a of dead) {
    if (grouped.has(a.id)) continue
    const house = inside(land, a)
    if (!house) {
      sites.push({ name: (a.floor ? '地下 ' : '街路 ') + a.id, members: [a] })
      continue
    }
    const name = '屋内 ' + house.id
    if (!rooms.has(name)) {
      const door = land.props.find((b) => b.house === house.id && b.kind === 'door')
      assert.ok(door, name)
      rooms.set(name, { name, center: door, members: [] })
    }
    rooms.get(name)!.members.push(a)
  }
  sites.push(...rooms.values())
  // 分類からの取りこぼし、別の群れへの二重登録、生成の変化で地点が消えた場合を検出する。
  const covered = sites.flatMap((s) => s.members.map((a) => a.id))
  assert.deepEqual(covered.toSorted(), [...dead, ...beasts].map((a) => a.id).toSorted())
  assert.equal(new Set(covered).size, dead.length + beasts.length)
  assert.equal(new Set(sites.map((s) => s.name)).size, sites.length)
  // 生成の変化で、ある種類の地点が丸ごと消えた場合を検出する。
  const kinds = new Set(sites.map((s) => s.name.split(' ')[0]!))
  assert.deepEqual(
    kinds,
    new Set(['怪物', '集落', '仕事場', '荷番', '路肩', '屋内', '街路', '地下']),
  )
  return sites
}

const spans = (a: number, b: number, c: number) =>
  Math.min(a, b) <= c - 3 && Math.max(a, b) >= c + 3

// 初期位置の14m圏にいる間に、東西か南北で両側を3m以上通る。
// 圏外や別階を挟む二度の接近はつながない。戸や群れの中心は10m以内も求める。
export function across(track: Pos[], center: Pos, radius = 14) {
  let first: Pos | undefined,
    last: Pos | undefined,
    nearest = Infinity
  function crossed() {
    return (
      !!first &&
      !!last &&
      nearest <= radius &&
      (spans(first.x, last.x, center.x) || spans(first.y, last.y, center.y))
    )
  }
  for (const p of track) {
    const d = distance(p, center)
    if (d <= 14) {
      first ??= p
      last = p
      nearest = Math.min(nearest, d)
    } else if (first) {
      if (crossed()) return true
      first = last = undefined
      nearest = Infinity
    }
  }
  return crossed()
}

export function passed(sites: Site[], track: Pos[], near: Map<string, number>) {
  return sites
    .filter(
      (s) =>
        s.members.every((a) => near.has(a.id) && across(track, a)) &&
        (!s.center || across(track, s.center, 10)),
    )
    .map((s) => s.name)
}

export function register(sites: Site[]) {
  return sites.map((s) => ({
    name: s.name,
    center: s.center && pos(s.center),
    members: s.members.map((a) => ({ id: a.id, name: a.name, ...pos(a) })),
  }))
}
