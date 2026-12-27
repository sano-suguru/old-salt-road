import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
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
  const stamp = 'node_modules/.cache/director-art'
  const packs = 'public/packs'
  const digest = () => source + fingerprint(files(packs))
  if (existsSync(stamp) && existsSync(packs) && readFileSync(stamp, 'utf8') === digest()) return
  execFileSync('pnpm', ['art'], { stdio: 'inherit' })
  mkdirSync('node_modules/.cache', { recursive: true })
  writeFileSync(stamp, digest())
}
