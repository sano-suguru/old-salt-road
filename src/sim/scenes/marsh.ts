import { dist } from '../../core/math.ts'
import { chip, drain, flood, gap } from '../../world/regions/marsh/land.ts'
import { fallen, regather, strain } from '../bosses/congregation.ts'
import { runner, scene } from '../events.ts'
import { mood } from '../foes/dead.ts'
import { spawn } from '../foes/spawn.ts'
import type { Game } from '../game.ts'
import { daylight } from '../lamps.ts'
import { isNight, rate, type Foe } from '../state.ts'

// 水門が開くと marshLow が立ち、水が引ききると marshDry が立つ。水が満ちていない間は marshEbb が立つ。
// 閉じると marshDry がすぐ消え、底の道の物を片付けてから水が満ちる。
const pace = 50,
  rise = 0.52
const gate = { layer: 0, x: 791, y: 566, z: 4 }
function tide(g: Game) {
  const { state } = g,
    open = g.flag('marshLow') > 0,
    now = state.levels[flood.name] ?? flood.high,
    want = open ? flood.low : flood.high
  if (!open && g.flag('marshDry')) g.set('marshDry', 0)
  if (now === want) {
    if (!open) g.set('marshEbb', 0)
    if (!open || g.flag('marshDry')) return
    g.flood(drain.name, drain.low)
    g.set('marshDry')
    g.sound('gurgle', gate, 0, { far: 70 })
    return
  }
  if (state.tick % pace) return
  g.set('marshEbb')
  const to = open ? Math.max(want, now - rise) : Math.min(want, now + rise)
  // 抜けている間は、水路を深く速い水が流れる。
  if (open && now === flood.high) g.flood(drain.name, drain.high)
  g.flood(flood.name, Math.abs(to - want) < 0.05 ? want : to)
  if (!open && to + rise >= want) g.flood(drain.name, drain.dry)
  g.sound('pour', gate, 0, { far: 80 })
  if (dist(state.hero, gate) < 40) g.news.push({ kind: 'shake', force: 0.16, long: pace })
}
// 名を読み上げた後は、村の死者が追わなくなる。傷つけた者だけは振り向く。
const drowned = (f: Foe) =>
  f.dead === undefined &&
  (f.kind === 'drowned' || (f.kind === 'walker' && dist(f.home, { x: 764, y: 562 }) < 48))
function named(g: Game) {
  const h = g.state.hero
  // 読み上げる声は遠くまで届き、終わるまで寄せ続ける。
  const reading = h.task?.act === 'deed' && h.task.target === 'act/marsh/read'
  if (reading && h.task!.t % 130 === 60) g.sound('toll', h, 44, { by: 'hero', vary: 0.2 })
  if (!g.flag('marshNamed')) return
  for (const f of g.active) {
    if (!drowned(f) || g.tick - f.hurt < 12 * rate) continue
    if (f.mind !== 'chase' && f.mind !== 'notice' && f.mind !== 'wary') {
      f.aware = 0
      continue
    }
    if (h.held?.by === f.id) continue
    f.aware = 0
    delete f.seen
    delete f.target
    mood(g, f, 'wander')
  }
}
runner((g) => {
  const { hero } = g.state,
    { task } = hero
  // 完了時には task が消える。その直前に最後の一打を合わせ、8本とも手元で鳴らす。
  if (task?.target === 'act/marsh/boardwalk' && (task.need - task.t) % 24 === 1)
    g.sound('nail', hero, 17, { by: 'hero', stuff: 'wood' })
  tide(g)
  named(g)
  regather(g)
  strain(g)
  if (g.tick % 15 === 0 && !g.flag('congregationDown'))
    if (g.state.foes.some((f) => f.kind === 'congregation' && f.dead !== undefined)) fallen(g)
})
const send = (g: Game, kind: string, x: number, y: number, to?: { x: number; y: number }) => {
  const z = g.space.ground(0, x, y),
    f = spawn(g, kind, { layer: 0, x, y, z, turn: 0 }, { passing: true })
  if (to) {
    f.seen = { layer: 0, ...to, z: g.space.ground(0, to.x, to.y), t: g.tick }
    f.aware = 0.7
    f.mind = 'wary'
  }
  return f
}
// 鬼火が浮かぶ頃に一度だけ、板が軋んで欠ける。水音の主は主人公ではない。
scene({
  id: 'marshChip',
  ...gap,
  r: 8,
  if: (g) => !g.flag('marshWalk') && daylight(g.state.time) < 0.4,
  beats: [
    { at: 0, run: (g) => g.sound('creak', chip, 0, { far: 14 }) },
    {
      at: chip.fall,
      run: (g) => {
        if (!g.flag('marshWalk'))
          g.sound('splash', chip.splash, 5.5, { by: 'boardwalk', who: 'boardwalk', far: 15 })
      },
    },
  ],
})
// 初めて水を抜いた時、巻き上げ機の音へ沼の底から歩いてくる。
scene({
  id: 'marshEbb',
  layer: 0,
  x: 800,
  y: 560,
  r: 30,
  if: (g) => g.flag('marshDry') > 0 && !g.flag('marshNamed'),
  beats: [
    { at: 0, run: (g) => g.sound('hush', g.state.hero, 0, { far: 30 }) },
    {
      at: 1.2,
      run: (g) => {
        for (const [i, [x, y]] of (
          [
            [782, 556],
            [779, 559],
            [776.4, 557.4],
            [781, 562],
            [774, 561],
            [778, 553.6],
            [771, 559],
            [783.4, 559.6],
            [773, 556],
          ] as const
        ).entries())
          send(g, i % 3 === 2 ? 'walker' : 'drowned', x, y, { x: 797 + (i % 3), y: 560 + (i % 2) })
        g.sound('moan', { ...gate, x: 780, y: 558 }, 0, { who: 'drowned', far: 50 })
      },
    },
    { at: 3, run: (g) => g.sound('moan', { ...gate, x: 774 }, 0, { who: 'drowned', far: 60 }) },
  ],
})
// 塔に入ると、水の下の顔が窓を見上げる。
scene({
  id: 'marshFaces',
  layer: 0,
  x: 762.6,
  y: 545,
  r: 2.6,
  if: (g) => g.state.hero.z > 7 && !g.flag('marshLow') && !g.flag('marshNamed'),
  beats: [
    {
      at: 0,
      run: (g) => {
        for (const [x, y] of [
          [766.4, 551.4],
          [768.6, 553],
          [765.6, 554.4],
          [770.4, 550.8],
          [768, 555.4],
        ] as const) {
          const f = send(g, 'drowned', x, y)
          f.facing = f.home.turn = Math.atan2(545 - y, 762.6 - x)
          f.form['fixed'] = 1
          delete f.passing
        }
      },
    },
    {
      at: 1,
      run: (g) => {
        g.sound('whisper', { layer: 0, x: 767, y: 552, z: 5 }, 0, { who: 'drowned', far: 26 })
        g.say('水の下から、いくつもの顔が塔を見上げている')
      },
    },
  ],
})
scene({
  id: 'marshNave',
  layer: 0,
  x: 756,
  y: 545.4,
  r: 4.6,
  indoors: true,
  if: (g) => g.state.hero.z < 4 && g.flag('marshDry') > 0,
  beats: [
    { at: 0, run: (g, p) => g.sound('hush', p, 0, { far: 18 }) },
    {
      at: 0.8,
      run: (g, p) => {
        g.sound('whisper', p, 0, { who: 'drowned', stuff: 'prayer', far: 20 })
        g.say('死者たちが、水の引いた祭壇で、楔へ向かって祈り続けている')
      },
    },
  ],
})
// 楔を打ち終えると、村の全員が礼拝堂へ帰ってくる。
scene({
  id: 'marshHome',
  layer: 0,
  x: 757,
  y: 547,
  r: 12,
  if: (g) => g.state.stakes.includes('marsh') && !g.flag('marshNamed'),
  beats: [
    { at: 3, run: (g) => g.sound('toll', { layer: 0, x: 762, y: 545, z: 9 }, 0, { far: 60 }) },
    {
      at: 4.4,
      run: (g) => {
        for (const [i, [x, y]] of (
          [
            [749, 562],
            [751.4, 564],
            [755, 561.4],
            [757, 563.6],
            [768, 561],
            [770.6, 558],
            [745.6, 560.4],
            [748.6, 558.6],
            [766.6, 563.4],
            [752.8, 559.8],
            [773, 560.4],
            [747, 565.4],
          ] as const
        ).entries())
          send(g, i % 4 === 3 ? 'walker' : 'drowned', x, y, { x: 756, y: 549.6 })
        // 壁が破れた後は、戸を閉めても防げないことを先に知らせる。
        g.say(
          g.flag('chapelBroken')
            ? '鐘のない塔が鳴った。破れた西の壁へ、足音が帰ってくる'
            : '鐘のない塔が鳴った。通りから、足音が帰ってくる',
        )
      },
    },
  ],
})
// マティスの数。沈んだ者の数は、夜ごとに変わる。
scene({
  id: 'marshCount',
  layer: 0,
  x: 743.2,
  y: 580.9,
  r: 9,
  if: (g) =>
    isNight(g.state) &&
    !g.flag('marshLow') &&
    g.state.folk.mathis.place === 'marsh' &&
    g.state.folk.mathis.met,
  beats: [
    { at: 0.5, run: (g) => g.say('「……203。204。……205」') },
    {
      at: 1,
      run: (g) => {
        for (const [x, y] of [
          [751.4, 584],
          [753.8, 577.6],
        ] as const)
          g.sound('bubble', { layer: 0, x, y, z: 5 }, 0, { far: 24 })
      },
    },
    {
      at: 5,
      run: (g) => {
        if (!g.flag('marshNine')) g.say('「今夜も、9人足りない」')
      },
    },
  ],
})
