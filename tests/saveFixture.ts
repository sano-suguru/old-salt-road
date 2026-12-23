import { generate } from '../src/world/land'
import { generatorVersion } from '../src/world/version'
import { defaultQuick, stack } from '../src/game/catalog'
import { kit } from './outfit'
import type { Game } from '../src/game/model'
export function savedVillage(): Game {
  const spawn = { x: 510, y: 1510, floor: 0 }
  return {
    schemaVersion: 1,
    generatorVersion,
    template: 0,
    seed: 518,
    tick: 0,
    serial: 0,
    time: 50400,
    weather: '晴れ',
    player: {
      ...spawn,
      id: 'player',
      hp: 100,
      angle: 0,
      job: '従士',
      items: kit('従士'),
      stamina: 100,
      regen: 0,
      water: 65,
      food: 60,
      wet: 0,
      cold: 0,
      bleeding: false,
      crouch: false,
      rest: 0,
    },
    spawn,
    props: [
      {
        ...spawn,
        id: 'shelf',
        kind: 'shelf',
        name: '食器棚',
        w: 1,
        h: 1,
        hp: 20,
        items: [stack('loaf', 'bread')],
      },
    ],
    actors: [{ ...spawn, id: 'dead', name: '歩く死者', hp: 0, angle: 0, home: spawn, items: [] }],
    roads: [],
    houses: [],
    noises: [],
    shots: [],
    visited: [spawn],
    marks: [],
    quick: [...defaultQuick],
    notice: '',
    until: 0,
  }
}
// 書き出した記録として取り込む、地図まで揃った旅。
export function savedTrip(water: number) {
  const g: Game = { ...savedVillage(), ...generate(518), generatorVersion }
  g.player.job = '工兵'
  g.player.items = kit('工兵')
  Object.assign(g.player, g.spawn)
  g.time = 86400 + 9 * 3600
  g.player.items.find((s) => s.item === 'flask')!.water = water
  return JSON.stringify(g)
}
