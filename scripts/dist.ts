// 配布ファイルの相対名と中身を一緒に比較する。更新日時や作業場所には依存しない。
import { createHash } from 'node:crypto'
import { appendFileSync, readFileSync, readdirSync } from 'node:fs'
import { join, sep } from 'node:path'

function sha256(data: Buffer | string) {
  return createHash('sha256').update(data).digest('hex')
}

const entries = readdirSync('dist', { recursive: true, withFileTypes: true })
const files = entries
  .filter((file) => !file.isDirectory())
  .map((file) => {
    if (!file.isFile()) throw Error('配布先に通常のファイルでないものがある ' + file.name)
    const path = join(file.parentPath, file.name)
    const data = readFileSync(path)
    return JSON.stringify([path.split(sep).slice(1).join('/'), data.length, sha256(data)])
  })
if (!files.length) throw Error('配布ファイルがない')
const list = files.toSorted().join('\n') + '\n'
const key = sha256(list)
console.log(list + '配布ファイルの一覧 ' + key)
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'dist=' + key + '\n')
