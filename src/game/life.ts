import { burning, description } from './catalog'
import {
  facilities,
  otherLanding,
  liftSeconds,
  liftGrams,
  motorPeriod,
  processTime,
  progressTicks,
} from './machinery'
import { weatherVersion } from '../world/version'
import { reserve, samePayment, type Cost, type Portion } from './inventory'
import { ticksPerHour, skyClock, interval } from './sky'
import { effort, heft, until } from './wording'
import { changed } from '../world/district'
import { blowing, inSteam, vent, warm } from './heat'
import { covered, dripTicks, outlet } from '../world/rain'
import { throughGrate } from '../world/grate'
import { advanceBell, linkedBell, pin, ringBell } from './bell'
import { hatchDoor, hatchHint } from './hatch'
import { sleepingBed, throughWindow } from './bedding'
import { aboardBoat } from './shore'
import { hut } from './hut'
import { worldRoll } from '../world/random'
import { addProp, barrier, fireBarrier, gap, inside, nearby } from '../world/space'
import {
  distance,
  notify,
  pos,
  remains,
  restHours,
  sound,
  uid,
  type Actor,
  type Game,
  type Pos,
  type Prop,
  type Stack,
} from './model'
import { advanceFire, begin, flame, exchange, label, mass, stack, work } from './items'
import { toolFor, toolLabel, sameTool, finishWithTool, toolNote } from './tools'
import { dark, dawn } from './hours'
import { advanceDead, restless } from './wake'
import { advanceAlarms } from './alarms'
import { advanceHappenings, overnight } from './happenings'
import { advanceBlood } from './blood'
import { advanceMind, advanceWounds } from './wounds'
import { daybreak } from './wake'
import { farewell, feedFurnace, lieDown, mournable, undecided } from './ending'
import { advancePerils, guarded, haunting, inhabited, relocate, wards } from './perils'
import { advanceVillage, isThreat, residentActions } from './village'

const hour = 3600
const day = 24 * hour
const clamp = (x: number) => Math.max(0, Math.min(100, x))
export const restNames: Record<number, string> = { 1: 'うたた寝する', 3: '少し眠る', 6: '眠る' }
type Target = Actor | Prop
export type Option = {
  name: string
  start: () => void
  detail?: string
  disabled?: boolean
  risk?: Prop[]
  move?: 'crate' | 'hearth' | 'bed'
}
type Choice = {
  name: string
  run: () => void
  reason?: string
  tool?: Stack
  payment?: Portion[] | undefined
}
const choice = (name: string, run: () => void): Choice => ({ name, run })
const hint = (g: Game, message: string) => choice(message, () => notify(g, message))
function inReach(g: Game, p: Target) {
  if (('kind' in p ? gap(g.player, p) : distance(g.player, p)) > 1.5) return false
  const obstruction = barrier(g, g.player, p, 'sight')
  return !obstruction || obstruction === p
}

// 各窓は [開始tick, 終了tick)。作中秒の加算誤差が蓄積しても境界を一度だけ通る。
function forecast(g: Game) {
  const period = interval
  const at = skyClock(g.time)
  if (!(at % period)) {
    const draw = worldRoll(g.seed, {
      version: weatherVersion,
      regionId: 'valley',
      placeId: 'sky',
      purpose: 'weather',
      index: at / period,
    })
    const weather = draw < 0.5 ? '晴れ' : draw < 0.8 ? '雨' : '霧'
    const startsRaining = weather === '雨' && g.weather !== '雨'
    g.weather = weather
    // 雨の降り始めだけ同じ終了時刻で消火を再判定し、暖かさや休息を次の更新に持ち越さない。
    if (startsRaining) advanceFire(g, g.time)
    if (weather === '雨')
      for (const p of g.props) {
        if (p.kind === 'field' && p.stage === 1 && p.hp > 0 && !covered(g, p)) waterField(g, p)
      }
  }
}

function restRisk(g: Game, bed: Prop | undefined) {
  const p = g.player
  // 敵は寝具にも起きる場所にも近づけない。両方を一度の走査で調べる。
  const at = bed ?? p
  const left = Math.min(p.x, at.x) - 12,
    right = Math.max(p.x, at.x) + 12
  const top = Math.min(p.y, at.y) - 12,
    bottom = Math.max(p.y, at.y) + 12
  for (const a of g.actors) {
    if (p.floor !== a.floor || a.x < left || a.x > right || a.y < top || a.y > bottom || a.hp <= 0)
      continue
    if (isThreat(a)) {
      if (distance(p, a) <= 12 || distance(at, a) <= 12)
        return p.rest ? '近くに足音がする' : '近くに敵がいる'
    } else if (bed && !a.z && a.name !== '鬼火' && gap(a, bed) === 0) return '寝具の上に誰かいる'
  }
  return ''
}

function shelter(g: Game, p: Pos) {
  const props = nearby(g, p, 2)
  // 暖は炉の縁から2 m。調理と同じ遮蔽を使い、手が届く1.5 mより広く取る。
  let lit = false
  const fire = props.some((b) => {
    if (b.kind !== 'hearth' || b.hp <= 0 || (b.fuel ?? 0) <= g.time) return false
    lit = true
    return !fireBarrier(g, p, b)
  })
  const indoors = covered(g, p, props)
  return { fire, indoors, lit }
}

function survival(g: Game, running: boolean, interrupted: boolean) {
  const p = g.player
  if (p.hp <= 0) {
    p.rest = 0
    delete p.restBed
    delete p.restFire
    delete p.torchOut
    return
  }
  const bed = sleepingBed(g)
  const { fire, indoors, lit } = shelter(g, bed ?? p)
  const armor = p.items.find((s) => s.slot === 'armor' && s.wear !== 0)?.item
  const previous = p.water
  p.water = clamp(p.water - (running ? 6 : 4) / ticksPerHour)
  p.food = clamp(p.food - 2.5 / ticksPerHour)
  const rate = fire ? -60 : indoors ? -20 : g.weather === '雨' ? (armor === 'leather' ? 30 : 40) : 0
  p.wet = clamp(p.wet + rate / ticksPerHour)
  const wasCold = p.cold > 0
  const night = g.time % day >= 19 * hour || g.time % day < 6 * hour
  if (!fire && !indoors && p.wet >= 60 && night) {
    p.exposure = (p.exposure ?? 0) + 1
    if (p.exposure >= (armor === 'coat' ? 1 : 0.5) * ticksPerHour && p.cold === 0) {
      p.cold = 1
      p.drying = 0
      notify(g, '濡れた服が冷たい。火のそばで乾かそう')
    }
  } else p.exposure = 0
  if (p.cold > 0) {
    p.drying = fire || p.wet < 60 ? (p.drying ?? 0) + 1 : 0
    if (p.drying >= ticksPerHour / 6) {
      p.cold = 0
      notify(g, '体が温まった')
    } else if (wasCold) p.cold++
  }
  if (p.bleeding) {
    p.bleedTicks = (p.bleedTicks ?? 0) + 1
    if (p.bleedTicks >= 90) {
      p.hp--
      p.bleedTicks = 0
    }
  } else p.bleedTicks = 0
  const damage =
    (p.food === 0 ? 5 : 0) +
    (p.water === 0 ? 8 : 0) +
    (p.cold > ticksPerHour ? 5 : 0) +
    (p.fester ? 4 : 0)
  const recovery = p.water > 20 && p.food > 20 && !p.bleeding && !p.cold && !p.fester ? 2 : 0
  p.hp = clamp(p.hp + (recovery - damage) / ticksPerHour)
  if (previous > 20 && p.water <= 20) notify(g, '喉が渇いた。水を飲もう')
  if (p.rest > 0) {
    if (bed) p.restBed = bed.id
    if (fire) p.restFire = true
    const reason =
      interrupted ||
      p.moving ||
      p.bleeding ||
      p.hp === 0 ||
      p.ride ||
      (p.restBed !== undefined && !bed)
        ? '休息を中断した'
        : p.water <= 20
          ? '喉の渇きで目が覚めた'
          : p.restFire && !fire
            ? lit
              ? '炉の暖が届かなくなった'
              : '火が消えた'
            : p.torchOut
              ? '松明の火が消えて目が覚めた'
              : restRisk(g, bed)
    p.rest = reason ? 0 : p.rest - 1
    if (!p.rest) {
      delete p.restFire
      delete p.restBed
      delete p.torchOut
      notify(g, reason || '目が覚めた')
    }
  }
}

// Bで新設した戸や壁は別IDになる。破損した枠が残っていても、同じ辺を
// 覆う現役の部材があれば、そちらの状態で休息と操作対象を判定する。
export function replacement(g: Game, frame: Prop) {
  if (frame.hp > 0 || (frame.kind !== 'door' && frame.kind !== 'wall')) return undefined
  return nearby(g, frame, 0).find(
    (b) =>
      b.hp > 0 &&
      (b.kind === 'door' || b.kind === 'wall') &&
      b.x === frame.x &&
      b.y === frame.y &&
      (frame.w > frame.h ? b.w >= frame.w : b.h >= frame.h),
  )
}
function unsealed(g: Game, b: Prop) {
  const current = replacement(g, b) ?? b
  return current.hp <= 0 || (current.kind === 'door' && !!current.open)
}

function rest(g: Game, p: Prop, hours: number) {
  const room = inside(g, p)
  const cabin = !room && hut(g, p)
  const doorOpen = cabin
    ? [...cabin.edges].some((b) => b.kind === 'door' && (!b.hp || b.open))
    : g.props.some(
        (b) => b.kind === 'door' && (room ? b.house === room.id : gap(p, b) < 6) && unsealed(g, b),
      )
  const breach = cabin
    ? [...cabin.edges].some((b) => b.kind === 'wall' && !b.hp)
    : room &&
      g.props.some(
        (b) =>
          b.house === room.id &&
          b.kind === 'wall' &&
          !b.hp &&
          (Math.abs(room.x - b.x) === room.w / 2 || Math.abs(room.y - b.y) === room.h / 2) &&
          unsealed(g, b),
      )
  const reason = work(g)
    ? '作業中は眠れない'
    : g.player.bleeding
      ? '先に止血がいる'
      : g.player.water <= 20
        ? '先に水を飲もう'
        : restRisk(g, p) || (doorOpen ? '戸が開いている' : breach ? '外壁に穴が開いている' : '')
  if (reason) {
    notify(g, reason)
    return
  }
  g.player.rest = hours * ticksPerHour
  g.player.restFire = shelter(g, p).fire
  g.player.restBed = p.id
  notify(g, '身を横たえた')
}

const gather: Partial<Record<Prop['kind'], [string, number, number]>> = {
  apple: ['apple', 1, 60],
  grain: ['grain', 1, 24],
  straw: ['straw', 1, 24],
  branch: ['branch', 1, 12],
  rock: ['stone', 1, 12],
  log: ['log', 1, 48],
  scrap: ['iron', 2, 48],
}

// 二日に一度の遠出で拾う量と、空けておく手が分かるようにする。
export function harvestLoad(p: Prop) {
  if (p.kind !== 'scrap' && (p.kind !== 'log' || p.name === '流木')) return undefined
  const [item, count] = gather[p.kind]!
  const info = description(item)
  const hands = info.both ? '・両手' : ''
  return `${p.name}　${info.name}×${count}${heft(info.grams * count) && '　' + heft(info.grams * count)}${hands}`
}

// 収穫できる日と時刻を知らせる。収穫できるようになったら案内を消す。
export function harvestHint(g: Game, p: Prop) {
  if (!p.ready || p.ready <= g.time || p.hp <= 0) return undefined
  if (p.kind !== 'fish' && p.kind !== 'field' && (!gather[p.kind] || p.name === '流木'))
    return undefined
  const when = until(p.ready, g.time)
  if (p.kind === 'fish') return p.name + '　まだ軽い'
  return p.name + (p.kind === 'field' ? '　実るのは' : '　次に採れるのは') + when
}
function waterField(g: Game, p: Prop) {
  p.stage = 2
  p.ready = g.time + 48 * hour
}
function crop(g: Game, p: Prop): Choice[] {
  if (p.kind === 'field') {
    if (!p.stage)
      return [
        choice('穀物を一粒播く', () => {
          if (covered(g, p)) {
            notify(g, '屋根の陰で日が当たらない')
            return
          }
          if (!exchange(g, { grain: 1 }, {})) return
          p.stage = 1
          if (g.weather === '雨') waterField(g, p)
          notify(g, p.ready ? '雨が畑を潤している' : '種を播いた。水か雨がいる')
        }),
      ]
    if (p.stage === 1)
      return [
        choice('畑に水をやる', () => {
          if (!exchange(g, { water: 1 }, {})) return
          waterField(g, p)
          notify(g, '畑を潤した。二日で実る')
        }),
      ]
  } else if (!p.ready)
    return [
      choice('魚籠に穀物を一粒入れる', () => {
        if (!exchange(g, { grain: 1 }, {})) return
        p.ready = g.time + 4 * hour
        notify(g, '魚籠を沈めた')
      }),
    ]
  const next = harvestHint(g, p)
  if (next) return [hint(g, next)]
  const fish = p.kind === 'fish'
  return [
    choice(fish ? '小魚を二尾取る' : '穀物を四粒収穫する', () => {
      if (!exchange(g, {}, fish ? { fish: 2 } : { grain: 4 })) return
      delete p.ready
      delete p.stage
      notify(g, fish ? '魚を二尾取った' : '穀物を四粒収穫した')
    }),
  ]
}

// 材料は完了時の再検査後にだけ消費する。予約はセーブ対象に含めない。
function timed(
  g: Game,
  p: Target,
  name: string,
  seconds: number,
  complete: (commit: () => boolean, end: number) => void,
  order?: { take: Cost; give: Cost; ground?: boolean },
  tool?: Stack,
) {
  const pace = effort(seconds)
  const task = choice(name + (pace && '　' + pace), () => {
    const commit = order ? reserve(g, order.take, order.give, !!order.ground) : () => true
    if (!commit) return
    begin(g, name, seconds, (end) => {
      if (!inReach(g, p) || ('kind' in p && p.hp <= 0)) {
        notify(g, '作業を続けられない')
        return
      }
      complete(() => commit(end), end)
    })
  })
  if (tool) {
    task.tool = tool
    task.name += '　' + toolLabel(g, tool)
  }
  return task
}
function repair(g: Game, p: Prop, name: string, seconds: number, cost: Record<string, number>) {
  const hammer = toolFor(g, 'mallet')
  if (!hammer) return choice(name + '　金槌が必要', () => notify(g, '金槌が必要'))
  return timed(
    g,
    p,
    name,
    seconds,
    (commit) => {
      if (!finishWithTool(g, hammer, toolFor(g, 'mallet'), commit)) return
      p.stage = 1
      sound(g, p, '金槌', 9)
      notify(g, `${p.name}を直した` + toolNote(g, hammer))
    },
    { take: cost, give: {}, ground: true },
    hammer,
  )
}

function machine(g: Game, p: Prop): Choice[] {
  const saw = p.name === '製材台'
  const loom = p.kind === 'loom'
  if (!p.ready) {
    const task = saw ? '丸太1を板3に挽く' : loom ? '藁束2で布1を織る' : '穀物2を粉2に挽く'
    return [
      choice(task + '　しばらくかかる', () => {
        if (!exchange(g, saw ? { log: 1 } : loom ? { straw: 2 } : { grain: 2 }, {}, false, true))
          return
        p.ready = g.time + processTime
        notify(g, `${p.name}を動かした`)
        sound(g, p, p.name, saw ? 22 : loom ? 4 : 16)
      }),
    ]
  }
  if (p.ready > g.time) return [hint(g, p.name + 'はまだ動いている')]
  const item = saw ? 'plank' : loom ? 'cloth' : 'flour'
  const count = saw ? 3 : loom ? 1 : 2
  return [
    choice(`${label(item)}${count}を取り出す`, () => {
      // 板3枚は両手でも持てないため、荷を台の脇で二束に分ける。
      const items = [stack(uid(g), item, saw ? 2 : count, p.ready)]
      if (saw) items.push(stack(uid(g), item, 1, p.ready))
      g.props.push({
        id: uid(g),
        kind: 'bag',
        name: label(item),
        x: g.player.x,
        y: g.player.y,
        floor: g.player.floor,
        h: 0.4,
        w: 0.4,
        hp: 1,
        items,
      })
      delete p.ready
      notify(g, `${label(item)}を足元に置いた`)
    }),
  ]
}

function hoist(g: Game, p: Prop): Choice[] {
  const other = otherLanding(g, p)
  if (!other) return [hint(g, '向こうの箱がない')]
  if (!p.stage && !other.stage)
    return [repair(g, p, '巻き上げ機を直す · 縄1 板2 釘4', 12, { rope: 1, plank: 2, nail: 4 })]
  if (p.ready || other.ready) return [hint(g, '箱はまだ動いている')]
  const weight = mass(p.items)
  const name = '向こうの箱に送る'
  const reason = !weight ? '箱が空だ' : weight > liftGrams ? '重すぎて綱が動かない' : ''
  if (reason) return [{ name, reason, run: () => notify(g, reason) }]
  return [
    choice(name, () => {
      p.ready = g.time + liftSeconds
      sound(g, p, '滑車', 8)
      notify(g, '箱が動き始めた')
    }),
  ]
}

function facility(g: Game, p: Prop): Choice[] {
  switch (p.name) {
    case '製材台':
      if ((p.stage ?? 0) < 2)
        return [
          timed(g, p, p.stage ? '水路のごみを払う' : '止め木を外す', 4, () => {
            p.stage = (p.stage ?? 0) + 1
            notify(g, p.stage === 1 ? '止め木を外した' : '水路を通した。丸太を載せられる')
          }),
        ]
      return machine(g, p)
    case '水車':
      return p.stage
        ? machine(g, p)
        : [repair(g, p, '水車を直す · 板1 釘2', 8, { plank: 1, nail: 2 })]
    case '巻き上げ場':
      return hoist(g, p)
    case '城門':
    case '地下倉の横木':
    case '通路の横木': {
      const gate = p.name === '城門'
      const door = p.to
        ? nearby(g, p.to, 0).find((b) => b.kind === 'door')
        : nearby(g, p, 3).find((b) => b.kind === 'door' && b.name === (gate ? '城門' : '酒場の戸'))
      if (!door || !door.hp) return [hint(g, '戸が壊れている')]
      if (door.reinforced) return [hint(g, '戸に補強板が打ち付けてある')]
      if (!door.barred) return [hint(g, '閂は外れている')]
      return [
        timed(g, p, gate ? '門の閂を引く' : '横木を抜く', gate ? 6 : 3, () => {
          if (door.hp <= 0 || door.reinforced || !door.barred) return
          door.open = true
          changed(g, door)
          delete door.barred
          p.open = true
          sound(g, p, '閂', 10)
          notify(g, '道が開いた')
        }),
      ]
    }
    case '点検廊の鎖':
      return p.open
        ? [hint(g, '鎖は外れている')]
        : [
            choice('鎖を外す', () => {
              p.open = true
              sound(g, p, '鎖', 8)
              notify(g, '堤のハンドルが回せる')
            }),
          ]
    case '堤ハンドル':
      if (!g.props.some((b) => b.name === '点検廊の鎖' && b.open))
        return [hint(g, '点検廊で鎖が掛かっている')]
      if (p.open) return [hint(g, '通船口は開いている')]
      return [
        timed(g, p, '堤のハンドルを回す', 8, () => {
          p.open = true
          sound(g, p, '水門', 16)
          notify(g, '水門が開いた')
        }),
      ]
    case '取水板':
      return [
        choice(p.open ? '取水板を閉じる' : '取水板を開く', () => {
          p.stage = warm(p, g.time) ? 1 : 0
          p.open = !p.open
          p.ready = g.time
          const bellows = facilities(g).find((b) => b.name === 'ふいご')
          if (bellows) bellows.stage = 0
          sound(g, p, '取水板', 6)
          notify(g, p.open ? '炉が、ゆっくり温まり始めた' : '炉が、ゆっくり冷え始めた')
        }),
      ]
    case '搬入口の横木': {
      const door = hatchDoor(g, p)
      const message = hatchHint(door)
      if (!door || message) return [hint(g, message)]
      return [
        choice('搬入口の横木を抜く', () => {
          delete door.barred
          door.open = true
          changed(g, door)
          p.open = true
          sound(g, p, '横木', 6)
          notify(g, '横木を抜いた。裏庭へ抜けられる')
        }),
      ]
    }
    case '鐘楼の引き綱': {
      const bell = linkedBell(g, p)
      if (!bell?.hp) return [hint(g, '吊り木が折れ、綱はたるんでいる')]
      return [choice('引き綱を引いて鐘を鳴らす', () => ringBell(g, bell))]
    }
    case '鐘楼の格子':
      return [
        choice('格子を覗く', () => notify(g, '油を引いた歯車から、細い綱が格子の下へ延びている')),
      ]
    case '教会の雨樋':
    case '雨樋':
    case '町の雨樋':
      return [
        choice(p.open ? '樋を戻す' : '鎖を引いて路地へ流す', () => {
          divert(g, p)
          notify(g, p.open ? '樋を路地に向けた' : '樋を戻した')
        }),
      ]
    case 'ふいご':
      if (!forgeActive(g)) return [hint(g, '取水板を開け、明るいうちに戻ろう')]
      return [
        timed(
          g,
          p,
          'ふいごで鉄片1を釘12にする',
          8,
          (commit, end) => {
            if (!forgeActive(g, end)) {
              notify(g, '水車が止まった')
              return
            }
            if (commit()) notify(g, '釘を十二本打った')
          },
          { take: { iron: 1 }, give: { nail: 12 } },
        ),
      ]
    default:
      return []
  }
}
// 住民の内室に居合わせたまま横木を掛けられても、中からは抜ける。
function within(g: Game, door: Prop) {
  const { player } = g
  if (!door.barred || Math.abs(player.y - door.y) > 0.84 || player.floor !== door.floor)
    return false
  const side = nearby(g, door, 2).find((b) => b.name === '内室の仕切り' && b.house === door.house)
  const depth = side ? (player.x - door.x) * Math.sign(side.x - door.x) : 0
  return depth > 0 && depth < 1.9
}
export function rearLatch(g: Game, p: Prop) {
  if (p.name === '内室の戸' && !p.open && !p.reinforced && !p.keyId) return within(g, p)
  return (
    p.name === '裏木戸' &&
    !p.open &&
    !p.reinforced &&
    !p.keyId &&
    !!p.house &&
    inside(g, g.player)?.id === p.house
  )
}

// 遺体のそばでは、見送るか、焼くか、置いていくかを選ぶ。
function lastRites(g: Game, a: Actor): Choice[] {
  const list = rites(g, a)
  if (!mournable(g, a) || !remains(g, a)) return list
  const name = '最後の蜜蝋で見送る'
  if (!flame(g)) return [...list, { name, reason: '火がない', run: () => {} }]
  return [
    ...list,
    timed(g, a, name, 8, () => {
      if (mournable(g, a)) farewell(g, a)
    }),
  ]
}
// 炉の口と四十一番の寝台では、最後の蜜蝋を使う相手を選べる。
function offering(g: Game, p: Prop): Choice[] {
  const furnace = p.id === 'under-D-n0'
  if ((!furnace && p.id !== 'under-D-n2') || !undecided(g)) return []
  const name = furnace
    ? '最後の蜜蝋を、炉の中の者たちにともす'
    : 'この寝台で、最後の蜜蝋を自分にともす'
  if (!flame(g)) return [{ name, reason: '火がない', run: () => {} }]
  return [
    timed(g, p, name, 8, () => {
      if (!undecided(g)) return
      if (furnace) feedFurnace(g)
      else lieDown(g)
    }),
  ]
}
function rites(g: Game, a: Actor): Choice[] {
  if (a.vigil) return [hint(g, '灯が燃え尽きるのを待っている')]
  if (a.pyre) return [hint(g, '燃えている')]
  if (!restless(a) || !remains(g, a)) return []
  const candle = g.player.items.find((s) => s.item === 'candle' && s.wear > 0 && !s.litUntil)
  const light = '蜜蝋の灯をともして見送る'
  const burn = '薪をくべて焼く'
  const wood = () => reserve(g, { wood: 2 }, {})
  return [
    candle && flame(g)
      ? timed(g, a, light, 5, () => {
          const s = g.player.items.find((i) => i.id === candle.id && i.wear > 0)
          if (!s || !restless(a)) return
          if (!--s.wear) g.player.items = g.player.items.filter((i) => i !== s)
          a.vigil = g.time + hour
          sound(g, a, '灯がともる', 3)
          notify(g, '灯が燃え尽きるまで、消えなければいい')
        })
      : { name: light, reason: candle ? '火がない' : '蜜蝋の蝋燭がない', run: () => {} },
    g.weather === '雨' && !covered(g, a)
      ? { name: burn, reason: '雨で火がつかない', run: () => {} }
      : flame(g)
        ? timed(g, a, burn, 8, () => {
            const pay = wood()
            if (!pay || !restless(a) || !pay(g.time)) return
            a.pyre = g.time + hour / 2
            sound(g, a, '脂がはぜる', 14)
            notify(g, '煙が高く上がる')
          })
        : { name: burn, reason: '火がない', run: () => {} },
  ]
}
// 部屋の家具の上に蝋燭を置く。蜜蝋の灯があれば、その夜は死者が踏み込まない。
function lamps(g: Game, p: Prop): Choice[] {
  const room = inside(g, p)
  if (!room || inside(g, g.player)?.id !== room.id) return []
  return (['candle', 'tallow'] as const).flatMap((item): Choice[] => {
    const s = g.player.items.find((i) => i.item === item && i.wear > 0 && !i.litUntil)
    if (!s) return []
    if (item === 'candle' && inhabited(g, room.id) && guarded(g, room.id).size >= wards)
      return [
        {
          name: '弔いの灯をここにともす',
          reason: '今夜はもう二軒に置いた。三つ目は立たない',
          run: () => {},
        },
      ]
    return [
      choice((item === 'candle' ? '弔いの灯' : '脂の蝋燭') + 'をここにともす', () => {
        if (!flame(g)) {
          notify(g, '火打ち道具か、火のそばが要る')
          return
        }
        g.player.items = g.player.items.filter((i) => i !== s)
        addProp(g, {
          id: uid(g),
          kind: 'candle',
          name: item === 'candle' ? '弔いの灯' : '脂の蝋燭',
          x: p.x + p.w * 0.28,
          y: p.y,
          floor: p.floor,
          w: 0.2,
          h: 0.2,
          hp: 1,
          stage: item === 'candle' ? 1 : 0,
          fuel: g.time + s.wear * burning[item]!,
          items: [],
        })
        sound(g, p, '灯がともる', 3)
        notify(g, item === 'candle' ? '小さな炎が、まっすぐに立った' : '獣の脂のような匂いがする')
      }),
    ]
  })
}
// 弔いの灯のもとでだけ、戻れる記録を残せる。書き込みは画面側が行う。
const asked = new WeakSet<Game>()
export const takeRecord = (g: Game) => asked.delete(g)
export function mayRecord(g: Game, p: Prop) {
  const room = inside(g, p)
  return !!p.stage && (p.fuel ?? 0) > g.time && !!room && inside(g, g.player)?.id === room.id
}
function snuff(g: Game, p: Prop): Choice[] {
  const item = p.stage ? 'candle' : 'tallow'
  const left = Math.floor(((p.fuel ?? 0) - g.time) / burning[item]!)
  if ((p.fuel ?? 0) <= g.time) return []
  return [
    choice('灯を消す', () => {
      p.fuel = 0
      p.hp = 0
      sound(g, p, '灯が消える', 3)
      if (left < 1) {
        notify(g, '蝋は残らなかった')
        return
      }
      const s = stack(uid(g), item)
      s.wear = left
      addProp(g, {
        id: uid(g),
        kind: 'bag',
        name: '置いた荷',
        ...pos(p),
        w: 0.4,
        h: 0.4,
        hp: 1,
        items: [s],
      })
      notify(g, '燃え残りを置いた')
    }),
  ]
}

function choices(g: Game, p: Target): Choice[] {
  if (!('kind' in p)) {
    if (p.name === '兎' && remains(g, p)) {
      const knife = toolFor(g, 'knife')
      if (!knife) return [hint(g, '解体には小刀が必要')]
      return [
        timed(
          g,
          p,
          '小刀で兎を捌く',
          6,
          (commit, end) => {
            if (!remains(g, p, end)) {
              notify(g, 'もう解体できない')
              return
            }
            if (!finishWithTool(g, knife, toolFor(g, 'knife'), commit)) return
            p.harvestedAt = end
            notify(g, '生肉を二つ取った' + toolNote(g, knife))
          },
          { take: {}, give: { raw: 2 } },
          knife,
        ),
      ]
    }
    const last = lastRites(g, p)
    return last.length ? last : residentActions(g, p)
  }
  if (p.hp <= 0) return []
  const source = gather[p.kind]
  if (source && p.name !== '流木') {
    const [item, count, hours] = source
    const next = harvestHint(g, p)
    if (next) return [hint(g, next)]
    return [
      choice(`${label(item)}を採る`, () => {
        if (!exchange(g, {}, { [item]: count })) return
        p.ready = g.time + hours * hour
        notify(g, `${label(item)}を採った`)
      }),
    ]
  }
  if (p.kind === 'sign') return offering(g, p)
  switch (p.kind) {
    case 'door':
      if (!rearLatch(g, p)) return []
      return [
        choice(p.barred ? '横木を抜く' : '横木を掛ける', () => {
          p.barred = !p.barred
          changed(g, p)
          sound(g, p, '横木', 6)
          notify(g, p.barred ? '横木を掛けた' : '横木を抜いた')
        }),
      ]
    case 'well':
      return [
        choice('その場で水を飲む', () => {
          g.player.water = clamp(g.player.water + 25)
          sound(g, p, '水を飲む', 2)
          notify(g, p.name + 'の水で喉を潤した')
        }),
      ]
    case 'candle':
      return mayRecord(g, p)
        ? [choice('灯のもとで、ここまでを書き留める', () => asked.add(g)), ...snuff(g, p)]
        : snuff(g, p)
    case 'shelf':
    case 'crate':
      return lamps(g, p)
    case 'bed': {
      if (throughWindow(g, p)) return [hint(g, '窓越しには使えない')]
      const reason = g.player.ride ? (aboardBoat(g) ? '先に桟橋に降りる' : '先に荷車を放す') : ''
      return [
        ...(reason
          ? [{ name: '休む', reason, run: () => notify(g, reason) }]
          : restHours.map((hours) => choice(restNames[hours]!, () => rest(g, p, hours)))),
        choice('ここを帰還先にする', () => {
          g.player.bed = p.id
          notify(g, '帰還先に決めた')
        }),
        ...lamps(g, p),
      ]
    }
    case 'bell': {
      const handle = p.id === 'D-bell'
      const options = [
        choice(handle ? '把手を回して鐘を鳴らす' : '鐘を鳴らす', () => ringBell(g, p)),
      ]
      if (p.floor === 0)
        options.push(choice(p.barred ? '鐘の留め具を戻す' : '鐘の留め具を抜く', () => pin(g, p)))
      const axe = () =>
        g.player.items.find((i) => i.slot === 'hand' && i.item === 'axe' && i.wear > 0)
      const chosen = axe()
      if (chosen)
        options.push(
          timed(
            g,
            p,
            '手斧で吊り木を断つ（元に戻せない）',
            4,
            () => {
              const tool = axe()
              if (!tool) {
                notify(g, '手斧を手に持つ必要がある')
                return
              }
              if (!sameTool(g, chosen, tool)) return
              tool.wear--
              p.hp = 0
              p.stage = 0
              sound(g, p, '吊り木が割れる', 22)
              notify(g, '吊り木が割れ、鐘が落ちた' + toolNote(g, chosen))
            },
            undefined,
            chosen,
          ),
        )
      return options
    }
    case 'field':
    case 'fish':
      return crop(g, p)
    case 'loom':
      return machine(g, p)
    case 'facility':
      return facility(g, p)
    default:
      return []
  }
}

export function actions(g: Game, p: Target): Option[] {
  return choices(g, p).map(({ name, tool, payment, reason, run }) =>
    reason
      ? { name, disabled: true, detail: reason, start: run }
      : {
          name,
          start() {
            if (!inReach(g, p)) {
              notify(g, '手が届かない')
              return
            }
            if (work(g) || g.player.rest || g.player.hp <= 0) {
              notify(g, '今は手がふさがっている')
              return
            }
            // メニューを開いたままでも同じ束を二度取らず、危険を察した住人とは取引しない。
            const current = choices(g, p).find((action) => action.name === name)
            if (current) {
              if (!samePayment(payment, current.payment))
                notify(g, '渡す品が変わった。交換を選び直そう')
              else if (sameTool(g, tool, current.tool)) current.run()
            } else notify(g, '様子が変わった。もう一度調べよう')
          },
        },
  )
}

function forgeActive(g: Game, at = g.time) {
  const intake = facilities(g).find((b) => b.name === '取水板')
  return !!intake && blowing(intake, at)
}

function splash(g: Game, p: Prop) {
  if (g.weather === '雨' && p.hp > 0) sound(g, outlet(p), '落水', 12)
}
function divert(g: Game, p: Prop) {
  const previous = outlet(p)
  p.open = !p.open
  if (g.weather !== '雨' || p.hp <= 0) return
  // 自然落水と鎖が同じ固定更新に重なれば、次の聞き取りまでにその一滴を移す。
  const i = g.noises.findLastIndex(
    (n) =>
      n.tick === g.tick &&
      n.name === '落水' &&
      n.floor === p.floor &&
      n.x === previous.x &&
      n.y === previous.y,
  )
  if (i < 0) {
    splash(g, p)
    return
  }
  const drop = g.noises[i]!
  drop.x = outlet(p).x
  // 格子を通った分は地上の音の直後にだけある。移動で届かなくなる場合もある。
  const next = g.noises[i + 1]
  const count = next?.name === '落水' && next.tick === g.tick && next.floor !== p.floor ? 1 : 0
  const echo = throughGrate(g, drop)
  g.noises.splice(i + 1, count, ...(echo ? [echo] : []))
}
function advanceMachines(g: Game) {
  for (const p of facilities(g)) {
    if (p.hp <= 0) continue
    switch (p.name) {
      case '製材台':
      case '水車':
        if (p.ready && g.time < p.ready && progressTicks(p.ready, g.time) % motorPeriod === 0)
          sound(g, p, p.name, p.name === '製材台' ? 22 : 16)
        break
      case '教会の雨樋':
      case '雨樋':
      case '町の雨樋':
        if (g.tick % dripTicks === 0) splash(g, p)
        break
      case '巻き上げ場':
        if (p.ready && g.time >= p.ready) {
          const other = otherLanding(g, p)
          if (!other) break
          other.items.push(...p.items)
          p.items = []
          delete p.ready
          sound(g, other, '滑車', 8)
        }
        break
      case 'ふいご': {
        const phase = g.tick % vent.period
        // 取水再開直後や朝八時に予告のない噴出を始めない。
        const running = forgeActive(g) && (phase === 0 || !!p.stage)
        p.stage = running
          ? phase < vent.warning
            ? 1
            : phase < vent.warning + vent.burst
              ? 2
              : 0
          : 0
        if (p.stage === 1 && phase === 0) {
          sound(g, p, 'ふいご', 12)
          if (distance(p, g.player) < 5) notify(g, '白い蒸気が漏れている。炉の前を離れよう')
        }
        const cycle = Math.floor(g.tick / vent.period)
        if (p.stage === 2 && p.ready !== cycle && inSteam(g.player, p)) {
          p.ready = cycle
          g.player.hp = Math.max(0, g.player.hp - 12)
          g.player.hit = 6
          notify(g, '蒸気でやけどした')
        }
      }
    }
  }
}

export function advanceLife(g: Game, running: boolean, interrupted: boolean) {
  forecast(g)
  advanceBell(g)
  advanceMachines(g)
  advanceVillage(g)
  advanceDead(g)
  if (!dark(g) && g.time % day < dawn + 1) {
    daybreak(g)
    overnight(g)
    haunting(g)
  }
  advancePerils(g)
  relocate(g)
  advanceAlarms(g)
  advanceHappenings(g)
  advanceWounds(g)
  advanceBlood(g)
  advanceMind(g)
  survival(g, running, interrupted)
}
