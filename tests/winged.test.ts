import { expect, it } from 'vitest'
import type { Actor } from '../src/game/model'
import { start } from '../src/game/simulation'
import { Paint } from '../src/view/paint'
import { mat } from '../src/view/palette'
import { sail, stoneWing } from '../src/view/membrane'
import { winged } from '../src/view/winged'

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
  function pose(t = 0, angle = 30) {
    p.start({ ...spawn, k: 16, low: false, angle, alpha: 0 }, t)
    p.faces = []
    winged(p, g, a, a.x, a.y, false)
    return p.faces
  }
  return { a, g, pose }
}

it('20A 皮膜の前縁と後縁が肘の両側でつながり、翼端は細く尖る', () => {
  const samples = Array.from({ length: 128 }, (_, j) => (j + 0.5) / 128)
  const join = samples.map((u) => !!sail(u, 1, 0, false))
  expect(samples.map((u) => !!sail(u, 0, 0, true))).toEqual(join)
  expect(samples.filter((u) => sail(u, 0.99, 0, true)).length).toBeLessThan(6)
  expect(samples.filter((u) => stoneWing(u, 0.99)).length).toBeLessThan(6)
})
it('08E 巡航中に左右各二面で翼幅9m。四方位で肩と肘の接点がずれない', () => {
  const { a, pose } = fixture()
  a.moving = true
  for (const angle of [30, 120, 210, 300]) {
    const faces = pose(0.2, angle)
    const arms = faces.filter((f) => f[10] === mat.arm)
    const fans = faces.filter((f) => f[10] === mat.fan)
    expect(arms).toHaveLength(2)
    expect(fans).toHaveLength(2)
    for (const [i, arm] of arms.entries()) {
      const fan = fans[i]!
      expect(fan[0]).toBeCloseTo(arm[0] + arm[6])
      expect(fan[1]).toBeCloseTo(arm[1] + arm[7])
      expect(fan[2]).toBeCloseTo(arm[2] + arm[8])
      expect(Math.abs(fan[1] + fan[7] - a.y)).toBeCloseTo(4.5)
    }
  }
})
it('20A 22mを越えると遠景、18m以内で復帰。予告中は常に着地点と動く影が残る', () => {
  const { g, a, pose } = fixture()
  a.moving = true
  const near = pose().length
  g.player.x += 23
  const far = pose().length
  expect(far).toBeLessThan(near)
  g.player.x -= 3
  expect(pose()).toHaveLength(far)
  g.player.x -= 2
  expect(pose()).toHaveLength(near)
  g.player.x += 15
  a.windup = 24
  a.combat = { dash: 10, flight: { phase: 'warn', route: 0, progress: 0 } }
  const alert = pose()
  expect(alert.length).toBeGreaterThan(near)
  expect(alert.find((f) => f[10] === mat.ring)![0]).toBeCloseTo(a.x + 9)
  const shadow = alert.filter((f) => f[10] === mat.beastShadow)
  expect(shadow).toHaveLength(1)
  expect(shadow[0]![0] + shadow[0]![3] * 0.5).toBeCloseTo(a.x + 5)
})
it('08E 飾りに似た石の翼は左右一面ずつ。喉は動き、死亡後は床に落ちて静止する', () => {
  const { a, pose } = fixture('ガーゴイル')
  const perch = pose()
  expect(perch.filter((f) => f[10] === mat.carving)).toHaveLength(2)
  expect(pose(0.42)).not.toEqual(perch)
  a.hp = 0
  const fallen = pose()
  expect(fallen.every((f) => f[2] < 1)).toBe(true)
  expect(pose(0.42)).toEqual(fallen)
})

it('07C 空中の死亡時は着地可能点を動かさず、直前に見た姿だけが落下する', () => {
  const { a, g, pose } = fixture()
  pose()
  a.hp = 0
  a.z = 0
  a.diedAt = g.time
  a.x += 2.25
  const x = a.x
  const air = pose()
  expect(air.some((f) => f[2] > 5)).toBe(true)
  g.time += 24 * 0.8
  g.tick += 24
  const descending = pose()
  expect(descending.some((f) => f[2] > 2)).toBe(true)
  expect(descending.every((f) => f[2] < 5)).toBe(true)
  g.time += 8
  g.tick += 10
  expect(pose().every((f) => f[2] < 1)).toBe(true)
  expect(a.x).toBe(x)
  expect(a.z).toBe(0)
})

it('08E 同じ降下でも石像は翼を広げ、ワイバーンはたたむ。着地で予告を消す', () => {
  for (const name of ['ガーゴイル', 'ワイバーン']) {
    const { a, pose } = fixture(name)
    const large = name === 'ワイバーン'
    const m = large ? mat.fan : mat.carving
    a.combat = { dash: 6, flight: { phase: 'warn', route: 0, progress: 0 } }
    function extent(ticks: number) {
      a.windup = ticks
      const frames = pose()
      const tip = frames.find((f) => f[10] === m)!
      const target = frames.find((f) => f[10] === mat.ring)!
      expect(target[3]).toBeCloseTo(large ? 2 : 1)
      return Math.abs(tip[1] + tip[7] - a.y)
    }
    const beginning = extent(large ? 48 : 27)
    const end = extent(1)
    expect(end < beginning).toBe(large)
    a.combat = { flight: { phase: 'land', route: 0, progress: 0 } }
    a.cooldown = large ? 90 : 54
    a.z = a.windup = 0
    expect(pose().some((f) => f[10] === mat.ring)).toBe(false)
  }
})

it('08E 柱を登る爪を攻撃の予告として描画しない', () => {
  const { a, pose } = fixture('ガーゴイル')
  a.combat = { flight: { phase: 'climb', route: 0, progress: 0 } }
  a.windup = 30
  a.z = 1.75
  expect(pose().some((f) => f[10] === mat.ring)).toBe(false)
  expect(pose(0.35)).not.toEqual(pose())
  a.combat = { flight: { phase: 'land', route: 0, progress: 0 } }
  a.windup = 18
  a.z = 0
  expect(pose().some((f) => f[10] === mat.ring)).toBe(true)
})
