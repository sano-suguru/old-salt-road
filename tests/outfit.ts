import * as catalog from '../src/game/catalog'
import type { Job, Stack } from '../src/game/model'

// 地形データを読み込まず、Node側の試験からも使えるように分ける。
// 旅を続けて得物を二つ揃えた装備。壊れかけの一本で始まる支給は items と nightfall で調べる。
export function kit(job: Job, again = false): Stack[] {
  if (again) return catalog.kit(job, again)
  const items = catalog.kit(job).filter((s) => !['candle', 'rope', 'wax'].includes(s.item))
  for (const s of items) if (s.slot === 'hand') s.wear = catalog.stack('new', s.item).wear
  if (job === '弓兵') items.push({ ...catalog.stack('start-knife', 'knife'), slot: 'back' })
  return items
}
