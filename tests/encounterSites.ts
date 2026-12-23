import assert from 'node:assert/strict'
import { distance, pos, type Actor, type Land, type Pos } from '../src/game/model'
import { human } from '../src/game/strikes'
import type { Group } from '../src/world/clusters'
import { inside } from '../src/world/space'
import type { Walk } from './townBypasses'

export type Site = { name: string; center?: Pos; members: Actor[] }
export function encounters(land: Land, groups: Group[], facilities: Group[], returning: boolean) {
  const sites: Site[] = []
  const verges: Walk[] = []
  const dead = land.actors.filter(human)
  const beasts = land.actors.filter((a) => /^m\d+$/.test(a.id))
  assert.equal(dead.length, 296)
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
    if (box) continue
    const d = returning ? -14 : 14
    const x = d * Math.cos(trace.angle!),
      y = d * Math.sin(trace.angle!)
    verges.push({
      name: trace.id,
      hour: 14,
      start: [trace.x - x, trace.y - y],
      route: [[trace.x + x, trace.y + y]],
      foes: members.map((a) => a.id),
    })
  }

  // 残りの人型は地下ごと、室内は正面の戸ごと、通りに立つ個体は一体ずつ。
  const grouped = new Set(sites.flatMap((s) => s.members.map((a) => a.id)))
  const rooms = new Map<string, Site>()
  for (const a of dead) {
    if (grouped.has(a.id)) continue
    const house = inside(land, a)
    if (!house && a.floor === 0) {
      sites.push({ name: '街路 ' + a.id, members: [a] })
      continue
    }
    const name = house ? '屋内 ' + house.id : '地下 ' + a.id[0]
    if (!rooms.has(name)) {
      const site: Site = { name, members: [] }
      if (house) {
        const door = land.props.find((b) => b.house === house.id && b.kind === 'door')
        assert.ok(door, name)
        site.center = door
      }
      rooms.set(name, site)
    }
    rooms.get(name)!.members.push(a)
  }
  sites.push(...rooms.values())
  // 分類からの取りこぼし、別の群れへの二重登録、生成の変化で地点が消えた場合を検出する。
  const covered = sites.flatMap((s) => s.members.map((a) => a.id))
  assert.deepEqual(covered.toSorted(), [...dead, ...beasts].map((a) => a.id).toSorted())
  assert.equal(new Set(covered).size, 312)
  assert.equal(new Set(sites.map((s) => s.name)).size, sites.length)
  // 生成版28・518の分布。人型の数が同じでも群れが減った場合に再検討する。
  const counts = new Map<string, [number, number]>()
  for (const site of sites) {
    const kind = site.name.split(' ')[0]!
    const [n, total] = counts.get(kind) ?? [0, 0]
    counts.set(kind, [n + 1, total + site.members.length])
  }
  assert.deepEqual(Object.fromEntries(counts), {
    怪物: [16, 16],
    集落: [21, 92],
    仕事場: [9, 36],
    荷番: [14, 28],
    路肩: [14, 35],
    屋内: [49, 58],
    街路: [20, 20],
    地下: [6, 27],
  })
  return { sites, verges }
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
