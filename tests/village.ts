import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { deserialize, serialize } from 'node:v8'
import { inject } from 'vitest'
import { build } from '../src/world/build.ts'
import { Site } from '../src/world/site.ts'
import { survey } from '../src/world/survey.ts'

// 種 1 の配置だけを実行中に使い回す。参照のつながりを保ち、地形と旗は別に作る。
export function villageSite(): Site {
  const file = process.env.VITEST && inject('villageFile')
  if (!file) return build(1)
  if (existsSync(file)) {
    const layout: unknown = deserialize(readFileSync(file))
    return Object.assign(new Site(1, survey(1)), layout)
  }
  const site = build(1)
  // 複数のワーカーが同時に作り始めても、書きかけの配置は読ませない。
  if (!existsSync(file)) {
    const { survey: _survey, on: _on, ...layout } = site
    const tmp = `${file}.${crypto.randomUUID()}`
    writeFileSync(tmp, serialize(layout))
    renameSync(tmp, file)
  }
  return site
}
