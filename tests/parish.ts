import assert from 'node:assert/strict'
import type { House, Land, Pos, Prop } from '../src/game/model'
import { checkChurch } from '../src/world/approach'
import { blocked, barrier, gap, inside } from '../src/world/space'
import { at, water } from '../src/world/terrain'

// 16・26・27節。装飾を含む完成地形で、施療棟の鍵と地下の錠が残り、
// 正門から入って鍵を取り、予備庫を開け、別の出口も使えるかを再探索する。
export function checkKeys(g: Land) {
  const gate = g.props.find((p) => p.id === 'D-store')
  assert(
    gate?.kind === 'door' &&
      gate.floor === -1 &&
      gate.hp > 0 &&
      !gate.open &&
      gate.barred &&
      gate.keyId === 'D-store-key',
    '予備庫の錠がない',
  )
  const shelf = g.props.find((p) => p.id === 'D-keeper')
  assert(
    shelf?.kind === 'shelf' &&
      shelf.floor === 0 &&
      inside(g, shelf)?.name === '施療棟' &&
      shelf.items.some((s) => s.item === 'key' && s.id === gate.keyId && s.count === 1),
    '鍵番の棚に予備庫の鍵がない',
  )
  checkChurch(g)
}

// 16節。村の予備包帯と二つの渡河地点。短い日常検査用の初動探索とは分ける。
// 0.5m格子の斜め両脇を確認。最短距離を変えずに候補を絞るため、矩形までの直線距離を下界にする。
const stride = 512,
  size = stride * 320

function grid() {
  return { cost: new Float64Array(size), flag: new Int8Array(size) }
}

function distances(g: Land, target: Prop, { cost, flag }: ReturnType<typeof grid>) {
  // 同じ地図の5区間だけ通行判定を共用。-1は障害物、0は未調査、正数は通行可。
  // 区間ごとに探索中・確定済みの番号を変え、距離は今回の探索中のマスだけ参照する。
  flag.fill(0)
  let pass = 1
  const center = size / 2 + stride / 2
  const point = (i: number) =>
    at(
      g.spawn.x + ((i % stride) - stride / 2) * 0.5,
      g.spawn.y + (Math.floor(i / stride) - 160) * 0.5,
    )
  const valid = (i: number) => {
    if (!flag[i]) flag[i] = blocked(g, point(i)) ? -1 : 1
    return flag[i] > 0
  }
  function walk(from: Pos, goal: Pos | Prop, name = '村の収納か渡河点') {
    const start = center + 2 * (from.x - g.spawn.x) + 2 * (from.y - g.spawn.y) * stride
    const object = 'kind' in goal ? goal : undefined
    // 斜め移動と縦横だけの格子。通行地図は一度だけ作り、各区間で共有する。
    function estimate(p: Pos) {
      if (object) return Math.max(0, gap(p, object) - 1.5)
      const x = Math.abs(p.x - goal.x),
        y = Math.abs(p.y - goal.y)
      return Math.max(x, y) + (Math.SQRT2 - 1) * Math.min(x, y)
    }
    const seen = ++pass,
      closed = ++pass
    cost[start] = 0
    const queue = [{ i: start, f: 0 }]
    while (queue.length) {
      const u = queue[0]!.i
      const tail = queue.pop()!
      if (queue.length) {
        let j = 0
        while (2 * j + 1 < queue.length) {
          let k = 2 * j + 1
          if (k + 1 < queue.length && queue[k + 1]!.f < queue[k]!.f) k++
          if (tail.f <= queue[k]!.f) break
          queue[j] = queue[k]!
          j = k
        }
        queue[j] = tail
      }
      if (flag[u] === closed) continue
      const p = point(u)
      if (estimate(p) === 0 && (!object || !barrier(g, p, object, 'sight'))) return cost[u]!
      flag[u] = closed
      if (u < stride || u >= size - stride || u % stride === 0 || u % stride === stride - 1)
        continue
      for (let x = -1; x <= 1; x++)
        for (let y = -1; y <= 1; y++) {
          const i = u + x + y * stride
          const d = cost[u]! + (x && y ? Math.SQRT1_2 : 0.5)
          if (flag[i] === closed || (flag[i] === seen && d >= cost[i]! - 1e-8) || !valid(i))
            continue
          if (x && y && (!valid(u + x) || !valid(u + y * stride))) continue
          flag[i] = seen
          cost[i] = d
          const node = { i, f: d + estimate(point(i)) }
          let n = queue.length
          while (n > 0) {
            const parent = (n - 1) >> 1
            if (queue[parent]!.f <= node.f) break
            queue[n] = queue[parent]!
            n = parent
          }
          queue[n] = node
        }
    }
    throw new Error(name + 'に届かない ' + goal.x + ',' + goal.y)
  }
  const medicine = walk(g.spawn, target)
  // 村と教会の間で必ず横切る一列を、測る渡河路だけに絞る。
  // もう一方の岸から中心に寄って引き返す迂回と、斜めのすり抜けも許さない。
  const via = (crossing: 'bridge' | 'ford', y: number) => {
    const name = crossing === 'bridge' ? '石橋' : '浅瀬'
    const p = at(561, y)
    for (let i = stride / 2 + 2 * (p.x - g.spawn.x); i < size; i += stride)
      flag[i] = water(p.x, point(i).y, g.template, g.generatorVersion) === crossing ? 0 : -1
    return walk(g.spawn, p, name) + walk(p, at(588, 1508), name + '経由で教会')
  }
  return { medicine, bridge: via('bridge', 1510), ford: via('ford', 1540) }
}

type Damage = { intact: number; moved: number; raid: number }
const counts = (): Damage => ({ intact: 0, moved: 0, raid: 0 })
function percentiles(values: number[]) {
  const sorted = values.toSorted((a, b) => a - b)
  return [0.5, 0.9].map((q) => Number(sorted[Math.ceil(sorted.length * q) - 1]?.toFixed(2)))
}
export function parish() {
  const metrics = ['河岸道', '畑道', '水車小屋'].map((name) => ({
    name,
    near: counts(),
    other: counts(),
    water: [] as number[],
    medicine: [] as number[],
    delta: [] as number[],
    bridge: [] as number[],
    ford: [] as number[],
  }))
  let sheet: ReturnType<typeof grid> | undefined
  function collect(g: Land, raids: House[], wellDistance: number, near: ReadonlySet<House>) {
    const m = metrics[g.template!]!
    m.water.push(wellDistance)
    assert(
      raids.every((h) => h.history === 'raid'),
      '被害の中心が無傷',
    )
    const center = raids.find((h) => h.id.startsWith('D-'))!
    for (const h of g.houses) {
      if (
        !h.id.startsWith('D-') ||
        h === center ||
        h.id === 'D-h0' ||
        h.name === '教会' ||
        h.name === '施療棟'
      )
        continue
      const tally = near.has(h) ? m.near : m.other
      tally[h.history!]++
    }
    const town = g.props.filter((p) => p.house?.startsWith('D-'))
    const target = town.find((p) => p.items.some((s) => s.item === 'bandage'))!
    const doors = town.filter(
      (p) => p.kind === 'door' && !p.barred && !p.keyId && p.open === false && p.hp,
    )
    try {
      for (const door of doors) door.open = true
      const { medicine, bridge, ford } = distances(g, target, (sheet ??= grid()))
      m.medicine.push(medicine)
      m.bridge.push(bridge)
      m.ford.push(ford)
      m.delta.push(ford - bridge)
    } finally {
      for (const door of doors) door.open = false
    }
  }
  function report() {
    return metrics
      .filter((m) => m.water.length)
      .map((m) => ({
        案: m.name,
        件数: m.water.length,
        中心の隣: m.near,
        他の家: m.other,
        水までの中央値と90百分位: percentiles(m.water),
        包帯までの中央値と90百分位: percentiles(m.medicine),
        石橋: percentiles(m.bridge),
        浅瀬: percentiles(m.ford),
        経路差: percentiles(m.delta),
        隣家の被害率: m.near.raid / Math.max(1, m.near.intact + m.near.moved + m.near.raid),
      }))
  }
  return { collect, report }
}
