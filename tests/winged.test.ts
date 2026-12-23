import { expect, it } from 'vitest'
import type { Actor } from '../src/game/model'
import { start } from '../src/game/simulation'
import { winged } from '../src/view/beasts'
import { drakeTrunk, wing } from '../src/view/bodies'
import { Paint } from '../src/view/paint'
import { mat } from '../src/view/palette'
import { extent, highest, lowest, origin, parts, type Part } from './parts'

type Face = Parameters<Paint['quad']>
class Capture extends Paint {
  faces: Face[] = []
  override quad(...face: Face) {
    this.faces.push(face)
  }
}
function fixture(name = 'ワイバーン') {
  const spawn = { x: 100, y: 100, floor: 0 }
  const a: Actor = {
    id: 'm7',
    name,
    home: spawn,
    ...spawn,
    hp: 62,
    items: [],
    angle: 0,
    z: name === 'ワイバーン' ? 6 : 3.5,
  }
  const g = start({ spawn, houses: [], props: [], roads: [], actors: [a] }, 1, '従士')
  const p = new Capture()
  let clock = 0
  function pose(ticks = 1, warnings = true) {
    for (let i = 0; i < ticks; i++) {
      clock++
      p.start({ ...spawn, k: 24, low: false, angle: 30, alpha: 0 }, clock / 30, g)
      p.warnings = warnings
      p.faces = []
      winged(p, g, a, a.x, a.y, false)
    }
    return parts(p.volumes)
  }
  return { a, g, p, pose }
}
const width = (list: Part[]) => {
  const spans = list.map(extent)
  return Math.max(...spans.map((e) => e.high[1])) - Math.min(...spans.map((e) => e.low[1]))
}
const only = (list: Part[], ...models: unknown[]) =>
  list.filter((part) => models.includes(part.model))

it('巡航中は左右の腕と指の翼が手首でつながり、翼幅は9 m前後になる', () => {
  const { a, pose } = fixture()
  a.moving = true
  const body = pose(30)
  const arms = only(body, wing('arm')),
    hands = only(body, wing('hand'))
  expect(arms).toHaveLength(2)
  expect(hands).toHaveLength(2)
  for (const [i, arm] of arms.entries()) {
    const { pivot, unit } = arm.model
    const wrist = arm.at(pivot[0], pivot[1] + 1.9 / unit, pivot[2])
    const joint = origin(hands[i]!)
    expect(Math.hypot(...wrist.map((v, j) => v - joint[j]!))).toBeLessThan(0.02)
  }
  expect(width(body)).toBeGreaterThan(7.6)
  expect(width(body)).toBeLessThan(9.8)
})
it('範囲表示を切っても落ちてくる影は地面に残り、円と線は出さない', () => {
  const { a, p, pose } = fixture()
  a.moving = true
  a.windup = 24
  a.combat = { dash: 10, flight: { phase: 'warn', route: 0, progress: 0 } }
  for (const warnings of [true, false]) {
    pose(1, warnings)
    const target = p.faces.find((f) => f[10] === mat.ring)
    if (warnings) expect(target![0]).toBeCloseTo(a.x + 9)
    else expect(target).toBeUndefined()
    expect(p.faces.some((f) => f[10] === mat.warning)).toBe(warnings)
    // 自分の真下と、降りる途中の二つ。
    const shadow = p.faces.filter((f) => f[10] === mat.beastShadow)
    expect(shadow).toHaveLength(2)
    expect(shadow.some((f) => Math.abs(f[0] + f[3] / 2 - a.x - 5) < 0.01)).toBe(true)
  }
})
const centre = (body: Part[]) => body.map((part) => part.at(0, 0, 0))

it('蝋の聖人は首を動かしながら軒にうずくまる。死亡後は床に落ちて静止する', () => {
  const { a, g, pose } = fixture('ガーゴイル')
  const list = pose()
  expect(only(list, wing('wax'))).toHaveLength(2)
  expect(centre(pose(150))).not.toEqual(centre(list))
  expect(highest(pose()) - 3.5).toBeLessThan(1.7)
  a.hp = 0
  a.z = 0
  a.diedAt = g.time
  g.time += 24 * 5
  g.tick += 150
  // 広げていた翼が落ち着いてからは動かない。
  const fallen = pose(60)
  expect(highest(fallen)).toBeLessThan(1)
  expect(lowest(fallen)).toBeGreaterThan(-0.25)
  expect(centre(pose(10))).toEqual(centre(fallen))
})

it('空中の死亡時は着地可能点を動かさず、直前に見た姿だけが落下する', () => {
  const { a, g, pose } = fixture()
  pose()
  a.hp = 0
  a.z = 0
  a.diedAt = g.time
  a.x += 2.25
  const x = a.x
  const height = () => highest(only(pose(), drakeTrunk()))
  expect(height()).toBeGreaterThan(5)
  g.time += 24 * 0.8
  g.tick += 24
  const descending = height()
  expect(descending).toBeGreaterThan(2)
  expect(descending).toBeLessThan(5)
  g.time += 8
  g.tick += 10
  expect(height()).toBeLessThan(1)
  expect(a.x).toBe(x)
  expect(a.z).toBe(0)
})

it('同じ降下でも聖人は翼を広げ、ワイバーンはたたむ。着地で予告を消す', () => {
  for (const name of ['ガーゴイル', 'ワイバーン']) {
    const { a, p, pose } = fixture(name)
    const large = name === 'ワイバーン'
    a.combat = { dash: 6, flight: { phase: 'warn', route: 0, progress: 0 } }
    const models = large ? [wing('arm'), wing('hand')] : [wing('wax')]
    function reach(from: number, to: number) {
      let body: Part[] = []
      for (let n = from; n >= to; n--) {
        a.windup = n
        body = pose()
      }
      const target = p.faces.find((f) => f[10] === mat.ring)!
      expect(target[3]).toBeCloseTo(large ? 2 : 1)
      return width(only(body, ...models))
    }
    const total = large ? 48 : 27
    const beginning = reach(total, total)
    expect(reach(total - 1, 1) < beginning).toBe(large)
    a.combat = { flight: { phase: 'land', route: 0, progress: 0 } }
    a.cooldown = large ? 90 : 54
    a.z = a.windup = 0
    pose()
    expect(p.faces.some((f) => f[10] === mat.ring)).toBe(false)
  }
})

it('柱を登る爪を攻撃の予告として描画しない', () => {
  const { a, p, pose } = fixture('ガーゴイル')
  a.combat = { flight: { phase: 'climb', route: 0, progress: 0 } }
  a.windup = 30
  a.z = 1.75
  const first = pose().map((part) => part.at(0, 0, 0))
  expect(p.faces.some((f) => f[10] === mat.ring)).toBe(false)
  expect(pose(6).map((part) => part.at(0, 0, 0))).not.toEqual(first)
  a.combat = { flight: { phase: 'land', route: 0, progress: 0 } }
  a.windup = 18
  a.z = 0
  pose()
  expect(p.faces.some((f) => f[10] === mat.ring)).toBe(true)
})
