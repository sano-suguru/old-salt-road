// 画面に出し得る文字だけを同梱フォントへ切り出す。文章を変えたら `pnpm fonts` で作り直す。
// 本文は16画素の格子に合わせた書体なので、16の倍数の大きさで表示する。
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import subsetFont from 'subset-font'

const root = fileURLToPath(new URL('..', import.meta.url))
const wordmark = 'HERZGRAB'
function written() {
  const files = ['index.html']
  for (const f of readdirSync(join(root, 'src'), { recursive: true, encoding: 'utf8' }))
    if (f.endsWith('.ts')) files.push(join('src', f))
  // 注釈だけに使う字は含めない。
  const text = files
    .map((f) => readFileSync(join(root, f), 'utf8').replace(/^\s*\/\/.*$/gm, ''))
    .join('')
  const kana = Array.from({ length: 0x3100 - 0x3041 }, (_, i) => String.fromCodePoint(0x3041 + i))
  const ascii = Array.from({ length: 95 }, (_, i) => String.fromCodePoint(32 + i))
  return [...new Set([...Array.from(text), ...kana, ...ascii])]
    .filter((c) => !/\p{Cn}|\p{Cc}|[゙゚ゟ゠ヿ]/u.test(c))
    .toSorted()
    .join('')
}
// 字形の対応表（cmap の形式4）から、書体が持つ字を読む。
function covered(font: Uint8Array) {
  const v = new DataView(font.buffer, font.byteOffset, font.byteLength)
  const found = new Set<number>()
  let cmap = 0
  for (let i = 0; i < v.getUint16(4); i++)
    if (v.getUint32(12 + i * 16) === 0x636d6170) cmap = v.getUint32(12 + i * 16 + 8)
  for (let i = 0; i < v.getUint16(cmap + 2); i++) {
    const t = cmap + v.getUint32(cmap + 4 + i * 8 + 4)
    if (v.getUint16(t) !== 4) continue
    const double = v.getUint16(t + 6)
    for (let s = 0; s < double; s += 2) {
      const end = v.getUint16(t + 14 + s),
        start = v.getUint16(t + 16 + double + s)
      for (let c = start; c <= end && c < 0xffff; c++) found.add(c)
    }
  }
  return found
}
export function fonts() {
  const glyphs = written()
  const jobs = [
    ['dotgothic16', 'body', glyphs, 400],
    ['noto-serif-jp', 'leaf', glyphs, 500],
    [
      'shippori-mincho',
      'tab',
      '持ち物書き置き装備手荷物袋の中身体調収納中身遺品製作建築睡眠炉料理鍛冶場作業台手元材料道具地図渡すもらう',
      700,
    ],
    ['zen-antique', 'title', wordmark, 400],
  ] as const
  return Promise.all(
    jobs.map(async ([name, use, text, weight]) => {
      const source = readFileSync(
        join(
          root,
          'node_modules/@fontsource',
          name,
          'files',
          name + '-japanese-' + weight + '-normal.woff2',
        ),
      )
      const [data, plain] = await Promise.all([
        subsetFont(source, text, { targetFormat: 'woff2' }),
        subsetFont(source, text, { targetFormat: 'sfnt' }),
      ])
      const has = covered(plain)
      return {
        path: join(root, 'src/ui/fonts', use + '.woff2'),
        data,
        missing: Array.from(text).filter((c) => !has.has(c.codePointAt(0)!)),
      }
    }),
  )
}
if (process.argv[1] === fileURLToPath(import.meta.url))
  for (const { path, data, missing } of await fonts()) {
    writeFileSync(path, data)
    console.log(path, data.length + ' bytes', missing.length ? '不足 ' + missing.join('') : '')
  }
