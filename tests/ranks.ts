import type { Actor } from '../src/game/model'
import { night, start } from './journey'

export const spawn = { x: 510, y: 1510, floor: 0 }
export const input = {
  aim: { ...spawn, x: 520 },
  x: 0,
  y: 0,
  guard: false,
  attack: false,
  push: false,
  run: false,
}
export function foe(id: string, name: string, x: number, y = 0): Actor {
  const home = { ...spawn, x: spawn.x + x, y: spawn.y + y }
  return { ...home, home, hp: 60, angle: Math.PI, id, name, items: [] }
}
export function room(...actors: Actor[]) {
  return night(start({ spawn, actors, roads: [], houses: [], props: [] }, 518, '従士'), true)
}
export function line(gate = false) {
  const g = room(foe('a1', '歩く死者', 8), foe('a2', '元衛兵', 5), foe('a3', '歩く死者', 2))
  if (gate) {
    for (const side of [-1, 1])
      g.props.push({
        ...spawn,
        x: 511.1,
        y: spawn.y + side * 2.55,
        w: 0.2,
        h: 4,
        hp: 80,
        items: [],
        id: 'b' + side,
        kind: 'wall',
        name: '木壁',
      })
    g.props.push({
      ...spawn,
      x: 511.1,
      w: 0.2,
      h: 1.1,
      hp: 80,
      items: [],
      id: 'gate',
      kind: 'door',
      name: '戸',
      open: true,
    })
  }
  return g
}
