import { writeFileSync } from 'node:fs'
import { start } from './journey'
import { generate } from '../src/world/land'
import { pos } from '../src/game/model'
import { parse } from '../src/save/check'

const g = start(generate(518), 518, '従士')
const room = g.houses.find((h) => h.id === 'D-h0')!
Object.assign(g.player, pos(room))
// 鐘の後に戻る死者が、まれに窓を破って入る。弔いの灯を置き、家の外に留める。
g.props.push({
  id: 'vigil',
  kind: 'candle',
  name: '弔いの灯',
  x: room.x - room.w / 2 + 0.6,
  y: room.y - room.h / 2 + 0.6,
  floor: room.floor,
  w: 0.2,
  h: 0.2,
  hp: 1,
  stage: 1,
  fuel: g.time + 2 * 86400,
  items: [],
})
writeFileSync('coverage/farm.json', JSON.stringify(parse(JSON.stringify(g))))
