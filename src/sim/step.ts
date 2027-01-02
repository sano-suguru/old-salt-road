import { ashore } from './ashore.ts'
import { has } from '../core/keys.ts'
import { clamp, dist } from '../core/math.ts'
import type { CueName } from '../sound/cue.ts'
import { drop, give, takeAt } from './bag.ts'
import { consume, press, refuse, sleepMost, stanch, tend, treat, treated } from './body.ts'
import { advance } from './clock.ts'
import { stalk } from './bosses/wolfram.ts'
import { itemOf } from './data/items.ts'
import { hang, swing } from './doors.ts'
import { drift } from './drift.ts'
import { elsa } from './elsa.ts'
import { runEvents } from './events.ts'
import './scenes/index.ts'
import * as foes from './foes/index.ts'
import { runFrail } from './frail.ts'
import { closeUp, runFolk, settleFolk } from './folk.ts'
import type { Game } from './game.ts'
import {
  coat,
  equip,
  fix,
  fixed,
  ground,
  hookCast,
  light,
  made,
  make,
  quick,
  swap,
  toss,
  unequip,
  regrip,
} from './gear.ts'
import { moveHero } from './hero.ts'
import { harmHero } from './hurt.ts'
import { still, type Command, type Input } from './input.ts'
import { gather } from './lamps.ts'
import { regionAt, remember } from './map.ts'
import { shade } from './shade.ts'
import { travel } from './journey.ts'
import { dawn, guardMost, omens, waves } from './night.ts'
import { forebode } from './omen.ts'
import {
  checkDeed,
  danger,
  follow,
  offers,
  perform,
  postOf,
  tilled,
  unrest,
  woken,
} from './offers.ts'
import { fly } from './shots.ts'
import { arise, spawn } from './foes/spawn.ts'
import { isNight, lasting, rate } from './state.ts'
import { kneel } from './quell.ts'
import { settle } from './sack.ts'
import { open } from './stores.ts'
import { closing, finish, grasp, heaved, tell, trade } from './story.ts'
import { ignite } from './strike.ts'
import * as tracks from './tracks.ts'
import { build, idOf, park, plans, raise, runWorks, startBuild } from './works.ts'

// 1 tick。操作、時計、主人公、灯り、敵、飛ぶ物、住民、世界の順に進める。
export function begin(g: Game, fresh: boolean) {
  hang(g)
  for (const v of g.state.vehicles) if (v.id !== g.state.hero.cart) park(g, v)
  for (const b of g.state.built) raise(g, b)
  if (fresh) {
    // 着いてすぐにセーブしても、居る土地の名が残るようにする。
    g.state.region = regionAt(g)
    for (const p of g.site.posts)
      if (p.use === 'vehicle')
        g.state.vehicles.push({
          id: p.id,
          kind: p.data?.['kind'] === 'boat' ? 'boat' : 'cart',
          layer: p.layer,
          x: p.x,
          y: p.y,
          z: p.z,
          turn: p.turn ?? 0,
          load: [],
          hp: 100,
          v: 0,
        })
      // 初めから植わっている畝も、触らなくても育つ。
      else if (p.use === 'plot' && p.data?.['crop']) tilled(g, p)
    for (const v of g.state.vehicles) park(g, v)
    settleFolk(g)
  }
  gather(g)
  // 保存した時に動いていた敵を、同じ順に並べ直す。
  const byId = new Map(g.state.foes.map((f) => [f.id, f]))
  g.active = g.state.active.flatMap((id) => byId.get(id) ?? [])
  foes.gather(g)
}
export function step(g: Game, i: Input) {
  const { state } = g
  g.cues = []
  g.news = []
  state.tick++
  for (const c of i.commands) command(g, c, i)
  const busy = !!g.state.hero.act || g.state.hero.stagger > 0
  if (g.later && (!busy || g.tick > g.later.until)) {
    const { command: c } = g.later
    g.later = undefined
    if (!busy) command(g, c, i)
  }
  const hours = advance(g)
  ashore(g)
  moveHero(g, i)
  runWorks(g, i, hours)
  checkDeed(g)
  task(g, i)
  grasp(g)
  tend(g, hours)
  regrip(state.hero)
  foes.gather(g)
  follow(g)
  foes.think(g)
  runFrail(g)
  // この後に出た音は、次の tick に敵へ届く。
  state.noises = []
  fly(g, (s) => {
    if (s.kind === 'body') {
      const f = spawn(
        g,
        'walker',
        { layer: s.layer, x: s.x, y: s.y, z: g.space.stand(s.layer, s.x, s.y, s.z), turn: 0 },
        { passing: true, risen: 1 },
      )
      arise(g, f, { hp: 0.6 })
    } else
      spawn(
        g,
        'severed',
        { layer: s.layer, x: s.x, y: s.y, z: g.space.stand(s.layer, s.x, s.y, s.z), turn: 0 },
        { band: s.by },
      )
  })
  travel(g)
  runFolk(g)
  closeUp(g)
  swing(g)
  waves(g)
  dawn(g)
  drift(g)
  forebode(g)
  omens(g)
  shade(g)
  elsa(g)
  closing(g)
  runEvents(g)
  slow(g, hours)
  remember(g)
  sleep(g)
  gather(g)
  state.active = g.active.map((f) => f.id)
}
// 世界を止めたまま、画面で選んだ操作だけを効かせる。
export function apply(g: Game, c: Command) {
  g.cues = []
  g.news = []
  command(g, c, still(), true)
  checkDeed(g)
}
// 武器を振り終えるか、よろめきが収まるまで待たせる。押したのに何も起きない、と思わせない。
function wait(g: Game, c: Command, paused: boolean) {
  const { act, held, stagger } = g.state.hero
  if (held) {
    refuse(g, '掴まれていて、手が使えない')
    return true
  }
  if (((!act || act.name === 'draw') && stagger <= 0) || paused) return false
  g.later = { command: c, until: g.tick + 2 * rate }
  return true
}
function command(g: Game, c: Command, i: Input, paused = false) {
  const { state } = g,
    h = state.hero
  if (h.dead !== undefined) return
  switch (c.do) {
    case 'use': {
      const o = offers(g).find(
        (v) =>
          v.act === c.act && v.target === c.target && (c.data === undefined || v.data === c.data),
      )
      if (!o) return
      if (o.why) {
        g.sound('deny', h, 0)
        g.say(o.why)
        return
      }
      if (h.stagger > 0 || (h.act && h.act.name !== 'shove')) {
        wait(g, c, paused)
        return
      }
      if (h.task?.act === 'peeking') delete h.task
      if (o.time) {
        h.task = {
          act: o.act,
          target: o.target,
          name: o.text,
          t: lasting.has(o.act) ? heaved(g, o.target) : 0,
          need: o.time,
          ...(o.data === undefined ? {} : { data: o.data }),
        }
        // 残り1 tickなら、次の描画までに作業が終わり、再開したことが画面から分からない。
        if (lasting.has(o.act)) g.news.push({ kind: 'resume', act: o.act })
      } else perform(g, o.act, o.target, o.data)
      return
    }
    case 'stop':
      delete h.task
      delete h.asleep
      return
    case 'take':
    case 'put': {
      const list = open(g, c.store)
      if (!list || !within(g, c.store)) return
      const [from, to] = c.do === 'take' ? [list, h.bag] : [h.bag, list]
      const s = takeAt(from, c.index, c.n)
      if (s) give(to, s)
      g.sound(c.do === 'take' ? 'pickUp' : 'putDown', h, 2, { by: 'hero', stuff: s?.id ?? '' })
      return
    }
    case 'equip':
      equip(g, c.index, c.hand)
      return
    case 'unequip':
      unequip(g, c.slot)
      return
    case 'swap':
      if (!wait(g, c, paused)) swap(g)
      return
    case 'coat':
      coat(g, c.index)
      return
    case 'consume':
      if (!wait(g, c, paused)) consume(g, c.index)
      return
    case 'treat':
      if (!wait(g, c, paused)) treat(g, c.index, c.wound)
      return
    case 'press':
      if (!wait(g, c, paused)) press(g)
      return
    case 'drop': {
      const s = takeAt(h.bag, c.index, c.n)
      if (s) drop(g, s, h)
      g.sound('putDown', h, 3, { by: 'hero' })
      return
    }
    case 'quick':
      if (!wait(g, c, paused)) quick(g, c.slot, i)
      return
    case 'assign':
      if (c.slot >= 0 && c.slot < 4) h.quick[c.slot] = c.id
      return
    case 'make':
      make(g, c.recipe, stationNear(g))
      return
    case 'fix':
      fix(g, c.slot)
      return
    case 'light':
      light(g)
      return
    case 'ground':
      ground(g)
      return
    case 'throw':
      toss(g, c.index, i)
      return
    case 'cast':
      hookCast(g, i)
      return
    case 'quell':
      if (!wait(g, c, paused)) kneel(g)
      return
    case 'build':
      startBuild(g, c.kind, c.x, c.y, c.turn)
      return
    case 'talk': {
      const f = state.folk[c.who]
      if (f?.alive && dist(f, h) < 3.4) tell(g, c.who, c.topic)
      return
    }
    case 'trade': {
      const f = state.folk[c.who]
      if (f?.alive && dist(f, h) < 3.4 && !trade(g, c.who, c.give, c.get))
        g.say('相手は首を横に振った')
      return
    }
    case 'guard': {
      const id = c.who,
        { guard } = state.night
      if (guard.includes(id)) guard.splice(guard.indexOf(id), 1)
      else if (guard.length < guardMost && state.folk[id]?.alive) guard.push(id)
      return
    }
    case 'sleep':
      if (danger(g)) {
        g.say(`${unrest(g)}。まだ眠れない`)
        return
      }
      {
        const bed = c.bed ? bedOf(g, c.bed) : undefined
        h.asleep = { until: state.time + clamp(c.hours, 1, sleepMost), ...(bed && { bed }) }
      }
      h.crouch = false
      delete h.task
      return
    case 'choose':
      finish(g, c.id)
      return
  }
}
// 作業に使える設備。台ごとに作れる物が違う。
export function stationNear(g: Game) {
  const o = offers(g).filter((v) => v.act === 'craft' || v.act === 'camp')
  return o.find((v) => v.act === 'camp') ? 'hearth' : (o[0]?.data ?? '')
}
export function within(g: Game, id: string) {
  const h = g.state.hero
  if (id.startsWith('body/')) {
    const f = g.foe(id.slice(5))
    return !!f && dist(f, h) < 2.4
  }
  if (id.startsWith('v/')) {
    const v = g.state.vehicles.find((o) => o.id === id.slice(2))
    return !!v && (h.boat === v.id || dist(v, h) < 2.8)
  }
  if (id.startsWith('built/')) {
    const b = g.state.built.find((o) => String(o.id) === id.slice(6))
    return !!b && dist(b, h) < 2.2
  }
  const s = g.site.stores.find((o) => o.id === id)
  return !!s && s.layer === h.layer && dist(s, h) < (s.reach ?? 1.5) + 0.8
}
const workSounds: Record<string, CueName> = {
  board: 'nail',
  bash: 'pound',
  pry: 'splinter',
  sow: 'dig',
  unboard: 'creak',
  make: 'cloth',
  fix: 'grind',
  build: 'nail',
}
// 時間のかかる行動。終わるまでに対象から離れると、何も起きない。
function task(g: Game, i: Input) {
  const h = g.state.hero,
    t = h.task
  if (!t || h.dead !== undefined) return
  if ((h.stagger > 0 && t.act !== 'pass') || h.held) {
    delete h.task
    return
  }
  if (t.act === 'peeking') {
    if (Math.hypot(i.mx, i.my) > 0.3 || i.attack || i.dodge) delete h.task
    return
  }
  t.t++
  const loud =
    {
      board: 21,
      bash: 36,
      pry: h.cls === 'robber' ? 6 : 14,
      drive: 0,
      sow: 5,
      nail: 0,
      unboard: 8,
      make: 3,
      fix: 8,
      build: 17,
    }[t.act] ?? 0
  if (loud && t.t % 24 === 12)
    g.sound(workSounds[t.act] ?? 'cloth', h, loud, {
      by: 'hero',
      stuff: t.act === 'bash' ? 'metal' : 'wood',
    })
  if (t.t < t.need) return
  delete h.task
  if (t.act === 'treat') {
    treated(g, Number(t.target), t.data!)
    return
  }
  if (t.act === 'press') {
    stanch(g)
    return
  }
  if (t.act === 'make') {
    made(g, t.target)
    return
  }
  if (t.act === 'fix') {
    fixed(g, t.target, t.data === 'smith')
    return
  }
  if (t.act === 'build' && has(plans, t.target)) {
    const [x, y, turn] = t.data!.split(' ').map(Number)
    build(g, t.target, x!, y!, turn!)
    return
  }
  const o = offers(g).find((v) => v.act === t.act && v.target === t.target && !v.why)
  if (o) perform(g, t.act, t.target, t.data)
}
// 毎 tick 見なくてよい物。
function slow(g: Game, hours: number) {
  stalk(g, hours)
  const { state } = g
  for (let i = state.blazes.length - 1; i >= 0; i--) {
    const b = state.blazes[i]!
    if (b.until < state.time) {
      state.blazes.splice(i, 1)
      continue
    }
    if (state.tick % 8) continue
    const h = state.hero
    if (
      h.layer === b.layer &&
      dist(h, b) < b.r * 0.8 &&
      Math.abs(h.z - b.z) < 1 &&
      h.dead === undefined
    )
      burnHero(g)
    for (const f of g.active)
      if (f.layer === b.layer && dist(f, b) < b.r && Math.abs(f.z - b.z) < 1.2) ignite(g, f, 120)
  }
  if (state.tick % 90) return
  foes.tidy(g)
  const grow = hours * 90,
    wet = state.weather.kind === 'rain' || state.weather.kind === 'storm'
  for (const p of Object.values(state.plots)) {
    if (!p.crop) continue
    p.water = clamp(p.water + (wet ? grow * 0.3 : -grow * 0.018))
    if (p.water > 0.05) p.grown = Math.min(1, p.grown + grow / 62)
  }
  for (const s of state.sacks)
    if (s.layer === state.hero.layer && dist(s, state.hero) < 60) settle(g, s)
  // 落ちた灯りの燃料。
  for (let i = state.drops.length - 1; i >= 0; i--) {
    const d = state.drops[i]!,
      l = d.lit && itemOf(d.stack.id).light
    if (!l) continue
    d.stack.wear = (d.stack.wear ?? 1) - grow / l.hours
    if (d.stack.wear <= 0) state.drops.splice(i, 1)
  }
  state.marks = state.marks.filter((m) => state.time - m.t < 40)
  tracks.fade(g, grow)
}
function burnHero(g: Game) {
  // 続けて焼かれている間は、知らせを繰り返さない。
  harmHero(g, { harm: 4, how: 'burn', by: 'fire' })
}
function bedOf(g: Game, id: string) {
  const own = g.state.built.find((b) => idOf(b) === id),
    post = postOf(g, id),
    p = own ?? post
  if (!p) return undefined
  const high = own ? 0.44 : Number(post?.data?.['high'] ?? 0)
  // 丸まった体は斜めに曲がるので、背が寝台の長い向きにそろうように回す。頭は枕に載せる。
  const turn = p.turn ?? 0
  return {
    x: p.x + Math.cos(turn) * 0.2,
    y: p.y + Math.sin(turn) * 0.2,
    z: p.z + high,
    turn: turn + Math.PI / 2 + 0.5,
  }
}
function sleep(g: Game) {
  const { state } = g,
    h = state.hero
  if (!h.asleep) return
  const why = woken(g)
  if (why || h.dead !== undefined) {
    delete h.asleep
    if (why) g.news.push({ kind: 'say', text: why })
    return
  }
  if (state.time < h.asleep.until) return
  delete h.asleep
  g.say(isNight(state) ? '目が覚めた。外はまだ暗い' : '目が覚めた。夜は明けている')
}
