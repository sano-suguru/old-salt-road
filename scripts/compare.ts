import { createHash } from 'node:crypto'
import { createReadStream, mkdirSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { pathToFileURL } from 'node:url'
import { files } from '../tools/director/cache.ts'
import { usage } from '../tools/usage.ts'

function media(dir: string) {
  return new Set(
    files(dir)
      .filter((path) => /\.(png|jpe?g|webp|webm|mp4|wav)$/i.test(path))
      .map((path) => relative(dir, path)),
  )
}

async function hash(file: string) {
  const digest = createHash('sha256')
  await pipeline(createReadStream(file), digest)
  return digest.digest('hex')
}

const escape = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

function view(file: string | undefined) {
  if (!file) return '<span>記録なし</span>'
  const src = escape(pathToFileURL(file).href)
  const tag = /\.wav$/i.test(file) ? 'audio' : /\.(webm|mp4)$/i.test(file) ? 'video' : 'img'
  return tag === 'img'
    ? `<img src="${src}" alt="" loading="lazy">`
    : `<${tag} src="${src}" controls muted preload="metadata"></${tag}>`
}

export async function compare(before: string, after: string) {
  if (realpathSync(before) === realpathSync(after))
    throw Error('変更前と変更後に同じフォルダーを指定しています')
  const left = media(before)
  const right = media(after)
  const rows: string[] = []
  let same = 0
  for (const name of [...new Set([...left, ...right])].toSorted()) {
    const a = left.has(name) ? join(before, name) : undefined
    const b = right.has(name) ? join(after, name) : undefined
    const sizeA = a && statSync(a).size
    const sizeB = b && statSync(b).size
    if (sizeA === 0 || sizeB === 0) throw Error(`記録が空です　${sizeA === 0 ? a : b}`)
    if (a && b && sizeA === sizeB) {
      // oxlint-disable-next-line no-await-in-loop -- 多数の録画を一度に開かないよう、1組ずつ読む。
      const [x, y] = await Promise.all([hash(a), hash(b)])
      if (x === y) {
        same++
        continue
      }
    }
    rows.push(`<h2>${escape(name)}</h2><section>${view(a)}${view(b)}</section>`)
  }
  if (!rows.length && !same) throw Error('比較できる画像や録画、音声がありません')
  return `<!doctype html><html lang="ja"><meta charset="utf-8">
<title>HERZGRAB の撮影記録を比較する</title>
<style>
body{background:#141518;color:#eee;font:16px/1.6 system-ui;margin:0 auto;padding:0 2vw 2em;max-width:1800px}
header,section{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1em;text-align:center;align-items:center}
header{position:sticky;top:0;background:#2d3036;padding:.5em 0;z-index:1}
h2{font-size:1rem;color:#efc397;overflow-wrap:anywhere}img,video,audio{width:100%}
</style>
<p>内容が異なるか片側にだけある記録を${rows.length}件表示し、バイト単位で一致した${same}件を省きました。
左右に録画や音声がある場合、左の再生、一時停止、頭出しを右にも反映します。</p>
<header><strong>変更前</strong><strong>変更後</strong></header>
${rows.join('\n')}
<script>
for (const row of document.querySelectorAll('section')) {
  const [left, right] = row.querySelectorAll('video,audio')
  if (!right) continue
  left.onplay = () => { right.currentTime = left.currentTime; right.play() }
  left.onpause = () => right.pause()
  left.onseeked = () => { right.currentTime = left.currentTime }
}
</script></html>`
}

if (import.meta.main) {
  usage(`node scripts/compare.ts 変更前のフォルダー 変更後のフォルダー
同じ相対パスの画像（PNG、JPEG、WebP）、録画（WebM、MP4）、音声（WAV）を照合します。
coverage/compare.html を上書きします。手元で開くまで元のファイルを移動・変更しないでください。
見た目や音が同じでも、記録時刻などが違えば表示します。`)
  const [before, after, extra] = process.argv.slice(2)
  if (!before || !after || extra !== undefined) throw Error('使い方は --help で確認してください')
  const html = await compare(before, after)
  mkdirSync('coverage', { recursive: true })
  const out = resolve('coverage/compare.html')
  writeFileSync(out, html)
  console.log(out)
}
