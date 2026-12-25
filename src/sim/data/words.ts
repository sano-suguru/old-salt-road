import { itemOf } from './items.ts'

// 数値を出さずに状態を伝える言葉。境目は、比べて選べるように一か所で決める。
export const wearWord = (id: string, left: number) => {
  const d = itemOf(id)
  if (left <= 0) return '壊れている'
  if (d.weapon)
    return left > 0.75
      ? d.weapon.shot
        ? '張りがある'
        : '手入れされている'
      : left > 0.45
        ? '使い込まれている'
        : left > 0.2
          ? d.weapon.shot
            ? '緩んでいる'
            : d.weapon.slash.how === 'blunt'
              ? '歪んでいる'
              : '刃こぼれしている'
          : '折れかけている'
  if (d.light) return left > 0.7 ? '' : left > 0.3 ? '半分ほど残っている' : '残り少ない'
  return left > 0.75 ? 'しっかりしている' : left > 0.4 ? '傷んでいる' : '破れかけている'
}
export const freshWord = (age: number, keep: number) => {
  const k = age / keep
  return k < 0.35 ? '新しい' : k < 0.7 ? '' : k < 1 ? '傷みかけている' : '腐っている'
}
export const weightWord = (kg: number) =>
  kg < 0.35 ? '軽い' : kg < 1.2 ? '' : kg < 3 ? '重い' : 'とても重い'
export const loadWord = (k: number) =>
  k < 0.5 ? '身軽' : k < 0.8 ? '荷が重い' : k < 1 ? '足取りが鈍る重さ' : '走れない重さ'
