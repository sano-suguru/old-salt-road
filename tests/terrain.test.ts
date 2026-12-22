import { expect, test } from 'vitest'
import { advanceLife } from '../src/game/life'
import { preview } from '../src/game/build'
import { traceShot } from '../src/game/airspace'
import { projectiles, strike } from '../src/game/strikes'
import { start } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { altitude, height, rise, scarp, vertexHeight } from '../src/world/elevation'
import { at, centre, water } from '../src/world/terrain'
import { barrier, blocked, move, nearby, intercept } from '../src/world/space'
import { pick } from '../src/view/aim'
import { projection } from '../src/view/projection'
import { screen } from '../src/view/pixels'
import { valley518 } from './valleyFixture'

test('13 谷底から砦まで上り、銅山へ下る。橋と集落は水平で地下へ高度を持ち込まない', () => {
  const g = valley518()
  expect(['D', 'A', 'B', 'C', 'F', 'E'].map((id) => altitude(g, centre(id)))).toEqual([
    0, 7, 16, 10, 0, 0,
  ])
  expect(height(1480, 510)).toBeGreaterThan(height(1480, 700))
  expect(height(1900, 318)).toBeGreaterThan(height(2150, 318))
  expect(height(588, 1506)).toBeGreaterThan(height(570, 1510))
  expect(altitude(g, at(588, 1500, -1))).toBe(0)
  for (const b of g.houses) {
    if (b.floor) continue
    for (const dx of [-0.5, 0.5])
      for (const dy of [-0.5, 0.5]) {
        expect(height(b.x + b.w * dx, b.y + b.h * dy), b.id).toBeCloseTo(altitude(g, b), 5)
      }
  }
})

test('13 急崖は歩行・視線・矢・建築を止める。道と水面、他の資材にはかからない', () => {
  const g = start(valley518(), 518, '工兵')
  const bluffs = g.props.filter(scarp)
  expect(new Set(bluffs.map((b) => b.name)).size).toBe(6)
  for (const b of bluffs) {
    expect(blocked(g, b, 0.3, true)).toBe(true)
    const close = nearby(g, b, Math.hypot(b.w, b.h) * 0.5)
    expect(
      close.filter(
        (p) =>
          !scarp(p) &&
          Math.abs(p.x - b.x) < (b.w + p.w) * 0.5 &&
          Math.abs(p.y - b.y) < (b.h + p.h) * 0.5,
      ),
    ).toEqual([])
    const pad = { ...b, w: b.w + 6, h: b.h + 6 }
    expect(
      g.roads.some((r) =>
        r.points.some((p, i) => i > 0 && intercept(r.points[i - 1]!, p, pad) <= 1),
      ),
    ).toBe(false)
    for (let i = 0.5; i < b.w; i++)
      for (let j = 0.5; j < b.h; j++) {
        const x = b.x - b.w / 2 + i,
          y = b.y - b.h / 2 + j
        if (water(x, y, g.template, g.generatorVersion)) throw Error('岩盤が流路を塞ぐ ' + b.id)
      }
  }
  const b = bluffs.find((p) => p.x === 2500 && p.y === 505)!
  const from = at(2500, 510.5),
    to = at(2500, 499)
  expect(barrier(g, from, to, 'sight')).toBe(b)
  expect(traceShot(g, from, to, 1, 1).face).toBe(b)
  expect(traceShot(g, from, to, 7, 7).t).toBe(Infinity)
  Object.assign(g.player, from)
  move(g, g.player, 0, -12)
  expect(g.player.y).toBeGreaterThanOrEqual(509.3)
  expect(g.player.y).toBeLessThan(509.46)
  expect(preview(g, 'floor', at(2500, 508), 0).error).toMatch(/傾き/)
})

test('19A 上り、下り、斜面の折れ目を全倍率・全方位で逆投影。カーソルの地上座標が変わらない', () => {
  const g = start(valley518(), 518, '弓兵')
  for (const center of [at(579.2, 1501.1), at(2194, 432.6)]) {
    for (const angle of [30, 120, 210, 300])
      for (const k of [12, 16, 24]) {
        const pr = projection(angle, k)
        const focus = pr.project(center.x, center.y, altitude(g, center))
        for (const dx of [-1.3, 0.8, 1.6, 2.8, 3.25]) {
          const dest = at(center.x + dx, center.y + 0.24)
          const v = pr.project(dx, 0.24, rise(g, center, dest))
          const cursor = { x: screen(v.x, focus.x, 320), y: screen(v.y, focus.y, 180) }
          const result = pick(g, pr, center.x, center.y, cursor, 'floor')
          expect(result.x).toBeCloseTo(dest.x, 8)
          expect(result.y).toBeCloseTo(dest.y, 8)
        }
      }
  }
})

test('07C 道がせり上がる所では矢が地面に当たる。坂を狙う矢の仰角と途中保存が一致', () => {
  const spawn = at(578.5, 1493)
  const aim = at(584.5, 1493)
  const g = start({ spawn, houses: [], roads: [], props: [], actors: [] }, 518, '弓兵')
  expect(traceShot(g, spawn, aim, 0.15, 0.15).t).toBeLessThan(1)
  expect(traceShot(g, spawn, aim, 1, 1).t).toBe(Infinity)
  Object.assign(g.player, { x: 579.5 })
  expect(preview(g, 'floor', at(580, 1493), 0).error).toMatch(/傾き/)
  Object.assign(g.player, spawn)
  for (let i = 0; i < 17; i++) strike(g, { aim, attack: i === 16, guard: true, push: false })
  const s = g.shots[0]!
  expect(s.dz! / s.dx).toBeCloseTo(0.85 / 6, 8)
  projectiles(g)
  const restored = parse(JSON.stringify(g))
  for (let i = 0; i < 5; i++) {
    projectiles(g)
    projectiles(restored)
    expect(restored.shots).toEqual(g.shots)
    expect(s.z! + altitude(g, s)).toBeCloseTo(1 + ((s.x - spawn.x) * 0.85) / 6, 7)
  }
})

test('16A 旧版の地表と天気、新版の崖を保存。種518の晴雨と霧は版10から変えない', () => {
  const original = start(valley518(), 518, '従士')
  const game = parse(JSON.stringify(original))
  expect(game.props.filter(scarp)).toEqual(original.props.filter(scarp))
  const last = '雨晴晴晴晴晴雨霧雨晴晴晴雨晴晴雨晴雨雨晴雨雨晴晴晴雨雨晴晴霧'
  for (const [version, days] of [
    [1, '晴晴晴晴晴雨晴雨晴雨雨晴霧雨晴晴晴晴霧霧晴晴晴雨晴雨晴霧晴晴'],
    [8, '霧晴霧雨晴霧雨晴雨晴霧晴晴晴晴雨雨晴雨晴晴霧晴雨雨雨晴雨霧晴'],
    [9, '晴霧雨晴雨雨雨雨霧晴雨雨晴晴霧雨霧霧晴雨晴晴晴晴霧雨晴晴雨晴'],
    [10, last],
    [11, last],
    [12, last],
    [13, last],
  ] as const) {
    const g = start(
      { spawn: centre('B'), props: [], roads: [], houses: [], actors: [] },
      518,
      '従士',
    )
    g.generatorVersion = version
    const old = parse(JSON.stringify(g))
    expect(altitude(old, old.player)).toBe(version >= 11 ? 16 : 0)
    let actual = ''
    for (let index = 3; index <= 32; index++) {
      old.time = index * 21600 - 7200
      advanceLife(old, false, false)
      actual += old.weather[0]
    }
    expect(actual).toBe(days)
  }
})

test('13・22 北の平場と縁で描画用の高さが足元と一致する', () => {
  for (const x of [0, 0.11, 15.1234, 302.567, 439.88, 639.99, 640, 640.01, 1390]) {
    for (const y of [303.99, 304, 383.523, 448, 470.456, 607.99, 608, 608.01]) {
      const u = Math.fround(x),
        v = Math.fround(y)
      expect(vertexHeight(u, v)).toBe(height(u, v))
    }
  }
})
