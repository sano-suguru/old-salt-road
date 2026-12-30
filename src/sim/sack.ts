import { drop, give } from './bag.ts'
import type { Game } from './game.ts'
import type { Hero, Sack } from './state.ts'

// 倒れると、手の物と袋が体を離れる。手の物は起き上がる時に拾い直し、袋はその場に残る。
export function shed(g: Game, h: Hero) {
  h.shed = {}
  for (const slot of ['right', 'left'] as const) {
    const s = h[slot]
    if (!s) continue
    h.shed[slot] = drop(g, s, h).id
    delete h[slot]
  }
  delete h.aside
  if (!h.bag.length) return
  // 水や崩れた所の中ではなく、最後に足で立っていた所へ残す。取りに戻れなくしない。
  const { layer, x, y, z } = h.trod ?? h
  const sack = { id: g.nextId(), layer, x, y, z, load: h.bag }
  h.bag = []
  g.state.sacks.push(sack)
  settle(g, sack)
}
// 床が抜けたり壁が崩れたりしても、手の届く所に残す。
export function settle(g: Game, s: Sack) {
  for (let r = 0; r < 6; r += 0.4)
    for (let k = 0; k < (r ? 12 : 1); k++) {
      const x = s.x + Math.cos((k * Math.PI) / 6) * r,
        y = s.y + Math.sin((k * Math.PI) / 6) * r,
        z = g.space.stand(s.layer, x, y, s.z + 0.3)
      if (g.space.depth({ layer: s.layer, x, y, z }) > 0.5) continue
      if (!g.space.free(s.layer, x, y, z, 0.27)) continue
      Object.assign(s, { x, y, z })
      return
    }
}
export function regain(g: Game, h: Hero) {
  const { drops } = g.state
  for (const slot of ['right', 'left'] as const) {
    const i = drops.findIndex((d) => d.id === h.shed?.[slot])
    if (i >= 0) h[slot] = drops.splice(i, 1)[0]!.stack
  }
  delete h.shed
}
export function shoulder(g: Game, id: string) {
  const { sacks, hero } = g.state,
    i = sacks.findIndex((s) => String(s.id) === id)
  if (i < 0) return
  for (const s of sacks.splice(i, 1)[0]!.load) give(hero.bag, s)
  g.sound('pickUp', hero, 3, { by: 'hero', stuff: 'cloth' })
}
