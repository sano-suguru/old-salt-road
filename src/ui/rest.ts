import { ticksPerHour } from '../game/sky'

// 時刻は作中の分まで表示する。朝をまたぐ休息でも残りの長さは変わらない。
export function restTime(ticks: number) {
  if (!ticks) return ''
  const total = Math.ceil((ticks * 60) / ticksPerHour)
  const hours = Math.floor(total / 60)
  const minutes = total % 60
  return (
    '休息中　あと' +
    (hours ? hours + '時間' : '') +
    (minutes ? minutes + '分' : '') +
    '　移動で起きる'
  )
}
