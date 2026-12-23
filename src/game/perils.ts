import { lodging, inner } from '../world/shelter'
import { depthOf, lotPoint } from '../world/frontage'
import { blocked, nearby, barrier } from '../world/space'
import { changed, inside } from '../world/district'
import { worldRoll } from '../world/random'
import { water } from '../world/terrain'
import { dusk, day, nightOf } from './hours'
import { hallowed } from './going'
import { entries, warded } from './lures'
import { dwellings, husbandId, isResident, knows, motherId, type Folk, type Resident } from './folk'
import { distance, pos, sound, type Actor, type Game, type House, type Pos } from './model'
import { human } from './strikes'

// 一人の弔い人の灯が、一晩に守れる家の数。
export const wards = 2
const counting = 3 * 3600
const judging = 8 * 3600
// 灯のないまま、おおよそ何晩持ちこたえるか。
const patience: Record<Folk, number> = {
  リーゼ: 3,
  ティル: 5,
  ヨースト: 3,
  ベルタ: 4,
  マティス: 3,
}
function chance(g: Game, placeId: string, purpose: string, index = 0) {
  return worldRoll(g.seed, { version: 8, regionId: 'valley', placeId, purpose, index })
}
const residents = (g: Game) => g.actors.filter(isResident).filter((a) => a.hp > 0)
const limit = (g: Game, a: Resident) =>
  patience[a.name] + Math.floor(chance(g, a.id, 'patience') * 3)
// 知り合ってからの晩を数える。会わないままでも、いつまでも無事ではない。
const exposed = (a: Actor, night: number) => !!a.told || night >= 9

export function houseOf(g: Game, a: Resident) {
  const id = dwellings[a.name]
  return inside(g, a.home) ?? g.houses.find((h) => h.id === id)
}
// 今夜、灯がなければ戸を破られる住民。
export function tonight(g: Game) {
  const night = Math.max(0, nightOf(g.time) + 1)
  return residents(g).filter(
    (a) => a.doom !== undefined || (exposed(a, night) && (a.strain ?? 0) + 1 >= limit(g, a)),
  )
}
// すでに弔いの灯で守っている、ほかの住民の家。
export function guarded(g: Game, except: string) {
  const list = new Set<string>()
  for (const a of residents(g)) {
    const h = houseOf(g, a)
    if (h && h.id !== except && warded(g, h)) list.add(h.id)
  }
  return list
}
export const inhabited = (g: Game, house: string) =>
  residents(g).some((a) => houseOf(g, a)?.id === house)

const unseen = (g: Game, p: Pos) => distance(g.player, p) > 20 || !!barrier(g, g.player, p, 'sight')
function besiege(g: Game, a: Actor, h: House, night: number) {
  for (let i = 0, n = 0; i < 24 && n < 3; i++) {
    const dir = chance(g, h.id, 'siege-way', night * 24 + i) * Math.PI * 2
    const far = 13 + (i % 6) * 1.5
    const at = { x: h.x + Math.cos(dir) * far, y: h.y + Math.sin(dir) * far, floor: 0 }
    if (
      blocked(g, at, 0.45) ||
      hallowed(at) ||
      inside(g, at) ||
      water(at.x, at.y, g.template) ||
      !unseen(g, at) ||
      distance(g.player, at) < 9
    )
      continue
    g.actors.push({
      id: `in-siege-${night}-${h.id}-${n++}`,
      name: '歩く死者',
      hp: 60,
      ...at,
      home: pos(at),
      angle: Math.atan2(h.y - at.y, h.x - at.x),
      items: [],
      search: 4500,
      target: pos(a.home),
    })
  }
}
function smash(g: Game, a: Resident, h: House) {
  const gates = entries(g, h).filter((b) => b.kind === 'door' && b.hp > 0)
  const front = gates.toSorted((b, c) => Number(!!b.barred) - Number(!!c.barred))[0]
  const room = nearby(g, h, 6).find((b) => b.id === a.id + '-door')
  for (const b of [front, room]) {
    if (!b?.hp) continue
    b.hp = 0
    b.open = true
    changed(g, b)
  }
}
function fall(g: Game, a: Resident) {
  const h = houseOf(g, a)
  if (h) smash(g, a, h)
  if (a.name === 'ベルタ') {
    const kin = g.actors.find((b) => b.id === husbandId)
    if (kin) delete kin.bound
  }
  if (unseen(g, a) && !blocked(g, a.home)) Object.assign(a, pos(a.home))
  sound(g, a, '悲鳴', 70)
  a.hp = 0
  a.moving = false
  a.diedAt = g.time
}
// 夜更けに灯の有無を数え、夜明け前に結果が出る。主人公が近くにいれば、死者は本当に来る。
export function advancePerils(g: Game) {
  if (g.tick % 30 !== 0) return
  const night = nightOf(g.time)
  if (night < 0) return
  const since = g.time - night * day - dusk
  if (since < counting) return
  for (const a of residents(g)) {
    const h = houseOf(g, a)
    if (a.counted !== night) {
      a.counted = night
      if (h && warded(g, h)) {
        delete a.strain
        delete a.doom
        continue
      }
      if (!exposed(a, night)) continue
      a.strain = (a.strain ?? 0) + 1
      if (a.strain < limit(g, a)) {
        // 持ちこたえた晩も、戸には跡が残る。
        const front = h && entries(g, h).find((b) => b.kind === 'door' && !b.barred && b.hp > 12)
        if (front && unseen(g, front)) front.hp = Math.max(12, front.hp - 9)
        continue
      }
      a.doom = night
      if (h && since < judging && distance(g.player, h) < 60) besiege(g, a, h, night)
    }
    if (a.doom === undefined || (a.doom === night && since < judging)) continue
    delete a.doom
    // そばで朝まで守り切れば、灯がなくても越せる。
    const watch = distance(g.player, a) < 24
    const near = g.actors.some((b) => b.hp > 0 && !b.bound && human(b) && distance(a, b) < 9)
    if ((h && warded(g, h)) || (watch && !near)) delete a.strain
    else fall(g, a)
  }
}

const offsets = [
  [0, 0],
  [0, 0.8],
  [0.9, 0],
  [-0.9, 0],
  [0, -0.8],
  [1.3, 0.9],
  [-1.3, 0.9],
  [1.3, -0.9],
  [-1.3, -0.9],
] as const
function space(g: Game, a: Actor, x: number, y: number): Pos | undefined {
  return offsets
    .map(([u, v]) => ({ x: x + u, y: y + v, floor: 0 }))
    .find(
      (p) =>
        !blocked(g, p, 0.35) &&
        !water(p.x, p.y, g.template) &&
        !g.actors.some((b) => b !== a && b.hp > 0 && distance(b.home, p) < 0.8),
    )
}
const front = (h: House, across = 0) => lotPoint(h, across, depthOf(h) / 2 + 2)
// 日数と、主人公が確かめたことに応じて、夜を過ごす場所と昼の居場所を変える。
function abode(g: Game, a: Resident): { home?: Pos | undefined; work?: Pos | undefined } {
  const nights = nightOf(g.time) + 1
  const house = (id: string) => g.houses.find((h) => h.id === id)
  const own = lodging.find(([id]) => id === a.id)
  switch (a.name) {
    case 'リーゼ': {
      const ward = house('D-h4')
      if (!ward || (nights < 4 && !knows(g, 'asked-cloth'))) return {}
      const at = front(ward, 1.6)
      return { home: space(g, a, ward.x, ward.y), work: space(g, a, at.x, at.y) }
    }
    case 'ティル': {
      const mother = g.actors.find((b) => b.id === motherId)
      const nurse = residents(g).find((b) => b.name === 'リーゼ')
      const room = nurse && houseOf(g, nurse)
      if (!room || (!mother?.risen && !mother?.laid && nights < 3)) return {}
      return { home: space(g, a, room.x, room.y + 1) }
    }
    case 'ヨースト': {
      // 炉のことを知ってからは、窯に火を入れない。
      const hut = house('A-h1')
      return hut && knows(g, 'furnace') ? { work: space(g, a, hut.x, hut.y) } : {}
    }
    case 'ベルタ': {
      const kin = g.actors.find((b) => b.id === husbandId)
      const shop = house('E-h0')
      if (!shop) return {}
      const at = front(shop, -2.4)
      if (kin?.laid) return { work: space(g, a, at.x, at.y) }
      return nights >= 5 && kin?.bound ? { work: pos(a.home) } : {}
    }
    case 'マティス': {
      const hut = house('F-h0')
      const pier = nearby(g, { x: 2540, y: 1613, floor: 0 }, 4).find((b) => b.name === '桟橋')
      const bed = own && inner(g, own[0], own[1])?.home
      if (!hut || !pier || !bed) return {}
      // 上がってきた遺体がある間は、夜も岸で数えている。灯があれば小屋へ戻る。
      const afloat =
        nights >= 3 && g.actors.some((b) => b.name === '溺死者' && b.hp > 0) && !warded(g, hut)
      return { home: afloat ? space(g, a, pier.x + 1.6, pier.y - 2.4) : bed }
    }
  }
  return {}
}
export function relocate(g: Game) {
  if (g.tick % 300 !== 0) return
  for (const a of residents(g)) {
    if (a.doom !== undefined) continue
    const next = abode(g, a)
    for (const key of ['home', 'work'] as const) {
      const to = next[key],
        now = a[key]
      if (!to || (now && distance(now, to) < 1.8)) continue
      // 目の前では居場所を変えない。
      if (unseen(g, to) && unseen(g, a)) a[key] = to
    }
  }
}

// 前の晩までにいなくなった、見知った人。主人公の休む家の外に立つ。
export function haunting(g: Game) {
  const night = nightOf(g.time) + 1
  if (chance(g, 'familiar', 'visit', night) > 0.6) return
  const p = g.player
  const at = p.floor === 0 ? p : g.spawn
  const known = g.actors.filter(
    (a) =>
      a.hp > 0 &&
      a.risen &&
      !!a.was &&
      a.floor === 0 &&
      !a.search &&
      distance(a, at) < 500 &&
      distance(a, p) > 24,
  )
  const a = known[Math.floor(chance(g, 'familiar', 'who', night) * known.length)]
  if (!a) return
  for (let i = 0; i < 16; i++) {
    const dir = (chance(g, 'familiar', 'way', night) + i / 16) * Math.PI * 2
    const to = { x: at.x + Math.cos(dir) * 17, y: at.y + Math.sin(dir) * 17, floor: 0 }
    if (blocked(g, to, 0.4) || inside(g, to) || hallowed(to) || water(to.x, to.y, g.template))
      continue
    if (p.floor === 0 && !barrier(g, p, to, 'sight')) continue
    Object.assign(a, to, { home: to, angle: Math.atan2(at.y - to.y, at.x - to.x), habit: 'watch' })
    return
  }
}
