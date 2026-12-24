import { valley518 } from './sharedValley'
import { waysideTree } from '../src/view/woodland'
import { mat } from '../src/view/palette'
import { Motion, Budget } from '../src/view/motion'
import { expect, it } from 'vitest'
import { start } from './journey'
import { generate } from '../src/world/land'
import { height } from '../src/world/elevation'
import type { Prop } from '../src/game/model'
import type { Batch } from '../src/view/batch'
import { margin } from '../src/view/pipeline'
import { backgroundOrigin, compose } from '../src/view/scene'
import { feet } from '../src/view/figures'
import { Paint } from '../src/view/paint'
import { projection } from '../src/view/projection'

it('地形の再描画は画角、縮尺、区画の変化時だけ。戸の開閉では作り直さない', () => {
  const g = start(generate(73), 73, '従士')
  const camera = { x: g.player.x, y: g.player.y, k: 24, angle: 30, alpha: 0, low: false }
  const builds: boolean[] = []
  const draw = compose(({ background, hero, batch }) => {
    expect(hero[0]).toBeLessThanOrEqual(hero[2])
    expect(hero[2]).toBeLessThanOrEqual(batch.count)
    builds.push(!!background)
  })
  draw(g, camera)
  camera.x += 0.1
  draw(g, camera)
  const door = g.props.find((b) => b.kind === 'door' && b.x === 511 && b.y === 1505.5)!
  door.open = true
  draw(g, camera)
  draw(g, camera)
  camera.angle = 120
  draw(g, camera)
  camera.k = 32
  draw(g, camera)
  camera.x += 10
  draw(g, camera)
  expect(builds).toEqual([true, false, false, false, true, true, true])
})
it('歩く間に先に描いた地面は、着いてから描いた地面と同じになる', () => {
  const g = start(valley518(), 518, '従士')
  let ground: number[] = []
  const keep = ({ background }: Parameters<Parameters<typeof compose>[0]>[0]) => {
    if (!background) return
    const { data, count } = background.batch
    ground = [count, ...data.subarray(0, count * 28)]
  }
  const walking = compose(keep)
  for (const [x, y, k, dx, dy] of [
    [556, 1511, 24, 0.04, -0.01],
    [423, 470, 20, 0.02, 0.035],
    [1480, 415, 32, -0.04, 0],
  ] as const) {
    let built = 0
    for (let i = 0; i < 260; i++) {
      const c = { x: x + i * dx, y: y + i * dy, k, angle: 30, alpha: 0, low: false }
      Object.assign(g.player, { x: c.x, y: c.y })
      ground = []
      walking(g, c)
      const drawn = ground
      if (!drawn.length) continue
      built++
      compose(keep)(g, c)
      expect(drawn, [x, y, i].join()).toEqual(ground)
    }
    expect(built).toBeGreaterThan(1)
  }
})
it('四方位・三倍率で足の基準点を一度だけ丸める', () => {
  const p = new Paint()
  for (const angle of [30, 120, 210, 300])
    for (const k of [20, 24, 32]) {
      p.start({ x: 510, y: 1510, k, angle, alpha: 0, low: false }, 0)
      const at = feet(p, 510.123, 1510.382)
      const camera = projection(angle, k)
      const a = camera.project(at.x, at.y, 0)
      const b = camera.project(510.123, 1510.382, 0)
      expect(a.x).toBeCloseTo(Math.round(b.x), 6)
      expect(a.y).toBeCloseTo(Math.round(b.y), 6)
    }
})

it('移動の中間位置を読んでも確定した足元は動かず、階を跨がない', () => {
  const g = start(generate(82), 82, '工兵')
  const motion = new Motion()
  motion.capture(g)
  g.player.x += 0.1
  expect(motion.sample(g.player, 0.5).x).toBeCloseTo(510.05)
  expect(g.player.x).toBe(510.1)
  g.player.floor = -1
  expect(motion.sample(g.player, 0.5).x).toBe(510.1)
})
it('遅延時は2秒ごとに1段下げ、10秒安定したら1段だけ戻す', () => {
  const b = new Budget()
  for (let i = 0; i < 150; i++) b.measure(40)
  expect(b.level).toBe(3)
  for (let i = 0; i < 624; i++) b.measure(16)
  expect(b.level).toBe(3)
  b.measure(16)
  expect(b.level).toBe(2)
})

it('井戸と運河、浸水した舟の水だけを毎回反射用の範囲へ集める', () => {
  const g = start(generate(518), 518, '従士')
  const boat = g.props.find((b) => b.kind === 'boat')!
  const samples: number[] = []
  const draw = compose(({ batch, wet, hero, background }) => {
    const [begin, end] = wet
    expect(end).toBeLessThanOrEqual(hero[0])
    expect(end).toBeGreaterThan(begin)
    if (background)
      for (let i = 0; i < background.batch.count; i++)
        if (background.batch.data[i * 28 + 3] === mat.water) throw Error('水を背景に固定')
    for (let i = 0; i < batch.count; i++)
      if ((batch.data[i * 28 + 3] === mat.water) !== (i >= begin && i < end))
        throw Error('反射面の混在')
    samples.push(end - begin)
  })
  function frame() {
    draw(g, { x: g.player.x, y: g.player.y, k: 24, angle: 30, alpha: 0, low: true })
  }
  frame()
  frame()
  Object.assign(g.player, { x: boat.x, y: boat.y, ride: boat.id })
  boat.stage = 1
  boat.hp = 60
  frame()
  boat.hp = 0
  frame()
  frame()
  expect(samples[0]).toBe(samples[1])
  expect(samples[3]).toBeGreaterThan(samples[2]!)
  expect(samples[4]).toBe(samples[3])
})

it('屋根と壁を外すのは中にいる間だけ。裏へ回っても外観は崩さず、影は室内にも残す', () => {
  const g = start(generate(518), 518, '従士')
  const home = g.houses.find((h) => h.id === 'D-h1')!
  const high = ({ data, count }: Batch) => {
    let n = 0
    for (let i = 0; i < count * 28; i += 28)
      if (
        data[i + 2]! > 2.6 &&
        Math.abs(data[i]! - home.x) < home.w / 2 &&
        Math.abs(data[i + 1]! - home.y) < home.h / 2
      )
        n++
    return n
  }
  let roof = 0,
    shade = 0
  const draw = compose(({ background }) => {
    if (!background) return
    roof = high(background.batch)
    shade = high(background.casters)
  })
  function look(x: number, y: number, angle: number) {
    Object.assign(g.player, { x, y })
    roof = shade = -1
    draw(g, { x, y, k: 24, angle, alpha: 0, low: false })
    return [roof, shade] as const
  }
  for (const angle of [30, 120, 210, 300]) {
    // 画面の奥へ回り、屋根に体が隠れる位置。
    const turn = (angle * Math.PI) / 180
    const away = 1.1 / Math.max(Math.abs(Math.sin(turn)), Math.abs(Math.cos(turn)))
    const [seen, extra] = look(
      home.x - Math.sin(turn) * away * (home.w / 2 + 0.6),
      home.y - Math.cos(turn) * away * (home.h / 2 + 0.6),
      angle,
    )
    expect(seen).toBeGreaterThan(0)
    expect(extra).toBe(0)
    const [inside, caster] = look(home.x, home.y, angle)
    expect(inside).toBeLessThan(seen / 4)
    expect(caster).toBeGreaterThan(0)
  }
})

it('大聖堂、主塔、焼け跡の高い壁は、囲いの中にいる間だけ低く切る', () => {
  const g = start(valley518(), 518, '従士')
  let wall: Prop, top: number
  const draw = compose(({ background }) => {
    if (!background) return
    const { data, count } = background.batch
    top = 0
    // 隣の壁や控え壁と分けるため、面の中心で見る。0と21は向かい合う角。
    for (let i = 0; i < count * 28; i += 28)
      if (
        Math.abs((data[i]! + data[i + 21]!) / 2 - wall.x) < 0.8 &&
        Math.abs((data[i + 1]! + data[i + 22]!) / 2 - wall.y) < 0.15
      )
        top = Math.max(top, data[i + 2]!, data[i + 23]!)
  })
  // 画面の奥から、その壁越しに見る位置に立つ。
  const seen = (b: Prop) => {
    const x = b.x - 0.7,
      y = b.y - b.h / 2 - 1
    Object.assign(g.player, { x, y, floor: 0 })
    wall = b
    top = -1
    draw(g, { x, y, k: 24, angle: 30, alpha: 0, low: false })
    draw(g, { x, y, k: 20, angle: 30, alpha: 0, low: false })
    // 標高の分を引いて、足元からの高さにする。
    return top - height(b.x, b.y)
  }
  for (const [use, name] of [
    ['nave', '聖堂の壁'],
    ['keep', '主塔の壁'],
    ['burnt', '焼けた壁'],
  ] as const) {
    let far = 0,
      near = 0
    for (const h of g.plots!.filter((p) => p.use === use))
      for (const b of g.props) {
        if (b.name !== name || b.w < b.h || Math.abs(b.x - h.x) > h.w / 2 - 1.5) continue
        if (use === 'burnt' && !b.id.startsWith(h.id + '-')) continue
        // 奥の壁の外と、手前の壁の内側。
        const side = b.y - h.y
        if (Math.abs(Math.abs(side) - h.h / 2) > 1.6 || (b.stage ?? 260) < 260) continue
        if (side < 0) {
          far++
          expect(seen(b), b.id + ' 外').toBeGreaterThan(1)
        } else {
          near++
          expect(seen(b), b.id + ' 中').toBeLessThan(1)
        }
      }
    expect(Math.min(far, near), use).toBeGreaterThan(0)
  }
})

it('視界の外の相手は描かず、振り向くと現れる。撮影用の全周表示では常に描く', () => {
  const g = start(generate(518), 518, '従士')
  Object.assign(g.player, { x: 1319, y: 1391, angle: 0 })
  g.time = 13 * 3600
  g.actors = [
    { ...g.actors.find((a) => a.name === '歩く死者')!, x: 1323, y: 1391, floor: 0, items: [] },
  ]
  let bodies = 0
  const draw = compose(({ batch, hero }) => {
    bodies = hero[1]
    expect(batch.volumes.count).toBeGreaterThan(hero[1])
  })
  const camera = { x: 1319, y: 1391, k: 24, angle: 30, alpha: 0, low: false }
  function settle(reveal = false) {
    for (let i = 0; i < 20; i++) {
      g.tick += 3
      draw(g, { ...camera, reveal })
    }
    return bodies
  }
  const seen = settle()
  expect(seen).toBeGreaterThan(10)
  g.player.angle = Math.PI
  expect(settle()).toBe(0)
  expect(settle(true)).toBeGreaterThan(10)
  g.player.angle = 0
  expect(settle()).toBe(seen)
})

it('手動軽量の計測は通常に持ち越さず、一時停止だけなら低減の段を保つ', () => {
  const b = new Budget()
  for (let i = 0; i < 100; i++) b.measure(40)
  b.reset(false)
  expect(b.level).toBe(2)
  b.reset(true)
  for (let i = 0; i < 300; i++) b.measure(33)
  expect(b.level).toBe(0)
  b.reset(false)
  for (let i = 0; i < 49; i++) b.measure(40)
  expect(b.level).toBe(0)
  b.measure(40)
  expect(b.level).toBe(1)
})

it('遠景を替えるときだけ背景を作り直す', () => {
  const g = start(generate(73), 73, '従士')
  const camera = { x: g.player.x, y: g.player.y, k: 24, angle: 30, alpha: 0, low: false }
  const builds: boolean[] = []
  const draw = compose(({ background }) => builds.push(!!background))
  for (const level of [0, 1, 2, 3, 2, 1, 0]) draw(g, { ...camera, level })
  draw(g, { ...camera, low: true })
  expect(builds).toEqual([true, false, true, false, false, true, false, true])
})

it('林の幹と切り取りを守り、遠景の倍率では近づいても同じ枝を残す', () => {
  const p = new Paint()
  for (const name of ['樅', '柳', '楡']) {
    function tree(range: number, level: number, cut = false, low = false, k = 12) {
      p.start({ x: 423 - range, y: 460, k, angle: 30, alpha: 0, low, level }, 0)
      waysideTree(p, 423, 460, name, cut)
      return p.data.slice(0, p.count * 28)
    }
    const original = tree(23, 1)
    const reduced = tree(23, 2)
    for (const d of [3, 18, 22, 38]) expect(tree(d, 2)).toEqual(reduced)
    for (const k of [24, 32])
      expect(tree(23, 2, false, false, k)).toEqual(tree(23, 1, false, false, k))
    expect(tree(23, 0, true, true)).toEqual(tree(23, 0, true))
    expect(tree(23, 0, false, true)).toEqual(reduced)
    expect(reduced.length).toBeLessThan(original.length)
    expect(reduced.slice(0, 28 * 5)).toEqual(original.slice(0, 28 * 5))
  }
})

it('夕暮れに空と日差しが落ち、地下には外の光を入れない', () => {
  const g = start(generate(518), 518, '従士')
  const camera = { x: 503, y: 1460, k: 24, angle: 30, alpha: 0, low: false }
  Object.assign(g.player, { x: camera.x, y: camera.y })
  const rows: { sun: number; sky: number; fog: number }[] = []
  const draw = compose(({ sun, sky, fog }) => rows.push({ sun: sun[1]!, sky: sky[1]!, fog }))
  g.weather = '晴れ'
  for (const hour of [12, 18.9, 22]) {
    g.time = hour * 3600
    draw(g, camera)
  }
  g.player.floor = -1
  g.time = 12 * 3600
  draw(g, camera)
  const [noon, dusk, night, cellar] = rows
  expect(dusk!.sun).toBeLessThan(noon!.sun)
  expect(night!.sun).toBeLessThan(dusk!.sun)
  expect(night!.sky).toBeLessThan(noon!.sky / 3)
  expect(cellar!.sun).toBe(0)
})

const sameWater = (a: Float32Array | undefined, b: Float32Array) =>
  a?.length === b.length && a.every((v, k) => v === b[k])

it('林の渡しと石橋の岸で、地形を再利用しても水を重ねず、標高を一度だけ足す', () => {
  const g = start(valley518(), 518, '従士')
  const camera = { x: 444, y: 474, k: 20, angle: 30, alpha: 0, low: false }
  let actual: Float32Array | undefined
  let wet: Float32Array | undefined
  const draw = compose(({ batch, background, wet: [i, j] }) => {
    if (background) actual = background.batch.data.slice(0, background.batch.count * 28)
    wet = batch.data.slice(i * 28, j * 28)
  })
  function compare() {
    Object.assign(g.player, { x: camera.x, y: camera.y })
    g.weather = '晴れ'
    draw(g, camera)
    actual = wet = undefined
    // 足元を変えずに天候だけ変わる。枝・建物は描き直し、川は同じ場所。
    g.weather = '雨'
    draw(g, camera)
    compose(({ batch, background, wet: [i, j] }) => {
      const bg = background!.batch
      const surface = batch.data.slice(i * 28, j * 28)
      expect(surface.length).toBeGreaterThan(280)
      expect(sameWater(wet, surface)).toBe(true)
      expect(sameWater(actual, bg.data.subarray(0, bg.count * 28))).toBe(true)
    })(g, camera)
  }
  compare()
  Object.assign(camera, { x: 563, y: 1500, angle: 210, k: 24, low: true })
  compare()
  Object.assign(camera, { angle: 30, k: 32 })
  compare()
})

it('四方位の段丘と山道で、補間と揺れを含めて背景の縁を越えない', () => {
  let widest = 0,
    tallest = 0
  for (const k of [20, 24, 32, 40]) {
    const side = Math.floor(96 / k)
    for (const angle of [30, 120, 210, 300]) {
      const lens = projection(angle, k)
      for (const [x, y] of [
        [580, 1496],
        [612, 1518],
        [640, 1496],
        [1280, 448],
        [1800, 600],
        [2200, 1032],
        [2536, 1590],
      ] as const)
        for (const i of [-1, 1])
          for (const j of [-1, 1]) {
            const player = {
              x: Math.round(x / side) * side + i * (side / 2 - 0.0001),
              y: Math.round(y / side) * side + j * (side / 2 - 0.0001),
              floor: 0,
            }
            for (const d of [0, 2.999, 3.01, 8 * k]) {
              const c = { x: player.x + (i * d) / k, y: player.y + (j * d) / k, k }
              const anchor = backgroundOrigin(c, player)
              const a = lens.project(anchor.x, anchor.y, height(anchor.x, anchor.y)),
                b = lens.project(c.x, c.y, height(c.x, c.y))
              widest = Math.max(widest, Math.abs(Math.round(b.x) - 2 * Math.round(a.x / 2)))
              tallest = Math.max(tallest, Math.abs(Math.round(b.y) - 2 * Math.round(a.y / 2)))
            }
          }
    }
  }
  expect(widest).toBeLessThanOrEqual(margin)
  expect(tallest).toBeLessThanOrEqual(margin)
})

it('日暮れや天候の予兆は同じ背景に重ね、屋根が濡れるときは描き直す', () => {
  const g = start(valley518(), 518, '修道騎士')
  g.weather = '晴れ'
  const c = { x: 601.24, y: 1497.5, k: 24, angle: 30, alpha: 0, low: false }
  Object.assign(g.player, { x: c.x, y: c.y })
  const built: boolean[] = [],
    light: number[] = [],
    wind: number[] = []
  const draw = compose((frame) => {
    built.push(!!frame.background)
    light.push(frame.sun[1]! + frame.sky[1]!)
    wind.push(frame.bank)
  })
  for (const time of [
    15 * 3600,
    16 * 3600 - 120,
    16 * 3600 - 30,
    18 * 3600,
    19 * 3600,
    20 * 3600,
  ]) {
    g.time = time
    draw(g, c)
  }
  g.weather = '雨'
  draw(g, c)
  expect(built).toEqual([true, false, false, false, false, false, true])
  expect(light[3]).toBeGreaterThan(light[4]!)
  expect(light[4]).toBeGreaterThan(light[5]!)
  expect(wind[1]).toBeGreaterThan(0)
  expect(wind[2]).toBeGreaterThan(wind[1]!)
  expect(wind[3]).toBe(0)
})

it('遺体を焼く火と見送りの灯は、背を向けても周りを照らし、壁の向こうでは見えない', () => {
  const g = start(valley518(), 518, '従士')
  const seen = (light: 'pyre' | 'vigil', turn: number, x = 505, y = 1514) => {
    g.time = 22 * 3600
    Object.assign(g.player, { x, y, angle: turn })
    const at = { x: 508, y: 1514, floor: 0 }
    g.actors = [
      {
        id: 'lit',
        name: '歩く死者',
        hp: 0,
        ...at,
        home: at,
        angle: 0,
        items: [],
        [light]: g.time + 900,
      },
    ]
    let near = false
    const draw = compose(({ lamps, lampCount }) => {
      near = Array.from({ length: lampCount }, (_, i) =>
        Math.hypot(lamps[i * 4]! - at.x, lamps[i * 4 + 1]! - at.y),
      ).some((d) => d < 1.2)
    })
    const camera = { x, y, k: 32, angle: 30, low: false, alpha: 0 }
    for (let i = 0; i < 3; i++) draw(g, camera)
    return near
  }
  for (const light of ['pyre', 'vigil'] as const) {
    expect(seen(light, 0)).toBe(true)
    expect(seen(light, Math.PI)).toBe(true)
  }
  expect(seen('pyre', 0, 511, 1502.4)).toBe(false)
})
