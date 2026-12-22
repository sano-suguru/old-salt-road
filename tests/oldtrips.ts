import { readFileSync } from 'node:fs'
import { brotliDecompressSync } from 'node:zlib'

// 生成版だけを書き換えた世界でなく、当時のテストが保存したJSONをそのまま取り込む。
export const trips = [
  [7, '旧版7の水車'],
  [8, '旧版8の農家'],
  [9, '旧版9の石橋村'],
  [10, '旧版10の巡礼'],
] as const

let records: string[] | undefined
export function oldTrip(version: number) {
  records ??= brotliDecompressSync(readFileSync('tests/fixtures/oldtrips.jsonl.br'), {
    maxOutputLength: 8 * 1024 * 1024,
  })
    .toString('utf8')
    .split('\n')
  const text = records[trips.findIndex(([n]) => n === version)]
  if (!text || records.length !== trips.length) throw Error('旧版' + version + 'の旅を開けません')
  return text
}
