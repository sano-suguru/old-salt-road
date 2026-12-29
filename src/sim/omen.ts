import type { Resident } from './data/people.ts'
import { clamp } from '../core/math.ts'
import type { Game } from './game.ts'
import { mood } from './foes/dead.ts'
import { hourOf, nightOf, rate, type NightKind, type State } from './state.ts'

// 夕方から分かる、その夜の種類。空の色、最初の鼓動、動物、住民の言葉のもとにする。
// 何が来るかは言葉で答えず、毎晩同じ組み合わせで起こして、見て覚えられるようにする。
export function omenOf(s: State): NightKind | undefined {
  const h = hourOf(s)
  return !s.after && h >= 16 && h < 21 && s.night.day === nightOf(s) ? s.night.kind : undefined
}
// 空の色に混ぜる強さ。日の入りの頃に最も濃い。
export const tinge = (hour: number) => clamp((hour - 16) / 2) * clamp((21 - hour) / 1.5)
// 最初の鼓動の後に続く響き。拍の間を秒で書く。
const echoes: Record<NightKind, readonly { at: number; vary: number; shake: number }[]> = {
  quiet: [],
  // 遅れてもう一つ、弱い拍が混ざる。
  few: [{ at: 1.5, vary: 0.2, shake: 0.25 }],
  // 間を詰めて重なり、止まらない。
  horde: [
    { at: 0.9, vary: 0.8, shake: 0.6 },
    { at: 1.7, vary: 0.9, shake: 0.8 },
    { at: 2.4, vary: 1, shake: 1 },
  ],
}
export const firstShake: Record<NightKind, number> = { quiet: 0.35, few: 0.8, horde: 1 }
// 最初に来る者の方角。
export const fromWhere = ({ state: { night } }: Game) =>
  night.waves.find((w) => w.kind === night.kind)?.from
export function forebode(g: Game) {
  const { state } = g,
    kind = omenOf(state)
  if (!kind) return
  const t = state.tick - state.beat.first
  if (t < 0 || t > 5 * rate) return
  for (const e of echoes[kind])
    if (t === Math.round(e.at * rate)) {
      g.sound('heartbeat', state.hero, 0, { vary: e.vary, far: 44, stuff: 'beat' })
      g.news.push({ kind: 'shake', force: e.shake, long: 24 })
    }
  if (t !== 20) return
  const from = fromWhere(g)
  let caw = kind === 'horde'
  for (const f of g.active) {
    if (f.dead !== undefined || f.layer || f.mind === 'flee') continue
    if (kind === 'horde' && (f.kind === 'crow' || f.kind === 'hen')) {
      // 群れて鳴き、来る方の反対へ飛び去る。
      mood(g, f, 'flee')
      f.form['way'] = (from ?? 0) + Math.PI
      if (f.kind === 'crow') f.aloft = 0.1
      if (caw && f.kind === 'crow') g.sound('caw', f, 0, { who: 'crow', far: 50 })
      caw &&= f.kind !== 'crow'
    } else if (kind === 'few' && f.kind === 'crow' && from !== undefined)
      // 鳴かずに、同じ方をそろって向く。
      f.facing = from
  }
}
// 日が暮れる前の、住民のひと言。それぞれが気づいた事だけを話す。
export const dusk: Record<Resident, Record<NightKind, string>> = {
  liese: {
    quiet: '薬草の匂いが、ちゃんと届くわ。風が止まっているのね。',
    few: '空が、膿の色をしてる。……ごめんなさい、変な言い方ね。',
    horde: '桶の水が、さっきからずっと揺れてるの。誰も触ってないのに。',
  },
  till: {
    quiet: '虫が鳴いてる。昨日は鳴かなかった。',
    few: '烏が、みんな同じほうを見てる。',
    horde: '床に耳を付けたら、足の音がした。数えるのは、やめた。',
  },
  jost: {
    quiet: '壁に手を当ててみろ。冷たいだろう。冷たいのは、いい。',
    few: '下で岩が一つ、転がった。一つだけだ。気に入らない。',
    horde: '釘が鳴ってる。打った釘が、全部だ。',
  },
  berta: {
    quiet: '遠くの鐘が、余韻まで聞こえる。こんな日もあるのね。',
    few: '犬の声が低いの。同じ所へ向かって唸ってる。',
    horde: '鐘に触ったら、もう震えてたわ。まだ、誰も突いてないのよ。',
  },
  mathis: {
    quiet: '水鳥が、岸へ下りてきた。久しぶりだ。',
    few: '水面に輪が一つ出た。魚じゃない。',
    horde: '鳥が残らず、同じほうへ飛んでいった。餌も食わずに。',
  },
}
