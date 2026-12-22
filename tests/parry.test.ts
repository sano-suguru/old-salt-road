import { test, expect } from 'vitest'
import { stack } from '../src/game/catalog'
import { step } from '../src/game/simulation'
import type { Game } from '../src/game/model'
import { parse } from '../src/save/check'
import { room, foe, input } from './ranks'

function advance(g: Game, n: number) {
  for (let i = 0; i < n; i++) step(g, input)
}
function draw(g: Game, n: number) {
  for (let i = 0; i < n; i++) step(g, { ...input, guard: true })
}
function equipped(weapon: string, ammo?: string) {
  const g = room()
  const tool = { ...stack('equipped', weapon), slot: 'hand' as const }
  g.player.items = [tool, { ...stack('pack', 'bag'), slot: 'bag' }]
  if (ammo) g.player.items.push(stack('shaft', ammo))
  return { g, p: g.player, tool }
}

for (const [name, hp, reduction] of [
  ['元衛兵', 80, 0.5],
  ['黒騎士', 115, 0.75],
] as const)
  test('07A・08C　' + name + 'へ肩をかすめる矢も飛来方向で正面120度を見分ける', () => {
    for (const [weapon, ammo, damage] of [
      ['bow', 'arrow', 42],
      ['longbow', 'arrow', 58],
      ['crossbow', 'bolt', 68],
      ['javelin', undefined, 50],
    ] as const) {
      for (const side of [-1, 1]) {
        const { g } = equipped(weapon, ammo)
        draw(g, 120)
        g.actors.push({ ...foe('sentry', name, 6, side * 0.32), stun: 50, hp })
        step(g, { ...input, guard: true, attack: true })
        expect(g.shots).toHaveLength(1)
        const data = JSON.stringify(g)
        for (const turn of [-90, -60.01, -60, 0, 60, 60.01, 90, 180]) {
          const restored = parse(data)
          const target = restored.actors[0]!
          // 射手は離れ、矢が到着する前に標的の向きが変わる。
          restored.player.y += 14
          target.angle = Math.PI + (turn * Math.PI) / 180
          advance(restored, 12)
          const factor =
            Math.abs(turn) <= 60 ? 1 - reduction * (weapon === 'crossbow' ? 0.5 : 1) : 1
          expect(hp - target.hp, [weapon, turn, side].join('/')).toBe(Math.ceil(factor * damage))
        }
      }
    }
  })
