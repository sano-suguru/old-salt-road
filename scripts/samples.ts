// 録音の断片を切り出し、src/sound/samples/ の配布ファイルと位置の表を作り直す。
// 使い方: node scripts/samples.ts <原音の保存先>。ffmpeg、curl、unzip が必要。
// 素材を足す時は、作者と利用条件を配布ページで確かめ、確かめた日とともに sources.json に記録する。
// 使うのは CC0 だけとする。第三者が市販の音に CC0 の表示を付けた疑いのあるページは使わない。
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { beds, clips, type Clips } from './cuts.ts'
import sources from './sources.json' with { type: 'json' }

const rate = 32000
const output = 'src/sound/samples'
const cache = process.argv[2]
if (!cache) throw Error('原音の保存先を指定する')
mkdirSync(cache, { recursive: true })

type Source = { url: string; sha256: string; member?: string }

// 記録したハッシュと一致した原音だけを使う。書庫は展開せず、必要な一件を取り出す。
function original(key: string) {
  const source = (sources as Record<string, Source>)[key]
  if (!source) throw Error('出典がない ' + key)
  const file = join(cache!, source.sha256.slice(0, 16) + (source.member ? '.zip' : '.flac'))
  if (!existsSync(file))
    execFileSync('curl', ['-sSL', '--fail', '-A', 'sound-asset-script/1.0', '-o', file, source.url])
  const data = readFileSync(file)
  if (createHash('sha256').update(data).digest('hex') !== source.sha256)
    throw Error('原音が記録と違う ' + key)
  if (!source.member) return file
  const part = join(cache!, key + extname(source.member))
  writeFileSync(part, execFileSync('unzip', ['-p', file, source.member], { maxBuffer: 1 << 28 }))
  return part
}

function decode(key: string, at: number, span: number, c: Clips) {
  const from = Math.max(0, at - 0.4)
  const high = c.high ?? 40
  const filters = [
    'aresample=48000',
    `highpass=f=${high}`,
    `highpass=f=${high}`,
    ...(c.hush ? [`afftdn=nr=${c.hush}:nf=-42:tn=1`] : []),
    ...(c.low ? [`lowpass=f=${c.low}`, `lowpass=f=${c.low}`] : []),
    `atrim=start=${(at - from).toFixed(4)}:duration=${span}`,
    ...(c.speed ? [`asetrate=${Math.round(48000 * c.speed)}`] : []),
    `aresample=${rate}`,
  ]
  const pcm = execFileSync(
    'ffmpeg',
    // prettier-ignore
    ['-v', 'error', '-ss', String(from), '-t', String(span + 0.9), '-i', original(key),
      '-ac', '1', '-af', filters.join(','), '-f', 'f32le', '-'],
    { maxBuffer: 1 << 28 },
  )
  const samples = new Float32Array(pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + pcm.length))
  if (samples.length < rate * 0.05) throw Error('範囲に音がない ' + key + ' ' + at)
  return samples
}

function loudness(x: Float32Array, window: number) {
  const width = Math.min(x.length, Math.round(rate * window))
  let sum = 0
  let most = 0
  for (let i = 0; i < x.length; i++) {
    sum += x[i]! ** 2
    if (i >= width) sum -= x[i - width]! ** 2
    if (i >= width - 1) most = Math.max(most, sum / width)
  }
  return Math.sqrt(most)
}

// 5 ms ごとの大きさで音の始まりと終わりを決め、打音の頭を欠かさない。
function trim(x: Float32Array, onset: number) {
  const step = rate / 200
  const level: number[] = []
  for (let i = 0; i < x.length; i += step) level.push(loudness(x.subarray(i, i + step), 1))
  const top = Math.max(...level)
  const first = level.findIndex((v) => v > top * onset)
  const last = level.findLastIndex((v) => v > top * 0.012)
  return x.slice(Math.max(0, first - 1) * step, Math.min(x.length, (last + 2) * step))
}

function shape(x: Float32Array, c: Clips, bed: boolean) {
  if (bed) {
    const over = Math.round((c.loop ?? 1) * rate)
    const body = x.slice(0, x.length - over)
    for (let i = 0; i < over; i++) {
      const turn = ((i / over) * Math.PI) / 2
      body[i] = body[i]! * Math.sin(turn) + x[body.length + i]! * Math.cos(turn)
    }
    const gain = Math.min(0.13 / loudness(body, 3), 0.85 / peak(body))
    return body.map((v) => v * gain)
  }
  const cut = trim(x, c.onset ?? 0.04)
  const attack = Math.round(rate * 0.0015)
  const fade = Math.min(cut.length, Math.round(rate * (c.fade ?? 0.04)))
  // 断片どうしの大きさを揃える。短い打音は頂点、続く音は0.2秒の実効値が先に上限に達する。
  const gain = Math.min(0.25 / loudness(cut, 0.2), 0.88 / peak(cut))
  return cut.map((v, i) => {
    const tail = (cut.length - i) / fade
    return v * gain * Math.min(1, i / attack) * (tail < 1 ? tail * tail : 1)
  })
}

function peak(x: Float32Array) {
  let most = 0
  for (const v of x) most = Math.max(most, Math.abs(v))
  return most
}

// 先頭の短い合図で、復号器ごとの頭の遅れを測れるようにする。
const mark = 0.1
const lead = 0.25
const gap = 0.05

function build(name: string, groups: Record<string, Clips>, bitrate: string, bed: boolean) {
  const parts: Float32Array[] = []
  const table: Record<string, number[][]> = {}
  let cursor = Math.round(lead * rate)
  for (const [group, c] of Object.entries(groups)) {
    table[group] = c.cuts.map(([key, at, span]) => {
      const body = shape(decode(key, at, span, c), c, bed)
      // 繰り返す音は、圧縮の窓が継ぎ目をまたいでも同じ波形が続くように前後を足す。
      const pad = bed ? Math.round(gap * rate) : 0
      const part = new Float32Array(body.length + pad * 2 + Math.round(gap * rate))
      part.set(body.subarray(body.length - pad))
      part.set(body, pad)
      part.set(body.subarray(0, pad), pad + body.length)
      parts.push(part)
      const place = [cursor + pad, body.length]
      cursor += part.length
      return place
    })
  }
  const sheet = new Float32Array(cursor)
  for (let i = 0; i < rate / 500; i++)
    sheet[Math.round(mark * rate) + i] = 0.8 * Math.sin((Math.PI * (i + 0.5)) / (rate / 500))
  let at = Math.round(lead * rate)
  for (const part of parts) {
    sheet.set(part, at)
    at += part.length
  }
  execFileSync(
    'ffmpeg',
    // prettier-ignore
    ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(rate), '-ac', '1', '-i', 'pipe:0',
      '-c:a', 'libmp3lame', '-b:a', bitrate, '-map_metadata', '-1', '-fflags', '+bitexact',
      join(output, name + '.mp3')],
    { input: Buffer.from(sheet.buffer) },
  )
  console.log(name, Object.keys(table).length, '群', (cursor / rate).toFixed(1), '秒')
  return table
}

mkdirSync(output, { recursive: true })
const table = {
  rate,
  // 合図の頂点の位置
  mark: Math.round((mark + 0.001) * rate),
  clips: build('clips', clips, '48k', false),
  beds: build('beds', beds, '40k', true),
}
// 位置は標本の番号で持つ。
const file = join(output, 'table.json')
writeFileSync(file, JSON.stringify(table))
execFileSync('node_modules/.bin/oxfmt', ['--write', file])
