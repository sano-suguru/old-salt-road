import { along } from '../../world/lay/wayside.ts'
import { scene } from '../events.ts'
import { spawn } from '../foes/spawn.ts'

// 渡し場から村への道。着いた人が代わっても、同じ道を同じ眺めで歩かせない。
const cross = along('ferry-village', 0.345)
const side = (v: { x: number; y: number; turn: number }, a: number, b: number) => ({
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
