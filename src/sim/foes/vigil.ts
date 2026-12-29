import type { Game } from '../game.ts'
import { isNight, nightOf } from '../state.ts'

// 夜の死者は、主人公の居場所を知らない。決まった道を歩き、灯り、物音、血の匂いに気づいた時だけ戸口へ来る。
export const vigil = (g: Game) => isNight(g.state) && !g.state.after
// 五つ岩の村で過ごす最初の夜。来る者と時刻を、場面として並べてある。
export const firstNight = (g: Game) =>
  vigil(g) && g.state.region === 'village' && nightOf(g.state) === 0
