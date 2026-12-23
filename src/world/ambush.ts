import { biome } from './biome'
import { distance, pos, type Land } from '../game/model'
import { InvalidLayout } from './alternative'
import { at } from './terrain'
import { blocked, barrier, nearby, inside } from './space'
import { audibility } from './acoustics'
import { outlet } from './rain'
import { villageVersion } from './version'
import { worldRoll } from './random'

// 西側に潜む。人間は梁を迂回し、這う個体だけが下を通る。
const crawls = [
  ['C-dead22', at(2497, 519, -1), at(2497.95, 518.85, -1)],
  ['C-dead20', at(2493, 517.15), at(2494, 517.15)],
  ['E-dead45', at(1552.5, 1594.15, -1), at(1553.5, 1594.15, -1)],
] as const

export function ambushRole(key: string) {
  if (key === 'B-dead20') return 0
  if (key === 'B-dead21') return 3
  if (crawls.some(([id]) => key === id)) return 1
  return undefined
}

export function ambush(g: Land) {
  for (const [id, from, beam] of crawls) {
    const a = g.actors.find((v) => v.id === id)!
    Object.assign(a, from, { home: pos(from), angle: 0 })
    g.props.push({
      ...beam,
      id: id + '-beam',
      name: '支柱の隙間',
      kind: 'stone',
      w: 0.3,
      h: 1.1,
      hp: 1,
      stage: 45,
      items: [],
    })
  }
  // 荷揚げ場の樋は元の通り。もう一本は軍馬が通る西門の軒下から鎖で動かせる。
  g.props.push({
    ...at(1462.7, 1528.05),
    id: 'E-gutter',
    name: '町の雨樋',
    kind: 'facility',
    w: 0.55,
    h: 0.45,
    hp: 1,
    items: [],
  })
}

export function checkAmbush(g: Land) {
  for (const [id, from, beam] of crawls) {
    const a = g.actors.find((v) => v.id === id)!
    const far = at(beam.x + 0.85, from.y, from.floor)
    const post = barrier(g, from, far)
    if (
      distance(a, from) > 0 ||
      a.name !== '這う死者' ||
      post?.name !== '支柱の隙間' ||
      post.stage !== 45 ||
      blocked(g, far) ||
      barrier(g, from, far, 'walk', true)
    )
      throw new InvalidLayout('這う死者の隙間がない ' + id)
  }
  const horse = g.actors.find((a) => a.name === '首のない軍馬')!
  const gutter = nearby(g, horse, 12).find((b) => b.id === 'E-gutter')
  if (!gutter?.hp || blocked(g, gutter)) throw new InvalidLayout('西門の雨樋の鎖がない')
  for (const open of [false, true]) {
    const drip = outlet({ ...gutter, open })
    if (
      distance(horse, drip) < 4 ||
      audibility(g, horse, { ...drip, name: '落水', radius: 12, tick: 0 }) <= 0 ||
      blocked(g, drip)
    )
      throw new InvalidLayout('西門の雨音が軍馬に届かない')
  }
}

// 伏せた姿も保存する。砦では両種、他の集落では襲撃を受けた戸口付近の候補を優先する。
export function sleepers(g: Land, seed: number) {
  for (const a of g.actors)
    if (a.id === 'B-dead20' || a.id === 'B-dead21') a.combat = { prone: true }
  for (const district of ['A', 'C', 'D', 'E', 'F']) {
    const candidates = g.actors.filter((a) => {
      if (
        !a.id.startsWith(district + '-dead') ||
        a.floor ||
        !['歩く死者', '元衛兵'].includes(a.name)
      )
        return false
      const index = Number(a.id.slice(6))
      return index >= 5 && index < 20 && !inside(g, a)
    })
    let best = Infinity,
      sleeper
    for (const a of candidates) {
      const damage = nearby(g, a, 7).some((p) => p.kind === 'door' && !p.hp)
      const u = worldRoll(seed, {
        version: villageVersion,
        regionId: district,
        placeId: a.id,
        purpose: 'prone',
        index: 0,
      })
      const score = -Math.log(1 - u) / (damage ? 4 : 1)
      if (score < best) {
        best = score
        sleeper = a
      }
    }
    if (sleeper) sleeper.combat = { prone: true }
  }
}

// 麦の中には這う死者が伏せ、古戦場では、遺体に混じって死者が寝ている。
export function hide(g: Land, seed: number) {
  for (const a of g.actors) {
    if (a.floor || !a.id.includes('-dead') || a.combat?.prone || inside(g, a)) continue
    const ground = biome(a.x, a.y)
    if (ground === 'wheat' && a.name === '歩く死者') {
      a.name = '這う死者'
      a.hp = 32
    }
    if (ground !== 'battle' || !['歩く死者', '元衛兵'].includes(a.name)) continue
    const roll = worldRoll(seed, {
      version: villageVersion,
      regionId: a.id[0]!,
      placeId: a.id,
      purpose: 'among-dead',
      index: 0,
    })
    if (roll < 0.7) a.combat = { prone: true }
  }
}
