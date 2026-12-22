import { hounds } from '../game/activity'
import { pos, type Actor, type Game, type Noise } from '../game/model'

// 描画と共有する一コマの振れ角。人型と常歩は10 Hz、突進だけ15 Hz。
export const gaitRate = { dead: 1.15, walk: 0.75, hound: 1.243, charge: 1.36 }

// 片足を引く間隔は5〜6コマ。次の接地直前まで字幕を保ち、左右の方向を読み取れるようにする。
export function footfallCaption(name: string) {
  if (name === '首輪の音') return Math.ceil((2 * Math.PI) / gaitRate.hound) * 3 - 1
  return name === '具足の音' || name === '足を引きずる'
    ? Math.ceil((2 * Math.PI) / gaitRate.dead) * 3 - 1
    : 15
}

type Footfall = { event: Noise; walker: Actor; fraction: number }

// 歩きは引きずる片足、駆け足と蹄は両足。音は足が下りたコマで一度だけ作る。
// 戦闘の物音を増やさず、画面に映らない同じ階の足運びも使う。
export function footfalls(g: Game, last: number) {
  if (last >= g.tick || g.tick - last > 4) return []
  function landed(angle: number, interval: number, arc: number) {
    return (
      Math.floor((Math.floor(g.tick / interval) * angle) / arc) >
      Math.floor((Math.floor(last / interval) * angle) / arc)
    )
  }
  const run = landed(gaitRate.dead, 3, Math.PI)
  const walk = landed(gaitRate.dead, 3, 2 * Math.PI)
  const hoof = landed(gaitRate.walk, 3, Math.PI)
  const charge = landed(gaitRate.charge, 2, Math.PI)
  const nearest: Footfall[] = []
  // 猟犬は前脚の片側が下りて革帯が戻るたびに一度。鉄輪だけのコマは組だけを見る。
  const collar = landed(gaitRate.hound, 3, 2 * Math.PI)
  const all = run || hoof || charge
  if (!all && !collar) return nearest
  for (const a of all ? g.actors : hounds(g)) {
    if (a.hp <= 0 || a.windup || a.floor !== g.player.floor || a.z || a.combat?.prone) continue
    let name: string, radius: number
    if (a.name === '死んだ猟犬') {
      if (!collar || !a.moving) continue
      name = '首輪の音'
      // 並走中は革帯が強く鳴る歩を交互にずらす。同じコマに二頭分を重ねず、
      // 一方のすぐ隣でもう一方の足音をいつも隠してしまうのを防ぐ。
      const stride = Math.floor((Math.floor(g.tick / 3) * gaitRate.hound) / (2 * Math.PI))
      radius = a.combat?.barked === (stride % 2 === 1) ? 10 : 16
    } else if (a.name === '首のない軍馬') {
      if (a.combat?.dash ? !charge : !hoof || !a.moving) continue
      name = '蹄の音'
      radius = 14
    } else {
      if (!a.moving || !run) continue
      const fast = a.name === '走る死者' && (a.combat?.runUntil ?? 0) >= g.tick
      if (fast) name = '駆け足'
      else if (!walk) continue
      else if (a.name === '元衛兵') name = '具足の音'
      else if (a.name === '歩く死者' || a.name === '走る死者') name = '足を引きずる'
      else continue
      radius = fast ? 10 : 7
    }
    const fraction = ((a.x - g.player.x) ** 2 + (a.y - g.player.y) ** 2) / (radius * radius)
    if (fraction > 1) continue
    // 群れの人数によらず、音の経路を調べるのは近い三候補まで。
    let i = nearest.length
    while (i && nearest[i - 1]!.fraction > fraction) i--
    if (i >= 3) continue
    nearest.splice(i, 0, { event: { ...pos(a), tick: g.tick, name, radius }, walker: a, fraction })
    if (nearest.length > 3) nearest.pop()
  }
  return nearest
}
