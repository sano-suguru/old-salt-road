import { writeFileSync } from 'node:fs'
import { start } from '../src/game/simulation'
import { generate } from '../src/world/land'
import { pos } from '../src/game/model'
import { parse } from '../src/save/check'

const g = start(generate(518), 518, '従士')
const room = g.houses.find((h) => h.id === 'D-h0')!
Object.assign(g.player, pos(room))
writeFileSync('coverage/farm.json', JSON.stringify(parse(JSON.stringify(g))))
