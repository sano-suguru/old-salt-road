import { keysOf } from '../../core/keys.ts'
import { blowsLeft } from '../cause.ts'
import type { Game } from '../game.ts'
import { stakeOrder } from '../story.ts'

// 地図の下に出す、まだ打っていない楔の手掛かり。上から見て、初めに当てはまった文を出す。
// 主人公が聞いたか、見たか、済ませた事のうち、場所と目的だけを書く。
type Aim = { if?: string; text: string }
export const aims: Record<(typeof stakeOrder)[number], { name: string; steps: readonly Aim[] }> = {
  field: {
    name: '赤旗の古戦場',
    steps: [
      { if: 'been/field', text: '丘の頂に、楔が立っている。麓には、納骨所の口もある' },
      { text: '五つ岩の村から南へ下った、赤旗の並ぶ丘の頂にある' },
    ],
  },
  marsh: {
    name: '沈み村の沼',
    steps: [
      {
        if: 'marshDry',
        text: '水が引いた。沈んでいた礼拝堂の奥にある',
      },
      { if: 'marshLow', text: '水門を開けた。水が引くまで待つ' },
      {
        if: 'been/marsh',
        text: '沈んだ礼拝堂の底にある。水があるうちは息が続かない',
      },
      { text: '五つ岩の村から南東へ下った沼の、沈んだ礼拝堂にある' },
    ],
  },
  mine: {
    name: '血の鉱山',
    steps: [
      {
        if: 'mineLift',
        text: '昇降機が動く。竪坑の下へ降り、いちばん奥の広間を目指す',
      },
      {
        if: 'been/mine',
        text: '高台に出ているのは楔の頭だけだ。打つ所は、竪坑の下のいちばん奥にある',
      },
      { text: '沼の東の高台で、血を掘っていた坑道の奥にある' },
    ],
  },
  fortress: {
    name: '見張りの城塞',
    steps: [
      {
        if: 'fortressUnbarred',
        text: '骨の門の閂を外した。門の奥の広間にある',
      },
      {
        if: 'been/fortress',
        text: '骨の門の内側にある。広間の眼は、照らした者を見つける',
      },
      { text: '都の北東の、崖の上の城にある' },
    ],
  },
}
// 森で借りられている声。結び目のことを知ってから、残りの在りかを出す。
const knots = {
  knotHunter: '猟師のは、広場の穴蔵から下りた根の下',
  knotFeller: '木こりのは、吊り村の上の家',
  knotBurner: '炭焼きのは、西の狼の巣',
} as const
function voicesOf(g: Game) {
  const told =
    ['gatelog', 'knots'].some((id) => g.state.notes.includes(id)) ||
    g.flag('knotCount') > 0 ||
    g.flag('read/sign/forest/robbed') > 0
  if (!told || g.flag('forestCalm')) return undefined
  const left = keysOf(knots).filter((id) => !g.flag(id))
  return {
    name: '呼び声の森',
    text: `髪の結び目が${left.length}つ残っている。${left.map((id) => knots[id]).join('。')}`,
  }
}
// 花の丘に楔はない。行く理由と、奥を見た後に残る手がかりだけを出す。
function hillOf(g: Game) {
  const name = '花の丘',
    { notes, stores } = g.state
  if (!g.flag('been/flower'))
    return notes.includes('elsa2')
      ? { name, text: '沼の南東にある。死者は花を越えない。眠るなら、あの丘だ' }
      : undefined
  if (g.flag('flowerSpoilt')) return { name, text: '花が枯れた。夜は、ここにも死者が来る' }
  if (!g.flag('cleft') && !notes.includes('elsa6'))
    return { name, text: '丘の上に庵がある。岩の隙間から、奥へ入れる' }
  if (stores['store/forest/hammer'] || g.flag('hammerTaken')) return undefined
  return { name, text: 'エルゼは丘で一晩眠り、大槌を呼び声の森に置いて発った' }
}
// 楔のほかに、聞いたり見たりして分かっている事。
export const cluesOf = (g: Game) => [voicesOf(g), hillOf(g)].filter((v) => v !== undefined)
// 地鳴りの話を聞く前でも、自分で打った楔の場所は分かる。
export const markedStakes = (g: Game) =>
  g.flag('stakesKnown')
    ? stakeOrder
    : stakeOrder.filter((id) => g.flag(`stroke/${id}`) || g.state.stakes.includes(id))
export function aimsOf(g: Game) {
  return markedStakes(g)
    .filter((id) => !g.state.stakes.includes(id))
    .map((id) => {
      const { name, steps } = aims[id],
        text = steps.find((s) => !s.if || g.flag(s.if) > 0)!.text,
        n = g.flag(`stroke/${id}`)
      return { id, name, text: n ? `楔は${blowsLeft(n)}。${text}` : text }
    })
}
