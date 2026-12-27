import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { files, fingerprint } from './cache.ts'

export function artSource() {
  return fingerprint([
    ...files('src'),
    ...files('tools').filter((f) => f.endsWith('.ts') && !f.startsWith(join('tools', 'director'))),
    'pnpm-lock.yaml',
    'package.json',
    'vite.config.ts',
  ])
}

export function prepareArt(source: string) {
  // 印は生成物の横に置く。node_modules は、ほかの作業ツリーと共有することがある。
  const packs = 'public/packs'
  const stamp = 'public/packs.stamp'
  const digest = () => source + fingerprint(files(packs))
  if (existsSync(stamp) && existsSync(packs) && readFileSync(stamp, 'utf8') === digest()) return
  execFileSync('pnpm', ['art'], { stdio: 'inherit' })
  writeFileSync(stamp, digest())
}
