import { dist, toward } from '../../core/math.ts'
import { roost } from '../../world/regions/city/belfry.ts'
import { stroll } from '../bosses/knell.ts'
import { runner, scene } from '../events.ts'
import { spawn } from '../foes/spawn.ts'
import { isNight } from '../state.ts'

// ローデンの都の出来事と仕掛け。
runner((g) => {
  stroll(g)
  husband(g)
})
// ベルタの夫。鎖の長さより先へは出られない。
const chain = 1.5
function husband(g: Parameters<typeof stroll>[0]) {
  const f = g.state.foes.find((o) => o.seat === 'foe/city/husband')
  if (!f || f.hidden) return
  if (g.flag('husbandRest')) {
    // 寝台に寝かせた姿は、置いた物の側で描く。
    f.hidden = true
    f.dead ??= g.tick
    f.still = 'nailed'
    return
  }
  if (f.dead !== undefined) {
    g.set('husbandRest')
    f.still = 'nailed'
    return
  }
  const far = dist(f, f.home)
  if (far <= chain) return
  const a = toward(f.home, f)
  f.x = f.home.x + Math.cos(a) * chain
  f.y = f.home.y + Math.sin(a) * chain
  f.vx = f.vy = 0
  if (g.tick % 40 === 0) g.sound('chain', f, 6, { by: f.id })
}
// 西の門。くぐった所で、誰も鳴らしていないはずの鐘が一度だけ鳴る。
scene({
  id: 'city/gate',
  layer: 0,
  x: 919.6,
  y: 321,
  r: 7,
  beats: [
    { at: 0.6, run: (g, p) => g.sound('bell', { ...p, x: roost.x, y: roost.y }, 0, { far: 160 }) },
    { at: 4.2, run: (g, p) => g.sound('doorShut', { ...p, x: 924, y: 334 }, 0, { far: 30 }) },
  ],
})
// 仕立屋の前。二階の影が窓を離れ、少し遅れて戸の内側で足音が止まる。
scene({
  id: 'city/tailor',
  layer: 0,
  x: 932.6,
  y: 349.4,
  r: 4.4,
  if: (g) => !isNight(g.state),
  beats: [
    {
      at: 0.3,
      run: (g, p) => g.sound('creak', { ...p, x: 927, y: 352, z: p.z + 3 }, 0, { far: 16 }),
    },
    {
      at: 1.8,
      run: (g, p) => g.sound('step', { ...p, x: 928, y: 351 }, 0, { far: 14, stuff: 'wood' }),
    },
    {
      at: 2.3,
      run: (g, p) => g.sound('step', { ...p, x: 929, y: 350.4 }, 0, { far: 14, stuff: 'wood' }),
    },
    { at: 5.5, run: (g, p) => g.sound('latch', { ...p, x: 930, y: 350 }, 0, { far: 14 }) },
  ],
})
// 処刑場。首のない列が一つ進み、台の上で刃の落ちる音だけがする。
scene({
  id: 'city/gallows',
  layer: 0,
  x: 984,
  y: 375,
  r: 9,
  beats: [
    {
      at: 1,
      run: (g, p) => g.sound('step', { ...p, x: 984, y: 371 }, 0, { far: 18, stuff: 'wood' }),
    },
    { at: 3, run: (g, p) => g.sound('chop', { ...p, x: 984.2, y: 370.8 }, 0, { far: 34 }) },
    {
      at: 4,
      run(g, p) {
        const x = 985.6,
          y = 375.8
        spawn(g, 'severed', { ...p, x, y, z: g.space.ground(0, x, y), turn: 1.4 })
      },
    },
  ],
})
// 大聖堂の中。外の祈りが一斉に止む。何も入っては来ない。
scene({
  id: 'city/hush',
  layer: 0,
  x: 992.2,
  y: 338,
  r: 3.4,
  indoors: true,
  beats: [
    { at: 0.5, run: (g, p) => g.sound('hush', { ...p, y: 350 }, 0, { far: 30 }) },
    { at: 4, run: (g, p) => g.sound('pound', { ...p, y: 349.6 }, 0, { far: 34 }) },
    {
      at: 9,
      run: (g, p) =>
        g.sound('mutter', { ...p, y: 352 }, 0, { who: 'walker', stuff: 'prayer', far: 30 }),
    },
  ],
})
