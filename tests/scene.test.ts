import { valley518 } from './valleyFixture'
import { waysideTree } from '../src/view/woodland'
import { mat } from '../src/view/palette'
import { Motion, Budget } from '../src/view/motion'
import { expect, it } from 'vitest'
import { start } from '../src/game/simulation'
import { generate } from '../src/world/land'
import { height } from '../src/world/elevation'
import { margin } from '../src/view/batch'
import { backgroundOrigin, compose } from '../src/view/scene'
import { feet } from '../src/view/figures'
import { Paint } from '../src/view/paint'
import { projection } from '../src/view/projection'

it('P03 地形の再描画は画角や切り取り、建具の変化時だけ', () => {
  const g = start(generate(73), 73, '従士')
  const camera = { x: g.player.x, y: g.player.y, k: 16, angle: 30, alpha: 0, low: false }
  const builds: boolean[] = []
  const draw = compose((batch, opaque, _camera, _light, _fog, _lamps, _time, background) => {
    expect(batch.count).toBeGreaterThanOrEqual(opaque)
    expect(opaque).toBeGreaterThan(0)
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
  camera.k = 24
  draw(g, camera)
  camera.x += 10
  draw(g, camera)
  expect(builds).toEqual([true, false, true, false, true, true, true])
})
it('P04 四方位・三倍率で足の基準点を一度だけ丸める', () => {
  const p = new Paint()
  for (const angle of [30, 120, 210, 300])
    for (const k of [12, 16, 24]) {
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

it('20C 井戸と運河、浸水した舟の水だけを毎回反射用の範囲へ集める', () => {
  const g = start(generate(518), 518, '従士')
  const boat = g.props.find((b) => b.kind === 'boat')!
  const samples: number[] = []
  const draw = compose((...args) => {
    const [batch, , , , , , , bg, hero] = args
    const begin = args[14]!,
      end = args[15]!
    expect(end).toBe(hero)
    expect(end).toBeGreaterThan(begin)
    if (bg)
      for (let i = 0; i < bg.count; i++) {
        if (bg.data[i * 28 + 3] === mat.water) throw Error('水を背景に固定')
      }
    for (let i = 0; i < batch.count; i++) {
      if ((batch.data[i * 28 + 3] === mat.water) !== (i >= begin && i < end))
        throw Error('反射面の混在')
    }
    samples.push(end - begin)
  })
  function frame() {
    draw(g, { x: g.player.x, y: g.player.y, k: 16, angle: 30, alpha: 0, low: true })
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

it('10B 石橋村の戸の前で荷車を修理する位置から、戸と隣の木壁を一緒に低くする', () => {
  const g = start(generate(518), 518, '従士')
  Object.assign(g.player, { x: 524, y: 1513.5248993975918 })
  const door = g.props.find((b) => b.id === 'D-h1-0')!
  const wall = g.props.find((b) => b.id === 'D-h1-5')!
  door.open = false
  const draw = compose((...args) => {
    const p = args[0]
    if (!(p instanceof Paint)) throw Error('描画対象がない')
    expect(p.cover!.cut.has(door.id)).toBe(true)
    expect(p.cover!.cut.has(wall.id)).toBe(true)
    expect(p.cover!.cut.has('D-h1-6')).toBe(true)
  })
  for (const dx of [0, 0.01, -0.02]) {
    g.player.x = 524 + dx
    draw(g, { x: g.player.x, y: g.player.y, k: 16, angle: 30, alpha: 0, low: true })
  }
  expect(door.open).toBe(false)
})

it('22B 手動軽量の計測は通常に持ち越さず、一時停止だけなら低減の段を保つ', () => {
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

it('22B 遠景を替えるときだけ背景を作り直す', () => {
  const g = start(generate(73), 73, '従士')
  const camera = { x: g.player.x, y: g.player.y, k: 16, angle: 30, alpha: 0, low: false }
  const builds: boolean[] = []
  const draw = compose((...args) => builds.push(!!args[7]))
  for (const level of [0, 1, 2, 3, 2, 1, 0]) draw(g, { ...camera, level })
  draw(g, { ...camera, low: true })
  expect(builds).toEqual([true, false, true, false, false, true, false, true])
})

it('22B 林の幹と切り取りを守り、遠景の倍率では近づいても同じ枝を残す', () => {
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
    for (const k of [16, 24])
      expect(tree(23, 2, false, false, k)).toEqual(tree(23, 1, false, false, k))
    expect(tree(23, 0, true, true)).toEqual(tree(23, 0, true))
    expect(tree(23, 0, false, true)).toEqual(reduced)
    expect(reduced.length).toBeLessThan(original.length)
    expect(reduced.slice(0, 28 * 5)).toEqual(original.slice(0, 28 * 5))
  }
})

it('20D 夕暮れに人物と手元だけが空の光を受け、地中や昼には残らない', () => {
  const g = start(generate(518), 518, '従士')
  const camera = { x: 503, y: 1460, k: 16, angle: 30, alpha: 0, low: false }
  Object.assign(g.player, { x: camera.x, y: camera.y })
  Object.assign(
    g.actors.find((a) => a.name === '元衛兵')!,
    { x: 506.25, y: 1460, floor: 0 },
  )
  const values: number[] = []
  const draw = compose((...args) => {
    const sky = args[16]
    values.push(sky?.strength ?? 0)
    if (!sky) return
    expect(sky.start).toBeGreaterThanOrEqual(0)
    expect(sky.end).toBeGreaterThan(sky.start)
    expect(sky.end).toBeLessThanOrEqual(args[14]!)
    expect(args[15]).toBe(args[8])
    expect(args[9]).toBeGreaterThan(args[8]!)
    expect(args[1]).toBeGreaterThanOrEqual(args[9]!)
  })
  g.weather = '晴れ'
  for (const hour of [12, 19, 21]) {
    g.time = hour * 3600
    draw(g, camera)
  }
  g.weather = '雨'
  draw(g, { ...camera, low: true })
  g.player.floor = -1
  draw(g, camera)
  expect(values).toEqual([0, 0.5, 1, 0.86, 0])
})

const sameWater = (a: Float32Array | undefined, b: Float32Array) =>
  a?.length === b.length && a.every((v, k) => v === b[k])

it('20C・22 林の渡しと石橋の岸で、地形を再利用しても水を重ねず、標高を一度だけ足す', () => {
  const g = start(valley518(), 518, '従士')
  const camera = { x: 444, y: 474, k: 12, angle: 30, alpha: 0, low: false }
  let actual: Float32Array | undefined
  let wet: Float32Array | undefined
  const draw = compose((p, _o, _c, _day, _fog, _lamps, _t, bg, _h0, _h1, _w, _b, _m, _n, i, j) => {
    if (bg) actual = bg.data.slice(0, bg.count * 28)
    wet = p.data.slice(i! * 28, j! * 28)
  })
  function compare() {
    Object.assign(g.player, { x: camera.x, y: camera.y })
    g.weather = '晴れ'
    draw(g, camera)
    actual = wet = undefined
    // 足元を変えずに天候だけ変わる。枝・建物は描き直し、川は同じ場所。
    g.weather = '雨'
    draw(g, camera)
    compose((...a) => {
      const bg = a[7]!
      const surface = a[0].data.slice(a[14]! * 28, a[15]! * 28)
      expect(surface.length).toBeGreaterThan(280)
      expect(sameWater(wet, surface)).toBe(true)
      expect(sameWater(actual, bg.data.subarray(0, bg.count * 28))).toBe(true)
    })(g, camera)
  }
  compare()
  Object.assign(camera, { x: 563, y: 1500, angle: 210, k: 16, low: true })
  compare()
  Object.assign(camera, { angle: 30, k: 24 })
  compare()
})

it('19C・22　四方位の段丘と山道で、補間と揺れを含めて背景の縁を越えない', () => {
  let widest = 0,
    tallest = 0
  for (const k of [12, 16, 24]) {
    const side = 96 / k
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

it('20B・22　日暮れや天候の予兆は同じ背景に重ね、屋根が濡れるときは描き直す', () => {
  const g = start(valley518(), 518, '修道騎士')
  g.weather = '晴れ'
  const c = { x: 601.24, y: 1497.5, k: 24, angle: 30, alpha: 0, low: false }
  Object.assign(g.player, { x: c.x, y: c.y })
  const built: boolean[] = [],
    light: number[] = [],
    wind: number[] = []
  const draw = compose((...a) => {
    built.push(!!a[7])
    light.push(a[3][1]!)
    wind.push(a[11]!)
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
