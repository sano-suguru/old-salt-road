import type { Paint } from './paint'
import type { House, Prop } from '../game/model'

export function lowered(p: Paint, b: Prop, home: House | undefined, cut: boolean) {
  if (!cut) return false
  const { x, y } = b,
    vertical = b.w < b.h
  const back = vertical ? p.sin : p.cos
  const near = home ? (vertical ? x - home.x : y - home.y) * back > 0 : true
  // 回り込んだ時は噴出口に面した壁も腰の高さまで退ける。
  const facingVent =
    vertical && ((home?.id === 'C-h2' && x < home.x) || (home?.id === 'C-h0' && x > home.x))
  return near || facingVent
}
