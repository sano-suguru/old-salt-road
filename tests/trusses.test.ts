import { deepStrictEqual, ok } from 'node:assert/strict'
import { test, expect } from 'vitest'
import { collapse, preview, type Part } from '../src/game/build'
import { pos, uid, type Game, type Prop } from '../src/game/model'
import { start, step } from '../src/game/simulation'
import { swap } from '../src/game/items'
import { addProp, blocked, clearBag, nearby, relocate } from '../src/world/space'
import { at } from '../src/world/terrain'
import { parse } from '../src/save/check'
import { savedVillage } from './saveFixture'

// 支点の追加、損傷と再建は寸法が変わらない場合もある。通知なしで変わる耐久も検査。
test('11・21　四隅の支持と五つ目の控え、建て直した柱のID、離れた後の落下', () => {
  const g = savedVillage()
  const roof = {
    ...g.props[0]!,
    kind: 'roof' as const,
    id: 'roof',
    items: [],
    supports: [] as string[],
  }
  const post = (id: string, x: number, y: number) => ({
    ...g.props[0]!,
    items: [],
    kind: 'post' as const,
    id,
    x: roof.x + x,
    y: roof.y + y,
    w: 0.18,
    h: 0.18,
  })
  const a = post('a', -0.5, -0.5)
  const b = post('b', 0.5, -0.5)
  const c = post('c', -0.5, 0.5)
  const d = post('d', 0.5, 0.5)
  const wall = { ...post('wall', 0, 0.5), kind: 'wall' as const, w: 1, h: 0.15 }
  g.props = [roof, a, b, c, d]
  collapse(g)
  expect(roof.supports).toEqual(['a', 'b', 'c', 'd'])
  addProp(g, wall)
  a.hp = 0
  collapse(g)
  expect(roof.supports).toEqual(['b', 'c', 'd', 'wall'])
  a.id = 'repaired'
  a.hp = 60
  collapse(g)
  expect(roof.supports).toEqual(['repaired', 'b', 'c', 'd'])
  g.player.floor = -1
  for (const p of [a, b, c, d]) p.hp = 0
  collapse(g)
  expect(roof.supports).toEqual(['wall'])
  wall.hp = 0
  collapse(g)
  expect(g.props[0]?.falls).toBe(24)
  const saved = parse(JSON.stringify(g))
  for (const world of [g, saved]) {
    world.tick = 23
    collapse(world)
    expect(world.props[0]!.hp).toBeGreaterThan(0)
    world.tick++
    collapse(world)
    collapse(world)
    expect(world.props[0]!.hp).toBe(0)
    expect(world.noises.map((n) => n.name)).toEqual(['梁が軋む', '屋根が落ちる'])
  }
  expect(saved).toEqual(g)
})

test('11　荷車の移動と空袋の回収を挟み、石壁と岩の区別、支柱の直接追加を確認', () => {
  const g = savedVillage()
  const roof: Prop = { ...g.props[0]!, kind: 'roof', id: 'roof', items: [], supports: [] }
  const post: Prop = {
    ...roof,
    id: 'post',
    kind: 'post',
    x: roof.x + 0.5,
    y: roof.y + 0.5,
    w: 0.18,
    h: 0.18,
  }
  const rock: Prop = { ...post, id: 'rock', kind: 'stone', x: roof.x - 0.5 }
  const wall: Prop = { ...rock, id: 'wall', house: 'hut', y: roof.y - 0.5, hp: 0 }
  const cart: Prop = { ...roof, id: 'cart', kind: 'cart', y: roof.y + 3 }
  g.props = [roof, post, rock, wall, cart]
  collapse(g)
  expect(roof.supports).toEqual([post.id])
  relocate(g, cart, { ...cart, x: cart.x + 1 })
  const bag: Prop = { ...cart, id: 'arrow', kind: 'bag' }
  addProp(g, bag)
  collapse(g)
  clearBag(g, bag)
  wall.hp = 20
  post.hp = 0
  collapse(g)
  expect(roof.supports).toEqual([wall.id])
  g.props.push({ ...post, id: 'new', hp: 20 })
  wall.hp = 0
  collapse(g)
  expect(roof.supports).toEqual(['new'])
  expect(roof.falls).toBeUndefined()
})

test('21C　広い止まり場では柱を増設し、元の柱を失っても支える。落下時は一度だけ損傷', () => {
  const g = savedVillage()
  const beam: Prop = { ...g.props[0]!, kind: 'roof', id: 'roost-test', items: [], w: 10, h: 4 }
  const left: Prop = { ...beam, id: 'left', kind: 'post', x: beam.x - 4, w: 0.2, h: 0.2 }
  const right: Prop = { ...left, id: 'right', x: beam.x + 4 }
  g.props = [beam, left]
  g.player.floor = -1
  const stone = g.actors[0]!
  Object.assign(stone, { name: 'ガーゴイル', hp: 60, z: 3.5 })
  stone.combat = { flight: { phase: 'perch', route: 0, progress: 0, roof: beam.id } }
  collapse(g)
  expect(beam.supports).toEqual([left.id])
  addProp(g, right)
  left.hp = 0
  collapse(g)
  expect(beam.supports).toEqual([right.id])
  relocate(g, right, { ...right, x: right.x + 2 })
  collapse(g)
  expect(beam.falls).toBe(24)
  g.tick = 24
  collapse(g)
  collapse(g)
  expect(stone.hp).toBe(40)
  expect(stone.z).toBe(0)
  expect(stone.cooldown).toBe(30)
})

function camp(g: Game, side: number) {
  const player = pos(g.player)
  swap(g)
  let x = 32
  const y = 1424
  while (x < 480 && nearby(g, at(x + 16, y + 16), 24).length) x += 32
  ok(x < 480)
  const put = (part: Part, i: number, j: number) => {
    const cell = at(x + i + 0.5, y + j + 0.5)
    Object.assign(g.player, cell)
    ok(!blocked(g, cell))
    const { b, error } = preview(g, part, cell, 0, undefined, true)
    ok(!error, part + ' ' + [cell.x, cell.y] + ' ' + error)
    b.id = uid(g)
    addProp(g, b)
  }
  for (let i = 0; i < side; i++) for (let j = 0; j < side; j++) put('floor', i, j)
  for (let i = 1; i < side; i += 2) for (let j = 1; j < side; j += 2) put('post', i, j)
  for (let i = 0; i < side; i++) for (let j = 0; j < side; j++) put('roof', i, j)
  Object.assign(g.player, player)
  return [x, y] as const
}

// 通常の配置判定を通した支柱を追加し、最初の支柱も変更通知なしで折る。
function extend(g: Game, add: typeof addProp, site: readonly [number, number], k: number) {
  const [x, y] = site
  const cell = at(x + 2 * k + 0.5, y + 0.5)
  Object.assign(g.player, cell)
  const { b, error } = preview(g, 'post', cell, 0, undefined, true)
  ok(!error, error)
  b.id = uid(g)
  add(g, b)
  if (k === 1) {
    const pillar = g.props.find((p) => p.kind === 'post' && p.x === x + 1 && p.y === y + 1)!
    pillar.hp = 0
  }
}

const round = (n: number) => Number(n.toFixed(4))
function measure(g: Game, update: (g: Game) => void) {
  const samples: number[] = []
  let cpu = 0
  let firstCpu = 0
  return {
    g,
    run(n: number) {
      const before = process.threadCpuUsage()
      for (let t = 0; t < n; t++) {
        const started = performance.now()
        update(g)
        samples.push(performance.now() - started)
        if (t === 0) {
          const first = process.threadCpuUsage(before)
          firstCpu += (first.user + first.system) / 1000
        }
      }
      const elapsed = process.threadCpuUsage(before)
      cpu += (elapsed.user + elapsed.system) / 1000
    },
    clear() {
      samples.length = 0
      cpu = 0
      firstCpu = 0
    },
    summary() {
      const total = samples.reduce((a, b) => a + b, 0)
      const first = samples.filter((_, i) => i % 30 === 0)
      const firstMean = first.reduce((a, b) => a + b, 0) / first.length
      samples.sort((a, b) => a - b)
      const q = (p: number) => round(samples[Math.ceil(samples.length * p) - 1]!)
      return {
        first: round(firstMean),
        firstCpu: round(firstCpu / first.length),
        total: round(total),
        cpu: round(cpu),
        mean: round(total / samples.length),
        p50: q(0.5),
        p95: q(0.95),
        p99: q(0.99),
        over50: samples.filter((n) => n > 50).length,
      }
    },
  }
}

test.runIf(process.env.OSR_TRUSSES)(
  '22　多数の屋根を置いた後の更新と全状態の比較',
  async () => {
    const { generate } = await import('../src/world/land')
    const path = '../coverage/truss-reference/src/game/'
    const before: typeof import('../src/game/build') = await import(
      /* @vite-ignore */ path + 'build.ts'
    )
    const old: typeof import('../src/game/simulation') = await import(
      /* @vite-ignore */ path + 'simulation.ts'
    )
    const oldSpace: typeof import('../src/world/space') = await import(
      /* @vite-ignore */ path + '../world/space.ts'
    )
    ok(before.collapse !== collapse && step !== old.step)
    const land = generate(518)
    const stationary = {
      aim: land.spawn,
      x: 0,
      y: 0,
      push: false,
      guard: false,
      attack: false,
      run: false,
    }
    const small = process.env.OSR_TRUSSES === 'small'
    // 少数の差は初回コンパイルの影響を受けやすい。最後に順を入れ替えて村だけ取り直す。
    const sides = small ? [0, 4, 0] : [0, 4, 32]
    for (const [index, side] of sides.entries()) {
      const reverse = small && index === 2
      const g = start(structuredClone(land), 518, '工兵')
      const site = camp(g, side)
      const fixed = g.props.filter((p) => p.id.startsWith('roost-') && p.kind === 'roof').length
      ok(fixed)
      for (const mode of ['屋根', '全体', '増設']) {
        if ((mode === '増設' && side !== 32) || (reverse && mode !== '全体')) continue
        const a = measure(
          structuredClone(g),
          mode === '屋根' ? before.collapse : (h) => old.step(h, stationary),
        )
        const b = measure(
          structuredClone(g),
          mode === '屋根' ? collapse : (h) => step(h, stationary),
        )
        const pair = reverse ? [b, a] : [a, b]
        for (const trial of pair) {
          trial.run(small ? 300 : 90)
          trial.clear()
        }
        deepStrictEqual(a.g, b.g)
        for (let k = 0; k < (small ? 50 : 10); k++) {
          if (mode === '増設') {
            extend(a.g, oldSpace.addProp, site, k)
            extend(b.g, addProp, site, k)
          }
          for (const trial of k % 2 ? pair : pair.toReversed()) trial.run(30)
          deepStrictEqual(a.g, b.g)
        }
        if (mode === '増設') {
          const fallen = b.g.props.filter(
            (p) => p.kind === 'roof' && p.falls !== undefined && !p.hp,
          )
          expect(fallen.map((p) => [p.x, p.y])).toEqual([
            [site[0] + 0.5, site[1] + 1.5],
            [site[0] + 1.5, site[1] + 1.5],
          ])
        }
        console.log(
          JSON.stringify({
            mode,
            reverse,
            site,
            fixed,
            panels: side * side,
            before: a.summary(),
            after: b.summary(),
          }),
        )
      }
    }
  },
  300000,
)
