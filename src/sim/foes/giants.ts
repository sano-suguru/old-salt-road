import { wreck } from '../frail.ts'
import { coil, wind } from '../../core/coil.ts'
import { clamp, dist, least, toward, wrap } from '../../core/math.ts'
import type { FoeDef } from '../data/foes.ts'
import type { Game } from '../game.ts'
import { isNight, rate, type Foe } from '../state.ts'
import { launch } from '../strike.ts'
import { mark } from '../body.ts'
import { spots } from './body.ts'
import { during, deeds, ready, start, tryBlow } from './blow.ts'
import { age, idle, mood, rouse, search } from './dead.ts'
import { face, go, halt } from './move.ts'
import type { View } from './sense.ts'

// 大きな敵。戸を壊す、投げる、息を吐く、床の下を進む。
const lob = (kind: 'rock' | 'body', harm: number) => (g: Game, f: Foe) => {
  const t = g.state.hero,
    s = clamp(dist(f, t), 3, 18)
  launch(
    g,
    {
      layer: f.layer,
      x: f.x + Math.cos(f.facing) * 1.1,
      y: f.y + Math.sin(f.facing) * 1.1,
      z: f.z + 2.7,
    },
    // 投げた後に動いた相手は追わない。
    f.act?.aim ?? f.facing,
    kind,
    { speed: 11, harm, weight: 60, by: f.id, to: { z: t.z + 0.6, d: s } },
  )
  g.sound('heave', f, 14, { who: f.kind, by: f.id })
}
deeds['throw'] = lob('rock', 34)
// 遺体を持たない坑夫長ゴルムは、足元の岩を投げる。
deeds['hurl'] = (g, f) => (f.kind === 'golm' ? lob('rock', 30) : lob('body', 24))(g, f)
const steps = (g: Game, f: Foe, long: number, loud: number) => {
  const s = Math.hypot(f.vx, f.vy)
  const v = (f.form['stride'] = (f.form['stride'] ?? 0) + s / rate)
  if (v > long) {
    f.form['stride'] = 0
    g.sound('step', f, loud, { who: f.kind, by: f.id, stuff: g.space.footing(f).stuff })
    if (dist(f, g.state.hero) < 11) g.news.push({ kind: 'shake', force: 0.16, long: 5 })
  }
}
export function troll(g: Game, f: Foe, d: FoeDef, v: View) {
  steps(g, f, 1.5, 15)
  const lame = f.lost.includes('legs')
  if (rouse(g, f, v, { pause: 1, lose: 12 })) {
    if (tryBlow(g, f, d, v)) return
    const t = v.target ?? f.seen
    if (!t) return
    // 膝を砕かれると、這うようにしか進めない。
    go(g, f, d, t, { speed: d.fast * (lame ? 0.35 : 1), stop: 1.3 })
    return
  }
  if (f.mind === 'notice') return
  if (f.mind === 'wary') {
    search(g, f, d, d.walk * (lame ? 0.4 : 1))
    return
  }
  if (g.random('troll')() < 0.002) g.sound('growl', f, 0, { who: f.kind, far: 30 })
  idle(g, f, d)
}
// 遺体を集めて回り、背の籠へ入れる。
export function bearer(g: Game, f: Foe, d: FoeDef, v: View) {
  steps(g, f, 1.6, 14)
  f.form['load'] ??= 3
  const list = d.blows.filter((b) => b.name !== 'hurl' || f.form['load']! > 0).map((b) => b.name)
  if (rouse(g, f, v, { pause: 1.1, lose: 11 })) {
    if (tryBlow(g, f, d, v, list)) {
      if (f.act?.name === 'hurl') f.form['load']--
      return
    }
    const t = v.target ?? f.seen
    if (t) go(g, f, d, t, { speed: d.fast, stop: 1.6 })
    return
  }
  if (f.mind === 'notice') return
  if (f.mind === 'wary') {
    search(g, f, d, d.walk)
    return
  }
  const dead = g.active.filter(
      (o) =>
        o.dead !== undefined &&
        g.tick - o.dead > 90 &&
        !o.hidden &&
        !o.still &&
        !o.form['sham'] &&
        o.layer === f.layer &&
        dist(o, f) < 30,
    ),
    body = least(dead, (o) => dist(o, f))
  if (body && f.form['load'] < 6) {
    if (go(g, f, d, body, { speed: d.walk, stop: 1.5 })) {
      f.act = { name: 'gather', t: 0, beat: [24, 10, 24], struck: [] }
      f.form['load']++
      body.hidden = true
      body.still = 'eaten'
      g.sound('cloth', f, 6, { by: f.id })
    }
    return
  }
  idle(g, f, d)
}
// 息を吐く前に喉が光る。鳴き声の間は音が分からず、背後へ回れる。
during['breath'] = (g, f, d) => {
  const h = g.state.hero,
    b = d.blows.find((o) => o.name === 'breath')!
  const s = dist(f, h)
  if (g.state.tick % 6 === 0)
    g.sound('sizzle', f, 0, { who: f.kind, far: 22, id: `breath/${f.id}` })
  if (h.layer !== f.layer || h.dead !== undefined || s > b.reach || Math.abs(h.z - f.z) > 2) return
  if (Math.abs(wrap(toward(f, h) - (f.act?.aim ?? f.facing))) > b.arc / 2 + 0.1) return
  const eye = { x: f.x, y: f.y, z: f.z + 1.1 }
  if (g.space.ray(f.layer, eye, { x: h.x, y: h.y, z: h.z + 1 }) < 0.97) return
  const before = h.stone
  h.stone = clamp(h.stone + 0.045)
  if (before < 0.5 && h.stone >= 0.5) g.say('皮膚が固まっていく')
}
export function basilisk(g: Game, f: Foe, d: FoeDef, v: View) {
  steps(g, f, 1.1, 9)
  f.form['open'] = 0
  if (rouse(g, f, v, { pause: 0.8, lose: 8 })) {
    if (f.seen && g.tick - f.seen.t > 30 && !v.heard) {
      // 目がないので、音を失うと鳴いて反響を聞く。
      const cry = d.blows.find((b) => b.name === 'cry')!
      if (ready(g, f, cry) && v.d < 14) {
        start(g, f, cry)
        g.sound('shriek', f, 20, { who: f.kind, by: f.id })
        return
      }
    }
    if (tryBlow(g, f, d, { ...v, sees: v.sees || v.d < 6 }, ['bite', 'breath', 'tail'])) return
    if (f.seen) go(g, f, d, f.seen, { speed: d.fast, stop: 1.4 })
    return
  }
  if (f.mind === 'notice') return
  if (f.mind === 'wary') {
    search(g, f, d, d.walk)
    return
  }
  idle(g, f, d)
}
during['cry'] = (g, f) => {
  f.form['open'] = 1
  // 鳴き終わる時に、近くの相手の位置を知る。
  const a = f.act!,
    h = g.state.hero
  if (
    a.t === a.beat[0] + a.beat[1] - 1 &&
    dist(f, h) < 13 &&
    h.layer === f.layer &&
    Math.abs(wrap(toward(f, h) - f.facing)) < 1.7
  ) {
    f.seen = { layer: h.layer, x: h.x, y: h.y, z: h.z, t: g.tick }
    f.target = 'hero'
    f.aware = 1
  }
}
// 床や水面の下を進み、足音の真下から出る。
// 石を敷いた床の下は掘れない。初めから石の床の下に住む者は、どこでも抜けられる。
const paved = (g: Game, f: Foe, p: { x: number; y: number }, near = 0) => {
  const laid = (q: { x: number; y: number }) =>
    ['tile', 'cobble'].includes(g.space.soil(f.layer, q.x, q.y))
  if (laid(f.home)) return false
  if (laid(p) || !near) return laid(p)
  for (let a = 0; a < 6.2; a += Math.PI / 4)
    if (laid({ x: p.x + Math.cos(a) * near, y: p.y + Math.sin(a) * near })) return true
  return false
}
// 足の下へ着いてから突き上げるまで。床が割れていくのを見て、離れられる長さにする。
export const burst = 40
// 攻撃が当たった後、次に動き出すまで地中で休む長さ。起き上がり、離れ、傷を押さえる間になる。
const sated = 2.5 * rate
// 突き上げや噛みつきの間も、よろめいている間も、体の様子は毎 tick 変わる。
export function writhe(g: Game, f: Foe) {
  const under = (f.form['deep'] ??= 1) > 0.6
  f.form['hidden'] = under ? 1 : 0
  wind((f.coil ??= []), f, f.facing, f.seed)
  // 胴は、頭が出た穴から順に地上へ出る。出ている所だけに刃が届く。
  f.form['out'] = under ? 0 : Math.min(coil.long, (f.form['out'] ?? coil.long) + 7 / rate)
  if (f.act?.struck.includes('hero')) f.form['sated'] = g.tick + sated
}
export function bowel(g: Game, f: Foe, d: FoeDef, v: View) {
  const deep = f.form['deep'] ?? 1
  const under = deep > 0.6
  if (g.tick % 13 === 0 && Math.hypot(f.vx, f.vy) > 0.5)
    g.sound(under ? 'quake' : 'crawl', f, 0, { who: f.kind, far: 26, id: `bowel/${f.id}` })
  const dig = (to: number) => {
    f.form['deep'] = clamp(deep + (to - deep > 0 ? 0.03 : -0.05))
  }
  // 半分まで傷つくと、一度だけ巣へ潜り、しばらく出てこない。
  if (f.hp < d.hp / 2 && !f.form['sore']) {
    f.form['sore'] = g.tick + 25 * rate
    f.form['wait'] = 0
    delete f.act
    g.sound('shriek', f, 24, { who: f.kind, by: f.id })
    // 逃げた穴と、そこへ引いた血を残す。倒した時は体が残るので、見分けが付く。
    Object.assign(f.form, { holeX: f.x, holeY: f.y })
    for (const p of spots(f).filter((_, i) => i % 3 === 0))
      mark(g, 'foe', { ...p, layer: f.layer, z: f.z }, 0.55)
  }
  if ((f.form['sore'] ?? 0) > g.tick) {
    if (!under) dig(1)
    if (dist(f, f.home) > 1.5) go(g, f, d, f.home, { speed: d.fast, run: true, direct: true })
    else halt(f)
    f.aware = 0
    delete f.seen
    if (f.mind !== 'idle') mood(g, f, 'idle')
    return
  }
  // 石敷きの縁に出てしまったら、体が中へ伸びる前に巣の方へ戻る。
  if (!f.act && paved(g, f, f, 1.2)) {
    f.form['wait'] = 0
    if (under) go(g, f, d, f.home, { speed: d.fast, run: true, direct: true })
    else {
      dig(1)
      halt(f)
    }
    return
  }
  if (f.aware >= 1 || f.mind === 'chase') {
    if (f.mind !== 'chase') mood(g, f, 'chase')
    const t = v.target ?? f.seen
    if (!t || (f.seen && g.tick - f.seen.t > 9 * rate)) {
      f.aware = 0.2
      mood(g, f, 'wary')
      return
    }
    // 閉じた弁や壁の向こうの相手には、体を伸ばしても届かない。
    // 縁に立つ相手も、体の長さの分だけ中へ入らないと届かない。
    const safe = paved(g, f, t, 1.6)
    const open =
      !safe &&
      g.space.ray(f.layer, { ...f, z: f.z + 0.8 }, { x: t.x, y: t.y, z: t.z + 0.9 }, 'fly') > 0.97
    if (!under) {
      // 当てた後は続けて襲わず、一度潜る。避けた時だけ、地上に残った体を打てる。
      if (f.form['sated']) {
        dig(1)
        halt(f)
        return
      }
      // 地上に出ている間が、打てる時。
      if (open && tryBlow(g, f, d, { ...v, sees: true }, ['lunge'])) return
      if (age(g, f) % 9 > 5) dig(1)
      else face(f, d, t)
      halt(f)
      if (age(g, f) % 9 > 5 && f.form['deep']! > 0.6) g.sound('collapse', f, 16, { by: f.id })
      return
    }
    if ((f.form['sated'] ?? 0) > g.tick) {
      halt(f)
      return
    }
    delete f.form['sated']
    // 足の下まで来ると、床が震えてから突き上げる。震え始めたら、相手が離れても同じ所から飛び出す。
    if (f.form['wait'] || (dist(f, t) < 1.1 && open)) {
      halt(f)
      const w = (f.form['wait'] = (f.form['wait'] ?? 0) + 1)
      if (w === 1) {
        g.sound('crack', f, 0, { who: f.kind, far: 20 })
        g.news.push({ kind: 'shake', force: 0.35, long: 20 })
      }
      if (w > burst) {
        f.form['wait'] = 0
        f.form['deep'] = 0
        f.since = g.tick
        start(g, f, { ...d.blows[0]!, beat: [5, 6, 34] })
        g.sound('crash', f, 26, { by: f.id, stuff: 'stone' })
        wreck(g, f, 1.6, 60)
      }
      return
    }
    f.form['wait'] = 0
    // 石敷きの縁で待ち、音がしなくなれば離れる。
    const ahead = Math.atan2(t.y - f.y, t.x - f.x)
    if (safe && paved(g, f, { x: f.x + Math.cos(ahead), y: f.y + Math.sin(ahead) }, 1.6)) {
      halt(f)
      f.form['balk'] = (f.form['balk'] ?? 0) + 1
      if (f.form['balk'] > 6 * rate) {
        f.form['balk'] = 0
        f.aware = 0
        delete f.seen
        mood(g, f, 'idle')
      }
      return
    }
    go(g, f, d, t, { speed: d.fast, run: true, stop: 0.6, direct: true })
    return
  }
  if (!under) dig(1)
  if (v.heard && f.seen) mood(g, f, 'wary')
  if (f.mind === 'wary') {
    search(g, f, d, d.walk)
    return
  }
  if (isNight(g.state) || f.layer) idle(g, f, d)
  else halt(f)
}
