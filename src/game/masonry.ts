import { scarp } from '../world/elevation'
import { contact } from './contacts'
import { changed } from '../world/district'
import { barrier, intercept } from '../world/space'
import { isPatch } from '../world/masonry'
import { notify, sound, type Game, type Prop } from './model'
import { work } from './items'

export const lift = 15
export const recovery = 15
const reach = 1.5

export function stoneHint(wall: Prop) {
  if (scarp(wall)) return wall.name + '　登れない'
  return !isPatch(wall)
    ? '石壁　大槌で叩いて確かめる'
    : wall.hp
      ? 'ひびのある補修壁　' + (wall.hp > 1 ? '大槌なら崩せる' : '崩れかけ')
      : '石壁の開口　金槌で直す'
}

function ahead(g: Game, angle: number) {
  const p = g.player
  const dx = reach * Math.cos(angle),
    dy = reach * Math.sin(angle)
  const tip = { x: p.x + dx, y: p.y + dy, floor: p.floor }
  const wall = barrier(g, p, tip)
  if (wall?.kind !== 'stone') return undefined
  const t = Math.max(0, intercept(p, tip, wall) - 0.01)
  return { wall, at: { x: p.x + dx * t, y: p.y + dy * t, floor: p.floor } }
}

// 左クリックと調べる操作で同じ振りを始める。移動した場合は命中時の位置で再判定。
export function raiseSledge(g: Game, target?: Prop): void {
  const p = g.player
  if (p.cooldown || p.stun || p.ride || p.rest || p.hp <= 0 || work(g)) {
    notify(g, '今は振りかぶれない')
    return
  }
  const tool = p.items.find((s) => s.slot === 'hand' && s.item === 'sledge')
  if (!tool) {
    notify(g, '粉屋の大槌を両手に持つ')
    return
  }
  const angle = target ? Math.atan2(target.y - p.y, target.x - p.x) : p.angle
  const hit = ahead(g, angle)
  if (!hit || (target && hit.wall !== target)) {
    notify(g, 'ひびのある石壁に近づいて狙う')
    return
  }
  p.angle = angle
  p.guard = false
  p.windup = lift
  p.cooldown = lift + recovery
  const combat = (p.combat ??= {})
  combat.swing = { id: tool.id, duration: 1, elapsed: 0, hits: [] }
}

// 打音の発生点を壁の手前に置く。壁の内部だと打ち手にも遮音される。
export function strikeStone(g: Game) {
  const p = g.player
  const hit = ahead(g, p.angle)
  if (!hit) return
  const { wall, at } = hit
  contact(g, isPatch(wall) ? 'stone' : 'metal', at, 1, p.angle + Math.PI)
  if (!isPatch(wall)) {
    sound(g, at, '石に大槌が弾かれる', 12)
    notify(g, scarp(wall) ? '岩盤には歯が立たない' : '固い石積みは壊せない')
    return
  }
  wall.hp--
  if (!wall.hp) changed(g, wall)
  sound(g, at, wall.hp ? '石壁にひびが走る' : '石が崩れる', wall.hp ? 16 : 22)
  if (!wall.hp) notify(g, '石が崩れ、通れるようになった')
}
