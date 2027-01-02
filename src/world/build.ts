import { exits } from './lay/exits.ts'
import { bunks } from './lay/inside.ts'
import { known } from './regions/known.ts'
import { regions } from './regions/index.ts'
import { deckHeight, inBox, Site } from './site.ts'
import { survey } from './survey.ts'

// 種と閉じた道から地形を作り、建物や住民を配置する。画面を止めずに作れるよう、地域ごとに区切る。
export function* building(
  seed: number,
  closed: readonly string[] = [],
): Generator<undefined, Site, undefined> {
  const site = new Site(seed, survey(seed, closed))
  for (const r of regions) {
    yield
    site.region = r.id
    site.look = r.look
    r.lay(site)
    known(site)
  }
  yield
  exits(site)
  site.region = ''
  bunks(site)
  site.look = undefined
  return site
}
export function build(seed: number, closed: readonly string[] = []): Site {
  const steps = building(seed, closed)
  for (;;) {
    const step = steps.next()
    if (step.done) return step.value
  }
}
// 新しい世界を作る。家具が収まらないか、途中で失敗した種は使わず、歩いて確かめてある種に替える。
export const proven = [1, 2, 3, 7]
export function found(seed: number, make: (seed: number) => Site = build): Site {
  let fault: unknown
  for (const s of [seed, ...proven])
    try {
      const site = make(s)
      if (!site.unfit.length) return site
    } catch (e) {
      fault = e
    }
  throw fault ?? new Error('世界を作れない')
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
