import { barrier, nearby } from '../world/space'
import { distance, sound, type Game, type Prop } from './model'

const hours = 3600
// 鳥は半日戻らず、割れた陶器は踏むたびに鳴る。犬は人が離れるか物陰に隠れるまで吠え続ける。
export const flown = (g: Game, b: Prop) => (b.ready ?? 0) > g.time
export const barking = (g: Game, b: Prop) =>
  b.name === 'つながれた犬' && b.hp > 0 && (b.fuel ?? 0) > g.time

export function advanceAlarms(g: Game) {
  const p = g.player
  if (p.floor || p.ride === undefined ? g.tick % 5 : g.tick % 10) return
  for (const b of nearby(g, p, 7)) {
    if (b.kind !== 'alarm' || b.hp <= 0) continue
    const d = distance(p, b)
    switch (b.name) {
      case 'カラス': {
        // 忍び足なら、手の届く手前までは飛び立たない。
        const near = p.crouch ? 2 : p.running ? 6.5 : 4.6
        if (flown(g, b) || !p.moving || d > near) break
        b.ready = g.time + 6 * hours
        sound(g, b, 'カラスが飛び立つ', 26)
        break
      }
      case '割れた陶器':
        if (!p.moving || d > 0.75 || flown(g, b)) break
        // 同じ場所での足踏みは一続きの音として扱う。
        b.ready = g.time + 30
        sound(g, b, '陶器が割れる', p.crouch ? 6 : 15)
        break
      case 'つながれた犬': {
        const awake = barking(g, b)
        // 壁の向こうの足音には半分の距離で気付く。物陰で動かずにいれば静まる。
        const hidden = !!barrier(g, b, p, 'sight')
        if (d > (awake ? 7 : p.crouch ? 2.4 : 5) / (hidden ? 2 : 1)) break
        if (!p.moving && (hidden || !awake)) break
        b.fuel = g.time + 90
        b.angle = Math.atan2(p.y - b.y, p.x - b.x)
        if (!awake || g.tick % 75 === 0) sound(g, b, '鎖を引く吠え声', 24)
      }
    }
  }
}
