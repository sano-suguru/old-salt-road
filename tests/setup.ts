import type { TestProject } from 'vitest/node'
import type { Land } from '../src/game/model'
import { generate } from '../src/world/land'

declare module 'vitest' {
  export interface ProvidedContext {
    valley518: Land
  }
}
// 試験ファイルごとに同じ地図を作り直さず、一度だけ生成して配る。
export default function setup(project: TestProject) {
  project.provide('valley518', generate(518))
}
