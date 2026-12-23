import { sound, type Actor, type Game } from './model'

type Voice = { name: string; radius: number; every: number }
const voice = (name: string, radius: number, every: number): Voice => ({ name, radius, every })
// 姿を見る前に気づけるように、襲っていない間も立てる音。一体だけの敵ほど遠くまで届く。
const voices: Record<string, Voice> = {
  歩く死者: voice('喉が鳴る', 11, 270),
  這う死者: voice('床を引っ掻く', 9, 210),
  走る死者: voice('浅い息', 11, 180),
  元衛兵: voice('鎖帷子が擦れる', 12, 240),
  食屍鬼: voice('肉をすする', 14, 150),
  溺死者: voice('水がしたたる', 13, 150),
  人狼: voice('遠い唸り', 22, 210),
  死んだ猟犬: voice('首輪の音', 14, 240),
  納骨堂の巨人: voice('車を引く', 26, 120),
  黒騎士: voice('鎖帷子が擦れる', 22, 120),
  トロール: voice('低い寝息', 20, 150),
  ガーゴイル: voice('石の軋み', 18, 180),
  首のない軍馬: voice('遠い蹄', 24, 150),
  水馬: voice('水の下の息', 18, 180),
  ワイバーン: voice('皮膜が鳴る', 26, 180),
  バジリスク: voice('鱗が擦れる', 16, 150),
}
export const murmurs = new Set(Object.values(voices).map((v) => v.name))

function phase(id: string) {
  let n = 0
  for (let i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) % 9973
  return n
}
const phases = new WeakMap<Actor, number>()
export function murmur(g: Game, a: Actor, d: number) {
  const v = voices[a.name]
  if (!v || d > v.radius || a.windup || a.combat?.prone) return
  let at = phases.get(a)
  if (at === undefined) phases.set(a, (at = phase(a.id)))
  if ((g.tick + at) % v.every) return
  // 敵どうしは、この音では動かない。
  sound(g, a, v.name, v.radius, true)
}
