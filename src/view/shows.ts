import { clamp, wrap } from '../core/math.ts'
import type { Sight } from '../render/sight.ts'
import { foeOf } from '../sim/data/foes.ts'
import { quellLeft } from '../sim/quell.ts'
import type { Game } from '../sim/game.ts'
import type { Foe } from '../sim/state.ts'
import type { Pos } from '../world/site.ts'
import type { Was } from './poses.ts'

// 地面の下を追って来る者。体は見せず、持ち上がる土だけを描く。
export const burrowing = (f: Foe) =>
  f.kind === 'bowel' && !!f.form['hidden'] && f.dead === undefined && f.mind !== 'idle'
// 部屋の中から見る時、天井より上や、同じ家の違う階にいるか。
// 描く時に切るのは建物だけにする。人物まで切ると、手前の壁に寄った者の胴が消える。
export function upstairs(g: Game, eye: Pos, p: Pos) {
  const here = g.site.room({ ...eye, z: eye.z + 0.2 }),
    there = g.site.room({ ...p, z: p.z + 0.2 })
  if (!here) return !!there && there.z > eye.z + 1.6
  if (there && here.house === there.house && Math.abs(here.z - there.z) > 1.2) return true
  return p.z > here.z + here.tall
}
// 見えている敵か。向いた側の約120度だけ姿を出す。
export function shows(
  g: Game,
  sight: Sight,
  f: Foe,
  p: Was,
  eye: Pos & { facing: number },
  wide: number,
) {
  const d = foeOf(f.kind)
  if (f.hidden) return false
  const away = Math.hypot(p.x - eye.x, p.y - eye.y)
  // 足の下の揺れは、向いていない側でも分かる。
  if (burrowing(f) && away < 9) return true
  // 天井の者は、灯りが下から当たるまで姿が見えない。居場所はこぼれる埃で分かる。
  if (f.kind === 'lodger' && f.form['lurk'] && f.dead === undefined) return false
  // 急降下は、向いていない側から来る時も見せる。
  const dives = (f.form['swoop'] ?? f.form['aims']) !== undefined && f.dead === undefined
  // 屋根を貫く針は、部屋の中からも見える。
  if (f.form['inside']) return true
  // 違う階にいる者は見せない。
  const here = g.site.room({ ...eye, z: eye.z + 0.2 }),
    there = g.site.room({ layer: p.layer, x: p.x, y: p.y, z: p.z + 0.2 })
  // 天井に張り付いた者は、同じ部屋の床と一緒に見える。
  const up = p.z + (there ? 0 : p.aloft)
  if (upstairs(g, eye, { layer: p.layer, x: p.x, y: p.y, z: up })) return false
  if (!sight.sees({ layer: p.layer, x: p.x, y: p.y, z: up }, d.r)) {
    // 塔や壁より高い者は、頭が見える。
    if (!(d.tall > 4 && away < 46 && !here)) return false
  }
  // 光る者は、草の陰にいても、目の端にいても分かる。
  if (f.kind === 'wisp' && f.dead === undefined) return true
  const top = f.dead === undefined ? d.tall * 0.85 : 0.3
  if (away > d.r + 1.1 && sight.screened(g.space, { ...p, z: up + top })) return false
  // 襲いかかる動きは、背後からでも見せる。何に打たれたか分からないまま倒れないようにする。
  if (f.act && f.mind === 'chase' && away < d.r + 3) return true
  // 掴まれる間合いに入る前から、向きに関係なく見せる。影だけでは、どこから掴まれたか分からない。
  if (f.dead !== undefined || dives || away < d.r + 2 || d.size === 'boss') return true
  const off = Math.abs(wrap(Math.atan2(p.y - eye.y, p.x - eye.x) - eye.facing))
  return off < wide / 2 + Math.atan2(d.r, away)
}

// 追跡の持続音や群れのうめきで、まだ見えない相手の接近を知らせない。
// 足音や息は、別に距離と遮蔽を通して鳴らす。
export function pressure(g: Game, seen: ReadonlyMap<string, boolean>) {
  const h = g.state.hero
  let quelled: Set<string> | undefined
  let chased = 0,
    count = 0
  for (const f of g.active) {
    if (quellLeft(f, g.tick)) {
      quelled ??= new Set()
      quelled.add(f.id)
      continue
    }
    if (f.dead !== undefined || f.form['hidden'] || h.layer !== f.layer || !seen.get(f.id)) continue
    count++
    if (f.mind === 'chase')
      chased = Math.max(chased, clamp(1.3 - Math.hypot(f.x - h.x, f.y - h.y) / 22))
  }
  return { chased, crowd: clamp(count / 14), ...(quelled && { quelled }) }
}
