import type { Land, Noise, Pos } from '../game/model'
import { intercept, isChannel, waistHigh, lowPass, nearby } from './space'

const distance = (a: Pos, b: Pos) =>
  a.floor === b.floor ? Math.hypot(a.x - b.x, a.y - b.y) : Infinity
// 格子の棒は刃と矢を止めても音は遮らない。
function direct(g: Land, a: Pos, b: Pos) {
  const d = distance(a, b)
  let attenuation = d
  for (const part of nearby(
    g,
    { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, floor: a.floor },
    d / 2 + 0.001,
  )) {
    if (!part.hp) continue
    const panel = (part.kind === 'door' && !part.open) || (part.kind === 'window' && part.barred)
    // 松明、瓦礫、荷など音に影響しない物には線分を引かない。
    if (!panel && part.kind !== 'wall' && part.kind !== 'stone') continue
    if (isChannel(part) || waistHigh(part) || lowPass(part) || intercept(a, b, part) === Infinity)
      continue
    if (panel) attenuation += 5
    if (part.kind === 'stone' && part.name === '石柱') {
      // 独立した柱では最寄りの角を回る。石壁や戸の向こうへは飛び越えない。
      let shortest = Infinity
      for (const u of [-1, 1])
        for (const v of [-1, 1]) {
          const corner = {
            x: part.x + (u * part.w) / 2,
            y: part.y + (v * part.h) / 2,
            floor: a.floor,
          }
          shortest = Math.min(shortest, distance(a, corner) + distance(corner, b))
        }
      attenuation += Math.max(0, shortest - d)
    } else if ((part.kind === 'stone' && !part.name.includes('格子')) || part.kind === 'wall')
      return Infinity
  }
  return attenuation
}
export function soundPath(g: Land, a: Pos, n: Noise) {
  let via: Pos | undefined
  const d = distance(a, n)
  if (d > n.radius) return { margin: -Infinity, via }
  let cost = direct(g, a, n)
  if (cost === Infinity) {
    for (const door of nearby(g, a, n.radius)) {
      if (door.kind !== 'door' || distance(a, door) + distance(n, door) > n.radius) continue
      const length = direct(g, a, door) + direct(g, door, n) - (!door.open && door.hp ? 5 : 0)
      if (length < cost) {
        cost = length
        via = door
      }
    }
  }
  return { margin: n.radius - cost, via }
}

export function audibility(g: Land, a: Pos, n: Noise) {
  return soundPath(g, a, n).margin
}
