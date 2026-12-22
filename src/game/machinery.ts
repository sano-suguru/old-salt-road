import { ticksPerHour } from './sky'

// 01C・24B。作中10分。保存済みの完成時刻から投入時のtickを復元する。
export const processTime = 600
export const processTicks = (processTime * ticksPerHour) / 3600
export const motorPeriod = 60
export function progressTicks(ready: number, time: number) {
  return processTicks - Math.round(((ready - time) * ticksPerHour) / 3600)
}
