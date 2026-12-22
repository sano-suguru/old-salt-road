import { pos, sound, type Land } from '../src/game/model'
import { start, step } from '../src/game/simulation'
import { listen } from '../src/view/audio'
import { blocked } from '../src/world/space'

export const marks = [
  [1, 583, 1486],
  [2, 1464, 1530],
  [3, 591, 1499],
  [4, 2497.75, 1611.4],
  [7, 450.4, 460],
  [9, 1481.85, 396],
  [10, 467, 463],
  [11, 442, 477],
  [12, 1480, 392],
  [13, 1466, 1531],
  [15, 2507.29, 512.35],
  [16, 2502, 1608.2],
] as const
export function warning(land: Land, mark: (typeof marks)[number]) {
  const [id, x, y] = mark
  const foe = land.actors.find((a) => a.id === 'm' + id)!
  const g = start(
    structuredClone({
      ...land,
      actors: [foe],
      props: land.props.filter((p) => Math.abs(p.x - x) < 80 && Math.abs(p.y - y) < 80),
    }),
    518,
    '従士',
  )
  const a = g.actors[0]!
  const p = g.player
  g.time = (id === 12 ? 15 : 21) * 3600
  Object.assign(p, { x, y, floor: a.floor })
  const obstacle = blocked(g, p)
  if (obstacle) throw Error(a.name + 'の足場 ' + JSON.stringify(obstacle))
  a.angle = Math.atan2(y - a.y, x - a.x)
  if (id === 2) sound(g, p, '着弾', 14)
  const input = { x: 0, y: 0, attack: false, guard: false, push: false, run: false, aim: pos(a) }
  for (let i = 0; i < 400; i++) {
    step(g, input)
    if (!a.windup || a.combat?.special === 'shift' || a.combat?.special === 'warn') continue
    const windup = a.windup
    const angle = 30
    const caption = listen(g, angle, 0, 0, true)
    for (let j = 0; j < Math.floor(windup / 2); j++) step(g, input)
    if (!caption || caption !== listen(g, angle, 0, 0, true)) throw Error(a.name + ' ' + caption)
    return { g, a, caption, windup, angle }
  }
  throw Error(JSON.stringify(a))
}
