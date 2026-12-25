import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
// 元になるファイルと出力が前と同じなら、作り直しを省く。
export function stale(name: string, sources: readonly string[], outputs: readonly string[]) {
  const h = crypto.createHash('sha1')
  const walk = (f: string): void => {
    const at = path.join(root, f)
    if (fs.statSync(at).isDirectory())
      for (const v of fs.readdirSync(at).toSorted()) walk(path.join(f, v))
    else h.update(f).update(fs.readFileSync(at))
  }
  for (const s of sources) walk(s)
  const sum = h.digest('hex'),
    file = path.join(root, 'node_modules/.cache', name)
  const same =
    outputs.every((o) => fs.existsSync(path.join(root, o))) &&
    fs.existsSync(file) &&
    fs.readFileSync(file, 'utf8') === sum
  return {
    same,
    done() {
      fs.mkdirSync(path.dirname(file), { recursive: true })
      fs.writeFileSync(file, sum)
    },
  }
}
