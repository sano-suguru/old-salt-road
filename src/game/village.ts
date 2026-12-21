import { changed } from '../world/district'
import { barrier, blocked, gap, move, nearby } from '../world/space'
import { distance, notify, pos, sound, type Actor, type Game } from './model'
import { exchange, label, mass, stack } from './items'
import { wisp } from './ecology'

const day = 86400
const offers = new Map<string, [string, number, string, number, string]>([
  ['炭焼き', ['cooked', 1, 'whetstone', 1, '山の火なら、朝に水車が回ると出るよ']],
  ['車大工', ['plank', 3, 'wheel', 1, 'あの坂は、空の車でも二人で押した']],
  ['渡守', ['bread', 1, 'rope', 2, '舟を出す前に、水を叩いてみな']],
])
export function isThreat(a: Actor) {
  return (
    a.hp > 0 && a.name !== '兎' && a.name !== '渡守の馬' && a.name !== '鬼火' && !offers.has(a.name)
  )
}

function threatened(g: Game, a: Actor) {
  return g.actors.some(
    (enemy) =>
      isThreat(enemy) &&
      distance(enemy, a) <= 12 &&
      ((a.refugeUntil ?? 0) > g.tick || !barrier(g, a, enemy, 'sight')),
  )
}

function refusal(g: Game, a: Actor) {
  if (a.hp <= 0) return 'もう返事はない'
  if (a.offended === Math.floor(g.time / day)) return '今日は顔を見せるな'
  if ((a.refugeUntil ?? 0) > g.tick || threatened(g, a)) return '今は逃げろ'
  if (a.traded === Math.floor((g.time - 21600) / day)) return '次は朝六時に来てくれ'
  return ''
}
export function residentActions(g: Game, a: Actor) {
  const offer = offers.get(a.name)
  if (!offer || a.hp <= 0) return []
  const [take, n, give, m, story] = offer
  const talk = { name: '土地の話を聞く', run: () => notify(g, `${a.name}「${story}」`) }
  const reason = refusal(g, a)
  if (reason) return [talk, { name: reason, run: () => notify(g, reason) }]
  // 板の三枚目など、足元から出す分は現在の携行重量に含まれない。
  const held = g.player.items.reduce((count, s) => (s.item === take ? count + s.count : count), 0)
  const weight =
    mass(g.player.items) -
    Math.min(n, held) * mass([stack('one', take)]) +
    mass([stack('offer', give, m)])
  return [
    talk,
    {
      name: `${label(take)}${n} と ${label(give)}${m}を交換 · 交換後 ${(weight / 1000).toFixed(2)} kg`,
      run: () => {
        if (refusal(g, a) || !exchange(g, { [take]: n }, { [give]: m }, false, true)) return
        a.traded = Math.floor((g.time - 21600) / day)
        notify(g, `${a.name}「${story}」`)
      },
    },
  ]
}

function resident(g: Game, a: Actor) {
  if (a.hp <= 0) return
  a.work ??= pos(a)
  const hour = (g.time % day) / 3600
  const far = distance(g.player, a) > 64
  if ((a.hit ?? 0) >= 5) {
    a.offended = Math.floor(g.time / day)
    a.refugeUntil = g.tick + 300
  }
  if (!far && g.tick % 3 === 0 && threatened(g, a)) a.refugeUntil = g.tick + 300
  const stay = hour < 6 || hour >= 18 || (a.refugeUntil ?? 0) > g.tick
  const to = stay ? a.home : a.work
  if (far) {
    if (distance(a, to) > 0.1 && !blocked(g, to)) Object.assign(a, to)
    a.moving = false
    return
  }
  a.moving = distance(a, to) > 0.1
  if (a.moving) {
    a.angle = Math.atan2(to.y - a.y, to.x - a.x)
    const door = barrier(g, a, to)
    if (door?.kind === 'door' && !door.barred && gap(a, door) < 1) {
      door.open = true
      changed(g, door)
      sound(g, door, '戸を開ける', 6)
    }
    move(g, a, Math.cos(a.angle) * 0.06, Math.sin(a.angle) * 0.06)
  }
  if (g.tick % 15 !== 0) return
  // 出入りが済んでから戸を閉める。戸口に誰かいる場合は待つ。
  for (const p of nearby(g, a.home, 5)) {
    if (p.kind !== 'door' || !p.open || p.hp <= 0 || gap(a, p) < 0.8 || gap(g.player, p) < 0.35)
      continue
    if (Math.abs(p.x - a.home.x) > 0.1 || Math.abs(p.y - a.home.y) > 4.5) continue
    if (a.moving || g.actors.some((actor) => actor.hp > 0 && gap(actor, p) < 0.35)) continue
    p.open = false
    changed(g, p)
    sound(g, p, '戸を閉める', 6)
  }
}

function wanderingLight(g: Game, a: Actor) {
  const night = Math.floor((g.time - 68400) / day)
  if (a.wispNight !== night) {
    a.wispNight = night
    a.wispStep = 0
    Object.assign(a, pos(a.home))
  }
  const clock = g.time % day
  const index = a.wispStep ?? 0
  a.moving = wisp(clock >= 68400 || clock < 21600, g.weather === '霧', index)
  if (a.moving && !g.player.ride && distance(g.player, a) <= 4) {
    a.wispStep = index + 1
    if (a.wispStep < 3) a.x = a.home.x + 5 * a.wispStep
    else a.moving = false
  }
}

const localActors = new WeakMap<Game, { count: number; actors: Actor[] }>()
export function advanceVillage(g: Game) {
  let group = localActors.get(g)
  if (!group || group.count !== g.actors.length) {
    group = {
      count: g.actors.length,
      actors: g.actors.filter((a) => (!isThreat(a) && a.hp > 0) || a.name === '兎'),
    }
    localActors.set(g, group)
  }
  for (const a of group.actors) {
    switch (a.name) {
      case '鬼火':
        wanderingLight(g, a)
        break
      case '渡守の馬':
        if (a.hp > 0 && g.tick % 240 === 0 && distance(g.player, a) <= 32) {
          a.angle += Math.PI / 4
          sound(g, a, '馬の鈴', 12)
        }
        break
      case '兎':
        if (a.hp > 0) break
        a.diedAt ??= g.time
        if (
          g.time - a.diedAt >= 129600 &&
          distance(g.player, a.home) >= 40 &&
          distance(g.player, a) >= 40 &&
          !blocked(g, a.home, 0.15)
        ) {
          Object.assign(a, pos(a.home))
          a.hp = 12
          delete a.harvestedAt
          delete a.diedAt
          delete a.combat
          delete a.hit
          delete a.target
        }
        break
      default:
        resident(g, a)
    }
  }
}
