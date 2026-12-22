import { expect, test } from 'vitest'
import { contacts } from '../src/game/contacts'
import { savedVillage } from './saveFixture'
import { equip, kit, stack, swap, use } from '../src/game/items'
import { addProp, invalidate } from '../src/world/space'
import { covered } from '../src/world/rain'
import { preview, type Part } from '../src/game/build'
import { uid, pos, distance, type Prop } from '../src/game/model'
import { actions, advanceLife } from '../src/game/life'
import { step } from '../src/game/simulation'
import { reach, choices } from '../src/ui/interact'
import { parse } from '../src/save/check'

const idle = {
  x: 0,
  y: 0,
  run: false,
  push: false,
  guard: false,
  attack: false,
  aim: { x: 512, y: 1510, floor: 0 },
}

function shelter(outside = false) {
  const g = savedVillage()
  g.props = []
  g.actors = []
  const p = g.player
  p.items = kit('工兵')
  p.job = '工兵'
  swap(g)
  Object.assign(p, { x: 510.5, y: 1509.5, wet: 50 })
  function put(part: Part, x: number, turn = 0) {
    const { b, error } = preview(g, part, { ...pos(p), x }, turn)
    expect(error, part).toBe('')
    b.id = uid(g)
    addProp(g, b)
    return b
  }
  const roof = outside ? p.x : 509.5
  if (outside) put('floor', 509.5)
  put('floor', roof)
  put('post', roof, 1)
  put('roof', roof)
  const bed = put('bed', 509.5)
  expect(reach(g)).toContain(bed)
  expect(covered(g, p)).toBe(outside)
  expect(covered(g, bed)).toBe(!outside)
  return {
    g,
    p,
    bed,
    sleep: () =>
      actions(g, bed)
        .find((c) => c.name === '1時間休む')!
        .start(),
  }
}

test.each([false, true])(
  '09・23 屋根の境から一時間休む。雨と夜の冷えを寝具の位置で判定（屋外の寝具 %s）',
  (outside) => {
    const { g, p, sleep } = shelter(outside)
    g.weather = '雨'
    g.time = 19 * 3600
    const at = pos(p)
    sleep()
    expect(p.rest, g.notice).toBe(4500)
    for (let i = 0; i < 4500; i++) step(g, idle)
    expect(pos(p)).toEqual(at)
    expect(p.rest).toBe(0)
    expect(p.wet).toBeCloseTo(outside ? 90 : 30)
    expect(p.cold > 0).toBe(outside)
    step(g, idle)
    expect(p.wet).toBeCloseTo(outside ? 90 - 20 / 4500 : 30 + 40 / 4500, 6)
  },
)

test.each([false, true])(
  '09・23 休息途中の保存から再開。寝床と手元の松明が同じ屋根に入る（旧記録 %s）',
  (legacy) => {
    const { g, p, sleep } = shelter()
    p.items = [{ ...stack(uid(g), 'torch'), slot: 'off', litUntil: g.time + 100 }]
    sleep()
    if (legacy) delete p.restBed
    const resumed = parse(JSON.stringify(g))
    resumed.weather = '雨'
    step(resumed, idle)
    expect(resumed.player.items[0]!.litUntil).toBe(g.time + 100)
    expect(resumed.player.wet).toBeCloseTo(50 - 20 / 4500, 6)
    expect(resumed.player.rest).toBe(4499)
  },
)

test.each([false, true])(
  '09・11B 炉の縁から2 m。寝具側に届く暖だけで乾き、消火で起きる（寝具側 %s）',
  (near) => {
    const { g, p, bed, sleep } = shelter()
    const h: Prop = {
      ...pos(p),
      x: near ? bed.x - 2.5 : p.x + 2.5,
      kind: 'hearth',
      name: '炉',
      id: uid(g),
      items: [],
      hp: 30,
      w: 1,
      h: 1,
      fuel: g.time + 1.6,
    }
    addProp(g, h)
    sleep()
    expect(p.restFire).toBe(near)
    step(g, idle)
    expect(p.wet).toBeCloseTo(50 - (near ? 60 : 20) / 4500, 6)
    step(g, idle)
    expect(p.rest).toBe(near ? 0 : 4498)
    if (near) expect(g.notice).toBe('火が消えた')
  },
)

test.each([false, true])(
  '09 寝具と起きる場所の両方を警戒。12 mちょうどでも敵に気づく（寝具側 %s）',
  (near) => {
    const { g, p, bed, sleep } = shelter()
    const actor = {
      ...pos(p),
      x: near ? bed.x - 12 : p.x + 12,
      id: 'foe',
      name: '歩く死者',
      hp: 44,
      angle: 0,
      home: pos(bed),
      items: [],
    }
    expect(distance(near ? p : bed, actor)).toBe(13)
    g.actors = [actor]
    sleep()
    expect(g.notice).toBe('近くに敵がいる')
    actor.floor = -1
    sleep()
    expect(p.rest).toBe(4500)
    actor.floor = 0
    const x = actor.x
    actor.x += near ? -0.001 : 0.001
    advanceLife(g, false, false)
    expect(p.rest).toBe(4499)
    actor.x = x
    advanceLife(g, false, false)
    expect(p.rest).toBe(0)
    expect(g.notice).toBe('近くに足音がする')
  },
)

test('09　住人が寝台に立つ間は寝つけない。休息中に寝具を失ってもその場で起きる', () => {
  const { g, p, bed, sleep } = shelter()
  const actor = {
    ...pos(bed),
    id: 'helper',
    name: '車大工',
    hp: 60,
    items: [],
    angle: 0,
    home: pos(bed),
  }
  g.actors = [actor]
  sleep()
  expect(p.rest).toBe(0)
  expect(g.notice).toContain('寝具')
  actor.x += 2
  sleep()
  expect(p.rest).toBe(4500)
  bed.hp = 0
  step(g, idle)
  expect(p.rest).toBe(0)
  expect(p.restBed).toBeUndefined()
})

test('10B　荷車を放してから休む。旧記録で両方続いていた場合も荷車は勝手に放さない', () => {
  const { g, p, bed, sleep } = shelter()
  p.items = kit('工兵', true)
  const cart: Prop = {
    ...pos(p),
    x: p.x + 1.25,
    kind: 'cart',
    name: '荷車',
    id: uid(g),
    hp: 60,
    stage: 1,
    items: [],
    w: 1.4,
    h: 1.4,
  }
  addProp(g, cart)
  const cartAction = (name: string) =>
    choices(g, cart, () => {})
      .find((c) => c.name === name)!
      .start()
  cartAction('荷車を握る')
  expect(p.ride).toBe(cart.id)
  const menu = actions(g, bed)
  expect(menu[0]).toMatchObject({ name: '休む', disabled: true, detail: '先に荷車を放す' })
  expect(menu.some((c) => c.name.includes('時間休む'))).toBe(false)
  const old = parse(JSON.stringify({ ...g, player: { ...p, rest: 100, restBed: bed.id } }))
  step(old, idle)
  expect(old.player.rest).toBe(0)
  expect(old.player.ride).toBe(cart.id)
  cartAction('荷車を放す')
  sleep()
  expect(p.rest).toBe(4500)
})

test('10B　舟の上では桟橋へ案内。乗船前に開いた一覧を使っても眠らない', () => {
  const { g, p, bed } = shelter()
  const rest = actions(g, bed)[0]!
  const boat: Prop = {
    ...pos(p),
    kind: 'boat',
    name: '川舟',
    id: uid(g),
    hp: 60,
    stage: 1,
    items: [],
    w: 1.4,
    h: 1.4,
  }
  addProp(g, boat)
  p.ride = boat.id
  expect(actions(g, bed)[0]).toMatchObject({ disabled: true, detail: '先に桟橋に降りる' })
  rest.start()
  expect(p.rest).toBe(0)
  expect(p.ride).toBe(boat.id)
})

test('09・20C　屋根から外へ出した寝床では、消えた松明の煙も寝台の足元から上がる', () => {
  const { g, p, bed, sleep } = shelter(true)
  p.items = [{ ...stack(uid(g), 'torch'), slot: 'off', litUntil: g.time + 100 }]
  sleep()
  g.weather = '雨'
  step(g, idle)
  expect(p.items[0]!.litUntil).toBe(0)
  expect(p.rest).toBe(0)
  expect(g.notice).toContain('松明')
  expect(contacts(g)[0]).toMatchObject({
    material: 'smoke',
    x: bed.x + 0.44,
    y: bed.y + 0.45,
    z: 1.26,
  })
})

test.each([false, true])(
  '09・24補　松明を点けるときと消すとき、寝床の足元が雨の下なら火がつかない（屋外の寝具 %s）',
  (outside) => {
    const { g, p, bed, sleep } = shelter(outside)
    const id = uid(g)
    p.items = [{ ...stack(id, 'torch'), slot: 'off' }]
    g.weather = '雨'
    sleep()
    use(g, id)
    if (outside) {
      expect(g.notice).toBe('雨の下では火がつかない')
      expect(p.items[0]!.litUntil).toBeUndefined()
    } else {
      expect(p.items[0]!.litUntil).toBe(g.time + 3600)
      use(g, id)
      expect(contacts(g)[0]).toMatchObject({
        material: 'smoke',
        x: bed.x + 0.44,
        y: bed.y + 0.45,
        z: 1.26,
      })
    }
  },
)

test.each(['時間切れ', '自分で消す', '外す'])(
  '09・23・24補　本人の松明が消えたら、保存を挟んでも一度だけ目が覚める（%s）',
  (how) => {
    const { g, p, sleep } = shelter()
    const id = uid(g)
    p.items = [
      ...kit('工兵', true),
      { ...stack(id, 'torch'), slot: 'off', litUntil: g.time + (how === '時間切れ' ? 1.6 : 300) },
    ]
    sleep()
    step(g, idle)
    expect(p.rest).toBe(4499)
    if (how === '自分で消す') use(g, id)
    if (how === '外す') {
      equip(g, id)
      expect(p.items.find((s) => s.id === id)?.slot, g.notice).toBeUndefined()
    }
    const saved = JSON.stringify(g)
    if (how !== '時間切れ') {
      expect(p.torchOut).toBe(true)
      expect(() => parse(saved.replace('"torchOut":true', '"torchOut":"true"'))).toThrow('体調')
    }
    const resumed = parse(saved)
    step(g, idle)
    step(resumed, idle)
    expect(resumed).toEqual(g)
    expect(p.rest).toBe(0)
    expect(g.notice).toContain('松明')
    expect(p.restBed).toBeUndefined()
    expect(p.torchOut).toBeUndefined()
    sleep()
    step(g, idle)
    expect(p.rest).toBe(4499)
  },
)

test('09・20B　移設した横長の寝台では、中心に屋根があっても足元の火が雨に当たる', () => {
  const { g, p, bed, sleep } = shelter()
  Object.assign(bed, { w: 1.8, h: 1.1 })
  invalidate(g)
  p.items = [{ ...stack(uid(g), 'torch'), slot: 'off', litUntil: g.time + 100 }]
  g.weather = '雨'
  sleep()
  expect(p.rest).toBe(4500)
  step(g, idle)
  expect(p.wet).toBeCloseTo(50 - 20 / 4500, 6)
  expect(p.rest).toBe(0)
  expect(contacts(g)[0]).toMatchObject({
    material: 'smoke',
    x: bed.x + 1.8 * 0.45,
    y: bed.y - 1.1 * 0.44,
    z: 1.26,
  })
})

test('09　別の場所の炉が消えても、暖が届く火が残れば寝具で休息を続ける', () => {
  const { g, p, bed, sleep } = shelter()
  const hearth: Prop = {
    ...pos(bed),
    id: uid(g),
    kind: 'hearth',
    name: '炉',
    w: 1,
    h: 1,
    hp: 30,
    items: [],
    x: bed.x - 2,
    fuel: g.time + 20,
  }
  const other = { ...hearth, id: uid(g), x: bed.x - 8, fuel: g.time + 0.8 }
  addProp(g, hearth)
  addProp(g, other)
  sleep()
  step(g, idle)
  expect(other.fuel).toBe(0)
  expect(p.rest).toBe(4499)
  expect(p.wet).toBeCloseTo(50 - 60 / 4500, 6)
})
