import { dist, toward } from '../../core/math.ts'
import type { Pos } from '../../world/site.ts'
import { hollow, perches } from '../../world/regions/forest/land.ts'
import { mark } from '../body.ts'
import type { FoeDef } from '../data/foes.ts'
import { tryBlow } from '../foes/blow.ts'
import { mood } from '../foes/dead.ts'
import { face, go, halt } from '../foes/move.ts'
import type { View } from '../foes/sense.ts'
import { spawn } from '../foes/spawn.ts'
import type { Game } from '../game.ts'
import { isNight, rate, type Foe, type FolkId } from '../state.ts'

// 呼び声。似た幹に紛れて待ち、知った人の声で呼ぶ。
// 髪が残っている間は体が高く、刃がほとんど通らない。髪を切るか焼くと下がってくる。
const leash = 31
// 体の低さの段。髪の残りがこの割合を切るごとに、悲鳴を上げて次の幹へ逃げる。
const steps = [0.66, 0.33, 0.05] as const
const proof = [0.88, 0.62, 0.35, 0] as const
export const voiceOf = (g: Game) => g.state.foes.find((f) => f.kind === 'caller' && !f.hidden)
// 幹の当たり判定を避けて、窪地の中央側に立つ。
export const perchAt = (g: Game, i: number): Pos => {
  const q = perches[i % perches.length]!,
    a = Math.atan2(hollow.y - q.y, hollow.x - q.x),
    x = q.x + Math.cos(a) * 2.5,
    y = q.y + Math.sin(a) * 2.5
  return { layer: 0, x, y, z: g.space.ground(0, x, y) }
}
const scorches = (kind: string) => kind === 'torch' || kind === 'blaze' || kind === 'fire'
const nearest = (g: Game, p: { x: number; y: number }) => {
  let best = 0,
    far = Infinity
  for (let i = 0; i < perches.length; i++) {
    const d = dist(perchAt(g, i), p)
    if (d < far) {
      far = d
      best = i
    }
  }
  return best
}

export function caller(g: Game, f: Foe, d: FoeDef, v: View) {
  f.form['hair'] ??= 1
  f.form['stage'] ??= 0
  f.form['perch'] ??= nearest(g, f)
  if (f.form['asleep']) {
    f.form['hidden'] = 1
    f.mind = 'rest'
    f.aware = 0
    halt(f)
    return
  }
  if (f.mind === 'chase' && !f.form['flee']) fight(g, f, d, v)
  else lurk(g, f, d, v)
}
function lurk(g: Game, f: Foe, d: FoeDef, v: View) {
  const h = g.state.hero
  f.form['hidden'] = 1
  if (f.mind !== 'idle') mood(g, f, 'idle')
  heed(g, f)
  const to = perchAt(g, f.form['perch']!),
    fled = f.form['flee']
  // 見られている間は、木のふりをして動かない。逃げる時だけは、なりふり構わず走る。
  if (dist(f, to) > 1) {
    if (fled || v.d > (v.sees ? 13 : 8.5)) {
      go(g, f, d, to, { speed: fled ? 6 : 2.6, stop: 0.9 })
      if (fled && g.tick % 9 === 0) mark(g, 'blood', f, 0.1)
      if (g.tick % 26 === 0) g.sound('creak', f, 0, { stuff: 'wood', far: 34 })
      return
    }
    halt(f)
  } else {
    halt(f)
    if (fled) {
      delete f.form['flee']
      f.aware = 0
      f.form['next'] = g.tick + 2 * rate
    }
  }
  if (h.layer || h.dead !== undefined || Math.abs(h.z - f.z) > 5) return
  // 持ち込んだ火を近づけると、幹のふりを続けられない。掛けてある灯りには慣れている。
  if (
    g.lamps.some(
      (l) => scorches(l.kind) && l.item === undefined && l.layer === f.layer && dist(l, f) < 3.4,
    )
  ) {
    unfold(g, f, 40)
    f.act = { name: 'recoil', t: 0, beat: [8, 16, 22], struck: [] }
    g.sound('shriek', f, 18, { who: 'caller', by: f.id })
    return
  }
  if (v.d < 5.2 || (v.d < 10 && f.aware >= 1 && v.sees)) {
    unfold(g, f, 26)
    return
  }
  if (v.d < 10 && v.sees && f.aware > 0.45 && !f.form['warned']) {
    // 気づかれかけている時は、髪の鳴る音で知らせる。
    f.form['warned'] = 1
    g.sound('creak', f, 0, { stuff: 'wood', far: 20 })
  }
  if (f.aware < 0.1) delete f.form['warned']
  if (g.tick >= (f.form['next'] ?? 0)) call(g, f, v.d)
}
// 大きな物音のした方の幹へ移る。物を投げれば、窪地の反対側へ誘える。
function heed(g: Game, f: Foe) {
  if (f.form['flee']) return
  for (const n of g.state.noises) {
    if (n.by === f.id || (n.by && n.by !== 'hero') || n.layer || n.loud < 10) continue
    if (dist(n, f) > n.loud * 2.6 || dist(n, hollow) > hollow.r + 16) continue
    const i = nearest(g, n)
    if (i === f.form['perch']) continue
    f.form['perch'] = i
    f.form['next'] = g.tick + 9 * rate
    g.sound('hush', f, 0, { who: f.kind, far: 32 })
  }
}
function unfold(g: Game, f: Foe, ticks: number) {
  const h = g.state.hero
  f.form['hidden'] = 0
  f.form['unfold'] = g.tick + ticks
  f.aware = 1
  f.target = 'hero'
  f.seen = { layer: h.layer, x: h.x, y: h.y, z: h.z, t: g.tick }
  mood(g, f, 'chase')
  g.sound('laugh', f, 24, { who: 'caller', by: f.id })
  if (g.once('callerSeen')) g.say('幹が開き、いくつもの口が下りてきた')
}
function fight(g: Game, f: Foe, d: FoeDef, v: View) {
  const t = v.target ?? f.seen,
    stage = f.form['stage']!
  f.form['hidden'] = 0
  const lost = !t || t.layer !== f.layer || g.tick - (f.seen?.t ?? 0) > 8 * rate
  if (lost || dist(t, f.home) > leash) {
    // 棲む窪地から離れた者は追わず、また声で呼ぶ。
    f.form['perch'] = nearest(g, f)
    f.aware = 0
    f.form['next'] = g.tick + 5 * rate
    mood(g, f, 'idle')
    return
  }
  if (g.tick < (f.form['unfold'] ?? 0)) {
    halt(f)
    face(f, d, t, 1.6)
    return
  }
  if (tryBlow(g, f, d, v, v.d < 3 ? ['snatch', 'lash'] : ['lash'])) return
  const to = dist(f, f.home) > leash - 4 ? f.home : t
  // 低く下がるほど速く寄り、髪を失うと這うだけになる。
  const speed = [d.walk, d.walk * 1.35, d.fast * 0.9, 1.15][stage]!
  go(g, f, d, { ...to, layer: 0 }, { speed, stop: stage === 3 ? 1.4 : 2.1 })
}
// 呼ぶ声。会ったことのある住民の声を選ぶ。言葉には、本人が言わないはずの所がある。
const lines: Partial<Record<FolkId, readonly string[]>> = {
  liese: [
    '「戸を開けて。もう夜は明けたの」',
    '「こっちよ。灯りは、消してきて」',
    '「開けないで。……開けて。開けないで」',
  ],
  jost: [
    '「止まるな。息を止めて、こっちへ来い」',
    '「いい仕事がある。素手で来い」',
    '「刃はもう要らん。ここに置いていけ」',
  ],
  berta: [
    '「もっと大きな声で呼んで。夫が起きたの」',
    '「鐘が鳴らないの。上がってきて」',
    '「楽譜は読めるの。声を貸して」',
  ],
  mathis: [
    '「ちょうど214だ。もう、数えなくていい」',
    '「馬に乗っておいで。岸にいるから」',
    '「紙に名前を書いて。声に出して読んで」',
  ],
}
const strangers = [
  '「助けて。足が動かない。名前を言って」',
  '「渡し舟で、ひとりだったでしょう。見ていたよ」',
  '「火を消して。まぶしくて、顔が見えない」',
  '「さっきも、同じ所を通ったでしょう」',
  '「おかえり。きのうも来てくれたね」',
] as const
export function voices(g: Game): FolkId[] {
  const all: FolkId[] = ['liese', 'jost', 'berta', 'mathis']
  return all.filter((id) => g.state.folk[id].met)
}
function call(g: Game, f: Foe, far: number) {
  const r = g.random('caller'),
    night = isNight(g.state),
    hunted = f.form['stage']! > 0
  f.form['next'] = g.tick + Math.round((hunted ? 5 : night ? 13 : 22) * (1 + 0.6 * r()) * rate)
  if (far > (night ? 60 : 36)) return
  const known = voices(g),
    n = Math.floor((f.form['said'] = (f.form['said'] ?? -1) + 1)),
    who = known.length ? known[n % known.length]! : undefined
  g.sound('call', { ...f, z: f.z + 2.6 }, 0, {
    ...(who ? { who } : { vary: r() }),
    stuff: 'caller',
    far: night ? 60 : 38,
  })
  const list = who ? lines[who]! : strangers
  if (far < 34) g.say(list[Math.floor(n / Math.max(1, known.length)) % list.length]!)
}
// 毎 tick の傷の始末。よろめきや攻撃の間も止めない。
export function tend(g: Game, f: Foe) {
  if (f.dead !== undefined) return
  const form = f.form,
    stage = form['stage'] ?? 0
  form['proof'] = proof[stage]!
  form['open'] = stage === 3 ? 1 : 0
  if (form['asleep']) return
  let hair = form['hair'] ?? 1
  const cut = form['cut'] ?? 0
  if (cut) {
    delete form['cut']
    if (hair > 0) {
      hair -= cut / 330
      if (g.once('mimicCut')) g.say('髪が切れて落ちた。口が、少し下がってくる')
      g.sound('cloth', f, 0, { who: f.kind, far: 16 })
      mark(g, 'blood', f, 0.12)
    }
  }
  if (form['snag']) {
    delete form['snag']
    if (hair > 0) {
      g.sound('cloth', f, 0, { who: f.kind, far: 16 })
      if (g.tick >= (form['told'] ?? 0)) {
        form['told'] = g.tick + 25 * rate
        g.say('髪の束に絡んで、体まで届かない。髪を切るか、火で焼くかだ')
      }
    }
  }
  if (f.burning) {
    form['lit'] = (form['lit'] ?? 0) + 1
    hair -= 0.075 / rate
    // 炭焼きの声を持っている間は、火の消し方も知っている。
    if (form['lit'] > (g.flag('knotBurner') ? 5 : 1.3) * rate) {
      f.burning = 0
      g.sound('douse', f, 14, { by: f.id })
      if (!g.flag('knotBurner') && g.once('mimicDouse'))
        g.say('「火は、息を止めて包め」。炭焼きの声で言い、髪で火を押さえた')
    }
  } else form['lit'] = 0
  form['hair'] = Math.max(0, hair)
  const now = steps.filter((s) => hair <= s).length
  if (now <= stage) return
  form['stage'] = now
  shrink(g, f, now)
}
function shrink(g: Game, f: Foe, stage: number) {
  f.stagger = 0
  f.poise = 0
  if (g.state.hero.held?.by === f.id) delete g.state.hero.held
  g.sound('shriek', f, 44, { who: 'caller', by: f.id })
  g.news.push({ kind: 'shake', force: 0.6, long: 20 })
  if (stage === 3) {
    f.act = { name: 'recoil', t: 0, beat: [12, 24, 60], struck: [] }
    f.form['hair'] = 0
    g.say('髪がすべて落ち、喉が地面まで下がった')
    return
  }
  f.act = { name: 'recoil', t: 0, beat: [10, 18, 24], struck: [] }
  // いちばん遠い幹へ逃げて、声の持ち主を変える。
  const from = f.form['perch'] ?? 0,
    h = g.state.hero
  let best = from,
    far = -1
  for (let i = 0; i < perches.length; i++) {
    const s = dist(perchAt(g, i), h)
    if (i !== from && s > far) {
      far = s
      best = i
    }
  }
  f.form['perch'] = best
  f.form['flee'] = 1
  g.say(
    stage === 1
      ? '髪の束が落ちた。悲鳴を上げて、幹の間へ逃げていく'
      : 'もう、口が手の届く高さにある',
  )
  if (stage === 1) dogs(g, f)
  else villagers(g, f)
}
// 猟師の声で、小屋の犬を呼ぶ。
function dogs(g: Game, f: Foe) {
  if (g.flag('knotHunter')) return
  g.sound('call', f, 0, { who: 'jost', stuff: 'caller', far: 60 })
  g.say('「おいで」。猟師の声で、犬を呼んだ')
  rally(g, f, 'hound', 2)
}
// 木こりの声で、聞き入っていた村の者を呼ぶ。
function villagers(g: Game, f: Foe) {
  if (g.flag('knotFeller')) return
  g.sound('call', f, 0, { who: 'mathis', stuff: 'caller', far: 60 })
  g.say('「帰ったよ」。木こりの声に、立っていた者が振り向いた')
  rally(g, f, 'walker', 3)
}
function rally(g: Game, f: Foe, kind: string, n: number) {
  const h = g.state.hero,
    near = g.active
      .filter((o) => o.kind === kind && o.dead === undefined && o.layer === h.layer)
      .toSorted((a, b) => dist(a, f) - dist(b, f) || (a.id < b.id ? -1 : 1))
      .slice(0, n)
  // 近くにいなければ、窪地の縁の、見えない所から来る。
  for (let i = near.length; i < n; i++) {
    const a = toward(h, hollow) + (i - n / 2) * 0.7,
      x = hollow.x + Math.cos(a) * (hollow.r + 5),
      y = hollow.y + Math.sin(a) * (hollow.r + 5),
      z = g.space.ground(0, x, y)
    if (!g.space.free(0, x, y, z, 0.45)) continue
    near.push(spawn(g, kind, { layer: 0, x, y, z, turn: a + Math.PI }, { passing: true }))
  }
  for (const o of near) {
    delete o.form['fixed']
    delete o.form['rapt']
    o.seen = { layer: h.layer, x: h.x, y: h.y, z: h.z, t: g.tick }
    o.aware = 1
    o.target = 'hero'
    o.mind = 'chase'
    o.since = g.tick
  }
}
// 借りた声をすべて失うと、腹を空かせたまま眠る。倒さなくても、もう誰も呼ばない。
export function hush(g: Game, f: Foe) {
  if (f.dead !== undefined || f.form['asleep']) return
  f.form['asleep'] = 1
  f.form['hidden'] = 1
  delete f.act
  delete f.path
  delete f.target
  f.aware = 0
  f.mind = 'rest'
  if (g.state.hero.held?.by === f.id) delete g.state.hero.held
}
