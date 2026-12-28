// 大型の敵とボスの連続した姿を PNG に並べる。行は種類・動作・個体・向き、列は時刻。
import path from 'node:path'
import { Volumes } from '../src/body/core/volume.ts'
import { giants } from '../src/body/foe/giants.ts'
import { Cast, register } from '../src/body/index.ts'
import type { Mind, Subject } from '../src/body/subject.ts'
import { shapes } from './lineup.ts'
import { render, sheet } from './preview.ts'
import { usage } from './usage.ts'

usage(`node tools/lineup-giants.ts <種類…> [--acts=slam,sweep] [--frames=8] [--k=24] [--night] [--mask] [--man]
  [--dirs=4] [--seeds=3] [--speed=1] [--turn=30] [--long=2] [--span=1.2,0.2,1] [--mind=chase] [--aloft=2.5] [--lost=legs]
  [--dead] [--hurt] [--stagger] [--form=awake:0-1,bell:1] [--size=5x4] [--foot=0.75] [--out=名前]
form の a-b は、列の初めから終わりまでに a から b へ変える。--man は大きさの目安に騎士を立たせる。`)

register(giants)
const args = process.argv.slice(2)
const has = (n: string) => args.some((a) => a === `--${n}` || a.startsWith(`--${n}=`))
const text = (n: string, d = '') =>
  args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const number = (n: string, d: number) => (has(n) ? Number(text(n)) : d)
const kinds = args.filter((a) => !a.startsWith('--'))
const all = kinds.length ? kinds : Object.keys(giants)
const acts = text('acts').split(',')
const k = number('k', 24),
  frames = number('frames', has('acts') || has('speed') || has('dead') ? 8 : 1),
  dirs = number('dirs', 1),
  seeds = number('seeds', 1),
  speed = number('speed', 0),
  turn = (number('turn', 0) * Math.PI) / 180,
  night = has('night'),
  mask = has('mask')
const [wind = 1, hit = 0.25, rest = 1] = text('span', '1,0.25,1').split(',').map(Number)
const moods: readonly Mind[] = ['idle', 'wander', 'wary', 'notice', 'chase', 'rest', 'eat', 'flee']
const mind = moods.find((q) => q === text('mind'))
const ramp = text('form')
  .split(',')
  .filter(Boolean)
  .map((p) => {
    const [name = '', v = '1'] = p.split(':')
    const [a = 1, b = a] = v.split('-').map(Number)
    return [name, a, b] as const
  })
const tiles: Uint8Array[] = []
let w = 0,
  h = 0
for (const kind of all)
  for (const act of acts)
    for (let seed = 0; seed < seeds; seed++)
      for (let dir = 0; dir < dirs; dir++) {
        const [wide = 6, tall = 5] = text('size', '6x5').split('x').map(Number)
        w = Math.round(wide * k)
        h = Math.round(tall * k)
        const long = act ? wind + hit + rest : number('long', 2)
        const cast = new Cast()
        const face = (number('face', 35) * Math.PI) / 180
        let next = 0,
          x = 0,
          y = 0,
          facing = face - turn * long * 0.5
        const lead = number('lead', 1.5),
          step = 1 / 30
        for (let t = -lead; next < frames; t += step) {
          const due = frames > 1 ? (next * long) / (frames - 1) : number('time', 0)
          const shot = t + 1e-6 >= due
          const now = shot ? due : t
          const on = now >= 0
          facing += turn * step
          x += Math.cos(facing) * speed * step
          y += Math.sin(facing) * speed * step
          const f = Math.max(0, Math.min(1, now / long))
          const s: Subject = {
            id: 'a',
            kind,
            seed: 7 + seed * 131 + number('seed', 0),
            x,
            y,
            z: 0,
            facing,
            form: Object.fromEntries(ramp.map(([n, a, b]) => [n, a + (b - a) * f])),
            ...(mind && { mind }),
            ...(act && on && { act: { name: act, t: now, wind, hit, rest } }),
            ...(has('lost') && { lost: text('lost').split(',') }),
            ...(has('dead') && on && { dead: now }),
            ...(has('hurt') && on && { hurt: now }),
            ...(has('stagger') && on && now < long * 0.7 && { stagger: long * 0.7 - now }),
            // 真下に相手がいることにする。
            ...(has('aloft') && {
              aloft: number('aloft', 2.5),
              look: { x: x + 0.3 * Math.cos(facing), y: y + 0.3 * Math.sin(facing), z: 1.5 },
            }),
            // 右後ろの灯りにつながっていることにする。
            ...(has('tied') && {
              ties: [{ x: x - 2.6, y: y + number('tied', 1.4), z: 2.76 }],
            }),
            ...(has('beat') && { beat: number('beat', 1) }),
          }
          const out = new Volumes()
          cast.draw(out, s, lead + t + 10)
          if (!shot) continue
          next++
          if (has('man')) {
            const side = number('man', 2.2) || 2.2
            cast.draw(
              out,
              {
                ...s,
                id: 'b',
                kind: 'knight',
                x: x + side * 0.8,
                y: y - side * 0.6,
                act: undefined,
                form: {},
              },
              0,
            )
          }
          const tile = render(
            shapes(out, x, y),
            w,
            h,
            k,
            ((30 + dir * 90) * Math.PI) / 180,
            {
              night,
              ground: !mask,
              ...(mask && { back: 0xc8c8c8 }),
            },
            w * number('mid', 0.5),
            h * number('foot', 0.75),
          )
          if (mask)
            for (let i = 0; i < tile.length; i += 3) {
              const empty = tile[i] === 0xc8 && tile[i + 1] === 0xc8 && tile[i + 2] === 0xc8
              if (!empty) tile.fill(0x10, i, i + 3)
            }
          tiles.push(tile)
        }
      }
const file = path.resolve('coverage/giants', `${text('out', all.join('-'))}.png`)
const cols = number(
  'cols',
  frames > 1 ? frames : dirs > 1 ? dirs : seeds > 1 ? seeds : tiles.length,
)
sheet(file, tiles, w, h, cols, number('scale', 1))
console.log(file, `${w * cols}×${h * Math.ceil(tiles.length / cols)}`)
