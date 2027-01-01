import { mark, soak } from './body.ts'
import { people, remains, residents } from './data/people.ts'
import { summit } from './climb.ts'
import { isTexts, oneOf } from '../core/keys.ts'
import { dist, least, toward, wrap } from '../core/math.ts'
import { dry } from '../world/land.ts'
import { recordProgress, wayTo } from './cause.ts'
import type { CueName } from '../sound/cue.ts'
import { textOf, type Door, type Passage, type Pos, type Post } from '../world/site.ts'
import { count, drop, give, has, stackOf, take, toolOf, twoHands, wornBy } from './bag.ts'
import { drain, drainable } from './bosses/wolfram.ts'
import { cropYield } from './data/tables.ts'
import { foeOf } from './data/foes.ts'
import { notes } from './data/notes.ts'
import { itemOf } from './data/items.ts'
import { convict } from './convict.ts'
import {
  board,
  boardsMost,
  doorState,
  doorsNear,
  mend,
  middle,
  outward,
  setDoor,
  touchDoor,
  unboard,
  isIron,
  below,
} from './doors.ts'
import { stairs, tread } from './stairs.ts'
import { lifts } from './foes/doorstep.ts'
import { behind } from './foes/sense.ts'
import { arise, spawn } from './foes/spawn.ts'
import type { Game } from './game.ts'
import { burns } from './lamps.ts'
import { crops, isNight, rate, speakerIds, type ClassId, type Foe, type Hero } from './state.ts'
import { shoulder } from './sack.ts'
import { storeOf } from './stores.ts'
import { stakeOffers, stakeUse } from './story.ts'
import { worksOffers, worksUse } from './works.ts'

// 手の届く所でできる行動の一覧と、その実行。できない時は理由を付ける。
export type Offer = {
  act: string
  target: string
  // 「戸を開ける」のような、画面に出す短い言葉。
  text: string
  p: Pos
  why?: string
  // 危険が去ればできる。できる行動とは分けて、理由を出す。
  unsafe?: boolean
  // かかる tick。0なら、その場で終わる。
  time?: number
  data?: string
  // 並べる時の優先度。大きいほど先。
  rank?: number
  // 近さと向きも合わせた、選ばれやすさ。
  score?: number
  // 進めるのに欠かせない行動。できる間は、ほかの行動より先に選ばれる。
  main?: boolean
}
// 仕掛けの共通の形。地域の設計が post の data に書く。
export type Deed = {
  verb: string
  time?: number
  need?: readonly (readonly [string, number])[]
  tool?: readonly string[]
  cls?: ClassId
  // この状態の時だけ使える。足りない時の理由は deny。
  if?: string
  deny?: string
  sets?: Readonly<Record<string, number>>
  // 水位を変える。
  level?: Readonly<Record<string, number>>
  gives?: readonly string[]
  sound?: CueName
  loud?: number
  say?: string
  again?: boolean
  // 済ませた事を元へ戻す行動。続けて押した時に選ばれないよう、後に回す。
  undo?: boolean
  main?: boolean
  // 済んだ後に調べると出る言葉。
  done?: string
  // 神の血に触れて、体の変化が進む分。
  vein?: number
}
const isDeed = (v: Post['data']): v is Deed => typeof v?.['verb'] === 'string'
const deedOf = (p: Post) => (isDeed(p.data) ? p.data : undefined)
const reachMost = 1.55
const hand = (id: string) => itemOf(id).name
const steep = ({ space, state: { hero: h } }: Game) =>
  Math.abs(space.deck(h.layer, h.x, h.y, h.z)?.rise ?? 0) > 1
const rim = (g: Game, p: Post, r: number): Post => {
  const a = toward(p, g.state.hero),
    x = p.x + Math.cos(a) * r,
    y = p.y + Math.sin(a) * r
  return { ...p, x, y, z: g.space.ground(p.layer, x, y) }
}
function within(h: Hero, p: Pos, r: number, up: number) {
  return p.layer === h.layer && Math.abs(p.z - h.z) < up && dist(p, h) < r
}
function nearPost(g: Game, post: Post, slope: boolean) {
  const h = g.state.hero,
    { arc } = post
  if (arc && Math.abs(wrap(toward(post, h) - arc[0])) > arc[1]) return undefined
  const p = post.girth && post.layer === h.layer ? rim(g, post, post.girth) : post
  if (!within(h, p, p.reach ?? 1.9, slope ? 0.9 : 1.8)) return undefined
  if (p.when && !g.space.on(p.when)) return undefined
  return g.space.touch(h, p) ? p : undefined
}
export function offers(g: Game): Offer[] {
  const { state } = g,
    h = state.hero,
    out: Offer[] = []
  if (h.dead !== undefined || h.held || h.asleep || h.climbing || h.vz < -3) return out
  if (h.boat || h.cart) {
    worksOffers(g, out)
    return out.map((o) => ({ ...o, score: o.rank ?? 0 }))
  }
  // 隠れている間は、出ることだけを選べる。
  const nook = h.hidden && g.site.posts.find((p) => p.id === h.hidden)
  if (nook)
    return [{ act: 'emerge', target: nook.id, text: `${nook.name}から出る`, p: nook, time: 8 }]
  // 階段の途中では、上と下の階の物を一緒に並べない。
  const slope = steep(g)
  const close = (p: Pos, r = reachMost, up = 1.5) => within(h, p, r, slope ? 0.9 : up)
  for (const d of doorsNear(g, h, 1.7)) if (!g.space.beneath(h, d)) doorOffers(g, d, out)
  for (const d of state.drops)
    if (close(d, 1.35) && g.space.touch(h, d))
      out.push({
        act: 'pick',
        target: String(d.id),
        text: `${hand(d.stack.id)}を拾う`,
        p: d,
        rank: 2,
      })
  for (const s of state.sacks)
    if (close(s) && g.space.touch(h, s))
      out.push({ act: 'sack', target: String(s.id), text: '袋を背負う', p: s, time: 14, rank: 4 })
  for (const s of g.site.stores) {
    if (!close(s, s.reach ?? 1.5)) continue
    if (!g.site.shown(s) || (s.item && !g.space.alive({ item: s.item.id, when: s.item.when })))
      continue
    if (!g.space.touch(h, s)) continue
    const seen = state.stores[s.id]
    if (seen && !seen.length)
      out.push({ act: 'store', target: s.id, text: `${s.name}（空）を開ける`, p: s, rank: -1 })
    else if (s.lock && !state.flags[`open/${s.id}`]) lockOffers(g, s.id, s.lock, s.name, s, out)
    else
      out.push({ act: 'store', target: s.id, text: `${s.name}を調べる`, p: s, time: seen ? 0 : 24 })
  }
  for (const post of g.site.posts) {
    const p = nearPost(g, post, slope)
    if (p) postOffers(g, p, out)
  }
  for (const p of g.site.passages) {
    const r = p.reach ?? 2.3
    if (!(close(p.a, r) || close(p.b, r)) || (p.when && !g.space.on(p.when))) continue
    for (const side of ['a', 'b'] as const) {
      if (side === 'b' && p.oneWay) continue
      if (!close(p[side], r) || !g.space.touch(h, p[side])) continue
      if (p.lock && !state.flags[`open/${p.id}`])
        lockOffers(g, p.id, p.lock, p.name, p[side], out, p.stout)
      else
        out.push({
          act: 'pass',
          target: p.id,
          data: side,
          text: wayOut(g, p[side === 'a' ? 'b' : 'a']) ?? p.name,
          p: p[side],
          time: 10,
          ...(p.cls && p.cls !== h.cls
            ? { why: p.why ?? '使い方が分からない', rank: 0 }
            : { rank: 4 }),
        })
    }
  }
  for (const c of g.site.climbs) {
    // 登り切って降り立つ所は、梯子から最大で 1.15 m 離れる。
    if (c.layer !== h.layer || Math.hypot(c.x - h.x, c.y - h.y) > 1.2) continue
    if (c.when && !g.space.on(c.when)) continue
    // 出入口に添えた梯子は、登っても行き先がない。出入口の方だけを出す。
    const exit = (p: Pos) => p.layer === c.layer && Math.hypot(p.x - c.x, p.y - c.y) < 1.4
    if (g.site.passages.some((p) => exit(p.a) || exit(p.b))) continue
    const up = Math.abs(h.z - c.z0) < 0.7,
      down = Math.abs(h.z - c.z1) < 0.7
    if (up && !g.space.touch(h, { layer: c.layer, x: c.x, y: c.y, z: c.z0 })) continue
    if (down || (up && summit(g.space, c)))
      out.push({
        act: 'climb',
        target: `${g.site.climbs.indexOf(c)}`,
        data: up ? 'up' : 'down',
        text: up ? '梯子を登る' : '梯子を下りる',
        p: { layer: c.layer, x: c.x, y: c.y, z: h.z },
        rank: 2,
      })
  }
  for (const f of g.active)
    if (f.layer === h.layer && dist(f, h) < 1.7 && Math.abs(f.z - h.z) < 1.2 && g.space.touch(h, f))
      bodyOffers(g, f, out)
  // 画面を閉じた途端に斬られないように、追われている間は話を始めない。
  const hunter = g.active
    .filter(
      (f) =>
        f.dead === undefined &&
        f.mind === 'chase' &&
        f.target === 'hero' &&
        f.layer === h.layer &&
        dist(f, h) < 14,
    )
    .toSorted((a, b) => dist(a, h) - dist(b, h))[0]
  const hunted = !!hunter
  for (const id of speakerIds) {
    const f = state.folk[id]
    if (f.alive && f.place !== 'away' && close(f, 2.3) && g.space.touch(h, f))
      out.push({
        act: 'talk',
        target: id,
        text: f.met ? `${people[id].name}と話す` : '話しかける',
        p: f,
        rank: 4,
        ...(hunted ? { why: '敵が迫っていて、話していられない', unsafe: true } : {}),
      })
  }
  graveOffers(g, out)
  glowOffers(g, out)
  const flight = h.led ? undefined : stairs(g)
  if (flight)
    out.push({
      act: 'stairs',
      target: 'stairs',
      text: flight.up ? '上の階へ上がる' : '下の階へ下りる',
      p: flight.p,
      rank: 0.9,
    })
  waterOffers(g, out)
  worksOffers(g, out)
  // 正面にある物、近い物から並べる。道具や材料が足りない行動は後に回す。
  const atDoor = out.some((o) => o.act === 'door' && dist(o.p, h) < 1.3)
  // 途中で止められた直後は、その続きを先に出す。
  const { heave } = h,
    striking = !!heave && g.tick - heave.at < 8 * rate && out.some((o) => o.target === heave.target)
  const ajar = (id: string) => {
    const d = g.doorOf.get(id)
    return !!d && doorState(g, d).open
  }
  const score = (o: Offer) =>
    (o.rank ?? 0) * 0.5 +
    Math.cos(wrap(toward(h, o.p) - h.facing)) * (dist(o.p, h) > 0.3 ? 0.7 : 0.3) -
    dist(o.p, h) * 0.8 -
    (barred(o) ? 1.5 : 0) -
    // 戸口に立っている間は、出入りを眺める行動より先に出す。
    (atDoor && idle.has(o.act) ? 1.2 : 0) +
    // 追われている間は、足元の遺体や箱より、ほかの行動を先に出す。
    (hunted && rummage.has(o.act) ? -2 : 0) +
    // 追われている間は、逃げ道と戸を先に出す。
    (hunted && !striking
      ? o.act === 'pass'
        ? 2.6
        : o.act === 'stairs'
          ? 2
          : g.doorOf.has(o.target)
            ? 1.5
            : 0
      : 0) +
    // 開いている戸が並ぶ時は、追ってくる者との間にある戸を先に閉められるようにする。
    (hunter && o.act === 'door' && ajar(o.target)
      ? Math.cos(wrap(toward(h, o.p) - toward(h, hunter))) * 1.2
      : 0) +
    (striking && o.target === heave.target ? 3 : 0)
  // 追われている間は、眺める行動を出さない。
  const open = hunted ? out.filter((o) => !idle.has(o.act)) : out,
    ranked = open.map((o) => ({ o, s: score(o) }))
  ranked.sort((a, b) => b.s - a.s)
  // 同じ言葉の候補は、いちばん合う一つだけを出す。戸と窓、遺体も、いちばん合う一つだけを扱う。
  const said = new Set<string>(),
    doorway = ranked.find(({ o }) => g.doorOf.has(o.target))?.o.target,
    // 重なった遺体では、調べ終えた物より、まだ調べられる物を選ぶ。
    body = (ranked.find(({ o }) => o.act === 'body') ?? ranked.find(({ o }) => bodily.has(o.act)))
      ?.o.target
  return ranked.flatMap(({ o, s }) => {
    if (said.has(o.text) || (o.target !== doorway && g.doorOf.has(o.target))) return []
    if (o.target !== body && bodily.has(o.act)) return []
    said.add(o.text)
    return [{ ...o, score: s }]
  })
}
// できない行動か。眠れない理由は、寝床に着いた時に知りたいことなので、後へ回さない。
export const barred = (o: Offer) => !!o.why && o.act !== 'rest'
const idle = new Set(['look', 'gaze', 'read'])
const rummage = new Set(['body', 'store'])
const bodily = new Set(['body', 'sinew', 'nail', 'burnBody'])
// 地下から地上へ戻る口には、入った時の名ではなく、出る先を書く。
const wayOut = (g: Game, to: Pos) =>
  to.layer || !g.state.hero.layer
    ? undefined
    : g.site.room(to)
      ? `${g.site.room(to)!.house.name}へ上がる`
      : '外へ出る'
const kindName = { door: '戸', gate: '門', window: '窓', hatch: '落とし戸' } as const
// 錠をこじ開けられる物と、起き上がる足の筋を断てる物。
const levers = ['pickaxe', 'hatchet', 'greataxe'] as const
const blades = ['knife', 'hatchet', 'sword', 'greataxe'] as const
function lockOffers(
  g: Game,
  id: string,
  lock: string,
  name: string,
  p: Pos,
  out: Offer[],
  stout = false,
) {
  const h = g.state.hero
  if (has(h, lock))
    out.push({
      act: 'unlock',
      target: id,
      data: lock,
      text: `${name}の鍵を開ける`,
      p,
      time: 20,
      rank: 1,
    })
  else if (h.cls === 'robber' || (!stout && toolOf(h, [...levers, 'mace']))) {
    const robber = h.cls === 'robber'
    if (robber || toolOf(h, levers))
      out.push({
        act: 'pry',
        target: id,
        text: `${name}をこじ開ける`,
        p,
        time: robber ? 90 : 210,
        rank: 1,
      })
    // 早いが、音が遠くまで響く。静かに開けられる時は、そちらを先に出す。
    if (!robber && has(h, 'mace'))
      out.push({
        act: 'bash',
        target: id,
        text: `${name}の錠を叩き壊す`,
        p,
        time: 60,
        rank: 0.9,
      })
  } else out.push({ act: 'none', target: id, text: `${name}を開ける`, p, why: '鍵が掛かっている' })
}
// 大工仕事に足りない物。
function lacks(h: Hero, planks: number) {
  const need: string[] = []
  if (count(h.bag, 'plank') < planks) need.push('板')
  if (count(h.bag, 'nails') < 3) need.push('釘')
  if (!has(h, 'hammer') && h.right?.id !== 'mace') need.push('金槌')
  return need
}
// 墓を掘り返す。音が響き、起き上がる者もいる。
const graves = new Set(['graveMound', 'gravestoneA', 'gravestoneB'])
const diggers = ['spade', 'pickaxe'] as const
function graveOffers(g: Game, out: Offer[]) {
  const h = g.state.hero
  if (!toolOf(h, diggers)) return
  for (const it of g.site.itemsNear(h.layer, h.x - 2, h.y - 2, h.x + 2, h.y + 2, new Set())) {
    if (
      !graves.has(it.part) ||
      g.flag(`dug/${it.id}`) ||
      Math.hypot(it.x - h.x, it.y - h.y) > 1.7 ||
      Math.abs(it.z - h.z) > 1.4
    )
      continue
    out.push({
      act: 'dig',
      target: String(it.id),
      text: '墓を掘り返す',
      p: { layer: it.layer, x: it.x, y: it.y, z: h.z },
      time: 260,
      rank: -0.8,
    })
  }
}
function dig(g: Game, id: string) {
  const it = g.item(Number(id))
  if (!it || !g.once(`dug/${id}`)) return
  const r = g.random('grave'),
    p = { layer: it.layer, x: it.x, y: it.y, z: it.z },
    tool = toolOf(g.state.hero, diggers)?.id ?? 'spade'
  // つるはしは石に当たり、鋤より遠くまで響く。
  g.sound('dig', p, tool === 'spade' ? 20 : 32, { by: 'hero' })
  // 半分ほどは、供えた物ごと眠っている。
  const roll = r()
  if (roll < 0.34) {
    const f = spawn(g, 'crawler', { ...p, turn: toward(p, g.state.hero) }, { risen: 1 })
    arise(g, f, { hp: 0.7 })
    g.active.push(f)
    g.say(`土の中の手が、${hand(tool)}の刃を掴んだ`)
    return
  }
  const [what, n] =
    roll < 0.5
      ? (['ring', 1] as const)
      : roll < 0.72
        ? (['coin', 3 + r.int(7)] as const)
        : roll < 0.82
          ? (['whiteStone', 1] as const)
          : (['cloth', 1 + r.int(2)] as const)
  drop(g, stackOf(what, n, g.state.time), { ...p, z: g.space.stand(p.layer, p.x, p.y, p.z + 0.4) })
  g.say(roll < 0.82 ? '棺の蓋の下に、供えた物が残っていた' : '布に包まれた骨だけがあった')
}
// 部屋の多い家では、外へ出る戸と、部屋の間の戸を呼び分ける。閉めたつもりの戸を取り違えないようにする。
function leafName(g: Game, d: Door) {
  if ((d.house?.rooms.length ?? 0) < 2) return '戸'
  const m = middle(d),
    a = outward(d),
    inside = (k: number) =>
      !!g.site.room({ ...m, x: m.x + Math.cos(a) * k, y: m.y + Math.sin(a) * k, z: d.z + 0.3 })
  return inside(0.6) && inside(-0.6) ? '中の戸' : '外の戸'
}
// 家の外へ出る戸を閉める時は、自分がどちら側に残るかを示す。
function shutText(g: Game, d: Door, name: string) {
  if (d.kind !== 'door' || !d.house || name === '中の戸') return `${name}を閉める`
  return `${g.site.room(g.state.hero) ? '中' : '外'}から戸を閉める`
}
function doorOffers(g: Game, d: Door, out: Offer[]) {
  const h = g.state.hero,
    s = doorState(g, d),
    p = middle(d),
    // 小屋や納屋の広い戸口は、門とは呼ばない。
    small = d.w <= 2 || !!d.house?.name.endsWith('小屋'),
    name = d.kind === 'door' ? leafName(g, d) : d.kind === 'gate' && small ? '戸' : kindName[d.kind]
  if (s.boards) {
    out.push({
      act: 'unboard',
      target: d.id,
      text: s.boards === 1 ? '最後の板を外す' : '板を一枚外す',
      p,
      time: 60,
      rank: -0.5,
    })
  } else if (s.hp > 0) {
    if (s.locked && d.bar) {
      const side = Math.sign(Math.cos(toward(p, h) - outward(d)))
      if (side === d.bar)
        out.push({ act: 'unbar', target: d.id, text: '閂を外す', p, time: 24, rank: 2 })
      else
        out.push({
          act: 'none',
          target: d.id,
          text: `${name}を開ける`,
          p,
          why: `向こう側から閂が掛かっている${d.hard < 200 && !isIron(d) ? '。叩けば破れそうだ' : ''}`,
        })
    } else if (s.locked && d.lock) {
      if (d.lock === '-')
        out.push({ act: 'none', target: d.id, text: `${name}を開ける`, p, why: '固く塞がれている' })
      else lockOffers(g, d.id, d.lock, name, p, out)
    } else
      out.push({
        act: 'door',
        target: d.id,
        text: s.open ? shutText(g, d, name) : `${name}を開ける`,
        p,
        // 窓は、近くの戸と取り違えて開けないよう、後に回す。
        rank: d.kind === 'window' ? 0.2 : 1,
      })
    if (!s.open) out.push({ act: 'peek', target: d.id, text: `${name}から覗く`, p, rank: -0.4 })
  }
  if (d.kind === 'window' && !s.boards && (s.open || s.hp <= 0))
    out.push(
      g.space.vaults.some((v) => v.id === d.id)
        ? { act: 'vault', target: d.id, text: '窓を乗り越える', p, rank: 0.6 }
        : below(g, d, h)
          ? { act: 'jump', target: d.id, text: '窓から飛び降りる', p, rank: 0.6 }
          : { act: 'none', target: d.id, text: '窓を乗り越える', p, why: '下の地面まで高すぎる' },
    )
  if (!s.boards && s.hp < d.hard * 0.6 && d.kind !== 'gate') {
    const need = lacks(h, 2)
    if (need.length < 3)
      out.push({
        act: 'mend',
        target: d.id,
        text: `${name}を直す`,
        p,
        time: 160,
        rank: -0.5,
        ...(need.length ? { why: `${need.join('と')}が足りない` } : {}),
      })
  }
  if (s.boards < boardsMost && d.kind !== 'gate') {
    const need = lacks(h, 1)
    // 何も持たない時は、選べる行動として並べない。
    if (need.length < 3)
      out.push({
        act: 'board',
        target: d.id,
        text: s.boards ? `${name}に板をもう一枚打つ` : `${name}に板を打つ`,
        p,
        time: 75,
        rank: -0.6,
        ...(need.length ? { why: `${need.join('と')}が足りない` } : {}),
      })
  }
}
// 犬が食べる物。惜しくない物から渡す。
const scraps = ['meatRaw', 'fish', 'bread', 'meatDried', 'meatCooked', 'fishCooked']
function bodyOffers(g: Game, f: Foe, out: Offer[]) {
  const h = g.state.hero,
    d = foeOf(f.kind)
  if (f.dead === undefined) {
    if (drainable(g, f))
      out.push({
        act: 'drain',
        target: f.id,
        text: '背の傷から血を抜く',
        p: f,
        time: 70,
        rank: 5,
      })
    if (lifts(g, f))
      out.push({
        act: 'lift',
        target: f.id,
        text: '腰の鍵を取る',
        p: f,
        time: 60,
        rank: 5,
        ...(behind(f, h) ? {} : { why: '見られる。背中側に回らないと取れない' }),
      })
    if (f.kind === 'dog' && !g.flag(`fed/${f.id}`)) {
      const food = scraps.find((id) => count(h.bag, id))
      out.push({
        act: 'feedDog',
        target: f.id,
        text: '犬に食べ物をやる',
        p: f,
        time: 20,
        rank: 3,
        ...(food ? { data: food } : { why: '肉も魚もパンもない' }),
      })
    }
    return
  }
  if (f.hidden || (d.size === 'small' && !d.loot)) return
  if (d.loot && (!f.searched || f.stock?.length)) {
    const own = convict(f)
    const arm = own?.right ?? own?.back ?? own?.left
    const label = arm
      ? `${itemOf(arm.id).name}を持つ遺体`
      : f.who
        ? `${known(g, f.who)}遺体`
        : d.name
    out.push({
      act: 'body',
      target: f.id,
      text: `${label}を調べる`,
      p: f,
      time: f.searched ? 0 : 45,
    })
  }
  if (!d.rises || f.still || f.burning) return
  if (f.risen && !f.form['sham']) return
  const ways: [string, string, string | undefined, number][] = [
    [
      'nail',
      '胸に釘を打つ',
      !has(h, 'hammer') && h.right?.id !== 'mace'
        ? '金槌がない'
        : count(h.bag, 'nails') < 3
          ? '釘が足りない'
          : undefined,
      80,
    ],
    [
      'burnBody',
      '遺体を焼く',
      fireReady(g) ? undefined : '火のついた松明か、火打ち石と薪が要る',
      40,
    ],
  ]
  if (h.cls === 'headsman')
    ways.unshift(['sinew', '足の筋を断つ', toolOf(h, blades) ? undefined : '刃物がない', 120])
  for (const [act, text, why, time] of ways)
    out.push({ act, target: f.id, text, p: f, time, rank: -0.7, ...(why ? { why } : {}) })
}
// 話したことのある住民なら、名で呼ぶ。
const known = (g: Game, who: string) =>
  oneOf(residents, who) && g.state.folk[who].met ? `${people[who].name}の` : ''
const fireReady = (g: Game) => {
  const h = g.state.hero
  return (
    (h.left?.id === 'torch' && h.left.loaded !== false) ||
    (has(h, 'flint') && (count(h.bag, 'tallow') > 0 || count(h.bag, 'wood') > 0))
  )
}
const canLight = (g: Game) => {
  const h = g.state.hero
  return has(h, 'flint') || (!!h.left && !!itemOf(h.left.id).light && h.left.loaded !== false)
}
function glowOffers(g: Game, out: Offer[]) {
  const h = g.state.hero
  const near = new Set<number>()
  for (const i of g.glowsNear(h, 1.6)) {
    const l = g.site.glows[i]!
    if (l.kind === 'window' || l.kind === 'sky' || l.kind === 'blood' || near.has(l.item)) continue
    if (
      !g.space.alive(l) ||
      Math.hypot(l.x - h.x, l.y - h.y) > 1.5 ||
      l.z - h.z > 2.4 ||
      // 下の階の灯りに、床や階段の途中から触れない。
      l.z - h.z < (steep(g) ? 0 : -0.6) ||
      l.layer !== h.layer ||
      !g.space.touch(h, { layer: l.layer, x: l.x, y: l.y, z: h.z })
    )
      continue
    near.add(l.item)
    const on = burns(g, l.item, l.kind),
      p = { layer: l.layer, x: l.x, y: l.y, z: h.z }
    if (on) out.push({ act: 'douse', target: String(l.item), text: '火を消す', p, rank: -4.4 })
    else
      out.push({
        act: 'kindle',
        target: String(l.item),
        data: l.kind,
        text: l.kind === 'fire' ? '薪をくべて火をつける' : '灯りをつける',
        p,
        time: 30,
        rank: -0.6,
        ...(canLight(g)
          ? l.kind === 'fire' && !count(h.bag, 'wood') && !count(h.bag, 'charcoal')
            ? { why: '薪がない' }
            : {}
          : { why: '火打ち石がない' }),
      })
  }
}
function waterOffers(g: Game, out: Offer[]) {
  const h = g.state.hero
  // 心臓への道と鉱山の中を流れるのは、水ではない。
  if (['heart', 'mine'].includes(g.site.cave(h.layer)?.plan.region ?? '')) return
  // 水の中を歩いている間は、ほかの行動を隠さないよう、立ち止まるまで出さない。
  if (h.speed > 0.4 && g.space.depth(h) > 0.1) return
  // 人のそばでは、話しかけるつもりのキーで水を汲まない。
  if (
    speakerIds.some((id) => {
      const f = g.state.folk[id]
      return f.alive && f.place !== 'away' && f.layer === h.layer && dist(f, h) < 4
    })
  )
    return
  for (const d of [0.2, 0.9, 1.4]) {
    const x = h.x + Math.cos(h.facing) * d,
      y = h.y + Math.sin(h.facing) * d,
      w = g.space.water(h.layer, x, y)
    if (w === dry || w - g.space.ground(h.layer, x, y) < 0.08 || Math.abs(w - h.z) > 1) continue
    const p = { layer: h.layer, x, y, z: w }
    // 海の水は飲めない。
    if (w <= 0.05 && !h.layer) return
    out.push({ act: 'dip', target: '', text: '水を汲む', p, time: 40, rank: -3 })
    if (has(h, 'fishingRod') && w - g.space.ground(h.layer, x, y) > 0.3)
      out.push({ act: 'fish', target: '', text: '釣り糸を垂らす', p, time: 420, rank: -2.9 })
    return
  }
}
const cropOf = (p: Post) => {
  const v = p.data?.['crop']
  return oneOf(crops, v) ? v : ''
}
const plotOf = (g: Game, p: Post) =>
  g.state.plots[p.id] ?? {
    x: p.x,
    y: p.y,
    crop: cropOf(p),
    grown: Number(p.data?.['grown'] ?? 0),
    water: 0.5,
  }
export const tilled = (g: Game, p: Post) => (g.state.plots[p.id] = plotOf(g, p))
function postOffers(g: Game, p: Post, out: Offer[]) {
  const { state } = g,
    h = state.hero,
    add = (act: string, text: string, o: Partial<Offer> = {}) =>
      out.push({ act, target: p.id, text, p, ...o })
  const used = state.flags[`used/${p.id}`]
  switch (p.use) {
    case 'well':
      add('draw', '井戸の水を汲む', { time: 90, rank: 1 })
      // 血の匂いを追われている間は、洗えることを先に出す。
      if (h.soaked > state.time) add('wash', '血を洗い流す', { time: 75, rank: 2 })
      break
    case 'hearth': {
      const lit = litNear(g, p)
      if (lit) {
        add('craft', '火を使って作る', { data: 'hearth', rank: 1.4 })
        if (g.site.room({ ...p, z: p.z + 0.4 }) || p.layer)
          add('record', 'セーブする', {
            rank: 1.2,
            time: 40,
            ...(danger(g) ? { why: '敵が近くにいてセーブできない', unsafe: true } : {}),
          })
        if (count(h.bag, 'wood') || count(h.bag, 'charcoal'))
          add('feed', '薪をくべる', { rank: 0.3 })
      }
      break
    }
    case 'bench':
      add('craft', '作業台で作る', { data: 'bench', rank: 1 })
      break
    case 'forge':
      if (litNear(g, p)) add('craft', '炉と金床で作る', { data: 'forge', rank: 1.2 })
      break
    case 'bed':
      add('rest', '眠る', {
        rank: 1,
        ...(danger(g) ? { why: unrest(g)! } : {}),
      })
      break
    case 'hide':
      if (!h.hidden)
        add('hide', `${p.name}に隠れる`, {
          // 近くで何かが動いている時は、戸や棚より先に選べる。
          rank: danger(g) ? 2.4 : 0.8,
          time: 14,
          ...(chased(g) ? { why: '見られている', unsafe: true } : {}),
        })
      break
    case 'note':
      add('read', `${p.name}を読む`, { rank: 1.5 })
      break
    case 'view':
      add('gaze', p.name, { rank: 1.2 })
      break
    case 'sign':
      // 字の書かれた物は、行き先や目的を伝えるので、周りの物より先に選ぶ。
      add('look', `${p.name}を見る`, { rank: p.text?.startsWith('「') ? 1.2 : 0.5 })
      break
    case 'plot': {
      const v = plotOf(g, p)
      if (!v.crop)
        add('sow', '種をまく', {
          time: has(h, 'spade') ? 36 : 80,
          ...(count(h.bag, 'seeds') ? {} : { why: '種がない' }),
        })
      else if (v.grown >= 1)
        add('reap', `${{ turnip: '蕪', cabbage: 'キャベツ', wheat: '麦' }[v.crop]}を収穫する`, {
          time: 60,
          rank: 1,
        })
      else if (v.water < 0.4)
        add('water', '水をやる', {
          time: 40,
          ...(count(h.bag, 'waterskin') + count(h.bag, 'rawWater') ? {} : { why: '水がない' }),
        })
      break
    }
    case 'gather':
      if (!used || state.time > used)
        add('gather', `${p.name}を${p.data?.['verb'] === '汲む' ? '汲む' : '摘む'}`, {
          time: 36,
          rank: 0.6,
          ...(p.data?.['tide'] && !g.flag('wellsUp') ? { why: '昼は、底まで引いている' } : {}),
        })
      break
    case 'stake':
      stakeOffers(g, p, out)
      break
    case 'act': {
      const d = deedOf(p)
      if (!d) break
      if (used && !d.again) {
        if (d.done) add('done', p.name, { rank: -0.5 })
        break
      }
      const why = blocked(g, d)
      if (d.cls && h.cls !== d.cls) break
      add('deed', d.verb, {
        rank: d.undo ? -1 : d.sets || d.level ? 4 : 1.2,
        time: d.time ?? 0,
        ...(d.main ? { main: true } : {}),
        ...(why ? { why } : {}),
      })
      break
    }
    case 'core':
      if (g.flag('sextonDown') && !g.state.ending)
        add('choose', '心臓に手を伸ばす', { rank: 3, main: true })
      break
    case 'knock':
      add('knock', '戸を叩く', { rank: 0.4 })
      break
  }
}
export function blocked(g: Game, d: Deed): string | undefined {
  const h = g.state.hero
  if (d.if && !g.space.on(d.if)) return d.deny ?? '動かない'
  if (d.tool && !d.tool.some((t) => has(h, t))) return `${d.tool.map(hand).join('か')}がない`
  const lack = d.need?.filter(
    ([id, n]) => count(h.bag, id) + (h.right?.id === id || h.left?.id === id ? 1 : 0) < n,
  )
  if (lack?.length)
    return `${lack.map(([id, n]) => (n > 1 ? `${hand(id)}${n}つ` : hand(id))).join('と')}が足りない`
  return undefined
}
const litNear = (g: Game, p: Pos) => {
  for (const i of g.glowsNear(p, 1.6)) {
    const l = g.site.glows[i]!
    if (
      l.kind === 'fire' &&
      l.layer === p.layer &&
      Math.hypot(l.x - p.x, l.y - p.y) < 1.6 &&
      Math.abs(l.z - p.z) < 2 &&
      burns(g, l.item, l.kind)
    )
      return true
  }
  return false
}
export const chased = (g: Game) =>
  g.active.some(
    (f) =>
      f.dead === undefined &&
      f.mind === 'chase' &&
      f.target === 'hero' &&
      dist(f, g.state.hero) < 24,
  )
// 休むのを妨げる者。追ってくる者と、気づいていなくても壁を隔てずに近くにいる者を数える。
const menace = (g: Game): Foe | undefined => {
  const h = g.state.hero,
    here = g.site.room({ ...h, z: h.z + 0.2 })?.house
  return least(
    g.active.filter(
      (f) =>
        f.dead === undefined &&
        !['dog', 'hen', 'hare', 'crow', 'rat'].includes(f.kind) &&
        !f.form['stone'] &&
        f.mind !== 'work' &&
        Math.abs(f.z - h.z) < 6 &&
        (f.mind === 'chase'
          ? dist(f, h) < 26
          : dist(f, h) < 8 && (!here || g.site.room({ ...f, z: f.z + 0.2 })?.house === here)),
    ),
    (f) => dist(f, h),
  )
}
export const danger = (g: Game) => !!menace(g)
// 眠りを覚ました者。方角は、起きた体の向きと、続いている音で伝える。
export function woken(g: Game) {
  const h = g.state.hero,
    f =
      menace(g) ??
      least(
        g.active.filter(
          (o) => o.dead === undefined && (o.aware > 0.55 || !!o.form['push']) && dist(o, h) < 16,
        ),
        (o) => dist(o, h),
      )
  if (!f) return undefined
  h.facing = toward(h, f)
  return '物音で目が覚めた'
}
// 眠れない理由と、どちらに何がいるか。
export function unrest(g: Game) {
  const f = menace(g),
    h = g.state.hero
  if (!f) return undefined
  const where = wayTo(h, f)
  if (f.mind === 'chase')
    return `${where}で、何かがこちらを探している。倒すか、静かにして去るのを待つ`
  const floor = f.z - h.z > 1.6 ? '上の階' : f.z - h.z < -1.6 ? '下の階' : '家の中'
  return g.site.room({ ...h, z: h.z + 0.2 })
    ? `${floor}の${where}側に、何かいる`
    : `${where}に、何かいる`
}

// 実行する。時間のかかる物は、終わった時にもう一度ここへ来る。
export function perform(g: Game, act: string, target: string, data?: string): void {
  const { state } = g,
    h = state.hero
  const door = g.doorOf.get(target)
  const face = (p: Pos) => {
    h.facing = toward(h, p)
  }
  switch (act) {
    case 'door': {
      if (!door) return
      const s = doorState(g, door)
      face(middle(door))
      // しゃがんで開けると、時間をかけずとも音が小さい。
      setDoor(g, door, !s.open, h.crouch ? 0.35 : 1)
      return
    }
    case 'peek':
      if (!door) return
      face(middle(door))
      touchDoor(g, door).peek = true
      h.task = { act: 'peeking', target, name: '覗いている', t: 0, need: 9e8 }
      return
    case 'unlock':
    case 'bash':
    case 'pry': {
      if (act === 'pry') {
        g.sound('splinter', h, h.cls === 'robber' ? 9 : 20, { by: 'hero', stuff: 'wood' })
        const tool = h.cls === 'robber' ? undefined : toolOf(h, levers)
        if (tool) wornBy(tool, 0.06)
      } else if (act === 'bash') {
        g.sound('crash', h, 36, { by: 'hero', stuff: 'metal' })
        const tool = toolOf(h, ['mace'])
        if (tool) wornBy(tool, 0.03)
      } else g.sound('unlock', h, 4, { by: 'hero' })
      if (door) touchDoor(g, door).locked = false
      else {
        g.set(`open/${target}`, 1)
        if (target === 'pass/village/inn')
          recordProgress(g, '二階家の床下への抜け道は、もう鍵がいらない', 'hatch')
      }
      return
    }
    case 'unbar':
      if (!door) return
      touchDoor(g, door).locked = false
      g.sound('latch', middle(door), 7, { by: 'hero' })
      return
    case 'board':
      if (!door || !take(h.bag, 'plank')) return
      take(h.bag, 'nails', 3)
      board(g, door)
      g.sound('nail', middle(door), 21, {
        by: 'hero',
        stuff: 'wood',
        door: door.id,
        boards: doorState(g, door).boards,
      })
      return
    case 'mend':
      if (!door || lacks(h, 2).length) return
      take(h.bag, 'plank', 2)
      take(h.bag, 'nails', 3)
      mend(g, door)
      g.sound('nail', middle(door), 21, { by: 'hero', stuff: 'wood' })
      return
    case 'dig':
      dig(g, target)
      return
    case 'unboard':
      if (!door) return
      unboard(g, door)
      give(h.bag, stackOf('plank'))
      give(h.bag, stackOf('nails', 1 + g.random('nails').int(2)))
      g.sound('splinter', middle(door), 11, { by: 'hero', stuff: 'wood' })
      return
    case 'vault': {
      if (!door) return
      const v = g.space.vaults.find((o) => o.id === door.id)
      if (!v) return
      const to = dist(v.a, h) > dist(v.b, h) ? v.a : v.b
      h.act = {
        name: 'climb',
        t: 0,
        beat: [6, 26, 6],
        struck: [],
        form: { x: to.x, y: to.y, z: to.z },
      }
      face({ ...to, layer: h.layer })
      g.sound('cloth', h, 6, { by: 'hero' })
      return
    }
    case 'jump': {
      const to = door && below(g, door, h)
      if (!to) return
      // 窓枠を越えた所で足場を失い、後は落ちる。
      h.act = {
        name: 'climb',
        t: 0,
        beat: [6, 20, 2],
        struck: [],
        form: { x: to.x, y: to.y, z: h.z },
      }
      face(to)
      g.sound('cloth', h, 6, { by: 'hero' })
      return
    }
    case 'stairs':
      tread(g)
      return
    case 'emerge':
      delete h.hidden
      g.sound('cloth', h, 3, { by: 'hero' })
      return
    case 'pick': {
      const i = state.drops.findIndex((d) => String(d.id) === target)
      if (i < 0) return
      const [d] = state.drops.splice(i, 1)
      const s = d!.stack
      if (
        d!.lit &&
        !h.left &&
        itemOf(s.id).light &&
        itemOf(h.right?.id ?? 'knife').weapon?.hands !== 2
      )
        h.left = s
      // 空いた手には、拾った武器や盾をそのまま持つ。
      else if (!h.right && itemOf(s.id).weapon && !(h.left && twoHands(s))) h.right = s
      else if (!h.left && itemOf(s.id).shield && !twoHands(h.right)) h.left = s
      else {
        if (itemOf(s.id).light) s.loaded = false
        give(h.bag, s)
      }
      g.sound('pickUp', h, 2, { by: 'hero', stuff: s.id })
      return
    }
    case 'sack':
      shoulder(g, target)
      return
    case 'store':
    case 'body':
      g.sound(act === 'body' ? 'cloths' : 'chest', h, 5, { by: 'hero' })
      if (act === 'body') {
        const f = g.foe(target),
          found = f && !f.searched && f.who ? remains[f.who] : undefined
        if (found) g.say(found)
      }
      if (act === 'store') {
        const s = storeOf(g, target)
        if (s) face(s)
      }
      g.news.push({
        kind: 'panel',
        panel: 'store',
        target: act === 'body' ? `body/${target}` : target,
      })
      return
    case 'pass':
      through(g, target, data === 'b' ? 'b' : 'a')
      return
    case 'climb': {
      const c = g.site.climbs[Number(target)]
      if (!c) return
      h.climbing = { x: c.x, y: c.y, z0: c.z0, z1: c.z1, turn: c.turn, up: data === 'up', t: 0 }
      h.z = data === 'up' ? c.z0 + 0.05 : c.z1 - 0.15
      delete h.act
      return
    }
    case 'talk':
      g.news.push({ kind: 'panel', panel: 'talk', target })
      return
    case 'sinew': {
      const f = g.foe(target),
        blade = toolOf(h, blades)
      if (!f || !blade) return
      f.still = 'cut'
      wornBy(blade, 0.05)
      mark(g, 'foe', f, 0.4)
      g.sound('tendon', f, 7, { by: 'hero', stuff: 'flesh' })
      return
    }
    case 'nail': {
      const f = g.foe(target)
      if (!f || !take(h.bag, 'nails', 3)) return
      f.still = 'nailed'
      g.sound('nail', f, 18, { by: 'hero', stuff: 'flesh' })
      return
    }
    case 'burnBody': {
      const f = g.foe(target)
      if (!f) return
      if (!(h.left?.id === 'torch' && h.left.loaded !== false))
        if (!take(h.bag, 'tallow')) take(h.bag, 'wood')
      f.burning = 9 * 30
      g.sound('ignite', f, 14, { by: '' })
      return
    }
    case 'drain': {
      const f = g.foe(target)
      if (f && drainable(g, f)) drain(g, f)
      return
    }
    case 'lift': {
      const f = g.foe(target)
      if (!f?.stock || !lifts(g, f) || !behind(f, h)) return
      for (const v of f.stock) give(h.bag, v)
      delete f.stock
      g.sound('chain', f, 2, { by: 'hero' })
      return
    }
    case 'kindle': {
      if (data === 'fire') {
        if (!take(h.bag, 'wood') && !take(h.bag, 'charcoal')) return
      }
      state.fires[target] = state.time + (data === 'fire' ? 4 : 10)
      g.sound('ignite', h, 5, { by: '' })
      return
    }
    case 'feedDog': {
      const f = g.foe(target)
      if (!f || !data || !take(h.bag, data)) return
      g.set(`fed/${f.id}`, 1)
      delete f.act
      g.sound('chew', f, 3, { who: 'dog', by: 'hero' })
      g.say('犬は食べ終えると、吠えるのをやめ、あなたの後ろを見た')
      return
    }
    case 'feed': {
      const p = postOf(g, target)
      if (!p || (!take(h.bag, 'wood') && !take(h.bag, 'charcoal'))) return
      for (const i of g.glowsNear(p, 1.6)) {
        const l = g.site.glows[i]!
        if (l.kind === 'fire')
          state.fires[l.item] = Math.min(
            state.time + 14,
            Math.max(state.time, state.fires[l.item] ?? state.time) + 4,
          )
      }
      g.sound('fire', h, 3)
      return
    }
    case 'douse':
      state.fires[target] = 0
      g.sound('douse', h, 3, { by: 'hero' })
      return
    case 'draw':
      give(h.bag, stackOf('waterskin'))
      h.drink = Math.min(100, h.drink + 22)
      g.sound('pour', h, 9, { by: 'hero' })
      return
    case 'wash':
      h.soaked = 0
      h.gore = Math.min(h.gore, 0.1)
      g.sound('splash', h, 10, { by: 'hero' })
      return
    case 'dip':
      give(h.bag, stackOf('rawWater'))
      g.sound('pour', h, 4, { by: 'hero' })
      return
    case 'fish': {
      const r = g.random('fish')()
      const good = isNight(state) ? 0.45 : 0.62
      if (r < good) {
        give(h.bag, stackOf('fish', 1, state.time))
        g.say('魚を釣り上げた')
      } else if (r > 0.94) {
        give(h.bag, stackOf('ring'))
        g.say('指輪のはまった何かが掛かった。指輪だけを外した')
      } else g.say('餌だけ取られた')
      g.sound('splash', h, 7, { by: 'hero' })
      return
    }
    case 'done': {
      const p = postOf(g, target)
      if (p) g.say(deedOf(p)?.done ?? '')
      return
    }
    default:
      if (stakeUse(g, act, target, data)) return
      if (worksUse(g, act, target, data)) return
      usePost(g, act, target, data)
  }
}
export const postOf = (g: Game, id: string) => g.site.posts.find((p) => p.id === id)
function usePost(g: Game, act: string, target: string, data?: string) {
  const { state } = g,
    h = state.hero,
    p = postOf(g, target)
  if (!p) return
  h.facing = toward(h, p)
  switch (act) {
    case 'craft':
      g.news.push({ kind: 'panel', panel: 'craft', target: data ?? '' })
      return
    case 'record':
      g.news.push({ kind: 'panel', panel: 'record', target })
      return
    case 'rest':
      g.news.push({ kind: 'panel', panel: 'sleep', target })
      return
    case 'choose':
      g.news.push({ kind: 'panel', panel: 'choose', target })
      return
    case 'gaze':
      g.news.push({ kind: 'panel', panel: 'outlook', target })
      return
    case 'hide':
      h.hidden = p.id
      h.x = p.x
      h.y = p.y
      h.z = p.z
      h.vx = h.vy = 0
      g.sound('cloth', h, 3, { by: 'hero' })
      return
    case 'read': {
      const id = textOf(p, 'note') ?? p.id
      if (!state.notes.includes(id)) state.notes.push(id)
      for (const k of notes[id]?.sets ?? []) g.set(k, 1)
      g.news.push({ kind: 'note', id })
      g.sound('paper', h, 1, { by: 'hero' })
      return
    }
    case 'look':
      g.news.push({ kind: 'panel', panel: 'sign', target })
      g.set(`read/${target}`, 1)
      return
    case 'sow': {
      if (!take(h.bag, 'seeds')) return
      const v = tilled(g, p),
        r = g.random('crop')()
      v.crop = r < 0.5 ? 'turnip' : r < 0.8 ? 'cabbage' : 'wheat'
      v.grown = 0
      v.water = 0.6
      g.sound('dig', h, 5, { by: 'hero' })
      return
    }
    case 'water': {
      if (!take(h.bag, 'rawWater') && !take(h.bag, 'waterskin')) return
      tilled(g, p).water = 1
      g.sound('pour', h, 3, { by: 'hero' })
      return
    }
    case 'reap': {
      const v = tilled(g, p)
      if (!v.crop) return
      const [id, n] = cropYield[v.crop]
      give(h.bag, stackOf(id, n, state.time))
      give(h.bag, stackOf('seeds', 1 + g.random('crop').int(2)))
      v.crop = ''
      v.grown = 0
      g.sound('dig', h, 4, { by: 'hero' })
      return
    }
    case 'gather': {
      const gives = p.data?.['gives'],
        ids = isTexts(gives) ? gives : ['herb']
      const r = g.random('gather')
      for (const s of ids) {
        const [id, n] = s.split('*')
        give(h.bag, stackOf(id!, n ? Number(n) : 1 + r.int(2), state.time))
      }
      state.flags[`used/${p.id}`] = state.time + Number(p.data?.['back'] ?? 60)
      if (p.data?.['tide']) {
        soak(g, 0.5)
        g.sound('pour', p, 6, { by: 'hero' })
      } else g.sound('cloth', h, 2, { by: 'hero' })
      return
    }
    case 'deed':
      deed(g, p)
      return
    case 'knock':
      g.sound('pound', p, 12, { by: 'hero', stuff: 'wood' })
      if (p.text) g.say(p.text)
      return
  }
}
export function checkDeed(g: Game) {
  const h = g.state.hero
  if (h.task?.act !== 'deed') return
  const p = postOf(g, h.task.target),
    d = p && deedOf(p),
    why = d && (blocked(g, d) ?? (nearPost(g, p, steep(g)) ? undefined : 'もう手が届かない'))
  if (why) g.say(why)
  if (!d || why) delete h.task
}
export function deed(g: Game, p: Post) {
  const d = deedOf(p),
    { state } = g
  if (!d || blocked(g, d)) return
  for (const [id, n] of d.need ?? []) if (!take(state.hero.bag, id, n)) return
  state.flags[`used/${p.id}`] = 1
  delete state.hero.heave
  for (const [k, v] of Object.entries(d.sets ?? {})) g.set(k, v)
  for (const [k, v] of Object.entries(d.level ?? {})) g.flood(k, v)
  for (const s of d.gives ?? []) {
    const [id, n] = s.split('*')
    give(state.hero.bag, stackOf(id!, Number(n ?? 1), state.time))
  }
  if (d.vein) {
    state.hero.vein = Math.min(100, state.hero.vein + d.vein)
    g.hint('vein')
  }
  if (d.sound) g.sound(d.sound, p, d.loud ?? 8, { by: 'hero' })
  if (d.say) g.say(d.say)
  if (d.sets?.['marshWalk']) recordProgress(g, '沼の板道は、つながったままだ')
}
// 層か高さを移る。追っている者は、遅れて一人ずつ来る。先に進むか、待ち構えるかを選べる間を置く。
export function through(g: Game, id: string, side: 'a' | 'b') {
  const p: Passage | undefined = g.site.passages.find((o) => o.id === id)
  if (!p) return
  const { state } = g,
    h = state.hero,
    from = p[side],
    to = side === 'a' ? p.b : p.a
  let late = 0
  for (const f of p.hours ? [] : g.active) {
    const d = foeOf(f.kind)
    if (f.dead !== undefined || f.mind !== 'chase' || f.target !== 'hero' || dist(f, h) > 9)
      continue
    if (d.size !== 'human' && d.size !== 'beast') continue
    state.followers.push({
      foe: f.id,
      pass: id,
      side,
      at: g.tick + Math.round((dist(f, from) / d.fast) * 30) + 150 + late++ * 24,
    })
  }
  h.layer = to.layer
  h.x = to.x
  h.y = to.y
  h.z = to.z
  h.facing = to.turn
  h.vx = h.vy = h.vz = 0
  // 着いた所に死者がいても、画面が開くまで掴まれないようにする。
  h.loose = Math.max(h.loose, g.tick + 2 * rate)
  g.news.push({ kind: 'cut', long: p.hours ? 40 : 14 })
  g.sound('step', h, 3, { by: 'hero', stuff: p.hours ? 'water' : 'stone' })
  g.active = []
  if (p.hours) {
    state.time += p.hours
    g.say(
      p.walks ? '浜で舟を降り、街道まで歩いた' : '岸に下りると、舟は波に引かれて沖へ離れていった',
    )
  }
}
const warning = 75
export function follow(g: Game) {
  const { state } = g
  for (let i = state.followers.length - 1; i >= 0; i--) {
    const w = state.followers[i]!
    if (g.tick < w.at - warning) continue
    const f = g.foe(w.foe),
      p = g.site.passages.find((o) => o.id === w.pass),
      to = p && (w.side === 'a' ? p.b : p.a)
    if (
      !f ||
      !to ||
      f.dead !== undefined ||
      f.layer !== p[w.side].layer ||
      state.hero.layer !== to.layer ||
      dist(state.hero, to) > 30
    ) {
      state.followers.splice(i, 1)
      continue
    }
    // 姿を見せる前に、口の向こうの足音で知らせる。
    if (g.tick === w.at - warning) {
      g.sound('step', to, 0, { who: f.kind, stuff: 'stone', far: 24 })
      if (state.followers.every((o) => o.at >= w.at))
        g.say(`${p.place ?? p.name}から、足音が追ってくる`)
    }
    if (g.tick < w.at) continue
    state.followers.splice(i, 1)
    f.layer = to.layer
    f.x = to.x
    f.y = to.y
    f.z = to.z
    f.facing = to.turn
    // 居場所は知らない。出入口の辺りから探し始める。
    f.seen = { layer: to.layer, x: to.x, y: to.y, z: to.z, t: g.tick }
    f.mind = 'wary'
    f.since = g.tick
    f.aware = 0.5
    delete f.path
    delete f.goal
    g.sound('door', f, 0, { stuff: 'wood', far: 18 })
  }
}
