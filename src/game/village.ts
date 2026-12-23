import { cartInPath } from './transport'
import { inWay } from './clearance'
import { lodging } from '../world/shelter'
import { changed, mapVersion } from '../world/district'
import { inside, barrier, blocked, cartInWay, gap, move, nearby, solid } from '../world/space'
import { distance, notify, pos, sound, type Actor, type Game, type Pos, type Prop } from './model'
import { label } from './catalog'
import { burden } from './wording'
import { exchange, exchangePlan } from './inventory'
import { wisp } from './ecology'
import {
  dwellings,
  husbandId,
  isFolk,
  isResident,
  knows,
  learn,
  type Folk,
  type Resident,
} from './folk'
import { roused } from './habits'
import { dark } from './hours'
import { begin } from './items'
import { human } from './strikes'
import { speak } from './voices'
import { watched } from './wake'

const day = 86400
type Offer = readonly [take: string, count: number, give: string, amount: number]
const offers: Record<Folk, Offer> = {
  リーゼ: ['cloth', 2, 'bandage', 1],
  ティル: ['apple', 2, 'tallow', 1],
  ヨースト: ['cooked', 1, 'whetstone', 1],
  ベルタ: ['plank', 3, 'wheel', 1],
  マティス: ['bread', 1, 'rope', 2],
}
export function isThreat(a: Actor) {
  return (
    a.hp > 0 &&
    !a.bound &&
    a.name !== '兎' &&
    a.name !== 'マティスの馬' &&
    a.name !== '鬼火' &&
    !isFolk(a.name)
  )
}

// 避難後は壁越しでも12 m以内に敵が残れば引き返さない。
// 同じ敵が休止している間、遠い家から毎tick全員を探し直さずに済む。
const nearbyThreat = new WeakMap<Actor, number>()
function threatened(g: Game, a: Actor) {
  // 昼のティルは死者の列に混じっている。気づいた死者からだけ逃げる。
  const mingling = a.name === 'ティル' && !dark(g)
  const hiding = (a.refugeUntil ?? -1) >= g.tick
  const dangerous = (enemy: Actor) =>
    enemy.floor === a.floor &&
    Math.abs(enemy.x - a.x) <= 12 &&
    distance(enemy, a) <= 12 &&
    isThreat(enemy) &&
    (!mingling || !human(enemy) || roused(enemy)) &&
    (hiding || !barrier(g, a, enemy, 'sight'))
  const last = g.actors[nearbyThreat.get(a) ?? -1]
  if (last && dangerous(last)) return true
  const index = g.actors.findIndex(dangerous)
  if (index < 0) return false
  nearbyThreat.set(a, index)
  return true
}

const nextTrade = '次は夜が明けてから来てくれ'
function refusal(g: Game, a: Actor) {
  if (a.hp <= 0) return 'もう返事はない'
  if (a.offended === Math.floor(g.time / day)) return '今日は顔を見せるな'
  if ((a.refugeUntil ?? 0) > g.tick || threatened(g, a)) return '今は逃げろ'
  if (g.player.cooldown || g.player.hit || g.player.stun) return '戦闘中は交換できない'
  if (a.traded === Math.floor((g.time - 21600) / day)) return nextTrade
  return ''
}
// 選択中も時間は進む。交換品の引き渡しは最後のクリックまで行わない。
export function canTrade(g: Game, a: Actor) {
  return (
    isFolk(a.name) &&
    !refusal(g, a) &&
    distance(g.player, a) < 1.5 &&
    !barrier(g, g.player, a, 'sight')
  )
}

const meals = ['bread', 'apple', 'cooked', 'roast', 'meat'] as const
type Service = { name: string; reason?: string; run: () => void }
const wounded = (p: Game['player']) =>
  p.bleeding ||
  p.bite !== undefined ||
  !!p.fester ||
  p.hp < 70 ||
  (['leg', 'arm'] as const).some((limb) => p[limb] && p.splint !== limb)
// 取引のほかに、その人だけに頼めること。
function services(g: Game, a: Resident): Service[] {
  const p = g.player
  const say = (text: string, ticks = 210) => notify(g, `${a.name}「${text}」`, ticks)
  switch (a.name) {
    case 'リーゼ': {
      const today = Math.floor(g.time / day)
      const list: Service[] = []
      if (wounded(p))
        list.push({
          name: '傷を手当てしてもらう',
          ...(a.tended === today ? { reason: '今日はもう薬がない' } : {}),
          run: () =>
            begin(g, '手当てを受ける', 8, () => {
              if (a.hp <= 0 || distance(p, a) > 1.8 || a.tended === today) return
              a.tended = today
              p.bleeding = false
              delete p.bite
              delete p.fester
              if (p.leg) p.splint = 'leg'
              else if (p.arm) p.splint = 'arm'
              p.hp = Math.min(100, p.hp + 20)
              say(
                g.time % 2 < 1
                  ? '動かないで。……結び目は、きつくしてある。自分ではほどかないこと'
                  : '左手で結ぶから、変な形でしょう。……昔から、直らないの',
              )
            }),
        })
      if (knows(g, 'cloth') && !knows(g, 'asked-cloth-2'))
        list.push({
          name: '番号の布のことを聞く',
          run: () => {
            if (!knows(g, 'asked-cloth')) {
              learn(g, 'asked-cloth')
              say('患者さんを、間違えないためよ。……それだけ。それだけの布')
            } else if (a.told && a.told > 3) {
              learn(g, 'asked-cloth-2')
              say(
                'ほどけないように結んだの。教わったとおりに、誰かが。……四十一番のことは、聞かないで',
              )
            } else say('その話は、また今度。手が、震えるから')
          },
        })
      return list
    }
    case 'ティル': {
      const food = meals.find((item) =>
        p.items.some((s) => s.item === item && s.expires?.some((t) => t > g.time) !== false),
      )
      if (!knows(g, 'till-fed'))
        return [
          {
            name: '食べ物を分ける',
            ...(food ? {} : { reason: '分けられる食べ物がない' }),
            run: () => {
              if (!food || !exchange(g, { [food]: 1 }, {})) return
              learn(g, 'till-fed')
              say('……ありがとう。お礼に、歩き方を教えてあげる。覚えたら、列の中を歩けるよ')
            },
          },
        ]
      if (p.mimic) return []
      return [
        {
          name: '死者の歩き方を教わる',
          run: () =>
            begin(g, '歩き方を真似る', 10, () => {
              if (a.hp <= 0 || distance(p, a) > 2.5) return
              p.mimic = true
              say(
                'しゃがむくらいに腰を落として。構えないこと。走らないこと。……うまいよ。うますぎるくらい',
                270,
              )
            }),
        },
      ]
    }
    case 'ヨースト':
      return knows(g, 'furnace') && !knows(g, 'jost-wax')
        ? [
            {
              name: '炉が燃えていたと伝える',
              run: () => {
                if (!exchange(g, {}, { candle: 1 }, false, true)) return
                learn(g, 'jost-wax')
                say(
                  '……そうか。これを持っていけ。最後の巣から採った蝋だ。俺の分だったが、俺には要らん',
                  240,
                )
              },
            },
          ]
        : []
    case 'ベルタ': {
      const door = g.props.find((b) => b.id === a.id + '-door')
      const kin = g.actors.find((b) => b.id === husbandId)
      if (!door?.hp || !door.barred || !kin?.bound || !a.told) return []
      return [
        {
          name: '奥の部屋を見せてもらう',
          run: () => {
            if (a.told! < 3) {
              say('だめ。……知らない人が来ると、暴れるんだ')
              return
            }
            delete door.barred
            changed(g, door)
            sound(g, door, '鍵を回す', 5)
            learn(g, 'husband-door')
            say('見るだけだよ。鎖は、床の印までしか届かない。……灯をやるって言うなら、止めない', 270)
          },
        },
      ]
    }
    default:
      return []
  }
}

export function residentActions(g: Game, a: Actor) {
  if (!isResident(a) || a.hp <= 0) return []
  const [take, n, give, m] = offers[a.name]
  // 品を渡さなくても話を最後まで聞ける。
  const talk = {
    name: '話す',
    run: () => {
      const line = speak(g, a)
      notify(g, `${a.name}「${line}」`, Math.max(150, line.length * 5))
    },
  }
  const reason = refusal(g, a)
  if (reason) {
    const reply = { name: reason, run: () => notify(g, reason) }
    // 一日の交換を終えた後も、避難中や戦闘中でなければ話せる。
    return reason === nextTrade ? [talk, ...services(g, a), reply] : [reply]
  }
  // 期限内の食品と足元の束を、実際の引き渡しと同じ規則で選ぶ。
  // life.actions は確定時に表示と支払う現物を照合する。
  const cost = { [take]: n }
  const goods = { [give]: m }
  const plan = exchangePlan(g, cost, goods, true)
  const ground = plan.booking?.parts.reduce(
    (sum, part) => sum + (part.owner === g.player.id ? 0 : part.count),
    0,
  )
  const source = ground ? (ground === n ? '（足元）' : '（うち足元' + ground + '）') : ''
  const trade = `${label(take)}×${n}${source}と${label(give)}×${m}を交換`
  const load = plan.carrying ? burden(plan.carrying) : ''
  const weight = load && load !== burden(g.player.items) ? '交換すると' + load : ''
  return [
    talk,
    ...services(g, a),
    {
      name: [trade, weight, plan.error].filter(Boolean).join(' · '),
      payment: plan.booking?.parts,
      run: () => {
        if (refusal(g, a) || !exchange(g, cost, goods, false, true)) return
        a.traded = Math.floor((g.time - 21600) / day)
        notify(g, `${label(give)}を受け取った`, 150)
      },
    },
  ]
}

// 戸板を新設した後は部材のIDが変わる。横木や補強を解かないよう、
// 元の戸以外は自分の住居の内室だけを対象にする。
function privateDoor(a: Actor, door: Prop) {
  return (
    door.id === a.id + '-door' ||
    (door.name === '内室の戸' && lodging.some(([id, house]) => id === a.id && house === door.house))
  )
}

function canPass(a: Actor, door: Prop) {
  return (
    door.kind === 'door' &&
    !door.reinforced &&
    !door.keyId &&
    (!door.barred || privateDoor(a, door))
  )
}

// 作業場から玄関を通り、部屋で直角に曲がって内室へ向かう。
// 直線の区間に対する最近点。部材の中心からも、歩きかけの人からも使う。
const axis = (v: number, l: number, r: number) =>
  Math.max(Math.min(l, r), Math.min(v, Math.max(l, r)))
function nearest(p: Pos, from: Pos, to: Pos) {
  return { x: axis(p.x, from.x, to.x), y: axis(p.y, from.y, to.y), floor: from.floor }
}
// 歩いて通う距離。これより遠い持ち場へは、見られていない間に移る。
const stride = 22
const paths = new WeakMap<Actor, { revision: number; key: string; points?: Pos[] }>()
function commute(g: Game, a: Actor, work: Pos, corner: Pos) {
  // 離れた所に移り住んだ者は、見られていない間に行き来する。
  if (distance(work, a.home) > stride) return undefined
  const key = [work.x, work.y, a.home.x, a.home.y].join(' ')
  const revision = mapVersion(g)
  const previous = paths.get(a)
  if (previous?.revision === revision && previous.key === key) return previous.points
  const obstacles = nearby(g, corner, Math.max(6, distance(work, corner) + 1)).filter(
    (b) => solid(b, 'walk') && !canPass(a, b),
  )
  // 玄関幅1.4 m、歩く半径0.3 m。中央が家具で塞がれば左右に0.35 m寄る。
  const lanes = [0, -0.35, 0.35]
  for (const dx of lanes)
    for (const dy of lanes) {
      const turn = { ...corner, x: corner.x + dx, y: corner.y + dy }
      const points = [work]
      if (turn.x !== work.x) points.push({ ...work, x: turn.x })
      points.push(turn)
      if (dy) points.push({ ...a.home, y: turn.y })
      points.push(a.home)
      if (
        points.some(
          (to, i) => i && obstacles.some((b) => gap(nearest(b, points[i - 1]!, to), b) < 0.3),
        )
      )
        continue
      paths.set(a, { revision, key, points })
      return points
    }
  paths.set(a, { revision, key })
  return undefined
}

// 保存後・避難をやめた時・家具を移した後にも、今いる区間から辿り直す。
function waypoint(a: Actor, points: Pos[], stay: boolean) {
  const step = stay ? 1 : -1
  let closest = Infinity
  let next = stay ? a.home : points[0]!
  for (let i = stay ? 1 : points.length - 2; i >= 0 && i < points.length; i += step) {
    const to = points[i]!
    if (distance(a, to) < 0.04) continue
    const at = nearest(a, points[i - step]!, to)
    const d = distance(a, at)
    if (d > closest) continue
    closest = d
    next = d > 0.04 ? at : to
  }
  return next
}

function resident(g: Game, a: Actor) {
  if (a.hp <= 0) return
  a.work ??= pos(a)
  const hour = (g.time % day) / 3600
  const far = distance(g.player, a) > 64
  // 戦闘の後に来る。次の tick の被弾表示で避難時間を延ばさない。
  if (a.hit === 6) a.refugeUntil = g.tick + 300
  // 遠方では新たな避難を始めず、退避済みなら安全が続いた時間だけ数える。
  if (((a.refugeUntil ?? -1) >= g.tick || (!far && g.tick % 3 === 0)) && threatened(g, a))
    a.refugeUntil = g.tick + 300
  const stay = hour < 6 || hour >= 18 || (a.refugeUntil ?? 0) > g.tick
  const to = stay ? a.home : a.work
  const own = isResident(a) && g.houses.find((h) => h.id === dwellings[a.name])
  // 自分の家へは、戸口の正面から入る。
  const gate = own && distance(own, a.home) < 5 ? own.x : a.work.x
  const corner = { x: gate, y: a.home.y, floor: a.home.floor }
  if (far) {
    a.moving = false
    if (distance(a, to) <= 0.1 || blocked(g, to)) return
    if (distance(a.work, a.home) <= stride && !commute(g, a, a.work, corner)) return
    Object.assign(a, to)
  } else {
    a.moving = distance(a, to) > 0.1
    if (!a.moving && g.tick % 15 !== 0) return

    if (a.moving) {
      const route = commute(g, a, a.work, corner)
      if (!route) {
        a.moving = false
        const away = distance(a.work, a.home) > stride && g.tick % 15 === 0
        if (away && !watched(g, a) && !watched(g, to) && !blocked(g, to)) Object.assign(a, pos(to))
        return
      }
      const next = waypoint(a, route, stay)
      a.angle = Math.atan2(next.y - a.y, next.x - a.x)
      const door = barrier(g, a, next)
      if (door && canPass(a, door) && gap(a, door) < 1) {
        door.open = true
        if (door.barred) door.barred = false
        changed(g, door)
        sound(g, door, '戸を開ける', 6)
      }
      const before = g.player.ride ? pos(a) : undefined
      move(g, a, Math.cos(a.angle) * 0.06, Math.sin(a.angle) * 0.06)
      if (before && cartInPath(g, before, a, 0.3)) {
        Object.assign(a, before)
        a.moving = false
      }
    }
    if (g.tick % 15 !== 0) return
  }
  for (const door of nearby(g, corner, 5)) {
    if (door.kind !== 'door' || door.hp <= 0 || door.reinforced || gap(a, door) < 0.72) continue
    const inner = privateDoor(a, door)
    if (!inner && (Math.abs(door.x - corner.x) > 0.1 || Math.abs(door.y - corner.y) > 4.5)) continue
    if (!door.open && (!inner || door.barred)) continue
    // 出かけた先から表の戸は閉められない。
    if (!inner && !far && gap(a, door) > 2.5 && inside(g, a)?.id !== door.house) continue
    // これから通る戸と、誰かが通っている戸は閉めない。プレイヤーを内室に閉じ込めない。
    if (a.moving && (a.x - door.x) * (to.x - door.x) + (a.y - door.y) * (to.y - door.y) <= 0)
      continue
    if (inWay(g, door, 0.35)) continue
    // 主人公が開けて入ろうとしている表の戸は、目の前で閉めない。
    if (!inner && g.player.floor === door.floor && distance(g.player, door) < 1.8) continue
    if (
      inner &&
      g.player.floor === door.floor &&
      Math.abs(g.player.y - door.y) < 0.96 &&
      (g.player.x - door.x) * Math.sign(a.home.x - door.x) > 0 &&
      Math.abs(g.player.x - door.x) < 1.91
    )
      continue
    if (cartInWay(g, door)) continue
    door.open = false
    if (inner) door.barred = true
    changed(g, door)
    if (!far) sound(g, door, inner ? '鍵を回す' : '戸を閉める', 6)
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
      case 'マティスの馬':
        if (a.hp > 0 && g.tick % 240 === 0 && distance(g.player, a) <= 32) {
          a.angle += Math.PI / 4
          sound(g, a, '馬の鈴', 12)
        }
        break
      case '兎':
        if (a.hp > 0) break
        a.diedAt ??= g.time
        // 最も広い視野でも地上の半対角は約37.4 m。構えの先読みは最長10 m。
        const outside = g.player.guard ? 48 : 40
        if (
          g.time >= (a.harvestedAt ?? a.diedAt) + 36 * 3600 &&
          distance(g.player, a.home) >= outside &&
          distance(g.player, a) >= outside &&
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
