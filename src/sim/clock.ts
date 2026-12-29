import { risers } from './foes/index.ts'
import type { Game } from './game.ts'
import { firstShake, omenOf } from './omen.ts'
import { hourOf, hourTicks, isNight, nightOf, rate, type NightKind, type Weather } from './state.ts'

// 時計、鼓動、天気、夜の種類。眠っている間は時間だけを速く進める。
export const sleepRate = 44
export const stakesOf = (g: Game) => g.state.stakes.length
// 鼓動の間隔（時間）。楔を打つほど短くなる。
export const gapOf = (g: Game) => ([46, 41, 36, 30, 24][stakesOf(g)] ?? 24) / 80
export function advance(g: Game) {
  const { state } = g
  const hours = (state.hero.asleep ? sleepRate : 1) / hourTicks
  state.time += hours
  beat(g)
  sky(g)
  // 夕方に主人公が着いた日も、日が暮れる前に夜の予定を立てる。
  if (hourOf(state) >= 15) plan(g)
  return hours
}
const hearts = (g: Game) => {
  const { hero } = g.state
  return hero.layer > 0 && g.site.cave(hero.layer)?.plan.region === 'heart'
}
// 心臓の近くでは、鼓動が速い（秒）。墓守が傷つくほど速くなる。
const close = [8.4, 8.4, 7.2, 6]
function beat(g: Game) {
  const { state } = g,
    down = hearts(g),
    gap = down ? Math.min(gapOf(g), close[g.flag('sextonPhase')]! / 80) : gapOf(g)
  // 昼に下りた時も、すぐに鼓動が届く。
  if (down && state.beat.next - state.time > gap * 3.3) state.beat.next = state.time + gap
  if (state.time < state.beat.next) return
  if (state.ending === 'stop' || state.ending === 'wake') {
    state.beat.next = state.time + 9999
    return
  }
  const hour = hourOf(state),
    night = isNight(state)
  const first = night && hour < 21 && state.flags['beatNight'] !== nightOf(state) + 1
  if (!night && !down) {
    // 昼は止んでいる。次は夕方。
    state.beat.next = Math.floor(state.time / 24) * 24 + 19 + (hour >= 19 ? 24 : 0)
    return
  }
  state.beat.last = state.tick
  state.beat.n++
  const slow = state.ending === 'guard' ? 3 : 1
  state.beat.next = state.time + gap * slow * (0.92 + g.random('beat')() * 0.16)
  if (first) {
    state.beat.first = state.tick
    state.flags['beatNight'] = nightOf(state) + 1
    g.news.push({ kind: 'shake', force: firstShake[omenOf(state) ?? 'few'], long: 45 })
  } else g.news.push({ kind: 'shake', force: down ? 0.35 : 0.12, long: 14 })
  g.sound('heartbeat', state.hero, 0, {
    vary: first ? 1 : 0.4,
    far: down ? 60 : 44,
    stuff: first ? 'first' : 'beat',
  })
  if (night) risers(g)
}
const next: Record<Weather, readonly [Weather, number][]> = {
  clear: [
    ['cloud', 5],
    ['fog', 1.4],
  ],
  cloud: [
    ['clear', 4],
    ['rain', 3],
    ['fog', 1.6],
  ],
  rain: [
    ['cloud', 4],
    ['storm', 1.6],
  ],
  fog: [
    ['cloud', 3],
    ['clear', 3],
  ],
  storm: [['rain', 1]],
}
function sky(g: Game) {
  const w = g.state.weather
  const wind = { clear: 0.18, cloud: 0.32, rain: 0.5, fog: 0.06, storm: 1 }[w.kind]
  w.wind += (wind - w.wind) * 0.002
  if (g.state.time < w.until) {
    if (w.kind === 'storm' && g.random('thunder')() < 1 / (22 * rate))
      g.sound('thunder', g.state.hero, 0, { far: 60, vary: g.random('thunder')() })
    return
  }
  const r = g.random('weather'),
    list = next[w.kind]
  let n = r() * list.reduce((s, [, v]) => s + v, 0)
  const kind = list.find(([, v]) => (n -= v) <= 0)?.[0] ?? list[0]![0]
  w.last = w.kind
  w.kind = kind
  w.since = g.state.time
  w.until = g.state.time + (kind === 'storm' ? 1.5 + r() * 2 : 3 + r() * 6)
}
// 夜の種類を決め、出てくる者を時刻ごとに並べる。続けて同じ種類にしない。
const hordes: Record<string, readonly string[]> = {
  ferry: ['walker', 'drowned'],
  village: ['walker', 'walker', 'hound', 'crawler'],
  field: ['walker', 'armored', 'runner', 'walker'],
  marsh: ['drowned', 'walker', 'bloated'],
  mine: ['walker', 'bloated', 'walker'],
  city: ['walker', 'runner', 'paired', 'walker'],
  forest: ['hound', 'walker', 'paired'],
  flower: ['walker', 'headless', 'walker', 'paired'],
  fortress: ['armored', 'ghoul', 'walker'],
  road: ['walker', 'walker', 'hound'],
}
const few: Record<string, readonly string[]> = {
  ferry: ['drowned', 'hound'],
  village: ['ghoul', 'hound', 'runner'],
  field: ['charger', 'runner', 'armored'],
  marsh: ['bowel', 'drowned', 'bloated'],
  mine: ['troll', 'bloated'],
  city: ['bearer', 'runner', 'harpy'],
  forest: ['wolf', 'hound'],
  flower: ['wolf', 'headless'],
  fortress: ['ghoul', 'wyvern', 'armored'],
  road: ['troll', 'wolf', 'charger'],
}
export function plan(g: Game) {
  const { state } = g,
    night = nightOf(state) + (hourOf(state) < 12 ? 1 : 0)
  if (state.night.day === night) return
  const r = g.random('night'),
    n = stakesOf(g),
    old = state.night.kind
  // 最初の夜は、少数と向き合う夜にする。
  const odds: [NightKind, number][] = [
    ['quiet', 2.4 - n * 0.35],
    ['few', 2.6],
    ['horde', 1.6 + n * 0.5 + Math.min(1.4, night * 0.12)],
  ]
  const list = odds.filter(([k]) => k !== old || night === 0)
  let v = r() * list.reduce((s, [, w]) => s + w, 0)
  let kind: NightKind = list.find(([, w]) => (v -= w) <= 0)?.[0] ?? 'few'
  // 大群の夜が長く来ないままにはしない。
  if (night - g.flag('hordeNight') > 4) kind = 'horde'
  if (night <= 0) kind = 'few'
  if (kind === 'horde') g.set('hordeNight', night)
  const waves: (typeof state.night)['waves'] = [],
    base = night * 24 + 12
  const more = 1 + n * 0.16 + Math.min(0.5, night * 0.03)
  // 夜半に大群が通る。その前後だけは、誰も通らない。
  const at = kind === 'horde' ? 9.2 + r() * 2.6 : Infinity
  // 何も起きない間が長くならないように、どの夜も誰かが通る。
  for (let t = 7.6, i = 0; t < 17; t += 0.95 + r() * 0.2, i++)
    if (t < at - 0.2 || t > at + 0.9) {
      const rare = kind === 'few' && i % 3 === 1
      waves.push({
        at: base + t,
        kind: rare ? 'few' : 'quiet',
        n: rare && r() < 0.35 * more ? 2 : 1,
        from: r() * 6.28,
      })
    }
  if (kind === 'horde')
    waves.push({ at: base + at, kind, n: Math.round(18 * more), from: r() * 6.28 })
  waves.sort((a, b) => a.at - b.at)
  state.night = { day: night, kind, waves, guard: state.night.guard }
}
export function waveKinds(region: string, kind: string) {
  const t = kind === 'few' ? few : hordes,
    list = t[region] ?? t['road']!
  return kind === 'quiet' ? list.slice(0, 1) : list
}
