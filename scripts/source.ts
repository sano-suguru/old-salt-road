import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import sources from './sources.json' with { type: 'json' }

type Source = { url: string; sha256: string; member?: string }

// 記録したハッシュと一致した原音だけを使う。書庫は展開せず、必要な一件を取り出す。
export function original(cache: string, key: string) {
  const source = (sources as Record<string, Source>)[key]
  if (!source) throw Error('出典がない ' + key)
  mkdirSync(cache, { recursive: true })
  const file = join(cache, source.sha256.slice(0, 16) + (source.member ? '.zip' : '.flac'))
  if (!existsSync(file))
    execFileSync('curl', ['-sSL', '--fail', '-A', 'sound-asset-script/1.0', '-o', file, source.url])
  const data = readFileSync(file)
  if (createHash('sha256').update(data).digest('hex') !== source.sha256)
    throw Error('原音が記録と違う ' + key)
  if (!source.member) return file
  const part = join(cache, key + extname(source.member))
  writeFileSync(part, execFileSync('unzip', ['-p', file, source.member], { maxBuffer: 1 << 28 }))
  return part
}
