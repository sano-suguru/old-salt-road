import { pieces, type Piece } from './pieces.ts'

export const musicRate = 24000
// 録音の前後には、曲の終わりと始まりが続けて入っている。復号器ごとの頭の遅れより長い。
export const spill = 0.2

const urls = import.meta.glob<string>('./music/*.mp3', {
  eager: true,
  query: '?url',
  import: 'default',
})

// 一巡ぶんだけを切り出す。前後が続いているので、頭の遅れがあっても継ぎ目は合う。
export async function loadPiece(name: Piece): Promise<AudioBuffer> {
  const url = urls[`./music/${name}.mp3`]
  if (!url) throw Error('曲がない ' + name)
  const response = await fetch(url)
  if (!response.ok) throw Error(url + ' ' + response.status)
  const ctx = new OfflineAudioContext(2, 1, musicRate)
  const sound = await ctx.decodeAudioData(await response.arrayBuffer())
  const from = Math.round((spill / 2) * musicRate)
  const length = pieces[name] * musicRate
  if (sound.length < from + length) throw Error('曲が短い ' + name)
  const loop = ctx.createBuffer(2, length, musicRate)
  for (const side of [0, 1])
    loop.copyToChannel(sound.getChannelData(side).subarray(from, from + length), side)
  return loop
}
export type Music = ReadonlyMap<Piece, AudioBuffer>
// 書き出しの道具のために、使う曲をまとめて読む。
export async function loadMusic(names: Iterable<Piece>): Promise<Music> {
  return new Map(
    await Promise.all([...new Set(names)].map(async (n) => [n, await loadPiece(n)] as const)),
  )
}
