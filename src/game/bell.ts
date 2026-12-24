import { audibility } from '../world/acoustics'
import { nearby } from '../world/space'
import { toll } from './habits'
import { notify, pos, sound, type Game, type Prop } from './model'

const day = 108000
const windAt = 18.75 * 4500
const ringAt = 19 * 4500
const dropTime = 8 * 30
const clock = (g: Game) => Math.round(g.time * 1.25) % day

// 前庭の錘の位置。自動の巻き上げ・落下は手で鳴らした綱とは独立している。
export function weightHeight(g: Game, p: Prop) {
  if (p.hp <= 0 || p.barred) return 0
  const t = clock(g)
  if (p.stage === 1) return Math.min(1, Math.max(0, (t - windAt) / 90))
  if (p.stage === 2) return 1
  if (p.stage === 3) return Math.min(1, Math.max(0, 1 - (t - ringAt) / dropTime))
  return 0
}

// 前庭からは綱だけが手に届く。操作と表示は同じ鐘の揺れと破損を参照する。
export function linkedBell(g: Game, cord: Prop) {
  return cord.to && nearby(g, cord.to, 0).find((b) => b.kind === 'bell' && b.floor === 0)
}

// 谷中の死者を止める鐘なので、村外れの主人公にも必ず聞こえる。死者は遠い音では集まらない。
const near = 32
const valley = 6000
function strike(g: Game, p: Prop) {
  if (!p.hp || (p.ready ?? 0) > g.time) return false
  p.ready = g.time + 20 * 24
  sound(g, p, p.name, near)
  return true
}
export function ringBell(g: Game, p: Prop) {
  if (!strike(g, p)) notify(g, 'まだ鐘が揺れている')
}

export function pin(g: Game, p: Prop) {
  p.barred = !p.barred
  // 留め直しても、失われた巻き上げを復元しない。次の18時45分を待つ。
  p.stage = 0
  sound(g, p, p.barred ? '留め具を外す' : '留め具を戻す', 3)
  notify(g, p.barred ? '留め具を抜いた。錘が止まった' : '錘をつないだ。次の夕べに動き出す')
}

export function advanceBell(g: Game) {
  const t = clock(g)
  const wind = t - windAt
  if (
    wind !== 0 &&
    wind !== 30 &&
    wind !== 60 &&
    wind !== 90 &&
    t !== ringAt &&
    t !== ringAt + dropTime
  )
    return
  const front = g.props.find((b) => b.kind === 'bell' && b.floor === 0)
  if (!front || front.barred || front.hp <= 0) return
  if (wind === 0) front.stage = 1
  if (wind <= 60 && front.stage === 1) sound(g, front, '鎖が軋む', 12)
  if (wind === 90 && front.stage === 1) front.stage = 2
  if (t === ringAt && (front.stage === 2 || front.stage === undefined)) {
    front.stage = strike(g, front) ? 3 : 0
    if (front.stage) {
      toll(g)
      const struck = { ...pos(front), tick: g.tick, name: front.name, radius: near }
      if (!g.player.floor && audibility(g, g.player, struck) < 0)
        sound(g, front, '遠い鐘', valley, true)
    }
  }
  if (t === ringAt + dropTime && front.stage === 3) {
    front.stage = 0
    const lower = g.props.find((b) => b.kind === 'bell' && b.floor < 0)
    if (lower) strike(g, lower)
  }
}
