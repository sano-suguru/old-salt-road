import bedsUrl from './samples/beds.mp3?url'
import clipsUrl from './samples/clips.mp3?url'
import table from './samples/table.json'

export type ClipName = keyof typeof table.clips
export type BedName = keyof typeof table.beds
export type Bank = {
  clips: Record<ClipName, AudioBuffer[]>
  beds: Record<BedName, AudioBuffer>
}

let bank: Bank | undefined
let loading: Promise<Bank | undefined> | undefined
// 読み込みが済むまでは undefined。呼び出し側は合成音で代替する。
export const recordings = () => bank

// 配布元が 32 kHz なので、出力の標本化周波数に合わせて膨らませずに復号する。
async function sheet(url: string) {
  const ctx = new OfflineAudioContext(1, 1, table.rate)
  const response = await fetch(url)
  if (!response.ok) throw Error(url + ' ' + response.status)
  const sound = await ctx.decodeAudioData(await response.arrayBuffer())
  const data = sound.getChannelData(0)
  // 圧縮形式の先頭の遅れは復号器で違う。冒頭の合図の位置から測る。
  let top = 0
  for (let i = 0; i < table.rate / 4; i++) if (Math.abs(data[i]!) > Math.abs(data[top]!)) top = i
  if (Math.abs(data[top]!) < 0.3) throw Error('録音の先頭が読めない')
  const shift = top - table.mark
  return ([start, length]: number[]) => {
    const part = ctx.createBuffer(1, length!, table.rate)
    part.copyToChannel(data.subarray(start! + shift, start! + shift + length!), 0)
    return part
  }
}

async function load(): Promise<Bank> {
  const [clip, bed] = await Promise.all([sheet(clipsUrl), sheet(bedsUrl)])
  const clips = Object.entries(table.clips).map(([name, places]) => [name, places.map(clip)])
  const beds = Object.entries(table.beds).map(([name, places]) => [name, bed(places[0]!)])
  bank = { clips: Object.fromEntries(clips), beds: Object.fromEntries(beds) }
  return bank
}

export function loadRecordings() {
  loading ??= load().catch(() => {
    // 通信や復号に失敗しても遊べる。次に音を使う操作で読み直す。
    loading = undefined
    return undefined
  })
  return loading
}
