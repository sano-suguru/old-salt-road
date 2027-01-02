import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { files, fingerprint } from './director/cache.ts'

const root = resolve(import.meta.dirname, '..')
const expand = (file: string) => (statSync(file).isDirectory() ? files(file) : [file])

export function generated(stamp: string, source: string, outputs: readonly string[]) {
  const digest = () => source + fingerprint(outputs.flatMap(expand))
  return {
    same:
      existsSync(stamp) &&
      outputs.every((f) => existsSync(f)) &&
      readFileSync(stamp, 'utf8') === digest(),
    done() {
      mkdirSync(dirname(stamp), { recursive: true })
      writeFileSync(stamp, digest())
    },
  }
}

export function stale(name: string, sources: readonly string[], outputs: readonly string[]) {
  // 照合にはパスも含まれるので、CIで描いた絵を別のフォルダーでも使えるように相対パスにする。
  const at = (f: string) => relative('', join(root, f))
  return generated(
    join(root, 'packs.stamp', name),
    fingerprint([...sources, 'src/core', 'tools/png.ts'].map(at).flatMap(expand)),
    outputs.map(at),
  )
}
