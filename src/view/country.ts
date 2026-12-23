import { sideways, upright } from '../world/frontage'
import { homestead } from './homestead'
import { chapel, wardYard } from './church'
import type { House } from '../game/model'
import { mat, noise } from './palette'
import type { Paint } from './paint'
export { land } from './ground'

// 家ごとの古さ。同じ職の家でも、隣と同じ色に並ばないようにする。
export const aging = (h: House) => 0.75 + noise(h.x * 3, h.y * 5) * 1.1
export function building(p: Paint, h: House, cut: boolean, wet = false, version = 0, trim = false) {
  const turned = sideways(h)
  if (turned) p.turn(h)
  p.wear = aging(h)
  construct(p, upright(h), cut, wet, version, trim)
  p.wear = 0
  if (turned) p.unturn()
}
function construct(p: Paint, h: House, cut: boolean, wet: boolean, version: number, trim: boolean) {
  if (h.name === '教会') {
    chapel(p, h, cut)
    return
  }
  if (h.name === '施療棟') wardYard(p, h, wet)
  const { x, y, w, h: height } = h
  const wear = p.wear
  p.wear = 0.35
  p.box(
    x,
    y,
    -0.06,
    w + 0.19,
    height + 0.19,
    0.135,
    h.floor ? 0x737f74 : 0xad875c,
    h.floor ? mat.stone : mat.boards,
  )
  p.wear = wear
  if (!h.floor) homestead(p, h, cut, version, trim)
}
