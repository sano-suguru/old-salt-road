import { expect, test } from 'vitest'
import { start, door } from '../src/game/simulation'
import { pos, type Pos, type Track } from '../src/game/model'
import { move, blocked } from '../src/world/space'
import { projection } from '../src/view/projection'
import { traceStep } from '../src/world/footpath'
import { generate } from '../src/world/land'
import { parse } from '../src/save/check'

// 移動と当たりだけで経路を取る。足跡の処理時間に世界生成・移動計算を含めない。
function route(walls: boolean) {
  const g = start(generate(518), 518, '工兵')
  const p = g.player
  const path = [pos(p)]
  function walk(x: number, y: number, steps: number) {
    const scale = 2.2 / 30 / Math.hypot(x, y)
    for (let i = 0; i < steps; i++) {
      move(g, p, x * scale, y * scale)
      path.push(pos(p))
    }
  }
  function to(x: number, y: number) {
    walk(x - p.x, y - p.y, Math.round((Math.hypot(x - p.x, y - p.y) * 30) / 2.2))
  }
  // 同じ区画の畑を先に回った後で、石橋村の農家へ入る。方角は15度刻み。
  for (const [d, n] of [
    [10, 22],
    [4, 11],
    [6, 61],
    [0, 25],
    [21, 33],
    [15, 32],
    [9, 19],
    [8, 21],
    [18, 20],
    [13, 16],
  ] as const) {
    walk(Math.cos((d * Math.PI) / 12), Math.sin((d * Math.PI) / 12), n)
  }
  to(511, 1509)
  to(511, 1506)
  const gate = g.props.find((b) => b.id === 'D-h0-0')!
  door(g, gate)
  expect(gate.open).toBe(true)
  to(511, 1504)
  door(g, gate)
  expect(gate.open).toBe(false)
  for (let round = 1; round <= 1000; round++) {
    if (walls) {
      const view = projection(30 + 90 * (Math.floor((round - 1) / 8) % 4), 16)
      for (const [x, y] of [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ] as const) {
        const d = view.unproject(x, y, 0)
        walk(d.x, d.y, 58 + Math.round(Math.sin(round * 0.61 + y) * 3))
        if (blocked(g, p) || Math.abs(p.x - 511) > 4 || Math.abs(p.y - 1502) > 3.5)
          throw Error('屋内の壁沿いで通行不可')
      }
    } else {
      for (const [x, y] of [
        [510, 1501.15],
        [512, 1500.35],
        [511.9, 1503.6],
        [510.8, 1503.3],
      ] as const) {
        to(x + 0.16 * Math.sin(round * 0.61 + y), y + 0.16 * Math.cos(round * 0.37 + x))
        if (blocked(g, p) || Math.hypot(p.x - x, p.y - y) > 0.4)
          throw Error('屋内の目的地に届かない')
      }
    }
  }
  return { g, path }
}

test.runIf(process.env.OSR_FOOTPATH === 'home')(
  '06A・23　種518の農家で家財を巡る経路と壁沿いを各1,000周する',
  () => {
    for (const walls of [false, true]) {
      const { g, path } = route(walls)
      const visited: Track[] = []
      let a: Pos | undefined
      const before = process.threadCpuUsage()
      for (const b of path) {
        if (!a || b.x !== a.x || b.y !== a.y) traceStep(visited, b, a)
        a = b
      }
      const cpu = process.threadCpuUsage(before)
      console.log({
        walls,
        steps: path.length - 1,
        count: visited.length,
        bytes: JSON.stringify(visited).length,
        cpu: (cpu.user + cpu.system) / 1000,
      })
      expect(visited.length).toBeLessThan(walls ? 500 : 100)
      g.visited = visited
      expect(parse(JSON.stringify(g)).visited).toEqual(visited)
    }
  },
  120000,
)
