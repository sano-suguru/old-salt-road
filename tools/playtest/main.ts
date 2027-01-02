import {
  appendFileSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { has, isTexts, keysOf } from '../../src/core/keys.ts'
import { unpack } from '../../src/save/shelf.ts'
import { Game } from '../../src/sim/game.ts'
import { prepareArt } from '../art.ts'
import { start } from '../director/play.ts'
import { readPhotos, select } from '../director/photos.ts'
import { brief, types } from './brief.ts'
import { parse } from './command.ts'
import { act, blocked, glance, open, pass, shoot, spot } from './session.ts'

const str = { type: 'string' } as const
const { values } = parseArgs({
  options: {
    help: { type: 'boolean', short: 'h' },
    type: { ...str, default: '直感型' },
    minutes: { ...str, default: '15' },
    save: str,
    scenes: { ...str, default: 'tools/director/photos.json' },
    scene: str,
    calm: { type: 'boolean' },
    start: str,
    until: str,
    name: str,
  },
})
if (values.help) {
  console.log(`pnpm playtest [--type タイプ] [--minutes 分] [--save ファイル | --scene 場面 [--scenes ファイル]] [--start 文] [--calm] [--until フラグ] [--name 名前]
AIの担当が、画像を見て1手ずつ操作するための環境を起動します。Ctrl+C で終わります。

  --type     ${keysOf(types).join('、')}（標準は直感型）
  --minutes  プレイ時間の上限（標準は15）
  --save     ゲームの「ファイルへ書き出す」で保存した続きから始めます
  --scene    撮影用の場面から始めます。持ち物は初めの物だけなので、戦いの難しさは --save で確かめます
             一覧は pnpm shot --list、書き方は pnpm shot --help で見られます
  --start    途中から始める時に担当へ伝える、ここまでの経緯
  --calm     置かれた敵を消します。道や文章が分かるかだけを確かめる時に使います
  --until    このフラグが立ったら終えます。例: been/heart
  --name     記録の名前。coverage/playtest/<名前>/ に log.md と画像を保存します

起動すると、担当を動かすフォルダーの場所を表示します。渡す文章は、その中の prompt.md にあります。`)
  process.exit()
}
const { type } = values,
  minutes = Number(values.minutes)
if (!has(types, type)) throw Error(`知らないタイプです: ${type}`)
if (!(minutes > 0)) throw Error('--minutes の値を確認してください')
if (values.save && values.scene) throw Error('--save と --scene は、どちらか一方を指定してください')
const later = !!(values.save ?? values.scene)
if (later && !values.start) throw Error('途中から始める時は、--start で経緯を伝えてください')
if (!later && values.calm) throw Error('--calm は、--save か --scene と一緒に使ってください')

function prepared() {
  if (!later) return undefined
  const game = values.save
    ? new Game(unpack(readFileSync(values.save, 'utf8')))
    : start(select(readPhotos(readFileSync(values.scenes, 'utf8')), [values.scene!])[0]!).game
  if (values.calm) {
    game.state.foes = []
    for (const s of game.site.seats) game.state.spent[s.id] = 1
  }
  return game.state
}
const initial = prepared()
await prepareArt()
const stamp = new Date().toISOString().slice(0, 19).replaceAll(':', '')
const out = resolve('coverage/playtest', values.name ?? `${stamp}-${type}`),
  log = join(out, 'log.md')
mkdirSync(out, { recursive: true })
// 担当がプロジェクトの文書や記録を見ないように、リポジトリの外で動かす。
const desk = mkdtempSync(join(tmpdir(), 'play-'))
mkdirSync(join(desk, 'shots'))

const { page, faults, close } = await open(initial)
const quit = () => void close().finally(() => process.exit())
process.on('SIGINT', quit)
process.on('SIGTERM', quit)

let seconds = 0,
  count = 0,
  over = ''
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
async function shot() {
  const name = `${String(++count).padStart(3, '0')}.png`,
    file = join(desk, 'shots', name)
  writeFileSync(file, await shoot(page))
  copyFileSync(file, join(out, name))
  return file
}
async function play(script: string, title: string) {
  const from = count + 1,
    began = seconds,
    lines: string[] = []
  const word = async () => void lines.push(await shot())
  let bad = '',
    cut = '',
    slow = 0
  if (!over)
    try {
      let was = await spot(page)
      for (const step of parse(script)) {
        if (over || cut) break
        // oxlint-disable-next-line no-await-in-loop -- 命令は書かれた順に行う。
        await act(
          page,
          step,
          async (s, film) => {
            seconds += s
            if (film) lines.push(await shot())
            const now = await spot(page, values.until)
            if (now?.done || seconds >= minutes * 60) over = '終了'
            // 人なら、掴まれた時や壁に当たった時は操作を変える。送ってある命令は続けない。
            if (now?.held && !was?.held) cut = '掴まれた'
            slow = blocked(step, s, was, now) ? slow + 1 : 0
            // 戸口の角を回り込む間は、一時だけ進みが落ちる。
            if (slow > 1) cut ||= '進めない'
            was = now
            return !!over || !!cut
          },
          word,
        )
      }
      // 掴まれた瞬間は相手の手がまだ届いていないので、人が気づくまでの間を置いてから見せる。
      if (cut === '掴まれた') {
        await pass(page, glance, word)
        seconds += glance
      }
    } catch (e) {
      bad = `失敗: ${e instanceof Error ? e.message : String(e)}`
    }
  lines.push(await shot())
  const at = await spot(page)
  const what = [
    `${clock(began)}〜${clock(seconds)}`,
    `画像${from}〜${count}`,
    title || '（行動名なし）',
    `\`${script}\``,
    ...(at ? [`${at.place} ${Math.round(at.x)},${Math.round(at.y)} 体力${at.hp}`] : []),
    ...(bad ? [bad] : []),
    ...(cut ? [`${cut}ので中断`] : []),
    ...faults.splice(0).map((f) => `例外: ${f}`),
  ]
  appendFileSync(log, `- ${what.join('　')}\n`)
  return [
    ...lines,
    bad,
    cut ? '途中で止めました' : '',
    `${clock(seconds)} / ${clock(minutes * 60)}`,
    over,
  ]
    .filter(Boolean)
    .join('\n')
}
await pass(page, 1)
// 命令を重ねて送られても、一つずつ行う。
let queue = Promise.resolve('')
const server = createServer((q, r) => {
  const parts: Buffer[] = []
  q.on('data', (d: Buffer) => parts.push(d))
  q.on('end', () => {
    const data: unknown = JSON.parse(Buffer.concat(parts).toString()),
      [script = '', title = ''] = isTexts(data) ? data : []
    queue = queue.then(() => play(script, title))
    void queue.then((text) => r.end(`${text}\n`))
  })
})
server.listen(0, '127.0.0.1', () => {
  const at = server.address()
  if (!at || typeof at === 'string') throw Error('受付を始められません')
  writeFileSync(
    join(desk, 'play.mjs'),
    `const r = await fetch('http://127.0.0.1:${at.port}/', { method: 'POST', body: JSON.stringify(process.argv.slice(2)) })
process.stdout.write(await r.text())
`,
  )
  const form = readFileSync('.claude/skills/playtest/tester.md', 'utf8')
  const opening = values.start ?? 'ゲームを初めて起動し、題名の画面が出たところです。'
  writeFileSync(join(desk, 'prompt.md'), brief(form, { type, start: opening, minutes }))
  writeFileSync(log, `# ${type}の試遊の記録\n\n`)
  console.log(`担当のフォルダー: ${desk}\n行動の記録: ${log}\n準備ができました`)
})
