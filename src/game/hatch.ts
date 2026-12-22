import type { Game, Prop } from './model'
import { nearby } from '../world/space'

// 戸板の新設でIDが変わる。地下の横木が記憶する操作済みの印と、今の戸の開閉は別。
export function hatchDoor(g: Game, bar: Prop) {
  return bar.to && nearby(g, bar.to, 0).find((b) => b.kind === 'door' && b.name === '搬入口の板戸')
}

export function hatchFastened(door: Prop | undefined) {
  // 板と釘で塞いだ戸も barred になるが、地下からは抜けない。
  return !!door?.hp && !!door.barred && !door.reinforced
}

export function hatchHint(door: Prop | undefined) {
  if (!door) return '地上の板戸が見当たらない'
  if (!door.hp) return door.stage ? '地上の戸板は外してある' : '地上の板戸は壊れている'
  if (door.reinforced) return '地上の板戸に補強板がある'
  if (door.barred) return ''
  return door.open ? '地上の板戸は開いている' : '地上の板戸は閉まっている'
}
