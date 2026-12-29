import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import type { TestProject } from 'vitest/node'

declare module 'vitest' {
  interface ProvidedContext {
    villageFile?: string
  }
}

export default function setup(project: TestProject) {
  // 監視中は配置を変えても同じプロジェクトが続く。通常の実行だけで一時ファイルを使う。
  if (project.config.watch) return
  mkdirSync(project.tmpDir, { recursive: true })
  project.provide('villageFile', join(project.tmpDir, 'village.bin'))
}
