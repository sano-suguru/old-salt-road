import type { Look } from '../art/tones.ts'
import type { CavePlan } from './cave.ts'
import type { RegionId } from './chart.ts'
import type { Op } from './land.ts'
import type { Site } from './site.ts'

// 一つの地域の設計。地形、地下、置く物、敵と出来事を宣言する。
export type Region = {
  id: RegionId | 'road' | 'ferry'
  // 入った時に出す地名。
  name: string
  look?: Look
  // 地域とみなす半径（m）。
  reach: number
  ground: (seed: number) => Op[]
  caves?: (seed: number) => CavePlan[]
  lay: (s: Site) => void
}
