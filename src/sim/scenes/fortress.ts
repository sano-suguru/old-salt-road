import { clamp, dist, toward, turnTo, wrap } from '../../core/math.ts'
import { eyeGate } from '../../world/regions/fortress/socket.ts'
import { seat } from '../../world/regions/fortress/land.ts'
import { beam, shining, watcher } from '../bosses/eye.ts'
import { doorState, middle, setDoor, touchDoor } from '../doors.ts'
import { runner, scene } from '../events.ts'
import { mood } from '../foes/dead.ts'
import { rouse } from '../foes/doze.ts'
import type { Game } from '../game.ts'
import { isNight, rate } from '../state.ts'

// 見張りの城塞の出来事と仕掛け。
runner((g) => {
  follow(g)
  bolt(g)
  if (g.state.region !== 'fortress') return
  shift(g)
  after(g)
})
// にらむ前の溜めの間も、眼は相手を追う。最後の一息だけ止まるので、横へ避けられる。
function follow(g: Game) {
  const f = watcher(g)
  if (f?.act?.name !== 'glare') return
  const yaw = f.form['yaw'] ?? 0
  f.form['was'] = yaw
  if (f.act.t > f.act.beat[0] * 0.74) return
  const want = clamp(wrap(toward(f, g.state.hero) - f.facing), -beam.most, beam.most)
  f.form['yaw'] = turnTo(yaw, want, 1.7 / rate)
}
const gateOf = (g: Game) =>
  g.site.doors.find(
    (o) => o.kind === 'gate' && dist(middle(o), { ...middle(o), x: eyeGate.x, y: eyeGate.y }) < 1,
  )
// 骨の門の閂。外してある間だけ、広間の内側から下ろせる。楔の音で集まる敵をしばらく止める。
function bolt(g: Game) {
  const d = gateOf(g)
  if (!d) return
  const now = doorState(g, d)
  g.set('fortressUnbarred', !now.locked && now.hp > 0 ? 1 : 0)
  if (!g.flag('fortressBolt')) return
  g.set('fortressBolt', 0)
  const s = touchDoor(g, d)
  setDoor(g, d, false)
  s.locked = true
  g.sound('latch', middle(d), 9, { by: 'hero', stuff: 'wood' })
  g.say('骨の閂を下ろした。長くは持たない')
}
// 夜になると、眠っていた番が交代に起きる。角笛が先に鳴るので、隠れる間がある。
const horn = 6 * rate
function shift(g: Game) {
  const h = g.state.hero,
    at = g.flag('fortressHorn')
  if (at < 0 || h.layer) return
  if (!at) {
    if (!isNight(g.state) || Math.hypot(h.x - 1186, h.y - 188) > 34) return
    g.state.flags['fortressHorn'] = Math.max(1, g.tick)
    g.sound('horn', { layer: 0, x: 1170, y: 203, z: 26 }, 0, { far: 90 })
    g.say('兵舎で角笛が鳴った。番が交代する')
    return
  }
  if (g.tick - at !== horn) return
  g.state.flags['fortressHorn'] = -1
  const post = { layer: 0, x: 1187, y: 191, z: g.space.ground(0, 1187, 191) }
  for (const f of g.state.foes) {
    if (f.band !== 'bunk' || f.dead !== undefined || !f.form['doze']) continue
    rouse(g, f)
    f.seen = { ...post, t: g.tick }
    f.aware = 0.3
    delete f.target
    f.home = { ...post, x: post.x + (f.seed % 5) - 2, turn: Math.PI / 2 }
  }
}
function after(g: Game) {
  const f = watcher(g)
  if (g.flag('stake/fortress') && g.once('fortressStill')) {
    g.say('まぶたが下りた。頭の下で、石のきしむ音が、一度だけ止まった')
    for (const o of g.active)
      if (o.dead === undefined && o.band === 'gate' && o.mind === 'wary') mood(g, o, 'idle')
  } else if (!f && !g.flag('stake/fortress') && g.state.spent['foe/fortress/eye'])
    if (g.once('fortressFell')) g.say('眼が床へ垂れた。城内から、光が消えた')
}
// 城へ着く前に、壁の内側を横切る光で眼のいることを知らせる。
const passing = (g: Game, x: number, y: number, far: number) =>
  g.sound('gaze', { layer: 0, x, y, z: 25 }, 0, { who: 'eye', far })
scene({
  id: 'fortress/approach',
  layer: 0,
  x: 1190,
  y: 232,
  r: 11,
  if: (g) => !!watcher(g) || !g.state.spent['foe/fortress/eye'],
  beats: [
    { at: 0.5, run: (g) => passing(g, seat.x, seat.y, 110) },
    {
      at: 1.6,
      run: (g) => g.say('城壁の内側を、青白い光が横切った。塔の影が堀まで伸びて、戻った'),
    },
    {
      at: 4,
      run: (g) =>
        g.sound('shriek', { layer: 0, x: 1184, y: 209, z: 31 }, 0, { who: 'harpy', far: 60 }),
    },
  ],
})
// 中庭へ入ると、先に歩いていた死者が光を避けて衝立へ寄る。避け方を、見て覚えられる。
scene({
  id: 'fortress/ward',
  layer: 0,
  x: 1189,
  y: 199,
  r: 9,
  if: (g) => {
    const f = watcher(g)
    return !!f && shining(g, f)
  },
  beats: [
    {
      at: 0.4,
      run: (g) => g.say('光が中庭を掃いている。死者まで、衝立の陰を選んで歩く'),
    },
  ],
})
// 本丸の大広間。全員が眠る席で、杯が一つだけ倒れる。
scene({
  id: 'fortress/council',
  layer: 0,
  x: 1175,
  y: 160,
  r: 4,
  beats: [
    {
      at: 0.8,
      run: (g) =>
        g.sound('break', { layer: 0, x: 1176.6, y: 157.6, z: 23 }, 0, { stuff: 'metal', far: 12 }),
    },
    { at: 1.6, run: (g) => g.say('卓の杯が、一つだけ倒れた。誰も動かない。まだ、眠っている') },
  ],
})
// 地下牢。頭の上を、光の向きが変わる音が通る。
scene({
  id: 'fortress/novice',
  layer: 0,
  x: 1176.3,
  y: 202.4,
  r: 2.6,
  beats: [
    {
      at: 0.4,
      run: (g) =>
        g.sound('mutter', { layer: 0, x: 1176.3, y: 206, z: 23 }, 0, { who: 'walker', far: 9 }),
    },
  ],
})
