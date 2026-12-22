import { expect, test } from 'vitest'
import { parse } from '../src/save/check'
import { step, stairs, respawn } from '../src/game/simulation'
import { pos, distance, type Track } from '../src/game/model'
import { at } from '../src/world/terrain'
import { overview, traceStep, settlements } from '../src/world/footpath'
import { input, room } from './ranks'

test('06A　1刻で引き返しても消えず、直線、折り返しと待機で記録が増え続けない', () => {
  const g = room()
  const move = (x: number, n: number) => {
    for (let t = 0; t < n; t++) step(g, { ...input, x })
  }
  move(1, 1)
  expect(g.visited[1]?.end).toEqual(pos(g.player))
  move(-1, 1)
  expect(g.visited).toHaveLength(2)
  move(1, 412)
  const tip = pos(g.player)
  expect(distance(tip, g.spawn)).toBeCloseTo((412 * 2.2) / 30, 7)
  const old = structuredClone(g.visited)
  expect(old.length).toBeLessThanOrEqual(4)
  for (let i = 0; i < 3; i++) {
    move(-1, 412)
    move(0, 500)
    move(1, 412)
  }
  expect(g.visited).toEqual(old)
})
test('06A・23　角の内側は塗りつぶさない。折れる前後で再開した記録も同じ', () => {
  const g = room()
  for (let i = 0; i < 63; i++) step(g, { ...input, x: 1 })
  const a = parse(JSON.stringify(g))
  const turn = pos(g.player)
  for (const q of [g, a]) {
    for (let i = 0; i < 13; i++) step(q, { ...input, x: 1, y: 1 })
    for (let i = 0; i < 12; i++) step(q, { ...input, y: -1 })
  }
  expect(g.visited[0]).toEqual(g.spawn)
  expect(g.visited).toHaveLength(4)
  expect(g.visited[1]!.end).toEqual(turn)
  expect(pos(g.visited[2]!)).toEqual(turn)
  expect(g.visited[3]?.end).toEqual(pos(g.player))
  expect(a).toEqual(g)
  expect(parse(JSON.stringify(g))).toEqual(g)
})
test('06A・21A　階段を降りた直後の一刻以内に地図を開ける。再出発点との間はつなげない', () => {
  const g = room()
  const here = pos(g.spawn)
  const down = at(700, 1500, -1)
  const entry = {
    ...here,
    id: 'top',
    kind: 'stairs' as const,
    name: '階段',
    items: [],
    hp: 60,
    w: 1,
    h: 1,
    to: down,
  }
  const exit = { ...entry, ...down, id: 'bottom', to: here }
  g.props.push(entry, exit)
  stairs(g, entry)
  expect(pos(g.player)).toEqual(down)
  expect(g.visited).toEqual([here, down])
  expect(g.tick).toBe(0)
  stairs(g, exit)
  expect(g.visited).toEqual([here, down])
  stairs(g, entry)
  g.player.hp = 0
  g.spawn = at(450, 1450)
  respawn(g, '工兵')
  expect(g.visited).toEqual([here, down, g.spawn])
  expect(parse(JSON.stringify(g)).visited).toEqual(g.visited)
})
test('23　旧記録の点は結ばず、壊れた終点、別階と一つの区間で24 mを超える線を拒む', () => {
  const g = room()
  const start = pos(g.player)
  g.visited = [start, at(450, 1400)]
  expect(parse(JSON.stringify(g)).visited).toEqual(g.visited)
  for (const end of [at(551, 1510), at(510, 1510, -1), at(-1, 1510), at(534.001, 1510)]) {
    g.visited = [{ ...start, end }]
    expect(() => parse(JSON.stringify(g))).toThrow('記録')
  }
  g.visited = [{ ...start, end: at(534, 1510) }]
  expect(parse(JSON.stringify(g)).visited).toEqual(g.visited)
})
test('06A　押し戻し、急な進路変更。同じ直線の両側へ短く歩いた記録は区別する', () => {
  const a = at(34, 32)
  const history: Track[] = [a]
  traceStep(history, at(41, 36), a)
  expect(history[1]).toEqual(at(41, 36))
  traceStep(history, at(33.99, 32), a)
  traceStep(history, at(34, 32.1), a)
  expect(history[2]?.end).toEqual(at(33.99, 32))
  expect(history[3]?.end).toEqual(at(34, 32.1))
})

const circle = (r: number) =>
  Array.from({ length: 8 }, (_, i) =>
    at(500 + r * Math.cos((i * Math.PI) / 4), 1500 + r * Math.sin((i * Math.PI) / 4)),
  )
test('06A　以前歩いて囲んだ場所でも、端の未踏部分が少しでも延びる移動は残す', () => {
  const a = at(500, 1500)
  const history: Track[] = circle(4)
  traceStep(history, at(500.1, 1500), a)
  expect(history).toHaveLength(8)
  const edge = at(504.003, 1500)
  traceStep(history, edge, at(504, 1500))
  expect(history[8]?.end).toEqual(edge)
  const isolated: Track[] = circle(25)
  traceStep(isolated, a)
  expect(isolated[8]).toEqual(a)
  const other: Track[] = circle(4).map((v) => at(v.x, v.y, -1))
  traceStep(other, a)
  expect(other[8]).toEqual(a)
})

test('06A　30度の扇形の途中、東西の軸でも、円周にわずかな隙間があれば足跡を残す', () => {
  const here = at(500, 1500)
  const rim = (angle: number) => at(here.x + 20 * Math.cos(angle), here.y + 20 * Math.sin(angle))
  const half = Math.acos(20 / 48)
  for (const angle of [0, Math.PI, 0.25, -0.25, Math.PI - 0.25, -Math.PI + 0.25]) {
    // 3点のうち2点の円弧が角度angleで接する位置の両側を試す。
    const edge = (delta: number): Track[] => [
      rim(angle - half - delta),
      rim(angle + half + delta),
      rim(angle + Math.PI),
    ]
    const covered = edge(-1e-6)
    traceStep(covered, here)
    expect(covered).toHaveLength(3)
    const open = edge(1e-6)
    traceStep(open, here)
    expect(open[3]).toEqual(here)
    // 一歩の片方の端だけが覆われていてもその線は残す。
    const beyond = at(here.x + Math.cos(angle) * 0.01, here.y + Math.sin(angle) * 0.01)
    traceStep(covered, beyond, here)
    expect(covered[3]).toEqual({ ...here, end: beyond })
    const returning = edge(-1e-6)
    traceStep(returning, here, beyond)
    expect(returning[3]).toEqual({ ...beyond, end: here })
  }
})

test('06A　一歩の両端に古い点があっても途中を確認する。真西をまたぐ円弧は連続して扱う', () => {
  const a = at(500, 1499.95)
  const b = at(500, 1500.05)
  // 中点の東西24 mは両端から24 mより遠い。
  const separate: Track[] = [a, b]
  traceStep(separate, b, a)
  expect(separate[2]).toEqual({ ...a, end: b })
  // 西の古い円への方角はこの一歩の途中で +π と -π をまたぐ。
  const angle = Math.PI - 2 * Math.acos(20 / 48) + 0.01
  const west: Track[] = [
    at(480, 1500),
    at(500 + 20 * Math.cos(angle), 1500 + 20 * Math.sin(angle)),
    at(500 + 20 * Math.cos(angle), 1500 - 20 * Math.sin(angle)),
  ]
  traceStep(west, b, a)
  traceStep(west, a, b)
  expect(west).toHaveLength(3)
})

test('06A・23　帰宅後、棚や寝具へ少しずつ経路をずらして歩いても同じ家の記録を重ね続けない', () => {
  const g = room()
  let p = at(511, 1504)
  // 先に同じ32 m区画の屋外を歩いたときの記録。
  g.visited = Array.from({ length: 16 }, (_, i) => at(510 - i / 4, 1510))
  const old = structuredClone(g.visited)
  let resumed: Track[] | undefined
  for (let round = 1; round <= 60; round++) {
    for (const [x, y] of [
      [510, 1501.15],
      [512, 1500.35],
      [511.9, 1503.6],
      [510.8, 1503.3],
    ] as const) {
      const a = p
      const b = at(x + 0.16 * Math.sin(round * 0.61 + y), y + 0.16 * Math.cos(round * 0.37 + x))
      const steps = Math.ceil((distance(a, b) * 30) / 2.2)
      for (let i = 1; i <= steps; i++) {
        const next = at(a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps)
        traceStep(g.visited, next, p)
        if (resumed) traceStep(resumed, next, p)
        p = next
      }
    }
    if (round === 30) resumed = parse(JSON.stringify(g)).visited
  }
  expect(g.visited.slice(0, old.length)).toEqual(old)
  expect(resumed).toEqual(g.visited)
  expect(g.visited.length - old.length).toBeLessThan(70)
})

test('06A　広域の地名を歩いた線の上に記す。地域境と地下から町の位置を推測しない', () => {
  const v: Track[] = [at(510, 1510), at(1030, 1510), at(1550, 1530, -1)]
  expect(settlements(v)).toEqual([{ ...v[0], name: '石橋村' }])
  v.push({ ...at(1540, 1525), end: at(1560, 1525) })
  expect(settlements(v)).toEqual([
    { ...v[0], name: '石橋村' },
    { ...at(1550, 1525), name: '市壁の町' },
  ])
})
test('06A　谷の四隅を訪れた後でも遠景の紙面の内側に全ての足跡が収まる', () => {
  const p = at(1500, 1590)
  const path: Track[] = [{ ...at(1300, 1400), end: at(1324, 1400) }, at(20, 20, -1)]
  expect(overview(path, p, 0)).toEqual({ x: 1400, y: 1495, scale: 0.5 })
  expect(overview(path, p, -1)).toEqual({ x: 20, y: 20, scale: 0.5 })
  expect(overview([], p, -1)).toBeUndefined()
  path.push({ ...at(2653, 1600), end: at(2677, 1600) })
  expect(overview(path, p, 0)).toEqual({ x: 1988.5, y: 1500, scale: 0.25 })
  const corners = [at(1, 1), at(3071, 2047), at(3071, 1), at(1, 2047)]
  const view = overview([...path, ...corners], p, 0)!
  for (const v of corners) {
    expect((Math.abs(v.x - view.x) + 24) * view.scale).toBeLessThan(380)
    expect((Math.abs(v.y - view.y) + 24) * view.scale).toBeLessThan(210)
  }
})
test.runIf(process.env.OSR_FOOTPATH)(
  '06A　村の広場を異なる角度で斜めに横切る動きを計330周繰り返す',
  () => {
    const history: Track[] = []
    let p = at(500, 1500)
    const loop = (n: number) => {
      let steps = 0
      const before = process.threadCpuUsage(),
        start = performance.now()
      for (let i = 0; i < n; i++) {
        const elbow = at(509 + Math.sin(i * 0.52) * 2, 1509 + Math.cos(i * 0.13) * 2)
        for (const b of [elbow, at(519, 1500), at(519, 1519), at(500, 1519), at(500, 1500)]) {
          const a = p
          const count = Math.ceil((distance(a, b) * 30) / 2.2)
          for (let k = 1; k <= count; k++) {
            const next = at(a.x + ((b.x - a.x) * k) / count, a.y + ((b.y - a.y) * k) / count)
            traceStep(history, next, p)
            p = next
            steps++
          }
        }
      }
      const cpu = process.threadCpuUsage(before)
      console.log({
        steps,
        count: history.length,
        ms: performance.now() - start,
        cpu: (cpu.user + cpu.system) / 1000,
        bytes: JSON.stringify(history).length,
      })
    }
    loop(1)
    loop(29)
    loop(300)
    expect(history.length).toBeLessThan(200)
  },
  60000,
)
