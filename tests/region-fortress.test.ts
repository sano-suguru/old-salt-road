import { expect, test } from 'vitest'
import { turns } from '../src/core/math.ts'
import { cosB, sinB } from '../src/render/screen.ts'
import { beam, dazzled, lights, shining, sweep, watcher } from '../src/sim/bosses/eye.ts'
import { foeOf } from '../src/sim/data/foes.ts'
import { doorState } from '../src/sim/doors.ts'
import type { Game } from '../src/sim/game.ts'
import { harmHero } from '../src/sim/hurt.ts'
import { succeed } from '../src/sim/story.ts'
import { offers } from '../src/sim/offers.ts'
import { rate, type Foe } from '../src/sim/state.ts'
import { around, eyeGate } from '../src/world/regions/fortress/socket.ts'
import { floor, seat, socket } from '../src/world/regions/fortress/land.ts'
import { Router } from '../src/world/route.ts'
import { inBox } from '../src/world/site.ts'
import { glasses, toEye } from '../src/world/regions/fortress/ward.ts'
import { carry, hunting, order, put, reload, run, use, village } from './sim-arena.ts'
import { unreached } from './world-walk.ts'
import { strokes } from '../src/world/lay/outside.ts'

const move = (g: Game, x: number, y: number, layer = 0, up = 0) => {
  Object.assign(g.state.hero, {
    layer,
    x,
    y,
    z: g.space.ground(layer, x, y) + up,
    vx: 0,
    vy: 0,
  })
  g.active = []
}
const heal = (g: Game) => {
  g.state.hero.hp = 100
  g.state.hero.wounds = []
  delete g.state.hero.dead
}
// 眼のほかの敵を除いた城。others を渡すと、その席だけを残す。
function castle(x: number, y: number, others: readonly string[] = []) {
  const g = village()
  carry(g)
  for (const s of g.site.seats)
    if (s.kind !== 'eye' && !others.some((o) => s.id.endsWith(`fortress/${o}`)))
      g.state.spent[s.id] = 1
  move(g, x, y)
  run(g, 2)
  g.state.foes = g.state.foes.filter((f) => f.seat && !g.state.spent[`${f.seat}/none`])
  return g
}
const eyeOf = (g: Game): Foe => watcher(g)!
const id = (g: Game, name: string) =>
  g.site.posts.find((p) => p.id.endsWith(`fortress/${name}`))!.id
const layer = (g: Game) => g.site.survey.caves.findIndex((c) => c.plan.id === 'fortress-below') + 1
// 石畳の、遮る物のない所。
const bare = { x: 1204, y: 182 }
const yawTo = (f: Foe, p: { x: number; y: number }) => Math.atan2(p.y - f.y, p.x - f.x) - f.facing
const until = (g: Game, seconds: number, done: () => boolean) =>
  run(g, seconds * rate, () => (heal(g), {}), done)
// 管の道の裂け目を出て、楔に手の届く所。眼からは横になる。
const nook = (g: Game) => {
  const p = g.site.posts.find((o) => o.id.endsWith('fortress/stake'))!,
    out = g.site.passages.find((o) => o.id.endsWith('fortress/nerve'))!,
    end = out.a.layer ? out.b : out.a,
    far = Math.hypot(end.x - p.x, end.y - p.y)
  return { x: p.x + ((end.x - p.x) / far) * 2.4, y: p.y + ((end.y - p.y) / far) * 2.4 }
}
function drive(g: Game, n = strokes + 2) {
  for (let i = 0; i < n && !g.flag('stake/fortress'); i++) {
    heal(g)
    use(g, 'drive', id(g, 'stake'))
  }
}

test('城の内外と地下のすべての物へ、橋の前でも後でも歩いて行ける', () => {
  const g = village()
  try {
    expect(g.site.unfit.filter((v) => /garrison|keep|tower/.test(v))).toEqual([])
    expect(unreached(g.site, [], 'fortress')).toEqual([])
    const flags = glasses.flatMap((p) => [`fortressGlass${p.id}`, `fortressCrack${p.id}`])
    expect(unreached(g.site, ['fortressBridge', 'stake/fortress', ...flags], 'fortress')).toEqual(
      [],
    )
  } finally {
    g.site.on = () => false
  }
}, 240000)

test('光の向きは時刻だけで決まり、保存して読み直しても続きから掃く', () => {
  const g = castle(1169, 172)
  const f = eyeOf(g)
  run(g, 5 * rate)
  expect(f.form['yaw']).toBeCloseTo(sweep(g.tick, false), 1)
  const back = reload(g)
  expect(eyeOf(back).form['yaw']).toBe(f.form['yaw'])
  run(g, 60)
  run(back, 60)
  expect(eyeOf(back).form['yaw']).toBeCloseTo(f.form['yaw']!, 6)
  // 端では止まるので、次の物陰へ走る間がある。
  const ends = Array.from({ length: 28 * rate }, (_, t) => sweep(t, false))
  expect(ends.filter((v) => v === beam.most).length).toBeGreaterThan(5 * rate)
  expect(ends.filter((v) => v === -beam.most).length).toBeGreaterThan(5 * rate)
})

test('光に入ると捕まり、眠っている列まで集まる。陰へ入れば数秒で外れる', () => {
  const g = castle(bare.x, bare.y, ['patrol1', 'water', 'gate0', 'gate1', 'bunk0', 'bunk1'])
  const f = eyeOf(g)
  const sleepers = () => g.state.foes.filter((o) => o.form['doze']).length
  expect(sleepers()).toBe(2)
  f.form['yaw'] = yawTo(f, bare)
  const log = until(g, 40, () => f.form['held'] !== undefined)
  expect(log.said.join()).toContain('光')
  until(g, 4, () => false)
  expect(f.form['held']).toBeDefined()
  expect(eyeOf(reload(g)).form['held']).toBe(f.form['held'])
  const kin = g.active.filter((o) => o.kind !== 'eye' && o.dead === undefined)
  expect(kin.filter((o) => o.aware > 0.5).length).toBeGreaterThanOrEqual(kin.length - 2)
  expect(sleepers()).toBe(0)
  // 礼拝堂の裏は、眼から見えない。
  move(g, 1212.6, 193.2)
  until(g, 6, () => f.form['held'] === undefined)
  expect(f.form['held']).toBeUndefined()
})

test('衝立の裏、城壁の上、楔の前には光が届かない', () => {
  const g = castle(1169, 172)
  const f = eyeOf(g)
  const lit = (x: number, y: number, up = 0) => {
    f.form['yaw'] = Math.max(-beam.most, Math.min(beam.most, yawTo(f, { x, y })))
    return lights(g, f, { layer: 0, x, y, z: floor + up }, 1.6)
  }
  expect(lit(bare.x, bare.y)).toBe(true)
  expect(lit(bare.x, bare.y, 6)).toBe(false)
  const behind = (x: number, y: number) => {
    const a = Math.atan2(y - f.y, x - f.x)
    return lit(x + Math.cos(a) * 1.1, y + Math.sin(a) * 1.1)
  }
  for (const it of g.site.items)
    if (it.part === 'mantlet' && it.y < 205 && it.y > 165 && Math.abs(it.x - 1190) < 34)
      expect(behind(it.x, it.y), `${it.x}`).toBe(false)
  const spot = nook(g)
  for (let a = 0; a < 6.3; a += 0.4)
    expect(lit(spot.x + Math.cos(a), spot.y + Math.sin(a))).toBe(false)
})

test('鏡は光を返して眼を閉じ、三枚目で眼が開かなくなる', () => {
  const g = castle(1169, 172)
  const f = eyeOf(g)
  let { hp } = f
  for (const [i, p] of glasses.entries()) {
    const back = toEye(p) + Math.PI
    move(g, p.x + Math.cos(back) * 1.5, p.y + Math.sin(back) * 1.5)
    use(g, 'deed', id(g, `glass${p.id}`))
    expect(g.flag(`fortressGlass${p.id}`)).toBe(1)
    until(g, 60, () => !!g.flag(`fortressCrack${p.id}`))
    expect(g.flag(`fortressCrack${p.id}`), `鏡${p.id}`).toBe(1)
    expect(shining(g, f)).toBe(false)
    if (i === 2) break
    expect(dazzled(g, f)).toBe(true)
    expect(f.form['open'] ?? 0).toBeLessThanOrEqual(1)
    expect(f.hp).toBeLessThan(hp)
    ;({ hp } = f)
    // 閉じている間は、開けた所を歩いても見つからない。
    move(g, bare.x, bare.y)
    until(g, 3, () => false)
    expect(f.form['held']).toBeUndefined()
    expect(dazzled(reload(g), eyeOf(reload(g)))).toBe(true)
    until(g, 40, () => shining(g, f))
    expect(shining(g, f)).toBe(true)
  }
  expect(g.flag('fortressShut')).toBe(1)
  move(g, socket.x, socket.y)
  until(g, 20, () => false)
  expect(f.form['held']).toBeUndefined()
  expect(g.state.hero.hp).toBeGreaterThan(95)
  expect(watcher(reload(g))!.form['lid']).toBe(0)
})

test('地下から入れば、眼を閉じずに楔を打て、打ち終えると眼は閉じる', () => {
  const g = castle(1169, 172)
  const way = g.site.passages.find((p) => p.id.endsWith('fortress/nerve'))!
  move(g, way.b.x, way.b.y, layer(g))
  use(g, 'pass', way.id)
  run(g, 2 * rate)
  expect(g.state.hero.layer).toBe(0)
  const spot = nook(g)
  move(g, spot.x, spot.y)
  drive(g)
  expect(g.flag('stake/fortress')).toBe(1)
  const f = eyeOf(g)
  expect(f.form['held']).toBeUndefined()
  expect(f.hp).toBeGreaterThan(890)
  run(g, 5)
  expect(shining(g, f)).toBe(false)
  move(g, bare.x, bare.y)
  until(g, 20, () => false)
  expect(f.form['held']).toBeUndefined()
})

test('骨の門は外から開かず、中で閂を外せて、また下ろせる', () => {
  const g = castle(1169, 172)
  const door = g.site.doors.find(
    (d) => d.kind === 'gate' && Math.hypot(d.x - eyeGate.x, d.y - eyeGate.y) < 2,
  )!
  const out = around(Math.PI / 2, 13.4),
    inside = around(Math.PI / 2, 10)
  move(g, out.x, out.y)
  expect(offers(g).some((o) => o.act === 'unbar' && o.target === door.id)).toBe(false)
  move(g, inside.x, inside.y)
  use(g, 'unbar', door.id)
  expect(doorState(g, door).locked).toBeFalsy()
  use(g, 'deed', id(g, 'bolt'))
  run(g, 2)
  expect(doorState(g, door).locked).toBe(true)
  expect(doorState(g, door).open).toBe(false)
})

// にらまれた時に失う体力。
const hurt = (dodge: boolean) => {
  const p = around(0.02, 1)
  const g = castle(p.x, p.y)
  const f = eyeOf(g)
  until(g, 12, () => f.act?.name === 'glare')
  expect(f.act?.name).toBe('glare')
  if (dodge) {
    run(g, f.act!.beat[0] - 6, {})
    const q = around(1.75, 7.8)
    move(g, q.x, q.y)
    g.active = [f]
  }
  const { hp } = g.state.hero
  run(g, 60)
  return hp - g.state.hero.hp
}
test('眼がにらんでも、点灯夫の光を浴びたことにはならない', () => {
  const p = around(0.02, 1),
    g = castle(p.x, p.y),
    f = eyeOf(g)
  until(g, 12, () => f.act?.name === 'glare')
  const { aim } = f.act!
  move(g, f.x + Math.cos(aim!) * 7, f.y + Math.sin(aim!) * 7)
  run(g, 60)
  expect(g.flag('glared')).toBe(0)
})
test('広間でにらまれると傷つき、柱の陰か横へ避ければ当たらない', () => {
  expect(hurt(false)).toBeGreaterThan(10)
  expect(hurt(true)).toBeLessThan(5)
})

test('近くで打ち続けると血管が破れる。離れれば当たらず、破れた後は深く入る', () => {
  const g = castle(seat.x + 2.7, seat.y + 1.2)
  const f = eyeOf(g)
  until(g, 1, () => false)
  f.hp -= 90
  until(g, 14, () => f.act?.name === 'burst')
  expect(f.act?.name).toBe('burst')
  run(g, 10)
  const off = around(0.72, 7.4)
  move(g, off.x, off.y)
  g.active = [f]
  g.state.hero.hp = 100
  run(g, 50)
  expect(g.state.hero.hp).toBeGreaterThan(95)
  expect(f.act?.name).toBe('burst')
  expect(f.form['open']).toBe(1)
  until(g, 5, () => !f.act)
  run(g, 2)
  expect(f.form['open']).toBe(0)
})

test('跳ね橋を下ろすと、門が荷車の通れる近道になる', () => {
  const g = castle(1190, 200)
  // 橋の上だけを通った時の、いちばん低かった高さも返す。
  const cross = () => {
    move(g, 1192.4, 221)
    let low = 99
    const north = () => (heal(g), (low = Math.min(low, g.state.hero.z)), { my: -1 })
    run(g, 12 * rate, north, () => g.state.hero.y < 203)
    return { y: g.state.hero.y, low }
  }
  expect(cross().y).toBeGreaterThan(209)
  const post = g.site.posts.find((p) => p.id.endsWith('fortress/winch'))!
  Object.assign(g.state.hero, { layer: 0, x: post.x, y: post.y, z: post.z })
  use(g, 'deed', post.id)
  expect(g.flag('fortressBridge')).toBe(1)
  const { y, low } = cross()
  expect(y).toBeLessThan(204)
  expect(low).toBeGreaterThan(floor - 0.4)
})

test('夜の角笛で、眠っていた番が中庭へ出てくる', () => {
  const ids = ['bunk0', 'bunk1', 'bunk2', 'bunk3', 'bunk4']
  const g = castle(1169, 172, ids)
  g.state.time = Math.floor(g.state.time / 24) * 24 + 23
  const { said } = until(g, 30, () => false)
  expect(said.join()).toContain('角笛')
  const up = g.state.foes.filter((f) => f.band === 'bunk')
  expect(up).toHaveLength(5)
  expect(up.every((f) => !f.form['doze'])).toBe(true)
  expect(up.filter((f) => Math.hypot(f.x - 1172, f.y - 198) > 6).length).toBeGreaterThan(2)
})

test('城に出る敵は、仕様にある全種類が複数いる', () => {
  const g = village()
  const n = (kind: string) =>
    g.site.seats.filter((s) => s.id.includes('/fortress/') && s.kind === kind).length
  for (const [kind, least] of [
    ['armored', 16],
    ['headless', 4],
    ['harpy', 4],
    ['wyvern', 2],
    ['basilisk', 2],
    ['walker', 12],
  ] as const)
    expect(n(kind), kind).toBeGreaterThanOrEqual(least)
})

test('楔は、どの側に立っても打てる', () => {
  const g = castle(1169, 172),
    post = g.site.posts.find((p) => p.id.endsWith('fortress/stake'))!
  let stood = 0
  for (let a = 0; a < 6.28; a += Math.PI / 4) {
    const x = post.x + Math.cos(a) * 2.7,
      y = post.y + Math.sin(a) * 2.7,
      z = g.space.stand(0, x, y, post.z + 1)
    if (!g.space.free(0, x, y, z, 0.28)) continue
    stood++
    move(g, x, y)
    expect(
      offers(g).some((o) => o.act === 'drive'),
      a.toFixed(2),
    ).toBe(true)
  }
  expect(stood).toBeGreaterThanOrEqual(5)
})
test('楔の手前で打って眼に手を止められたら、光の届かない側を知らせる', () => {
  const g = castle(1204, 182),
    f = eyeOf(g),
    p = g.site.posts.find((o) => o.id.endsWith('fortress/stake'))!
  // 眼の前を通って近づくと、楔の手前に立つ。
  move(g, p.x - 1.6, p.y + 1)
  g.state.hero.facing = Math.atan2(-1, 1.6)
  const { said } = run(
    g,
    20 * rate,
    () => {
      heal(g)
      return g.state.hero.task ? {} : { commands: [{ do: 'use', act: 'drive', target: p.id }] }
    },
    () => false,
  )
  expect(f.dead).toBeUndefined()
  expect(said.join()).toContain('楔の奥へ回れば、光は届かない')
  // 奥へ回れば、にらまれずに打ち切れる。
  Object.assign(g.state.hero, { ...nook(g), vx: 0, vy: 0 })
  delete g.state.hero.task
  drive(g)
  expect(g.flag('stake/fortress')).toBe(1)
})
test('割れ目と、そこへ案内する物は、初めの向きの画面で城壁や岩に隠れない', () => {
  const g = village(),
    { site } = g,
    find = (end: string) => site.posts.find((p) => p.id.endsWith(end))!,
    cleft = site.passages.find((p) => p.id.endsWith('fortress/cliff'))!.a
  // 画面の奥から手前へ、見上げる線をたどる。
  const hidden = (p: { x: number; y: number }) => {
    const z = site.ground(p.x, p.y, 0) + 1
    for (let d = 0.8; d < 30; d += 0.3) {
      const x = p.x + Math.sin(turns) * d,
        y = p.y + Math.cos(turns) * d,
        up = z + (d * sinB) / cosB
      if (site.ground(x, y, 0) > up) return true
      if (site.boxesAt(0, x, y).some((b) => b.z0 < up && b.z1 > up && inBox(b, x, y))) return true
    }
    return false
  }
  // 城壁のすぐ裏は隠れる。
  expect(hidden({ x: 1183.6, y: 141 })).toBe(true)
  for (const p of [cleft, find('fortress/shore'), find('fortress/cairn')])
    expect(hidden(p), `${p.x}, ${p.y}`).toBe(false)
})

// 割れ目の中から、管の道の入口まで歩く。
const pass = (how: { crouch?: boolean; run?: boolean }) => {
  const g = village(),
    h = g.state.hero,
    deep = g.site.survey.caves.findIndex((c) => c.plan.id === 'fortress-below') + 1,
    to = { layer: deep, x: 1192.4, y: 156.4, z: g.site.ground(1192.4, 156.4, deep) }
  carry(g)
  move(g, 1186.8, 127, deep)
  run(g, 30)
  const way = new Router(g.space).find(h, to, {
    r: 0.28,
    tall: 1.7,
    climb: true,
    vault: false,
    most: 60000,
    within: 0.6,
  })!
  let at = 0,
    chased = false
  const left = () => Math.hypot(to.x - h.x, to.y - h.y)
  run(
    g,
    30 * 60,
    () => {
      chased ||= g.state.foes.some((f) => f.kind === 'basilisk' && f.mind === 'chase')
      const p = way[at]!
      if (Math.hypot(p.x - h.x, p.y - h.y) < 0.5 && at < way.length - 1) at++
      const aim = Math.atan2(p.y - h.y, p.x - h.x)
      return { mx: Math.cos(aim), my: Math.sin(aim), aim, ...how }
    },
    () => left() < 0.8,
  )
  return { left: left(), chased }
}
test('割れ目から管の道までは、しゃがめばバジリスクに気づかれずに抜けられ、走れば追われる', () => {
  const low = pass({ crouch: true })
  expect(low.left).toBeLessThan(1)
  expect(low.chased).toBe(false)
  expect(pass({ run: true }).chased).toBe(true)
})

test('追われている間は、楔より裂け目へ戻る操作を先に出す', () => {
  const g = castle(1169, 172),
    spot = nook(g),
    first = () => offers(g)[0]?.act
  move(g, spot.x, spot.y)
  const post = g.site.posts.find((p) => p.id.endsWith('fortress/stake'))!
  // 楔と裂け目を左右に見る向き。
  g.state.hero.facing = Math.atan2(post.y - spot.y, post.x - spot.x) + Math.PI / 2
  expect(first()).toBe('drive')
  put(g, 'ghoul', -5, 0, hunting(g))
  expect(first()).toBe('pass')
})

test('石の番兵の間の敵は、割れ目と神経の道へ逃げた者を追って入れる', () => {
  const g = village(),
    router = new Router(g.space),
    seats = g.site.seats.filter((s) => s.kind === 'basilisk' && s.layer === layer(g))
  expect(seats).toHaveLength(2)
  for (const s of seats)
    for (const [x, y] of [
      [1189.4, 144],
      [1187, 138],
      [1186.6, 126],
      [1203, 153.6],
    ] as const) {
      const to = { layer: s.layer, x, y, z: g.site.ground(x, y, s.layer) }
      const want = { r: foeOf('basilisk').r, tall: 1.6, climb: false, vault: false }
      expect(router.find(s, to, { ...want, most: 60000, within: 1 }), `${x},${y}`).toBeTruthy()
    }
})

test('裂け目へ逃げ込む動作は、途中で傷を受けても続く', () => {
  const g = castle(1169, 172),
    spot = nook(g)
  move(g, spot.x, spot.y)
  const o = offers(g).find((v) => v.act === 'pass')!
  order(g, { do: 'use', act: o.act, target: o.target, ...(o.data ? { data: o.data } : {}) })
  run(g, 3)
  harmHero(g, { harm: 12, how: 'slash', by: 'ghoul' })
  run(g, 40, {}, () => g.state.hero.layer > 0)
  expect(g.state.hero.layer).toBe(layer(g))
})

test('背後から傷を受けると、誰にどちらから受けたかを一度だけ知らせる', () => {
  const g = castle(1169, 172),
    f = put(g, 'ghoul', -1.2, 0)
  g.state.hero.facing = 0
  harmHero(g, { harm: 24, how: 'slash', by: f.id })
  harmHero(g, { harm: 24, how: 'slash', by: f.id })
  const told = g.news.flatMap((n) => (n.kind === 'say' && n.text.includes('食屍鬼') ? n.text : []))
  expect(told).toEqual(['西から、食屍鬼に斬られた'])
})
test('主人公を倒したバジリスクは、次の主人公が来る時には巣で眠っている', () => {
  const g = castle(1169, 172, ['cave/basilisk'])
  move(g, 1184, 150, layer(g))
  const f = put(g, 'basilisk', 3, 0, hunting(g))
  Object.assign(f.home, { x: 1187, y: 158 })
  harmHero(g, { harm: 999, how: 'bite', by: f.id })
  run(g, 5)
  expect(g.state.hero.dead).toBeDefined()
  succeed(g, 'hunter', { layer: 0, x: 134, y: 318, z: g.space.ground(0, 134, 318), turn: 0 })
  expect(f.form['doze']).toBe(1)
  expect(Math.hypot(f.x - 1187, f.y - 158)).toBeLessThan(0.1)
})
