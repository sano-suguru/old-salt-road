import { expect, test } from 'vitest'
import { pos, distance, type Game, type Prop } from '../src/game/model'
import { start, step } from '../src/game/simulation'
import { reach, choices } from '../src/ui/interact'
import { parse } from '../src/save/check'
import { valley518 } from './valleyFixture'

const idle = { x: 0, y: 0, attack: false, guard: false, run: false, push: false }
function stand(g: Game) {
  step(g, { ...idle, aim: g.spawn })
}
function descend(g: Game, stairs: Prop) {
  expect(reach(g)).toContain(stairs)
  choices(g, stairs, () => {})
    .find((option) => option.name === '通り抜ける')!
    .start()
  expect(g.player.floor).toBe(-1)
}

test('21B　石橋村の通りを往復。72m圏外の89tick目で読み直し、追手を北にかわして64m以内へ戻る', () => {
  const g = start(valley518(), 518, '従士')
  const gate = g.actors.find((a) => a.id === 'D-dead1')!,
    chaser = g.actors.find((a) => a.id === 'D-dead0')!
  function walk(run: Game) {
    const t = run.tick
    // 東へ走り、最初の振りかぶりで引き返す。井戸の脇で待ち、斜めに抜ける。
    step(run, {
      ...idle,
      run: true,
      x: t < 113 ? 1 : t < 225 ? -1 : t < 320 ? 0 : 1,
      y: t >= 320 && t < 338 ? -1 : 0,
      aim: pos(run.actors.find((a) => a.id === chaser.id)!),
    })
  }
  for (let i = 0; i < 113; i++) walk(g)
  expect(chaser.windup).toBeGreaterThan(0)
  expect(distance(g.player, gate)).toBeLessThan(64)
  for (let i = 113; i < 293; i++) walk(g)
  expect(distance(g.player, gate)).toBeGreaterThan(72)
  expect(gate.combat?.outside).toBe(89)
  const restored = parse(JSON.stringify(g))
  for (let i = 0; i < 149; i++) {
    walk(g)
    walk(restored)
    const d = distance(g.player, gate)
    expect(gate.combat?.outside).toBe(d > 64 ? 90 : 0)
  }
  expect(distance(g.player, gate)).toBeLessThan(64)
  expect(g.player.hp).toBe(100)
  expect(JSON.stringify(restored)).toBe(JSON.stringify(g))
})

test('21A　砦の番所で敵の打撃直前に地下へ逃げる。戻り、最後の捜索、帰路を別階で終える', () => {
  const g = start(valley518(), 518, '弓兵')
  const stairs = g.props.find((b) => b.id === 'B-cellar-4')!,
    guard = g.actors.find((a) => a.id === 'B-dead0')!
  Object.assign(g.player, pos(stairs))
  // 足音を立てて階段上で待つ。敵や戸の位置、意識状態、向きは作ったまま。
  for (let i = 0; i < 90 && guard.windup !== 1; i++)
    step(g, { ...idle, aim: pos(guard), run: true, x: i < 9 ? 1 : i < 18 ? -1 : 0 })
  expect(guard.windup).toBe(1)
  expect(guard.combat?.victim).toBe('player')
  const stay = parse(JSON.stringify(g))
  step(stay, { ...idle, aim: pos(guard) })
  expect(stay.player.hp).toBe(84)
  descend(g, stairs)
  const restored = parse(JSON.stringify(g))
  for (const run of [g, restored]) {
    const a = run.actors.find((b) => b.id === guard.id)!
    const input = { ...idle, aim: pos(run.player) }
    step(run, input)
    expect(a.windup).toBe(0)
    expect(a.cooldown).toBe(32)
    for (let i = 1; i < 90; i++) step(run, input)
    expect(a.cooldown).toBe(0)
    expect(a.search).toBeGreaterThan(0)
    expect(distance(a.home, a)).toBeGreaterThan(1)
    for (let i = 90; i < 205; i++) step(run, input)
    expect(a.search).toBe(0)
    expect(a.combat?.returnUntil).toBeUndefined()
    expect(distance(a.home, a)).toBeLessThan(0.12)
    expect(run.player.hp).toBe(100)
  }
  expect(JSON.stringify(restored)).toBe(JSON.stringify(g))
})

test('21A・B　町の酒場から下り、地上に残った矢が一度だけ命中する', () => {
  const g = start(valley518(), 518, '弓兵')
  const stairs = g.props.find((b) => b.id === 'E-cellar-4')!,
    enemy = g.actors.find((a) => a.id === 'E-dead66')!
  Object.assign(g.player, pos(stairs))
  const aim = { ...idle, aim: pos(enemy), guard: true }
  for (let i = 0; i < 27; i++) step(g, aim)
  step(g, { ...aim, attack: true })
  descend(g, stairs)
  expect(g.shots).toHaveLength(1)
  expect(g.shots[0]!.floor).toBe(0)
  expect(enemy.hp).toBe(60)
  const restored = parse(JSON.stringify(g))
  for (const run of [g, restored]) {
    const input = { ...idle, aim: pos(run.player) }
    for (let i = 0; i < 15; i++) step(run, input)
    expect(run.shots).toHaveLength(0)
    expect(run.actors.find((a) => a.id === enemy.id)!.hp).toBe(18)
    expect(run.player.hp).toBe(100)
  }
  expect(JSON.stringify(restored)).toBe(JSON.stringify(g))
})

test('21A・B　貯炭庫の階段で猟犬の噛みつきまで1刻。地下へ逃げても兎への一撃は残る', () => {
  const g = start(valley518(), 518, '従士')
  const stairs = g.props.find((b) => b.id === 'A-cellar-4')!
  const dog = g.actors.find((a) => a.id === 'm7')!
  Object.assign(g.player, pos(stairs))
  // 階段の上で待つ。敵、兎、作業階段は種518の初期位置のまま。
  for (let i = 0; i < 90 && dog.windup !== 1; i++) stand(g)
  expect(dog.windup).toBe(1)
  expect(dog.combat?.victim).toBe('A-hare1')
  const stay = parse(JSON.stringify(g))
  descend(g, stairs)
  const restored = parse(JSON.stringify(g))
  for (const run of [stay, g, restored]) {
    const hare = run.actors.find((a) => a.id === 'A-hare1')!
    expect(hare.hp).toBe(12)
    stand(run)
    expect(hare.hp, '階 ' + run.player.floor).toBe(0)
    expect(run.actors.find((a) => a.id === dog.id)?.cooldown).toBe(33)
    expect(run.noises.filter((n) => n.name === '倒れる' && distance(n, hare) === 0)).toHaveLength(1)
    expect(run.player.hp).toBe(100)
  }
  // 地上に残ると二頭目は次の兎も狙う。地下にいる間は新たな狩りを始めない。
  for (let i = 0; i < 90; i++) stand(stay)
  expect(stay.actors.find((a) => a.id === 'A-hare0')?.hp).toBe(0)
  for (const run of [g, restored]) {
    for (let i = 0; i < 90; i++) stand(run)
    expect(run.actors.find((a) => a.id === 'A-hare0')?.hp).toBe(12)
    expect(run.actors.find((a) => a.id === dog.id)?.cooldown).toBe(0)
  }
  expect(JSON.stringify(restored)).toBe(JSON.stringify(g))
})
