import { isFolk, knows, learn } from './folk'
import { notify, sound, type Actor, type Game } from './model'

export type Ending = { choice: 'furnace' | 'person' | 'self'; name?: string; seen?: boolean }
export const relic = 'wax'
const beloved = '納骨堂の巨人'
const holding = (g: Game) => g.player.items.some((s) => s.item === relic)
// 煙の出どころを確かめるまでは、誰に使うかを選べない。
export const undecided = (g: Game) => !g.ending && knows(g, 'furnace') && holding(g)

// 名前か顔の残っている者だけが、最後の一本で見送る相手になる。
export const mournable = (g: Game, a: Actor) =>
  undecided(g) && a.hp <= 0 && !a.laid && (!!a.was || isFolk(a.name) || a.name === beloved)

function settle(g: Game, ending: Ending) {
  g.player.items = g.player.items.filter((s) => s.item !== relic)
  g.ending = ending
  learn(g, 'end-' + ending.choice)
}
export function feedFurnace(g: Game) {
  settle(g, { choice: 'furnace' })
  const heart = g.props.find((b) => b.id === 'under-D-heart')
  if (heart) heart.stage = 1
  sound(g, g.player, '炉が沈む', 26)
  notify(g, '炉の音が、低くなっていく')
}
export function farewell(g: Game, a: Actor) {
  a.laid = 'candle'
  a.vigil = g.time + 3600
  delete a.pyre
  settle(g, { choice: 'person', name: a.was ?? a.name })
  sound(g, a, '灯がともる', 3)
  notify(g, '炎が、まっすぐに立った')
}
export function lieDown(g: Game) {
  settle(g, { choice: 'self' })
  g.player.sealed = true
  sound(g, g.player, '灯がともる', 3)
  notify(g, '寝台は、体の形に窪んでいる')
}

// 選んだ後に見せる文章。煙の正体や、灯が効いた理由は言い切らない。
export function epilogue(ending: Ending): string[] {
  switch (ending.choice) {
    case 'furnace':
      return [
        '蜜蝋は、鉄の扉の隙間から落ちていった。',
        '灰の中の番号が、端から順に静かになった。扉の向こうで叩いていたものが、最後に一つだけ、長く息を吐いた。',
        '外へ出ると、煙が薄く見えた。風のせいかもしれない。空は、思っていたほど青くない。',
        '鐘は、明日の夕方も鳴るだろう。',
      ]
    case 'person':
      return ending.name === beloved
        ? [
            '背の籠から、腕が一本ずつほどけて落ちた。',
            '修道士の指は、最後まで取っ手を探していた。灯が低くなると、ようやく両手を膝に置いた。',
            '運ぶ者がいなくなっても、煙はまだ昇っている。',
          ]
        : [
            '灯は、一度も揺れなかった。',
            'まぶたの蝋が流れて落ちた。下にあったのは、ただの眠った顔だった。',
            '谷のどこかで、まだ誰かが番号を呼んでいる。煙は、今日も昇っている。',
            'それでも、この人だけは朝になっても起きてこない。',
          ]
    default:
      return [
        '四十一番の布は、手首にちょうどよく巻けた。',
        '胸の上の灯が燃え尽きるのを、横になって待った。低い声が、壁の向こうで順に番号を読み上げていた。',
        '目を開けると、灯は消えていた。まぶたが、少し重い。',
        '次に倒れた時は、もう起き上がらない。誰とした約束だったのかは、思い出せない。',
      ]
  }
}
