// pnpm exec vite build --ssr tests/combat-cost.ts --outDir coverage/combat
// nice -n 15 node coverage/combat/combat-cost.js
// 戦闘のCPU時間だけを計測。位置の異なる地図で同じ入力と時刻を再生し、
// 区切りごとの全個体・音・弾・プレイヤーと終了時の地形を照合する。
import { createHash } from 'node:crypto'
import { fight } from '../src/game/combat'
import { pos, sound } from '../src/game/model'
import { start } from '../src/game/simulation'
import { generate } from '../src/world/land'
import { at } from '../src/world/terrain'

const period = Number(process.env.OSR_TICKS ?? 12000)
if (!Number.isInteger(period) || period < 300 || period % 300)
  throw new Error('OSR_TICKS は正の300の倍数')
for (const [name, seed, x, y, loud] of [
  ['石橋村', 518, 510, 1510, false],
  ['農家', 3456, 511, 1502, false],
  ['道中', 106, 1120, 585, false],
  ['砦', 71, 1480, 390, true],
  ['西門', 14, 1465, 1530, true],
] as const) {
  const g = start(generate(seed), seed, '従士')
  Object.assign(g.player, at(x, y))
  const input = { aim: at(x + 10, y), guard: false, attack: false, push: false }
  const hash = createHash('sha256')
  let cpu = 0
  for (let next = 0; next < period; next += 300) {
    const begin = process.threadCpuUsage()
    for (let i = 0; i < 300; i++) {
      ++g.tick
      while (g.noises[0] && g.noises[0].tick < g.tick - 30) g.noises.shift()
      if (loud && g.tick % 301 === 1) sound(g, pos(g.player), '鐘', 32)
      if (loud && g.tick % 512 === 0) g.player.y = y + (g.tick % 1024 ? 1 : -1)
      input.attack = loud && g.tick % 91 === 0
      // 攻撃が続く負荷試験。生活・復活処理は計測せず、死亡後も敵の前に留まる。
      if (!g.player.hp) g.player.hp = 100
      fight(g, input)
      g.time = (Math.round(g.time * 5) + 4) / 5
    }
    const elapsed = process.threadCpuUsage(begin)
    cpu += elapsed.user + elapsed.system
    hash.update(JSON.stringify([g.actors, g.player, g.noises, g.shots, g.serial]))
  }
  hash.update(JSON.stringify(g.props))
  console.log(name, seed, g.tick, hash.digest('hex'), (cpu / g.tick).toFixed(2))
}
