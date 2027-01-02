import { actions, keyGuide } from '../../src/app/settings.ts'
import { keysOf, tableOf } from '../../src/core/keys.ts'
import { view } from './command.ts'

// 担当に渡す文章を組み立てる。
export const types = {
  直感型:
    '説明を読むより、まず動かして覚えます。家事の合間に遊んでいて、途中まで進めた別のゲームもあります。',
  慎重型:
    '危険を冒すなら、納得できる理由が欲しいです。遊べるのは週末の朝だけで、読みかけの本もあります。',
  探索型:
    '景色や物語に興味があり、気になった場所へ寄り道します。寝る前に遊んでいて、見かけのドラマもあります。',
  気軽に試す人:
    '雰囲気に惹かれて選びました。同じ日に入れた、まだ試していないゲームがほかに3本あります。',
} as const
export type Type = keyof typeof types

export const manual = `# 操作マニュアル

\`node play.mjs '命令, 命令, …' '行動名'\` で操作します。左から順に実行し、終わると画像のパスとプレイ時間（例: 4:10 / 15:00）を返します。画像はファイルを開いて見ます。大きさは横${view.width}、縦${view.height}です。命令を送っていない間、ゲームは止まっています。何かに掴まれた時と、歩いても進めなくなった時は、残りの命令をやめて「途中で止めました」と返します。最初の画面は \`node play.mjs\` で見られます。
行動名には「小屋に入る」のような短い言葉を付けられます。特に目的がなければ省いて構いません。

## 命令

- \`key E\`: キーを1回押す
- \`hold W 1.5\`: キーを1.5秒押し続ける。\`hold W+D 1\` や \`hold W+Shift 2\` で同時に押す。10秒まで
- \`mouse 640 300\`: マウスを画像の中の位置へ動かす
- \`click left\`、\`click right 1.5\`: クリックする。秒数を付けると押し続ける
- \`wheel 1\`、\`wheel -1\`: ホイールを下、上へ1つ回す
- \`wait 1\`: 何もせずに1秒待つ

## ゲームのキー

${keyGuide(
  tableOf(keysOf(actions), (k) => actions[k][1]),
  false,
)
  .flatMap((page) => page.rows)
  .map(([key, text]) => `- ${key}: ${text}`)
  .join('\n')}
- Esc: 一時停止、画面を閉じる`

export function brief(form: string, o: { type: Type; start: string; minutes: number }) {
  const parts: Record<string, string> = {
    type: types[o.type],
    start: o.start,
    minutes: String(o.minutes),
    manual,
  }
  return form.replace(/\{\{(\w+)\}\}/g, (_, k: string) => {
    const text = parts[k]
    if (text === undefined) throw Error(`知らない差し込みです: ${k}`)
    return text
  })
}
