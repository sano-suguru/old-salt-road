import type { Actor, Game } from '../game/model'
import { shallows } from '../game/shore'
import { barrier, intercept } from '../world/space'
import { type Paint, cream } from './paint'
import { mat } from './palette'

const ranges: Record<string, number> = {
  黒騎士: 2.3,
  納骨堂の巨人: 2.8,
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
    const cover = barrier(g, a, end, 'sight')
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
  if (stare || special === 'gaze') {
    sight(p, g, a)
    return
  }
  if (special === 'open' || special === 'shift' || special === 'bark') return
  const horse = a.name === '首のない軍馬'
  const span =
    a.name === 'トロール'
      ? 105
      : a.name === '納骨堂の巨人' || a.name === '黒騎士'
        ? 100
        : a.name === '水馬'
          ? 90
          : 0
  const size = horse ? 2 : span ? 1.67 : 1.18
  p.ground(a.x, a.y, 0.113, size, size, amber, mat.ring)
  if (special === 'warn' || special === 'sprint') return
  const dx = Math.cos(a.angle),
    dy = Math.sin(a.angle)
  const walking = a.name === '溺死者' && g.generatorVersion >= 4 && !shallows(g, a)
  const reach = walking ? 1.1 : (dash ?? ranges[a.name] ?? 1.1)
  if (span)
    for (let j = -10; j <= 10; j++) {
      const turn = a.angle + (span * j * Math.PI) / 3600
      p.ground(
        a.x + Math.cos(turn) * reach,
        a.y + Math.sin(turn) * reach,
        0.115,
        0.097,
        0.16,
        amber,
        mat.warning,
        turn,
      )
    }
  for (const side of [-1, 1]) {
    p.rod(
      a.x + dx * reach,
      a.y + dy * reach,
      0.149,
      -0.25 * dx - 0.22 * side * dy,
      -0.25 * dy + 0.22 * side * dx,
      0,
      0.122,
      amber,
      mat.warning,
    )
    if (!dash) continue
    const width = horse ? 0.6 : 0.3
    const x = a.x + dx * dash * 0.5 - dy * width * side,
      y = a.y + dy * dash * 0.5 + dx * width * side
    p.ground(x, y, 0.12, dash, 0.21, 0x713724, 0, a.angle)
    p.ground(x, y, 0.136, dash, 0.103, amber, mat.warning, a.angle)
  }
}
