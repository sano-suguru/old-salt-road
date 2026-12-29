import { former } from '../former.ts'
import { dist, least, toward, wrap } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import type { Pos } from '../../world/site.ts'
import { foeOf, type FoeDef } from '../data/foes.ts'
import { itemOf } from '../data/items.ts'
import { doorState, middle, setDoor, shutUp } from '../doors.ts'
import type { Game } from '../game.ts'
import { isNight, rate, type Foe, type Mind } from '../state.ts'
import { deeds, start, tryBlow } from './blow.ts'
import { face, go, halt, lurch, push, tumble } from './move.ts'
import { homeOf, street, unlatch } from './outing.ts'
import { launch } from '../strike.ts'
import { houseAt } from './doorstep.ts'
import { drowsy, heat, type View } from './sense.ts'

// 起き上がった人の行動。昼は生前の暮らしを繰り返し、夜は灯りと音へ集まる。
export function mood(g: Game, f: Foe, m: Mind) {
  if (f.mind === m) return
  f.mind = m
  f.since = g.tick
}
export const age = (g: Game, f: Foe) => (g.tick - f.since) / rate
// 追う速さ。昼は歩けば離せる。夜は、歩いて離れる者に遅れずについてくる。
export const hurry = (g: Game, f: Foe, d: FoeDef) =>
  d.fast * (drowsy(g, f) ? 0.85 : isNight(g.state) ? 1.45 : 1)
// 気づくまでと、見失ってからの流れ。どの死者も同じ順を通る。
export function rouse(g: Game, f: Foe, v: View, o: { pause: number; lose: number }): boolean {
  if (f.mind === 'chase') {
    // 夜は、見失っても足音をたどって追い続ける。しゃがむか、立ち止まれば途切れる。
    const h = g.state.hero,
      steps = !h.crouch && h.speed > 0.5,
      // 部屋へ入って音を立てずにいれば、戸の外の者は早く諦める。
      shut = !v.sees && !steps && !!g.site.room(h) && g.site.room(h) !== g.site.room(f),
      // 戸を破るより先に諦める長さ。閉めた後に歩き回れば、破られる。
      lose = !shut
        ? o.lose * (isNight(g.state) ? 1.6 : 1)
        : foeOf(f.kind).size === 'human'
          ? Math.min(4.2, o.lose * 0.6)
          : o.lose * 0.6
    if (isNight(g.state) && f.seen && !v.sees && steps && v.d < 10 && h.layer === f.layer)
      f.seen = { layer: h.layer, x: h.x, y: h.y, z: h.z, t: f.seen.t }
    // 見えないまま最後の場所へ着いたか、長く見ていなければ、辺りを探す。
    const old = f.seen ? g.tick - f.seen.t : Infinity
    if (!v.target && (old > lose * rate || (!v.sees && dist(f, f.seen!) < 1.3))) {
      mood(g, f, 'wary')
      f.aware = 0.4
      if (shut) f.form['shut'] = 1
    }
    return f.mind === 'chase'
  }
  if (f.mind === 'notice') {
    if (f.seen) face(f, { turn: 5 }, f.seen)
    halt(f)
    if (age(g, f) <= o.pause) return false
    mood(g, f, 'chase')
    return true
  }
  if (f.aware >= 1 && f.seen && v.target) {
    mood(g, f, 'notice')
    g.sound('moan', f, 9, { who: f.kind, by: f.id, vary: trait(f.seed, 3) })
    return false
  }
  if (((v.heard && f.aware > 0.25) || (f.aware > 0.55 && f.mind !== 'wary')) && f.seen) {
    if (f.mind !== 'wary' || f.aware > 0.5) delete f.form['shut']
    mood(g, f, 'wary')
  }
  return false
}
// 物音のした所を調べ、何もなければ戻る。
export function search(g: Game, f: Foe, d: FoeDef, speed: number) {
  // 昼は、音のした所まで行って何もなければ、すぐに仕事へ戻る。
  const patience = drowsy(g, f) && f.seen && dist(f, f.seen) < 1.5 ? 9 : 26
  if (!f.seen || age(g, f) > patience) {
    mood(g, f, isNight(g.state) ? 'wander' : 'idle')
    delete f.seen
    delete f.target
    return
  }
  if (go(g, f, d, f.seen, { speed, stop: 0.9 })) {
    // 着いた所で辺りを見回す。
    f.facing += Math.sin(g.tick * 0.06 + f.seed) * 0.05
    const look = (2.2 + trait(f.seed, 11) * 2) * rate
    f.form['seek'] = (f.form['seek'] ?? 0) + 1
    if (f.form['seek'] < look) return
    f.form['seek'] = 0
    // 近くの別の所も2、3か所見て回る。
    const n = (f.form['tried'] = (f.form['tried'] ?? 0) + 1)
    if (n <= 1 + (f.seed % 3)) {
      const a = f.facing + (g.random('search')() - 0.5) * 3,
        s = 2.5 + g.random('search')() * 3.5,
        x = f.seen.x + Math.cos(a) * s,
        y = f.seen.y + Math.sin(a) * s
      f.seen = { ...f.seen, x, y, z: g.space.stand(f.layer, x, y, f.z, 1) }
      return
    }
    delete f.seen
    delete f.form['tried']
    f.aware = 0.1
  }
}
function daily(g: Game, f: Foe, d: FoeDef) {
  // 決まった道のりを、仕事の姿勢のまま回る。
  if (f.rounds) {
    const p = f.rounds[0]!,
      z = g.space.ground(f.layer, p.x, p.y)
    mood(g, f, 'work')
    if (go(g, f, d, { layer: f.layer, ...p, z }, { speed: lurch(g, f, d.walk * 0.8), stop: 0.8 }))
      f.rounds.push(f.rounds.shift()!)
    return
  }
  // 持ち場へ戻り、暮らしの続きをする。
  if (dist(f, f.home) > 0.6) {
    mood(g, f, 'wander')
    go(g, f, d, f.home, { speed: lurch(g, f, d.walk * (f.form['pace'] ?? 0.8)), stop: 0.45 })
    return
  }
  // 眠っていた者は、また眠る。
  if (f.form['bed']) {
    delete f.form['bed']
    f.form['doze'] = 1
    return
  }
  mood(g, f, 'work')
  halt(f)
  face(f, d, { x: f.x + Math.cos(f.home.turn), y: f.y + Math.sin(f.home.turn) }, 0.5)
}
// 地面に置かれた火は、集まった者に踏み消されることがある。
function stamp(g: Game, f: Foe) {
  const o = g.state.drops.find(
    (p) => p.lit && !!itemOf(p.stack.id).light && p.layer === f.layer && dist(p, f) < 1.1,
  )
  if (!o || g.random('stamp')() > 0.22) return
  o.lit = false
  f.act = { name: 'push', t: 0, beat: [8, 3, 10], struck: ['#door'] }
  g.sound('douse', o, 9, { by: f.id })
}
// 目の前では消えない。主人公が離れるまで、そこに立っている。
function vanish(g: Game, f: Foe) {
  halt(f)
  if (g.state.hero.layer !== f.layer || dist(f, g.state.hero) > 22) f.hidden = true
}
// 決まった道を歩く。端まで行くと、土地の外へ去る。
export function stroll(g: Game, f: Foe, d: FoeDef) {
  const p = f.rounds?.[0]
  if (!p) return
  mood(g, f, 'wander')
  const z = g.space.ground(f.layer, p.x, p.y),
    gate = g.site.doors.find(
      (o) =>
        (o.kind === 'gate' || (o.kind === 'door' && !!f.form['shift'])) &&
        !o.layer &&
        dist(middle(o), f) < 1.5 &&
        shutUp(g, o),
    )
  // 門と、持ち場の戸は、押し開けて通る。板で塞いであれば引き返す。
  if (gate) {
    if (doorState(g, gate).boards) {
      vanish(g, f)
      return
    }
    setDoor(g, gate, true, 1, f.id)
  }
  const late = (f.form['late'] = (f.form['late'] ?? 0) + 1)
  // 物に阻まれて着けない所は飛ばす。
  if (
    !go(g, f, d, { layer: f.layer, ...p, z }, { speed: lurch(g, f, d.walk), stop: 1.1 }) &&
    late < 70 * rate
  )
    return
  f.form['late'] = 0
  if (f.rounds!.length > 1) f.rounds!.shift()
  else vanish(g, f)
}
// 夜は、灯りと音のある所へ少しずつ寄っていく。
export function prowl(g: Game, f: Foe, d: FoeDef) {
  if (f.passing && f.rounds) {
    stroll(g, f, d)
    return
  }
  mood(g, f, 'wander')
  const house = homeOf(g, f)
  if (house) unlatch(g, f, house)
  const lost = !f.path && !f.form['clear'] && g.tick > (f.form['roam'] ?? 0) - 20 * rate
  if (!f.goal || lost || dist(f, f.goal) < 1.2 || g.tick > (f.form['roam'] ?? 0)) {
    const r = g.random('prowl')
    let best: Pos | undefined,
      score = 0
    for (const l of g.lamps) {
      if (l.layer !== f.layer || l.kind === 'window' || l.kind === 'sky') continue
      const s = dist(f, l)
      if (s > 26 || s < 2 || (house && houseAt(g, l) === house)) continue
      const v = ((l.power * l.reach) / (s + 4)) * (0.5 + r())
      if (v > score) {
        score = v
        best = l
      }
    }
    const around = best && score > 0.45 && r() < 0.6 ? best : house ? street(g, f, house) : f.home,
      a = r() * 6.28,
      s = 2 + r() * (f.passing ? 9 : house ? 2 : 13)
    const x = around.x + Math.cos(a) * s,
      y = around.y + Math.sin(a) * s
    f.goal = { layer: f.layer, x, y, z: g.space.ground(f.layer, x, y) }
    delete f.path
    f.plan = 0
    f.form['roam'] = g.tick + 24 * rate
  }
  if ((g.tick + f.seed) % 20 === 0) stamp(g, f)
  const goal = f.goal
  go(g, f, d, { ...goal }, { speed: lurch(g, f, d.walk * (f.form['pace'] ?? 1)), stop: 1 })
}
export const idle = (g: Game, f: Foe, d: FoeDef) =>
  isNight(g.state) || f.passing ? prowl(g, f, d) : daily(g, f, d)
export function moan(g: Game, f: Foe, every = 9) {
  const t = Math.floor((every + trait(f.seed, 12) * 8) * rate)
  if ((g.tick + f.seed) % t === 0)
    g.sound(f.mind === 'chase' ? 'growl' : 'moan', f, 0, {
      who: f.kind,
      vary: trait(f.seed, 3),
      far: f.mind === 'chase' ? 22 : 15,
    })
}
export function walker(g: Game, f: Foe, d: FoeDef, v: View) {
  moan(g, f)
  if (f.kind === 'paired') divide(g, f, d)
  if (f.kind === 'bloated' && f.hp < d.hp * 0.3) {
    f.form['swell'] = Math.min(1, (f.form['swell'] ?? 0) + 0.02)
  }
  if (rouse(g, f, v, { pause: 0.5 + trait(f.seed, 13) * 0.6, lose: 7 })) {
    // 武器を持つのは、前の主人公だけ。
    const only = f.kind === 'walker' && !former(f)?.right ? ['grab'] : undefined
    if (tryBlow(g, f, d, v, only)) return
    const t = v.target ?? f.seen
    if (!t) return
    const hot = heat(g, f, 2.2)
    // 火の壁の前でためらう。
    if (hot > 0.55 && dist(f, t) > 1.2) {
      push(g, f, d, toward(t, f), { speed: d.walk * 0.6, face: toward(f, t) })
      return
    }
    // 囲む。先に着いた者の横へ回り込む。
    const near = v.sees && v.d < 4 && v.d > 1.5 && Math.abs(t.z - f.z) < 0.5
    const side = trait(f.seed, 15) < 0.5 ? -1 : 1
    if (near && f.seed % 3 === 0) {
      const a = toward(f, t) + side * 0.75
      push(g, f, d, a, { speed: lurch(g, f, hurry(g, f, d) * 0.9), face: toward(f, t) })
      return
    }
    go(g, f, d, t, { speed: lurch(g, f, hurry(g, f, d)), stop: 0.75 })
    return
  }
  if (f.mind === 'notice') return
  if (f.mind === 'wary') {
    search(g, f, d, lurch(g, f, d.walk))
    return
  }
  idle(g, f, d)
}
// 止まって首だけを向け、一拍おいてから全速で走る。避けられると行き過ぎる。
export function runner(g: Game, f: Foe, d: FoeDef, v: View) {
  moan(g, f, 13)
  if (rouse(g, f, v, { pause: 1.1, lose: 9 })) {
    const t = v.target ?? f.seen
    if (!t) return
    if (tryBlow(g, f, d, v)) return
    const s = dist(f, t)
    // 目の前で急に曲がられると、足がもつれて転ぶ。続けては転ばない。
    if (
      s < 3.2 &&
      Math.hypot(f.vx, f.vy) > d.fast * 0.62 &&
      Math.abs(wrap(toward(f, t) - f.facing)) > 0.8 &&
      g.tick > (f.cool['trip'] ?? 0)
    ) {
      f.cool['trip'] = g.tick + 7 * rate
      tumble(g, f, 50)
      return
    }
    if (s < 1.6 && v.sees) go(g, f, d, t, { speed: d.walk * 1.7, stop: 0.6 })
    else {
      go(g, f, d, t, { speed: d.fast * (0.86 + trait(f.seed, 14) * 0.24), run: true, stop: 0.6 })
      // 数歩に一度つんのめる。
      if ((g.tick + f.seed * 7) % (70 + (f.seed % 40)) === 0 && !g.random('stumble').int(3)) {
        f.vx *= 0.45
        f.vy *= 0.45
        g.sound('slip', f, 6, { by: f.id })
      }
    }
    return
  }
  if (f.mind === 'notice') {
    if (age(g, f) < 0.05) g.sound('sniff', f, 0, { who: f.kind, far: 14 })
    return
  }
  if (f.mind === 'wary') {
    search(g, f, d, d.walk * 1.3)
    return
  }
  idle(g, f, d)
}
export function crash(g: Game, f: Foe, d: FoeDef) {
  // 全速のまま壁や柵に当たると倒れる。
  if (Math.hypot(f.vx, f.vy) > d.fast * 0.42 || !f.running) return
  f.vx *= -0.2
  f.vy *= -0.2
  tumble(g, f, d.brain === 'charger' ? 75 : 50)
}
// 草、水、寝台の下に伏せて待つ。
export function crawler(g: Game, f: Foe, d: FoeDef, v: View) {
  const waiting = (f.form['hide'] ?? 0) > 0.5
  if (waiting) {
    halt(f)
    if (v.d < 7 && (g.tick + f.seed) % 95 === 0) g.sound('breath', f, 0, { who: f.kind, far: 8 })
    if ((v.d < 1.55 && Math.abs(g.state.hero.z - f.z) < 1) || f.aware > 0.95) {
      f.form['hide'] = 0
      f.aware = 1
      f.seen = { ...g.state.hero, t: g.tick }
      f.target = 'hero'
      mood(g, f, 'chase')
    }
    return
  }
  if (rouse(g, f, v, { pause: 0.3, lose: 6 })) {
    if (tryBlow(g, f, d, v)) return
    const t = v.target ?? f.seen
    if (t) go(g, f, d, t, { speed: lurch(g, f, hurry(g, f, d)), stop: 0.6 })
    if ((g.tick + f.seed) % 26 === 0) g.sound('crawl', f, 0, { who: f.kind, far: 10 })
    return
  }
  if (f.mind === 'notice') return
  if (f.mind === 'wary') {
    search(g, f, d, d.walk)
    return
  }
  if (dist(f, f.home) < 0.7) {
    if (f.form['lurk']) f.form['hide'] = 1
    halt(f)
    mood(g, f, 'idle')
  } else idle(g, f, d)
}
// 盾を並べて通路を塞ぐ。列の者は、隣と歩調を合わせて進む。
export function rank(g: Game, f: Foe, d: FoeDef, v: View) {
  moan(g, f, 14)
  const line = g.active.filter(
    (o) =>
      o !== f &&
      o.kind === f.kind &&
      o.dead === undefined &&
      o.band === f.band &&
      f.band &&
      dist(o, f) < 4,
  )
  if (rouse(g, f, v, { pause: 0.7, lose: 8 })) {
    const t = v.target ?? f.seen
    if (!t) return
    f.guard = !f.act && f.stagger <= 0 && v.d < 8
    f.form['wall'] = f.guard && line.length ? 1 : 0
    if (tryBlow(g, f, d, v)) {
      f.guard = false
      return
    }
    const s = dist(f, t)
    // 先に進みすぎた者は、遅れた者を待つ。
    const lead = line.some((o) => dist(o, t) > s + 0.9)
    go(g, f, d, t, { speed: lurch(g, f, hurry(g, f, d)) * (lead ? 0.35 : 1), stop: 1.5 })
    return
  }
  f.guard = false
  f.form['wall'] = 0
  if (f.mind === 'notice') return
  if (f.mind === 'wary') {
    search(g, f, d, lurch(g, f, d.walk))
    return
  }
  idle(g, f, d)
}
deeds['toss'] = (g, f) => {
  const t = f.seen ?? f.home
  f.form['thrown'] = 1
  launch(g, { layer: f.layer, x: f.x, y: f.y, z: f.z + 1.3 }, f.act?.aim ?? f.facing, 'head', {
    speed: 8,
    harm: 3,
    weight: 6,
    by: f.id,
    to: { z: t.z + 0.2, d: Math.min(9, dist(f, t)) },
  })
}
// 首を投げて探させ、体は首が見た所へ向かう。
export function headless(g: Game, f: Foe, d: FoeDef, v: View) {
  const head = g.active.find((o) => o.kind === 'severed' && o.band === f.id && o.dead === undefined)
  const alone = !!f.form['thrown']
  if (alone && !head) {
    // 首を失うと、闇雲に腕を振るだけになる。
    if (!f.act && g.tick % 50 === f.seed % 50) {
      const b = d.blows[1]!
      f.facing += 1.3
      start(g, f, b)
    }
    halt(f)
    if ((f.form['lost'] = (f.form['lost'] ?? 0) + 1) > 900) f.hp = Math.min(f.hp, 1)
    return
  }
  const eye = head ?? f
  const h = g.state.hero
  const s = dist(eye, h)
  const sees =
    h.dead === undefined &&
    (!drowsy(g, f) || f.mind === 'chase' || f.mind === 'notice') &&
    h.layer === f.layer &&
    s < 15 * Math.max(0.3, g.shown) &&
    g.space.ray(
      f.layer,
      { ...eye, z: eye.z + (alone ? 0.4 : 1.1) },
      { x: h.x, y: h.y, z: h.z + 1.2 },
    ) > 0.96
  if (sees) {
    f.seen = { layer: h.layer, x: h.x, y: h.y, z: h.z, t: g.tick }
    f.target = 'hero'
    f.aware = 1
    if (f.mind !== 'chase' && f.mind !== 'notice') mood(g, f, 'notice')
    if (alone && g.tick > (head!.cool['call'] ?? 0)) {
      head!.cool['call'] = g.tick + 170
      head!.act = { name: 'call', t: 0, beat: [6, 30, 8], struck: [] }
      g.sound('call', head!, 26, { who: 'headless', by: head!.id })
    }
  }
  if (f.mind === 'notice' && age(g, f) > 0.8) mood(g, f, 'chase')
  if (f.mind === 'chase' && f.seen) {
    if (g.tick - f.seen.t > 260) {
      mood(g, f, 'wary')
      return
    }
    const view: View = {
      ...v,
      sees: sees || v.d < 1.4,
      target: { ...f.seen, id: 'hero', r: 0.3, tall: 1.7 },
    }
    if (v.d < 1.6) view.target = { ...h, id: 'hero', r: 0.3, tall: 1.7 }
    if (!alone && v.d < 2 && tryBlow(g, f, d, view)) return
    if (alone && v.d < 1.9 && tryBlow(g, f, d, view, ['slash'])) return
    // 見失いそうな時は、首を投げて先を見る。
    if (!alone && !f.act && s > 6 && g.tick > (f.cool['toss'] ?? 0)) {
      f.cool['toss'] = g.tick + 700
      f.act = { name: 'toss', t: 0, beat: [18, 3, 16], struck: [], aim: toward(f, f.seen) }
      g.sound('heave', f, 0, { who: f.kind, by: f.id, far: 16 })
      return
    }
    go(g, f, d, f.seen, { speed: lurch(g, f, hurry(g, f, d)), stop: 0.7 })
    return
  }
  if (alone && head && f.mind !== 'chase') {
    // 首を拾いに戻る。
    if (go(g, f, d, head, { speed: d.walk, stop: 0.5 })) {
      f.act = { name: 'stoop', t: 0, beat: [10, 4, 12], struck: [] }
      f.form['thrown'] = 0
      head.dead = g.tick
      head.still = 'eaten'
      head.hidden = true
    }
    return
  }
  if (f.mind === 'wary') {
    search(g, f, d, d.walk)
    return
  }
  if (!f.act) idle(g, f, d)
}
// 遺体を食べて回復し、傷を負うと逃げて仲間を呼ぶ。
export function ghoul(g: Game, f: Foe, d: FoeDef, v: View) {
  if (f.mind === 'flee') {
    const h = g.state.hero
    if (age(g, f) > 7 || v.d > 22) {
      if (!f.form['called']) {
        f.form['called'] = 1
        f.act = { name: 'call', t: 0, beat: [10, 24, 10], struck: [] }
        g.sound('howl', f, 42, { who: f.kind, by: f.id })
        for (const o of g.state.foes)
          if (
            o.kind === 'ghoul' &&
            o !== f &&
            o.dead === undefined &&
            o.layer === f.layer &&
            dist(o, f) < 46
          ) {
            o.aware = 1
            o.seen = { ...h, t: g.tick }
            o.target = 'hero'
            mood(g, o, 'chase')
          }
      }
      mood(g, f, 'eat')
      return
    }
    const a = toward(h, f) + Math.sin(f.seed) * 0.5
    push(g, f, d, a, { speed: d.fast * 1.1, run: true })
    return
  }
  if (f.hp < d.hp * 0.4 && !f.form['fled'] && f.mind === 'chase') {
    f.form['fled'] = 1
    f.poise = 0
    g.sound('shriek', f, 18, { who: f.kind, by: f.id })
    mood(g, f, 'flee')
    return
  }
  if (rouse(g, f, v, { pause: 0.55, lose: 10 })) {
    if (tryBlow(g, f, d, v)) return
    const t = v.target ?? f.seen
    if (!t) return
    const hot = heat(g, f, 2.4)
    if (hot > 0.6) {
      push(g, f, d, toward(t, f), { speed: d.walk, face: toward(f, t) })
      return
    }
    go(g, f, d, t, { speed: v.d > 5 ? d.fast : d.walk * 1.5, run: v.d > 5, stop: 0.7 })
    return
  }
  if (f.mind === 'notice') return
  if (f.mind === 'wary') {
    search(g, f, d, d.walk)
    return
  }
  // 近くの遺体へ向かう。
  const food = g.active.filter(
      (o) =>
        o.dead !== undefined &&
        !o.still &&
        !o.hidden &&
        o.layer === f.layer &&
        o.kind !== 'ghoul' &&
        dist(o, f) < 24 &&
        Math.abs(o.z - f.z) < 2,
    ),
    meal = least(food, (o) => dist(o, f))
  if (meal) {
    if (go(g, f, d, meal, { speed: d.walk, stop: 0.9 })) {
      mood(g, f, 'eat')
      face(f, d, meal)
      f.hp = Math.min(d.hp, f.hp + 0.12)
      if (g.tick % 34 === 0) g.sound('chew', f, 5, { who: f.kind, by: f.id })
      if (f.hp >= d.hp && (meal.form['eaten'] = (meal.form['eaten'] ?? 0) + 1) > 600)
        meal.still = 'eaten'
    }
    return
  }
  idle(g, f, d)
}
// 手の届かない高さにいる相手は、足の下で重ならず、輪になって見上げる。上へ通じる道があれば登る。
function encircle(g: Game, f: Foe, d: FoeDef, t: Pos) {
  const away = dist(f, t),
    own = 1.8 + trait(f.seed, 16) * 2.6,
    end = f.path?.at(-1)
  if (t.z - f.z < 1.9 || g.space.depth(f) > 0.8 || away > own + 0.4) return false
  if (end && Math.abs(end.z - t.z) < 1.3) return false
  if (away > own - 0.3) halt(f)
  else {
    const way = away > 0.4 ? toward(t, f) : trait(f.seed, 17) * 6.283
    push(g, f, d, way, { speed: lurch(g, f, d.walk), face: toward(f, t) })
  }
  face(f, d, t)
  return true
}
// 水の中に沈んで待ち、足音の近くへ浮かび上がる。
export function float(g: Game, f: Foe) {
  const depth = g.space.depth(f)
  f.form['deep'] = depth
  const under = depth > 0.7 && f.mind !== 'chase',
    peers = under && depth > 0.9 && drowsy(g, f)
  // 昼は、水面から目だけを出している。
  f.form['peer'] = peers ? 1 : 0
  f.form['hidden'] = under && !peers ? 1 : 0
  return { depth, under }
}
export function drowned(g: Game, f: Foe, d: FoeDef, v: View) {
  const { depth, under } = float(g, f)
  if (rouse(g, f, v, { pause: 0.6, lose: 7 })) {
    if (tryBlow(g, f, d, v)) return
    const t = v.target ?? f.seen
    if (!t) return
    if (encircle(g, f, d, t)) return
    // 陸へは深追いしない。
    if (depth < 0.05 && dist(f, f.home) > 14) {
      mood(g, f, 'wander')
      return
    }
    go(g, f, d, t, { speed: lurch(g, f, hurry(g, f, d) * (depth > 0.3 ? 2 : 1)), stop: 0.7 })
    return
  }
  if (f.mind === 'notice') {
    if (age(g, f) < 0.05 && depth > 0.3) g.sound('splash', f, 0, { who: f.kind, far: 18 })
    return
  }
  if (under && v.d < 9 && (g.tick + f.seed) % 110 === 0)
    g.sound('bubble', f, 0, { who: f.kind, far: 11 })
  if (f.mind === 'wary') {
    if (f.seen && age(g, f) < 20 && encircle(g, f, d, f.seen)) return
    search(g, f, d, d.walk * (depth > 0.3 ? 2 : 1))
    return
  }
  idle(g, f, d)
}
// 斬られると、二人に分かれる。
function divide(g: Game, f: Foe, d: FoeDef) {
  if (f.hp > d.hp * 0.45 || f.form['split']) return
  f.form['split'] = 1
  f.hp = 0
}
