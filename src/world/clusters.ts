import { lodging } from './shelter'
import design from '../../data/design.json'
import { type Actor, type Land, type Pos, distance, pos } from '../game/model'
import { InvalidLayout } from './alternative'
import { blocked, inside } from './space'
import { at, centre } from './terrain'
import { worldRoll } from './random'
import { generatorVersion } from './version'

type Group = { center: Pos; members: Actor[] }
const districtKeys = ['A', 'B', 'C', 'D', 'E', 'F'] as const
// 08B・14。群れの一人ずつの昼の視野を半径14mの円で包む。門や塀が壊れても重ならない。
function apart(point: Pos, others: Group[]) {
  return others.every((g) => g.members.every((a) => distance(point, a) > 28))
}

export function clusters(g: Land, seed: number, residents: Actor[]) {
  const byId = new Map(g.actors.map((a) => [a.id, a]))
  const result: Group[] = []
  for (const area of districtKeys) {
    const roll = (placeId: string, purpose: string, index = 0) =>
      worldRoll(seed, { version: generatorVersion, regionId: area, placeId, purpose, index })
    const dead = (i: number) => byId.get(area + '-dead' + i)!
    const groups: Group[] = []
    const count = design.regions.find((r) => r.id === area)!.undead
    let next = area === 'A' || area === 'D' ? 5 : 0
    if (area === 'D') {
      const site = (name: string) => g.props.find((b) => b.name === name)!
      groups.push(
        { center: site('倒れた荷車'), members: [dead(20), dead(21), dead(22)] },
        { center: site('開いた墓'), members: [dead(2), dead(3)] },
      )
    }
    const { y } = centre(area)
    const streets = g.houses
      .filter(
        (h) =>
          h.id.startsWith(area + '-h') &&
          !lodging.some(([, id]) => id === h.id) &&
          distance(h, g.spawn) >= 32 &&
          !['教会', '施療棟'].includes(h.name),
      )
      .map((h) => ({
        h,
        weight:
          -Math.log(1 - roll(h.id, 'group')) /
          (h.history === 'raid' ? 12 : h.history === 'moved' ? 2 : 1),
      }))
      .toSorted((a, b) => a.weight - b.weight || (a.h.id < b.h.id ? -1 : a.h.id > b.h.id ? 1 : 0))
    for (const { h } of streets) {
      if (groups.length >= 4 || next >= Math.min(20, count / 2 - 1)) break
      if (groups.length >= 2 && h.history !== 'raid') continue
      const n = Math.min(5, Math.ceil(count / 2) - next)
      const points: Pos[] = []
      const side = Math.sign(y - h.y)
      for (const [i, offset] of [-3.75, 2.5, -1.8, 4.6, 0.9].entries()) {
        const d = 5.4 + roll(h.id, 'steps', i) * 1.33
        const point = at(h.x + offset + roll(h.id, 'scatter', i) * 0.6, h.y + side * d)
        if (
          !apart(point, groups) ||
          inside(g, point) ||
          blocked(g, point, 0.48) ||
          residents.some((a) => Math.abs(a.x - point.x) < 1 && distance(a, point) < 1)
        )
          continue
        points.push(point)
        if (points.length === n) break
      }
      if (points.length < 2) continue
      const members = points.map((p) => {
        const actor = dead(next++)
        Object.assign(actor, p, { home: pos(p) })
        return actor
      })
      groups.push({ center: pos(h), members })
    }
    if (groups.length < 2) throw new InvalidLayout(area + 'の群れの候補不足')
    result.push(...groups)
  }
  return result
}

export function checkClusters(groups: Group[]) {
  for (const [i, group] of groups.entries()) {
    const earlier = groups.slice(0, i)
    for (const a of group.members) {
      const d = distance(a, group.center)
      if (d < 3 || d > 9 || !apart(a, earlier))
        throw new InvalidLayout('群れの初期索敵範囲が重なる ' + a.id)
    }
  }
}
