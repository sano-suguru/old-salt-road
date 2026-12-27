import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import type { Page } from '@playwright/test'
import { rate } from '../../src/sim/state.ts'
import { capture } from './browser.ts'
import { sampleRate, ticks, type Cut } from './story.ts'

const ffmpeg = (args: string[]) =>
  execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-xerror', ...args], { stdio: 'inherit' })
const dimensions = (skip: number) => (skip === 1 ? '1920:1080' : '640:360')

export async function shoot(page: Page, cut: Cut, skip: number, dir: string) {
  const camera = await capture(page, cut, skip)
  try {
    const fps = String(rate / skip),
      count = ticks(cut) / skip
    const args = [
      '-v',
      'error',
      '-framerate',
      fps,
      '-f',
      'image2pipe',
      '-c:v',
      'png',
      '-i',
      'pipe:0',
    ]
    let filter = '[0:v]format=rgb24,scale=' + dimensions(skip) + ':flags=neighbor,setsar=1'
    if ('title' in cut) {
      const logo = join(dir, 'title.png')
      await page.screenshot({ path: logo, omitBackground: true })
      args.push('-loop', '1', '-framerate', fps, '-i', logo)
      const span = Math.min(0.7, cut.seconds / 4)
      const fade = count >= 5 ? `,fade=t=in:st=${span}:d=${span}:alpha=1` : ''
      filter += `[bg];[1:v]format=rgba,scale=${dimensions(skip)}${fade}[logo];[bg][logo]overlay=format=rgb:shortest=1`
      if (count >= 5)
        filter +=
          ',fade=in:st=' +
          (cut.title === 'close' ? span / 2 : 0) +
          ':d=' +
          span +
          ',fade=out:st=' +
          (cut.seconds - span) +
          ':d=' +
          span
    }
    filter += ',scale=iw:ih:flags=accurate_rnd:out_color_matrix=bt709,format=yuv420p[v]'
    // 試写は1コマのカットもある。Bフレームの遅延が異なると連結時に復号時刻が逆転する。
    if (skip > 1) args.push('-bf', '0')
    args.push(
      '-filter_complex_threads',
      '1',
      '-filter_complex',
      filter,
      '-map',
      '[v]',
      '-frames:v',
      String(count),
      '-c:v',
      'libx264',
      '-threads',
      '2',
      '-crf',
      '16',
      '-preset',
      'fast',
      '-colorspace',
      'bt709',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      '-video_track_timescale',
      '90000',
      join(dir, 'video.mp4'),
    )
    // 背圧を受けながら1コマずつ渡す。PNG一式をディスクに残さない。
    const proc = spawn('ffmpeg', args, { stdio: ['pipe', 'ignore', 'inherit'] })
    async function* frames() {
      for (let i = 0; i < count; i++) {
        // oxlint-disable-next-line no-await-in-loop -- 同じゲームを時系列順に進める。
        yield Buffer.from(await camera.evaluate((c) => c.next()), 'base64')
      }
    }
    const [status] = await Promise.all([once(proc, 'close'), pipeline(frames(), proc.stdin)])
    if (status[0] !== 0) throw Error(`${cut.id} の映像を保存できません`)
    const audio = Buffer.from(await camera.evaluate((c) => c.finish()), 'base64')
    if (audio.length !== ((ticks(cut) * sampleRate) / rate) * 8) throw Error('音の長さが合いません')
    writeFileSync(join(dir, 'audio.raw'), audio)
  } finally {
    await camera.dispose()
  }
}

export function level(data: Float32Array, db: number) {
  let peak = 0,
    sum = 0
  for (const v of data) {
    peak = Math.max(peak, Math.abs(v))
    sum += v * v
  }
  if (!Number.isFinite(sum) || peak === 0) throw Error('音を収録できませんでした')
  const gain = Math.min(0.84 / peak, 10 ** (db / 20) / Math.sqrt(sum / data.length))
  // つなぎ目で音を切るときのノイズを抑え、左右を同じだけ絞る。
  for (let i = 0; i < data.length; i += 2) {
    const k =
      gain * Math.min(1, i / (sampleRate * 0.02), (data.length - 2 - i) / (sampleRate * 0.02))
    data[i]! *= k
    data[i + 1]! *= k
  }
}

export type Part = { cut: Cut; key: string }
export function assemble(
  parts: Part[],
  cache: string,
  temp: string,
  skip: number,
  verify: boolean,
) {
  const list = join(temp, 'cuts.txt'),
    audio = join(temp, 'sound.raw'),
    movie = join(temp, 'movie.mp4')
  // リストには生成したハッシュだけを使い、利用者のファイル名は埋め込まない。
  writeFileSync(list, parts.map((p) => 'file ../' + p.key + '.mp4\n').join(''))
  let total = 0
  for (const { cut, key } of parts) {
    const raw = readFileSync(join(cache, key + '.raw'))
    const data = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4)
    level(data, cut.db ?? -21)
    appendFileSync(audio, raw)
    total += ticks(cut)
  }
  // 音の圧縮は全編で一度だけ行い、カットごとのAACの遅延を避ける。
  ffmpeg([
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    list,
    '-f',
    'f32le',
    '-ar',
    String(sampleRate),
    '-ac',
    '2',
    '-i',
    audio,
    '-c:v',
    'copy',
    '-c:a',
    'aac',
    '-b:a',
    '256k',
    '-movflags',
    '+faststart',
    movie,
  ])
  const info = execFileSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-show_entries',
      'stream=codec_type,width,height,nb_frames,duration,start_time,sample_rate',
      '-of',
      'json',
      movie,
    ],
    { encoding: 'utf8' },
  )
  const {
    streams: [v, a],
  } = JSON.parse(info)
  if (
    v?.codec_type !== 'video' ||
    a?.codec_type !== 'audio' ||
    v.width + ':' + v.height !== dimensions(skip) ||
    Number(v.nb_frames) !== total / skip ||
    Number(a.sample_rate) !== sampleRate ||
    [v, a].some(
      (s) => Number(s.start_time) !== 0 || !(Math.abs(Number(s.duration) - total / rate) < 0.001),
    )
  )
    throw Error('映像と音の検査に失敗しました。' + info)
  if (verify) {
    const pts = execFileSync(
      'ffprobe',
      [
        '-v',
        'error',
        '-select_streams',
        'v',
        '-show_entries',
        'packet=pts_time',
        '-of',
        'csv=p=0',
        movie,
      ],
      { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 },
    )
      .trim()
      .split('\n')
      .map(Number)
      .toSorted((x, y) => x - y)
    if (
      pts.length !== total / skip ||
      pts.some((t, i) => !Number.isFinite(t) || Math.abs(t - (i * skip) / rate) > 0.0001)
    )
      throw Error('コマの間隔に異常があります')
    execFileSync(
      'ffmpeg',
      [
        '-nostdin',
        '-v',
        'info',
        '-nostats',
        '-xerror',
        '-i',
        movie,
        '-vf',
        'blackdetect=d=0.5,freezedetect=d=1',
        '-af',
        'silencedetect=d=1',
        '-f',
        'null',
        '-',
      ],
      { stdio: 'inherit' },
    )
  }
  return movie
}
