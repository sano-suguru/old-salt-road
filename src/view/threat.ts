import { giantSweep } from '../game/ecology'
import type { Actor, Game } from '../game/model'
import { wading } from '../game/shore'
import { barrier, intercept } from '../world/space'
import { type Paint, cream } from './paint'
import { mat } from './palette'

const ranges: Record<string, number> = {
  黒騎士: 2.3,
  納骨堂の巨人: giantSweep.reach,
  トロール: 2.1,
  溺死者: 1.4,
  死んだ猟犬: 1.2,
  食屍鬼: 1.2,
  人狼: 1.45,
  バジリスク: 1.2,
  水馬: 1.5,
}

// 目線を遮る戸や支柱で一本ずつ線を切る。照明やカメラの向きでは切替えない。
function sight(p: Paint, g: Game, a: Actor) {
  const active = !!a.combat?.stare
  for (let j = -10; j <= 10; j++) {
    const angle = a.angle + (j * Math.PI) / 72
    const dx = Math.cos(angle),
      dy = Math.sin(angle)
    const end = { x: a.x + dx * 7, y: a.y + dy * 7, floor: a.floor }
    const cover = barrier(g, a, end, 'look')
    const d = cover ? Math.max(0, intercept(a, end, cover) * 7 - 0.05) : 7
    if (d < 0.15) continue
    if (Math.abs(j) === 10) {
      p.ground(a.x + (dx * d) / 2, a.y + (dy * d) / 2, 0.123, d, 0.19, 0x305338, 0, angle)
      p.ground(
        a.x + (dx * d) / 2,
        a.y + (dy * d) / 2,
        0.135,
        d,
        0.095,
        active ? 0xd4faff : cream,
        mat.warning,
        angle,
      )
    } else if (active || j % 2 === 0)
      p.ground(
        a.x + dx * d,
        a.y + dy * d,
        0.13,
        0.12,
        0.21,
        active ? 0xd4faff : cream,
        mat.warning,
        angle,
      )
  }
}

const amber = 0xffd469
export function telegraph(p: Paint, g: Game, a: Actor) {
  const { special, stare, dash } = a.combat ?? {}
  if (a.hp <= 0 || (!a.windup && !dash && !stare)) return
  // 姿を隠した相手の位置を、地面の輪や矢で明かさない。
  if (a.floor !== g.player.floor || barrier(g, g.player, a, 'look')) return
  if (stare || special === 'gaze') {
    sight(p, g, a)
    return
  }
  if (special === 'open' || special === 'shift' || special === 'bark') return
  const horse = a.name === '首のない軍馬'
  const span =
    a.name === 'トロール'
      ? 105
      : a.name === '納骨堂の巨人'
        ? giantSweep.arc
        : a.name === '黒騎士'
          ? 100
          : a.name === '水馬'
            ? 90
            : 0
  const size = horse ? 2 : span ? 1.67 : 1.18
  p.ground(a.x, a.y, 0.113, size, size, amber, mat.ring)
  if (special === 'warn' || special === 'sprint') return
  const dx = Math.cos(a.angle),
    dy = Math.sin(a.angle)
  const walking = a.name === '溺死者' && !wading(g, a)
  const reach = walking ? 1.1 : (dash ?? ranges[a.name] ?? 1.1)
  if (span) {
    // 俯角35度では細い点が消える。薙ぎ払いの端は足元の輪と同じく最小幅を保つ。
    const thickness = Math.max(0.097, 1.96 / p.k)
    for (let j = -10; j <= 10; j++) {
      const turn = a.angle + (span * j * Math.PI) / 3600
      p.ground(
        a.x + Math.cos(turn) * reach,
        a.y + Math.sin(turn) * reach,
        0.115,
        Math.abs(j) === 10 ? thickness * 1.8 : thickness,
        0.16,
        amber,
        mat.warning,
        turn,
      )
    }
  }
  const single = !dash && !span && a.combat?.victim === g.player.id
  // 近接攻撃の矢印は最小ズームで3 pxの幅を確保し、接地点が重なっても先端を表示する。
  const tipWidth = single ? Math.max(0.16, 3 / p.k) : 0.122
  const length = single ? 0.34 : 0.25
  const spread = single ? 0.31 : 0.22
  for (const side of [-1, 1]) {
    p.rod(
      a.x + dx * reach,
      a.y + dy * reach,
      single ? 0.219 : 0.149,
      -length * dx - spread * side * dy,
      -length * dy + spread * side * dx,
      0,
      tipWidth,
      amber,
      mat.warning,
    )
    // 一体を狙う打撃は主人公の足元に矢先が隠れる。前方120度の内側で同じ向きを左右にも示す。
    if (single) {
      const flank = reach * 0.59 * side
      const at = {
        x: a.x + reach * 0.77 * dx - dy * flank,
        y: a.y + reach * 0.77 * dy + dx * flank,
        floor: a.floor,
      }
      if (barrier(g, a, at)) continue
      for (const s of [-1, 1])
        p.rod(
          at.x,
          at.y,
          0.145,
          -0.32 * dx - 0.205 * s * dy,
          -0.32 * dy + 0.205 * s * dx,
          0,
          0.19,
          amber,
          mat.warning,
        )
    }
    if (!dash) continue
    const width = horse ? 0.6 : 0.3
    const x = a.x + dx * dash * 0.5 - dy * width * side,
      y = a.y + dy * dash * 0.5 + dx * width * side
    p.ground(x, y, 0.12, dash, 0.21, 0x713724, 0, a.angle)
    p.ground(x, y, 0.136, dash, 0.103, amber, mat.warning, a.angle)
  }
}

// 見えていない相手が触れるほど近い。姿も名も出さず、足元へ伸びる暗がりの揺れだけを返す。
export function presence(
  air: Paint,
  from: { x: number; y: number },
  at: { x: number; y: number },
  strength: number,
) {
  const dx = at.x - from.x,
    dy = at.y - from.y
  const r = Math.max(0.01, Math.hypot(dx, dy)),
    way = Math.atan2(dy, dx)
  // 近いほど濃く、息のように速く寄せては引く。
  const breath = 0.5 + 0.5 * Math.sin(air.seconds * (7.5 - r * 1.5))
  const tip = Math.max(0.35, r - 1.5 - breath * 0.35)
  for (let i = 0; i < 6; i++) {
    const d = tip + i * 0.27
    const side = Math.sin(air.seconds * 2.3 + i * 1.9) * 0.05 * i
    const size = (0.34 + i * 0.13) * strength
    air.ground(
      from.x + Math.cos(way) * d - Math.sin(way) * side,
      from.y + Math.sin(way) * d + Math.cos(way) * side,
      0.1 + i * 0.002,
      size * 1.5,
      size,
      0,
      mat.smoke,
      way,
    )
  }
}
