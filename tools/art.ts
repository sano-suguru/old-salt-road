import { execFile, execFileSync } from 'node:child_process'
import { availableParallelism } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { files, fingerprint } from './director/cache.ts'
import { generated } from './stale.ts'

export function artSource() {
  return fingerprint([
    ...files('src'),
    ...files('tools').filter((f) => f.endsWith('.ts') && !f.startsWith(join('tools', 'director'))),
    'pnpm-lock.yaml',
    'package.json',
    'vite.config.ts',
  ])
}

function run(tool: string) {
  execFileSync(process.execPath, [`tools/${tool}.ts`], { stdio: 'inherit' })
}

export async function drawViews(parallel: boolean, draw: (view: string) => Promise<unknown>) {
  const views = ['village', 'field', 'flower']
  if (!parallel) {
    // oxlint-disable-next-line no-await-in-loop -- メモリの少ない環境では1枚ずつ描く。
    for (const view of views) await draw(view)
    return
  }
  // 失敗した時もほかの描画がファイルに書き込む間は再実行に移らない。
  const results = await Promise.allSettled(views.map(draw))
  for (const result of results) if (result.status === 'rejected') throw result.reason
}

export async function prepareArt(source = artSource()) {
  // node_modules はほかの作業ツリーでも使う。配布する public の外で、ツリーごとに照合する。
  const art = generated('packs.stamp/all', source, ['public/packs'])
  if (art.same) return

  run('bake')
  run('icons')
  run('isle')
  run('endings')
  // 遠景1か所に約1 GB使うので、3か所を同時に描くには余裕を持たせる。
  const parallel = availableParallelism() >= 3 && process.availableMemory() >= 5 * 1024 ** 3
  const exec = promisify(execFile)
  await drawViews(parallel, (view) => exec(process.execPath, ['tools/outlook.ts', view]))
  run('wake')
  art.done()
}

if (import.meta.main) await prepareArt()
