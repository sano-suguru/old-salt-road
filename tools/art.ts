import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { files, fingerprint } from './director/cache.ts'
import { packFiles } from './packed.ts'
import { generated, stale } from './stale.ts'

export function artSource() {
  return fingerprint([
    ...files('src'),
    ...files('tools').filter((f) => f.endsWith('.ts') && !f.startsWith(join('tools', 'director'))),
    'pnpm-lock.yaml',
    'package.json',
    'vite.config.ts',
  ])
}

function run(tool: string, ...args: string[]) {
  execFileSync(process.execPath, [`tools/${tool}.ts`, ...args], { stdio: 'inherit' })
}

export function prepareArt(source = artSource()) {
  // node_modules はほかの作業ツリーでも使う。配布する public の外で、ツリーごとに照合する。
  const art = generated('packs.stamp/all', source, ['public/packs'])
  if (art.same) return

  const parts = stale('parts', ['tools/bake.ts', 'src/art'], packFiles)
  if (!parts.same) {
    run('bake')
    parts.done()
  }
  run('icons')
  run('isle')
  run('endings')
  for (const view of ['village', 'field', 'flower']) run('outlook', view)
  run('wake')
  art.done()
}

if (import.meta.main) prepareArt()
