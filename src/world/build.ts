import { known } from './regions/known.ts'
import { regions } from './regions/index.ts'
import { deckHeight, inBox, Site } from './site.ts'
import { survey } from './survey.ts'

// 種と閉じた道から、世界の全体を作る。画面側と計算側のスレッドで同じ結果になる。
export function build(seed: number, closed: readonly string[] = []): Site {
  const site = new Site(seed, survey(seed, closed))
  for (const r of regions) {
    site.region = r.id
    site.look = r.look
    r.lay(site)
    known(site)
  }
  site.region = ''
  site.look = undefined
  return site
}
// 地面のすぐ上に床があるか。床板の間から草を出さないために使う。
export function floored(site: Site, layer: number) {
  return (x: number, y: number) => {
    const list = site.decksAt(layer, x, y)
    if (!list.length) return false
    const h = site.ground(x, y, layer)
    return list.some((d) => {
      if (!site.shown(d) || d.rise || !inBox(d, x, y, 0.2)) return false
      // 土に埋まった床は数えない。
      const up = deckHeight(d, x, y) - h
      return up > -0.12 && up < 0.45
    })
  }
}
