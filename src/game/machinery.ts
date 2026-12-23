import type { Land, Prop } from './model'
import { ticksPerHour } from './sky'

// 01C・24B。作中10分。保存済みの完成時刻から投入時のtickを復元する。
export const processTime = 600
export const processTicks = (processTime * ticksPerHour) / 3600
export const motorPeriod = 60
export function progressTicks(ready: number, time: number) {
  return processTicks - Math.round(((ready - time) * ticksPerHour) / 3600)
}

// 常駐させる設備だけを拾い、毎tick全棟の壁を調べるのを避ける。
const equipment = new WeakMap<Prop[], { length: number; facilities: Prop[] }>()
export function facilities(g: Land) {
  let data = equipment.get(g.props)
  if (!data || data.length !== g.props.length) {
    data = { length: g.props.length, facilities: g.props.filter((b) => b.kind === 'facility') }
    equipment.set(g.props, data)
  }
  return data.facilities
}

// 01C。巻き上げ場は上下に一つずつ。旧版で相手の座標を持たない箱も含める。
export const liftSeconds = 300
export const liftGrams = 40000
export function otherLanding(g: Land, box: Prop) {
  return facilities(g).find((b) => b.name === box.name && b.floor !== box.floor)
}
