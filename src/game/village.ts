import { cartInPath } from './transport'
import { inWay } from './clearance'
import { lodging } from '../world/shelter'
import { changed, mapVersion } from '../world/district'
import { barrier, blocked, cartInWay, gap, move, nearby, solid } from '../world/space'
import { distance, notify, pos, sound, type Actor, type Game, type Pos, type Prop } from './model'
import { label, mass } from './catalog'
import { exchange, exchangePlan } from './inventory'
import { wisp } from './ecology'

const day = 86400
const offers = new Map<string, [string, number, string, number, string, string]>([
  [
    '炭焼き',
    [
      'cooked',
      1,
      'whetstone',
      1,
      '山の火なら、朝に水車が回ると出るよ',
      '銅山の炉は、朝八時から夕方四時さ',
    ],
  ],
  [
    '車大工',
    [
      'plank',
      3,
      'wheel',
      1,
      'あの坂は、空の車でも二人で押した',
      '市場から南へ、車道を行きゃ荷揚げ場だ',
    ],
  ],
  ['渡守', ['bread', 1, 'rope', 2, '舟を出す前に、水を叩いてみな', '浅瀬の縄が張ったら、岸へ戻れ']],
])
export function isThreat(a: Actor) {
  return (
    a.hp > 0 && a.name !== '兎' && a.name !== '渡守の馬' && a.name !== '鬼火' && !offers.has(a.name)
  )
}

// 11A。避難後は壁越しでも12 m以内に敵が残れば引き返さない。
// 同じ敵が休止している間、遠い家から毎tick全員を探し直さずに済む。
const nearbyThreat = new WeakMap<Actor, number>()
function threatened(g: Game, a: Actor) {
  const hiding = (a.refugeUntil ?? -1) >= g.tick
  const dangerous = (enemy: Actor) =>
    enemy.floor === a.floor &&
    Math.abs(enemy.x - a.x) <= 12 &&
    distance(enemy, a) <= 12 &&
    isThreat(enemy) &&
    (hiding || !barrier(g, a, enemy, 'sight'))
  const last = g.actors[nearbyThreat.get(a) ?? -1]
  if (last && dangerous(last)) return true
  const index = g.actors.findIndex(dangerous)
  if (index < 0) return false
  nearbyThreat.set(a, index)
  return true
}

const nextTrade = '次は朝六時に来てくれ'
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
    offers.has(a.name) &&
    !refusal(g, a) &&
    distance(g.player, a) < 1.5 &&
    !barrier(g, g.player, a, 'sight')
  )
}

export function residentActions(g: Game, a: Actor) {
  const offer = offers.get(a.name)
  if (!offer || a.hp <= 0) return []
  const [take, n, give, m, story, clue] = offer
  // 11A。品を渡さなくても話を最後まで聞ける。交換の帰り際は要点と重量を残す。
  const talk = {
    name: '土地の話を聞く',
    run: () => notify(g, `${a.name}「${story}。${clue}」`, 180),
  }
  const reason = refusal(g, a)
  if (reason) {
    const reply = { name: reason, run: () => notify(g, reason) }
    // 一日の交換を終えた後も、避難中や戦闘中でなければ話せる。
    return reason === nextTrade ? [talk, reply] : [reply]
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
  const trade = `${label(take)}${n}${source}と${label(give)}${m}を交換`
  const weight = plan.carrying ? '交換後 ' + (mass(plan.carrying) / 1000).toFixed(2) + ' kg' : ''
  return [
    talk,
    {
      name: [trade, weight, plan.error].filter(Boolean).join(' · '),
      payment: plan.booking?.parts,
      run: () => {
        if (refusal(g, a) || !exchange(g, cost, goods, false, true)) return
        a.traded = Math.floor((g.time - 21600) / day)
        notify(g, `${a.name}「${clue}」　${weight}`, 150)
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
const paths = new WeakMap<Actor, { revision: number; points?: Pos[] }>()
function commute(g: Game, a: Actor, work: Pos, corner: Pos) {
  const revision = mapVersion(g)
  const previous = paths.get(a)
  if (previous?.revision === revision) return previous.points
  const obstacles = nearby(g, corner, 6).filter((b) => solid(b, 'walk') && !canPass(a, b))
  // 玄関幅1.4 m、歩く半径0.3 m。中央が家具で塞がれば左右に0.35 m寄る。
  const lanes = [0, -0.35, 0.35]
  for (const dx of lanes)
    for (const dy of lanes) {
      const turn = { ...corner, x: corner.x + dx, y: corner.y + dy }
      const points = [work]
      if (dx) points.push({ ...work, x: turn.x })
      points.push(turn)
      if (dy) points.push({ ...a.home, y: turn.y })
      points.push(a.home)
      if (
        points.some(
          (to, i) => i && obstacles.some((b) => gap(nearest(b, points[i - 1]!, to), b) < 0.3),
        )
      )
        continue
      paths.set(a, { revision, points })
      return points
    }
  paths.set(a, { revision })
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
  if ((a.hit ?? 0) >= 5) {
    if (a.combat?.aggressor === g.player.id) {
      a.offended = Math.floor(g.time / day)
      delete a.combat.aggressor
    }
    a.refugeUntil = g.tick + 300
  }
  // 遠方では新たな避難を始めず、退避済みなら安全が続いた時間だけ数える。
  if (((a.refugeUntil ?? -1) >= g.tick || (!far && g.tick % 3 === 0)) && threatened(g, a))
    a.refugeUntil = g.tick + 300
  const stay = hour < 6 || hour >= 18 || (a.refugeUntil ?? 0) > g.tick
  const to = stay ? a.home : a.work
  const corner = { x: a.work.x, y: a.home.y, floor: a.home.floor }
  if (far) {
    a.moving = false
    if (distance(a, to) <= 0.1 || blocked(g, to) || !commute(g, a, a.work, corner)) return
    Object.assign(a, to)
  } else {
    a.moving = distance(a, to) > 0.1
    if (!a.moving && g.tick % 15 !== 0) return

    if (a.moving) {
      const route = commute(g, a, a.work, corner)
      if (!route) {
        a.moving = false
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
    // これから通る戸と、誰かが通っている戸は閉めない。プレイヤーを内室に閉じ込めない。
    if (a.moving && (a.x - door.x) * (to.x - door.x) + (a.y - door.y) * (to.y - door.y) <= 0)
      continue
    if (inWay(g, door, 0.35)) continue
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
      case '渡守の馬':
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
