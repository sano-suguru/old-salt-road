import { hash } from '../../core/rng.ts'
import type { Pos, Seat } from '../../world/site.ts'
import { bandArms, foeOf } from '../data/foes.ts'
import type { Game } from '../game.ts'
import { lay } from '../lay.ts'
import type { Foe } from '../state.ts'
import { hang } from './ceiling.ts'
import { nook } from './day.ts'

const seedOf = (g: Game, id: string | number) => hash(`${g.state.seed}/foe/${id}`)
// 持ち場へ戻す。追って別の階へ移っていた者は、階も戻す。座標だけ戻すと、岩の中に立つ。
export function goHome(f: Foe) {
  const { layer, x, y, z, turn } = f.home
  Object.assign(f, { layer, x, y, z, vx: 0, vy: 0, facing: turn })
}
// 敵を世界に加える。
export function spawn(
  g: Game,
  kind: string,
  p: Pos & { turn?: number },
  o: Partial<Foe> = {},
): Foe {
  const d = foeOf(kind),
    n = g.nextId(),
    turn = p.turn ?? 0
  const f: Foe = {
    id: `f${n}`,
    kind,
    seed: seedOf(g, o.seat ?? n),
    layer: p.layer,
    x: p.x,
    y: p.y,
    z: p.z,
    facing: turn,
    vx: 0,
    vy: 0,
    vz: 0,
    hp: d.hp,
    mind: 'idle',
    since: g.tick,
    home: { layer: p.layer, x: p.x, y: p.y, z: p.z, turn },
    aware: 0,
    plan: 0,
    cool: {},
    poise: 0,
    stagger: 0,
    hurt: -999,
    lost: [],
    risen: 0,
    form: {},
    ...o,
  }
  g.state.foes.push(f)
  return f
}
export function settleSeat(g: Game, s: Seat) {
  g.state.spent[s.id] = 1
  const f = spawn(g, s.kind, s, {
    seat: s.id,
    ...(s.same ? { seed: seedOf(g, s.same) } : {}),
    ...(s.routine ? { routine: s.routine } : {}),
    ...(s.rounds ? { rounds: [...s.rounds] } : {}),
    ...(s.band ? { band: s.band } : {}),
    ...(s.look ? { who: s.look } : {}),
    ...(s.lamp ? { lamp: s.lamp } : {}),
    // 管は、灯りの袋の高さから下がる。
    ...(s.fed ? { form: { ax: s.fed.x, ay: s.fed.y, az: s.z + 2.62 } } : {}),
  })
  if (s.mood === 'corpse') {
    // 死体に紛れて待つ。
    f.dead = g.tick - 9999
    f.fell = s.turn
    f.form['sham'] = 1
    if (foeOf(f.kind).size === 'human') for (let i = 0; i < 3; i++) lay(g, f, 1)
  }
  if (s.mood === 'hidden') {
    f.form['lurk'] = 1
    f.form['hide'] = 1
  }
  if (s.mood === 'ceiling') {
    f.form['up'] = 1
    hang(g, f)
  }
  if (s.mood === 'asleep') {
    f.mind = 'rest'
    f.form['doze'] = 1
    // 地上で眠る走る死者は、壁に額を付けて立っている。
    if (s.kind === 'runner' && !s.layer) {
      nook(g, f)
      const { x, y, z, turn } = f.home
      Object.assign(f, { x, y, z, facing: turn })
    }
  }
  if (s.mood === 'fixed') f.form['fixed'] = 1
  if (s.kind === 'deserter') f.hp = bandArms[s.look!]!.hp
  if (s.kind === 'gargoyle') f.form['stone'] = 1
  if (s.kind === 'leech') f.form['count'] = 6 + (f.seed % 5)
  if (s.kind === 'flies') f.form['settled'] = 1
  if (s.drops) f.stock = s.drops.map((id) => ({ id, n: 1 }))
  return f
}
// 心臓が止まった後は、死者も神の血の生き物も動かない。
export function calmed(g: Game, f: Foe) {
  // 死体に紛れていた者も、もう起きない。
  delete f.form['sham']
  if (
    f.dead !== undefined ||
    ['dog', 'hen', 'hare', 'crow', 'rat', 'wolf', 'stag', 'hound'].includes(f.kind)
  )
    return
  f.dead = g.tick - 9999
  f.still = 'eaten'
  f.fell = f.facing
}
// 倒れていた者が起き上がる。
export function arise(g: Game, f: Foe, o: { hp?: number } = {}) {
  // 殺された脱走兵は、本人と分かる死者になる。
  if (f.kind === 'deserter') {
    f.kind = 'walker'
    f.guard = false
    delete f.form['spent']
  }
  const d = foeOf(f.kind)
  delete f.dead
  delete f.form['sham']
  delete f.form['burst']
  delete f.act
  f.rise = 0
  f.risen++
  f.hp = d.hp * (o.hp ?? 0.75)
  f.poise = 0
  f.stagger = 0
  f.aware = 0
  f.mind = 'wander'
  f.since = g.tick
  g.sound('moan', f, 8, { who: f.kind, by: f.id })
}
