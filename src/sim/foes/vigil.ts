import type { Game } from '../game.ts'
import { isNight, nightOf } from '../state.ts'

// 夜の死者は、主人公の居場所を知らない。決まった道を歩き、灯り、物音、血の匂いに気づいた時だけ戸口へ来る。
// 五つ岩の村の最初の夜だけに使う。遊んで確かめてから、ほかの夜と地域へ広げる。
export const vigil = (g: Game) =>
  g.state.region === 'village' && nightOf(g.state) === 0 && isNight(g.state) && !g.state.after
