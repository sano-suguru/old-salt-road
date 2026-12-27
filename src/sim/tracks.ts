import { oneOf } from '../core/keys.ts'
import { ways } from '../world/soil.ts'
import type { Game } from './game.ts'
import type { Foe } from './state.ts'

// 地面に残る足跡。誰がどちらへ行ったかを、形と向きだけで伝える。
export const feet = [
  'boot',
  'bare',
  'drag',
  'crawl',
  'paw',
  'hoof',
  'cleft',
  'claw',
  'bird',
  'hare',
  'giant',
  'groove',
] as const
export type Foot = (typeof feet)[number]
export const isFoot = (v: string) => oneOf(feet, v)
// 古い跡から消す。群れが踏み荒らしても、保存と描画が重くならない数にする。
export const most = 480
// これより固い地面には跡が付かない。
const soft = 0.28
type Gait = {
  foot: Foot
  // 引きずる側の足。
  lame?: Foot
  // 歩幅と、中心から足までの幅。
  long: number
  wide: number
  size: number
}
const gait = (foot: Foot, long: number, wide: number, size = 1, lame?: Foot): Gait => ({
  foot,
  long,
  wide,
  size,
  ...(lame ? { lame } : {}),
})
// 鼠や虫は、見分けられる跡を残さない。
export const gaits: Partial<Record<string, Gait>> = {
  walker: gait('bare', 0.6, 0.12, 1, 'drag'),
  runner: gait('bare', 0.95, 0.1, 1.1),
  crawler: gait('crawl', 0.5, 0),
  bloated: gait('bare', 0.5, 0.2, 1.25, 'drag'),
  armored: gait('boot', 0.65, 0.15, 1.15),
  paired: gait('bare', 0.42, 0.3, 1, 'drag'),
  headless: gait('boot', 0.6, 0.13, 1, 'drag'),
  ghoul: gait('claw', 0.7, 0.17, 0.85),
  drowned: gait('drag', 0.62, 0.14),
  hound: gait('paw', 0.5, 0.11),
  dog: gait('paw', 0.45, 0.1, 0.85),
  wolf: gait('paw', 0.8, 0.16, 1.75),
  charger: gait('hoof', 0.8, 0.17, 1.15),
  kelpie: gait('hoof', 0.75, 0.16),
  stag: gait('cleft', 0.75, 0.13),
  gargoyle: gait('claw', 0.7, 0.2, 1.1),
  basilisk: gait('claw', 0.85, 0.42, 1.7),
  troll: gait('giant', 1.3, 0.42),
  bearer: gait('giant', 1.4, 0.45, 1.1),
  bowel: gait('groove', 0.7, 0),
  hare: gait('hare', 0.9, 0),
  hen: gait('bird', 0.22, 0.05),
  oswald: gait('boot', 0.85, 0.2, 1.5),
  congregation: gait('groove', 0.7, 0, 1.9),
  golm: gait('giant', 1.6, 0.5, 1.2),
  knell: gait('giant', 3.4, 1.7, 2.2),
  wolfram: gait('boot', 0.75, 0.24, 1.5, 'drag'),
  sexton: gait('giant', 1.7, 0.7, 1.3),
}
export function print(
  g: Game,
  p: { layer: number; x: number; y: number; z: number },
  foot: Foot,
  turn: number,
  left: boolean,
  size = 1,
) {
  const { space, state } = g
  if (space.deck(p.layer, p.x, p.y, p.z) || space.depth(p) > 0.04) return
  const soil = space.soil(p.layer, p.x, p.y)
  if (ways[soil].mark < soft) return
  const { prints } = state
  prints.push({
    foot,
    soil,
    layer: p.layer,
    x: p.x,
    y: p.y,
    z: p.z,
    turn,
    left,
    size,
    t: state.time,
  })
  if (prints.length > most) prints.splice(0, prints.length - most)
}
// 主人公から遠い敵の跡は、戻って来るまで残らないので記さない。
const near = 40
export function follow(g: Game, f: Foe) {
  const k = gaits[f.kind]
  if (!k || f.aloft || (f.form['hidden'] && f.kind !== 'bowel') || f.rise !== undefined) return
  const last = (f.trail ??= { x: f.x, y: f.y, left: f.seed % 2 > 0 }),
    dx = f.x - last.x,
    dy = f.y - last.y
  if (dx * dx + dy * dy < (k.long * (f.running ? 1.5 : 1)) ** 2) return
  Object.assign(last, { x: f.x, y: f.y, left: !last.left })
  if (Math.abs(f.x - g.state.hero.x) > near || Math.abs(f.y - g.state.hero.y) > near) return
  const turn = Math.atan2(dy, dx),
    side = last.left ? -k.wide : k.wide
  print(
    g,
    { layer: f.layer, x: f.x - Math.sin(turn) * side, y: f.y + Math.cos(turn) * side, z: f.z },
    k.lame && last.left ? k.lame : k.foot,
    turn,
    last.left,
    k.size,
  )
}
// 跡が残る長さ。雨は外の跡を早く流す。
export function fade(g: Game, hours: number) {
  const { state } = g,
    wet = state.weather.kind === 'rain' || state.weather.kind === 'storm'
  if (wet) for (const p of state.prints) if (!p.layer) p.t -= hours * 5
  state.prints = state.prints.filter((p) => state.time - p.t < ways[p.soil].keep)
}
