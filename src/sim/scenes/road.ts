import { dist } from '../../core/math.ts'
import { along } from '../../world/lay/wayside.ts'
import { runner, scene } from '../events.ts'
import { wend } from '../foes/thatcher.ts'
import { spawn } from '../foes/spawn.ts'
import type { Game } from '../game.ts'
import type { Foe } from '../state.ts'

// 地域の間の長い道。道ごとに違う出来事を一つ置き、歩くだけの時間を続けさせない。
type Spot = { x: number; y: number; turn: number }
// 主人公が進んでいる側を正として、画面の外の少し先に立たせる。
const ahead = (g: Game, v: Spot) => (abreast(g, v) > 0 ? -1 : 1)
// 道に沿って測った、主人公のいる所。
const abreast = (g: Game, v: Spot) =>
  (g.state.hero.x - v.x) * Math.cos(v.turn) + (g.state.hero.y - v.y) * Math.sin(v.turn)
// 列が見える所まで来た時に、一度だけ文を出す。
const sighted = (band: string) => (g: Game) =>
  g.active.some((f) => f.band === band && f.mind === 'work' && dist(f, g.state.hero) < 11)
const place = (
  g: Game,
  kind: string,
  v: Spot,
  a: number,
  b: number,
  turn: number,
  o?: Partial<Foe>,
) => {
  const at = side(v, a, b)
  return spawn(g, kind, { layer: 0, ...at, z: g.space.ground(0, at.x, at.y), turn }, o)
}
runner(wend)
// 渡し場から村への道。着いた人が代わっても、同じ道を同じ眺めで歩かせない。
const cross = along('ferry-village', 0.345)
const side = (v: Spot, a: number, b: number) => ({
  x: v.x + a * Math.cos(v.turn) - b * Math.sin(v.turn),
  y: v.y + a * Math.sin(v.turn) + b * Math.cos(v.turn),
})
scene({
  id: 'road/mourners',
  layer: 0,
  ...cross,
  r: 19,
  beats: [
    {
      at: 0,
      run(g, p) {
        // 葬列が道を横切り、祈りの姿勢のまま行き来する。
        g.sound('bell', { ...p, ...side(cross, 0, -9) }, 0, { far: 60 })
        for (let i = 0; i < 5; i++) {
          const at = side(cross, (i % 2) * 0.9, -7 - i * 1.5)
          spawn(
            g,
            i === 4 ? 'headless' : 'walker',
            { ...p, ...at, z: g.space.ground(0, at.x, at.y), turn: cross.turn + Math.PI / 2 },
            {
              routine: i < 2 ? 'carry' : 'queue',
              rounds: [side(cross, (i % 2) * 0.9, 15 - i * 1.5), at],
              band: 'mourners',
            },
          )
        }
      },
    },
    { at: 7, run: (g, p) => g.sound('bell', { ...p, ...side(cross, 0, 2) }, 0, { far: 60 }) },
  ],
})
const behind = along('ferry-village', 0.16),
  start = along('ferry-village', 0.03)
scene({
  id: 'road/followed',
  layer: 0,
  ...behind,
  r: 9,
  if: (g) => g.state.hero.nth > 1,
  beats: [
    { at: 0, run: (g, p) => g.sound('howl', { ...p, ...start }, 0, { who: 'hound', far: 80 }) },
    {
      at: 3,
      run(g, p) {
        for (const b of [-3, 3]) {
          const at = side(start, 0, b)
          const f = spawn(g, 'hound', {
            ...p,
            ...at,
            z: g.space.ground(0, at.x, at.y),
            turn: start.turn,
          })
          f.aware = 0.6
          f.seen = { ...g.state.hero, t: g.tick }
        }
      },
    },
  ],
})

// 村から古戦場への道。死者が、隊列のまま丘へ帰っていく。
const files = along('village-field', 0.13)
scene({
  id: 'road/files',
  layer: 0,
  ...files,
  r: 12,
  beats: [
    {
      at: 0,
      run(g, p) {
        g.sound('horn', { ...p, ...side(files, 60, 0) }, 0, { far: 140, vary: 0.4 })
        for (let i = 0; i < 6; i++)
          place(g, i ? 'walker' : 'armored', files, 21 - i * 1.7, (i % 2) * 1.1 - 4.5, files.turn, {
            routine: i % 3 === 1 ? 'carry' : 'queue',
            rounds: [side(files, 74 - i * 1.7, (i % 2) * 1.1 - 4.5)],
            band: 'files',
          })
      },
    },
  ],
})
scene({
  id: 'road/filesSeen',
  layer: 0,
  ...files,
  r: 90,
  if: sighted('files'),
  beats: [{ at: 0, run: (g) => g.say('死者の列が、足並みを揃えて南へ帰っていく') }],
})
// 古戦場から沼への道。水から離れた所に、濡れた馬がいる。
const wet = along('field-marsh', 0.6)
scene({
  id: 'road/wet',
  layer: 0,
  ...wet,
  r: 16,
  beats: [
    {
      at: 0,
      run(g) {
        const a = ahead(g, wet)
        place(g, 'kelpie', wet, a * 13, 1.6, wet.turn + (a > 0 ? Math.PI : 0))
      },
    },
    { at: 1, run: (g, p) => g.sound('whinny', { ...p, ...wet }, 0, { who: 'kelpie', far: 40 }) },
    {
      at: 4,
      run: (g) => g.say('鞍を付けた馬が、道の真ん中で待っている。乾いた土に、水が滴っている'),
    },
  ],
})
// 村から都への道。獲物を追う猟犬が、目の前を横切る。
const chase = along('village-city', 0.5)
scene({
  id: 'road/chase',
  layer: 0,
  ...chase,
  r: 10,
  beats: [
    {
      at: 0,
      run(g, p) {
        const a = abreast(g, chase) + ahead(g, chase) * 5
        g.sound('howl', { ...p, ...side(chase, a, -34) }, 0, { who: 'hound', far: 80 })
        for (const [i, b] of [-14, -16.5].entries())
          place(g, 'hare', chase, a + i * 1.4, b, chase.turn + Math.PI / 2, {
            mind: 'flee',
            form: { way: chase.turn + Math.PI / 2 },
          })
      },
    },
    {
      at: 1.6,
      run(g) {
        const a = abreast(g, chase) + ahead(g, chase) * 5
        for (const b of [-17, -20, -24]) {
          const f = place(g, 'hound', chase, a + b * 0.1, b, chase.turn + Math.PI / 2)
          // 兎の逃げた先を追い、途中で主人公に気づく。
          f.aware = 0.6
          const to = side(chase, a, 12)
          f.seen = { layer: 0, ...to, z: g.space.ground(0, to.x, to.y), t: g.tick }
        }
      },
    },
  ],
})
// 鉱山から森への道。遠吠えが左右から近づき、最後だけ、すぐ後ろで止む。
const howls = along('mine-forest', 0.34)
scene({
  id: 'road/howls',
  layer: 0,
  ...howls,
  r: 12,
  beats: [
    { at: 0, run: (g, p) => cry(g, p, 20, -60) },
    { at: 3.4, run: (g, p) => cry(g, p, -10, 46) },
    { at: 6.6, run: (g, p) => cry(g, p, 4, -28) },
    { at: 8, run: (g) => g.say('遠吠えが、道の両側で答え合っている。少しずつ、間が短くなる') },
    {
      at: 9.4,
      run(g) {
        const a = -ahead(g, howls) * 20
        for (const b of [-7, 7]) {
          const f = place(g, 'wolf', howls, a, b, howls.turn)
          f.aware = 0.6
          f.seen = { ...g.state.hero, t: g.tick }
        }
      },
    },
  ],
})
const cry = (g: Game, p: { layer: number; z: number }, a: number, b: number) =>
  g.sound('howl', { ...p, ...side(howls, a, b) }, 0, { who: 'wolf', far: 110 })
// 鉱山から花の丘への道。裸足の巡礼が、生きている者に構わず歩き続ける。
const pilgrims = along('mine-flower', 0.36)
scene({
  id: 'road/pilgrims',
  layer: 0,
  ...pilgrims,
  r: 34,
  beats: [
    {
      at: 0,
      run(g, p) {
        g.sound('bell', { ...p, ...side(pilgrims, 6, 0) }, 0, { far: 60 })
        for (let i = 0; i < 7; i++)
          place(g, 'walker', pilgrims, 6 - i * 1.5, 3.4, pilgrims.turn, {
            routine: i % 2 ? 'queue' : 'pray',
            rounds: [side(pilgrims, 90 - i * 1.5, 3.4)],
            band: 'pilgrims',
          })
      },
    },
    {
      at: 3,
      run: (g) => g.say('裸足の列が、花の咲く方へ歩いていく。足の裏の土から、芽が出ている'),
    },
  ],
})
// 沼から鉱山への道。足の下を掘る音が付いてきて、止まった所から坑夫が這い出る。
const dug = along('marsh-mine', 0.52)
const below = (g: Game) => g.sound('pick', g.state.hero, 0, { far: 14, stuff: 'stone', by: '' })
scene({
  id: 'road/dug',
  layer: 0,
  ...dug,
  r: 13,
  beats: [
    { at: 0, run: below },
    { at: 1, run: below },
    { at: 2, run: below },
    {
      at: 2.6,
      run: (g) => g.say('足の下で、鶴嘴の音がする。歩けば付いてきて、止まれば止まる'),
    },
    { at: 3.6, run: below },
    { at: 4.4, run: below },
    { at: 5, run: below },
    {
      at: 7,
      run(g) {
        const a = abreast(g, dug),
          to = ahead(g, dug)
        for (const [far, b] of [
          [4.6, -1.4],
          [5.4, 1.6],
          [-4.4, 0.4],
        ] as const) {
          const f = place(g, 'walker', dug, a + to * far, b, dug.turn, { rise: 0 })
          f.aware = 1
          f.mind = 'notice'
          f.target = 'hero'
          f.seen = { ...g.state.hero, t: g.tick }
          g.sound('dig', f, 0, { far: 24, by: f.id })
        }
      },
    },
  ],
})
// 古戦場から花の丘への長い道。鞍だけの馬が走り抜け、首のない乗り手が後を追って歩く。
const rider = along('field-flower', 0.51)
const over = rider.turn + Math.PI / 2
scene({
  id: 'road/rider',
  layer: 0,
  ...rider,
  r: 12,
  beats: [
    {
      at: 0,
      run: (g, p) =>
        g.sound('whinny', { ...p, ...side(rider, 0, -36) }, 0, { who: 'charger', far: 80 }),
    },
    {
      at: 1.6,
      run(g) {
        const a = abreast(g, rider) + ahead(g, rider) * 5.5
        place(g, 'charger', rider, a, -22, over, { form: { way: over, charge: 170 } })
      },
    },
    {
      at: 5,
      run(g) {
        const a = abreast(g, rider) + ahead(g, rider) * 6
        place(g, 'headless', rider, a, -17, over, {
          routine: 'queue',
          rounds: [side(rider, a, 34)],
          band: 'rider',
        })
      },
    },
  ],
})
scene({
  id: 'road/riderSeen',
  layer: 0,
  ...rider,
  r: 40,
  if: sighted('rider'),
  beats: [{ at: 0, run: (g) => g.say('首のない乗り手が、走り去った馬を、歩いて追っていく') }],
})
// 城塞から森への道。何も現れない。同じ声が、道の両側から呼ぶ。
const called = along('fortress-forest', 0.7)
scene({
  id: 'road/called',
  layer: 0,
  ...called,
  r: 11,
  beats: [
    { at: 0, run: (g, p) => call(g, p, -11) },
    { at: 0.8, run: (g) => g.say('木立の奥から「こっちだ」と呼ばれた。生きている人の声だ') },
    { at: 6, run: (g, p) => call(g, p, 11) },
    {
      at: 6.8,
      run: (g) => g.say('道の反対側からも「こっちだ」と呼ぶ。声も、息を継ぐ所も、同じだ'),
    },
    { at: 11, run: (g, p) => g.sound('hush', { ...p, ...called }, 0, { far: 40, by: '' }) },
  ],
})
const call = (g: Game, p: { layer: number; z: number }, b: number) =>
  g.sound('whisper', { ...p, ...side(called, abreast(g, called), b) }, 0, {
    who: 'caller',
    far: 30,
    by: '',
  })
