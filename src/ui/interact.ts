import { hatchDoor, hatchHint } from '../game/hatch'
import { sturdiness, until } from '../game/wording'
import { torchState } from './torch'
import { inspect, signAction, signName } from './clues'
import { bearing } from '../view/direction'
import { bagPlace, integrity, label } from '../game/catalog'
import { landing } from '../game/dock'
import { raiseSledge } from '../game/masonry'
import { isPatch } from '../world/masonry'
import { actions, rearLatch, type Option } from '../game/life'
import { fill, recipes, transfer, work } from '../game/items'
import { accessible, handBarrier, refill } from '../game/inventory'
import { maintenance, meetsPost, plans } from '../game/build'
import {
  distance,
  notify,
  pos,
  remains,
  uid,
  type Game,
  type Prop,
  type Actor,
} from '../game/model'
import { door, hasKey, latchHint, stairs, targets, waterEdge } from '../game/simulation'
import { transport } from '../game/transport'
import { restless } from '../game/wake'
import { mournable } from '../game/ending'
import { isFolk, witness } from '../game/folk'
import { barrier, gap, addProp, focusPoint } from '../world/space'

export function reach(g: Game) {
  const p = g.player
  const sledge = p.items.some((s) => s.slot === 'hand' && s.item === 'sledge')
  let fixed = false
  const props = targets(g).filter((b) => {
    const wall = handBarrier(g, b)
    if (wall && wall !== b && !meetsPost(b, wall)) return false
    // 石積みは、大槌を構えている時だけ打音を試せる。隣り合う区画からは最も近い一つを選ぶ。
    if (b.kind === 'stone' && !isPatch(b)) {
      if (fixed || !sledge) return false
      fixed = true
    }
    return true
  })
  const actors = g.actors.filter(
    (a) =>
      distance(a, p) < 1.5 &&
      (a.hp > 0
        ? isFolk(a.name)
        : (a.name === '兎' && remains(g, a)) ||
          a.items.length ||
          ((restless(a) || a.vigil || a.pyre || mournable(g, a)) && remains(g, a))) &&
      !barrier(g, p, a, 'sight'),
  )
  // 桟橋は足元の標識。舟が手の届く位置にあるときは短押しで舟を調べる。
  if (props.some((b) => b.kind === 'boat')) {
    const pier = props.findIndex((b) => b.kind === 'sign' && b.name === '桟橋')
    if (pier !== -1) props.splice(pier, 1)
  }
  // 巣の上で射た獲物を先に表示し、短押しで解体も巣穴も選べるようにする。
  const priority = (s: Prop | Actor) =>
    'kind' in s
      ? s.id === p.ride
        ? -2
        : s.kind === 'stone'
          ? (isPatch(s) ? 1.6 : 3.6) + gap(p, s)
          : ['wall', 'window', 'post'].includes(s.kind)
            ? 2 + gap(p, s)
            : gap(p, focusPoint(s))
      : s.hp > 0 || (s.name === '兎' && props.some((b) => b.name === '兎の巣'))
        ? -1
        : distance(p, s)
  return [...props, ...actors].toSorted((a, b) => priority(a) - priority(b))
}

// 同じ足元に置いても建築用の束や魚の所有先を一つにしない。
export function pile(near: (Actor | Prop)[]) {
  const t = near[0]
  if (!t || !('kind' in t) || t.kind !== 'bag' || t.name !== '置いた荷') return undefined
  return near.filter(
    (b): b is Prop =>
      'kind' in b &&
      b.kind === 'bag' &&
      b.name === t.name &&
      t.x === b.x &&
      t.y === b.y &&
      b.floor === t.floor,
  )
}

const withState = (name: string, state: string) => name + (state && '　' + state)
function fullHealth(b: Prop) {
  return b.kind === 'door'
    ? plans.door.hp
    : b.kind === 'window'
      ? Math.max(20, b.hp)
      : plans.wall.hp
}
export function subject(t: Prop | Actor) {
  if (!('kind' in t)) return t.hp > 0 ? t.name : (t.was ?? t.name) + 'の遺体'
  if (t.kind === 'sign') return signName(t)
  if (t.kind === 'bag' && t.name === '置いた荷' && t.items.length) {
    const id = t.items[0]!.item
    const total = t.items.reduce((sum, s) => (s.item === id ? sum + s.count : sum), 0)
    const state = t.items.length === 1 ? torchState(t.items[0]!, 0) : undefined
    return (
      label(id) +
      '×' +
      total +
      (state ? '　' + state : '') +
      (t.items.some((s) => s.item !== id) ? ' ほか' : '')
    )
  }
  if (t.kind === 'boat' || t.kind === 'cart')
    return withState(t.name, t.stage ? sturdiness(t.hp, integrity) : '壊れている')
  return ['wall', 'door', 'window', 'post'].includes(t.kind)
    ? withState(t.name, sturdiness(t.hp, fullHealth(t)))
    : t.name
}

// 火の様子と、干している肉の出来具合を見た目で伝える。
function hearthStatus(g: Game, t: Prop) {
  const lit = !!t.fuel && t.fuel > g.time
  const embers = lit && t.fuel! - g.time < 1800 ? '　火が弱い' : ''
  if (!t.stage) return embers
  if (!lit) return '　肉は生乾き　火が要る'
  if (t.ready === undefined) return embers
  const left = until(t.ready + t.stage, g.time)
  return (left === 'もうすぐ' ? '　肉はもうすぐ乾く' : '　肉を干している') + embers
}

// 同名の見出しにだけ方向を添える。物が一つのときや短押しの案内はそのまま。
export function subjects(g: Game, near: (Actor | Prop)[], angle: number) {
  const labels = near.map(subject)
  const repeats = new Set<string>()
  const seen = new Set<string>()
  for (const name of labels) {
    if (seen.has(name)) repeats.add(name)
    seen.add(name)
  }
  return labels.map((name, i) => {
    const at = near[i]!
    const status = 'kind' in at && at.kind === 'hearth' ? hearthStatus(g, at) : ''
    if (!repeats.has(name)) return name + status
    const { heading } = bearing(g.player, at, angle)
    return name + '　' + (heading || '足元') + status
  })
}

export function cargoPrompt(g: Game, b: Prop) {
  if (!b.stage) return b.name + 'を直す・荷を見る'
  const riding = b.id === g.player.ride
  if (b.kind === 'boat') {
    if (!landing(g, b)) return '川舟の荷を見る　積み降ろしは桟橋で'
    return riding ? '桟橋に降りる・荷を見る' : '川舟に乗る・荷を見る'
  }
  if (!b.hp) return '車輪を替える・荷を見る'
  return riding ? '荷車を放す・荷を見る' : '荷車を握る・荷を見る'
}

export function doorPrompt(g: Game, b: Prop, name = b.name) {
  if (!b.hp) return name + 'の補修'
  if (b.open) return name + 'を閉める'
  if (b.keyId) return hasKey(g, b.keyId) ? name + 'を鍵で開ける' : name + 'を調べる　合う鍵が必要'
  if (!b.barred) return name + 'を開ける'
  if (rearLatch(g, b)) return name + 'の横木を抜く'
  return name + 'を調べる　' + latchHint(b)
}

// 再出発では粗衣と肩袋しかない。革袋があるときは汚水や重量を確かめてから補給する。
function hasFlask(g: Game) {
  return g.player.items.some((s) => s.item === 'flask')
}
// 矢はその場で束に戻せる。投槍は手と背の空きを持ち物画面で調べる。
function shaftAction(b: Prop) {
  if (b.shaft === undefined || b.items.length !== 1 || b.items[0]!.item === 'javelin')
    return undefined
  return b.shaft > 0.15 ? '引き抜く' : '拾う'
}

// 階段は一覧で移動を確定する。戸は短押しの開閉と、手入れを選ぶ操作を区別する。
export function buildingPrompt(g: Game, b: Prop, toggle: boolean) {
  if (b.kind === 'well' && b.hp > 0) {
    if (!hasFlask(g)) return b.name + (toggle ? '　一覧から飲む' : 'の水を飲む')
    if (toggle) return b.name + '　くむ・飲む'
    const plan = refill(g.player.items, false)
    if (plan.replace) return b.name + '　長押しで飲む・濁り水を替える'
    return b.name + (plan.error ? '' : 'で水をくむ') + '　長押しで飲む'
  }
  if (b.kind === 'bag' && b.shaft !== undefined && b.items.length) {
    const action = shaftAction(b)
    return b.name + 'を' + (toggle || !action ? '調べる' : action)
  }
  if (b.kind === 'facility' && b.name === '搬入口の横木') {
    return b.name + '　' + (hatchHint(hatchDoor(g, b)) || '抜くと地上の戸が開く')
  }
  if (b.kind === 'stairs') return (toggle ? '一覧で' : '長押しで') + '「通り抜ける」　' + b.name
  if (b.kind === 'door') {
    const action = doorPrompt(g, b)
    if (toggle || !b.hp || b.barred) return action
    return action + (b.hp < plans.door.hp ? '　長押しで補修' : '　長押しで手入れ')
  }
  if (b.kind === 'wall' || b.kind === 'post') {
    const task = !b.hp
      ? '建て直す'
      : b.kind === 'wall' && b.hp < plans.wall.hp
        ? '補修・解体'
        : '解体'
    return b.name + (toggle ? '　' : '　長押しで') + task
  }
  return undefined
}

function waterChoice(g: Game, well: Prop | undefined, discard?: string): Option {
  const dirty = !well
  const plan = refill(g.player.items, dirty, discard)
  const { slot, error } = plan
  const name =
    discard !== undefined
      ? (slot ? bagPlace(slot) + 'の' : '') + '濁り水を捨ててくむ'
      : dirty
        ? '川の水をくむ'
        : '革袋に水をくむ'
  return {
    name,
    detail: plan.replace
      ? '水を足せる袋がない'
      : error || (slot && discard === undefined ? bagPlace(slot) : ''),
    disabled: !!error,
    start() {
      if (well ? !accessible(g, well) : !waterEdge(g)) notify(g, '手が届かない')
      else if (g.player.hp <= 0 || g.player.rest || work(g)) notify(g, '今は手がふさがっている')
      else fill(g, dirty, plan)
    },
  }
}

export function choices(g: Game, t: Prop | Actor, open: (box: Prop) => void) {
  const list: Option[] = []
  function offer(name: string, start: () => void) {
    list.push({ name, start })
  }
  if ('kind' in t) {
    if (t.kind === 'stone') {
      if (!isPatch(t)) {
        offer('叩いて音を確かめる', () => raiseSledge(g, t))
        return list
      }
      if (t.hp) offer(t.hp > 1 ? '大槌で叩く' : '大槌で叩く　崩れかけ', () => raiseSledge(g, t))
      return list.concat(maintenance(g, t))
    }
    if (t.kind === 'door' && t.hp > 0) {
      // 裏口の横木は内側から先に抜く。短押しと一覧の先頭を揃える。
      if (!t.barred || !rearLatch(g, t)) {
        const prompt = doorPrompt(g, t, '戸')
        offer(prompt, () => {
          // 一覧を開いた間に住民などが動かした戸を逆向きに操作しない。
          if (doorPrompt(g, t, '戸') !== prompt) notify(g, '戸の様子が変わった。もう一度調べよう')
          else door(g, t)
        })
      }
      list.push(...actions(g, t))
    }
    if (t.kind === 'well') {
      const drink = actions(g, t)
      const supply = waterChoice(g, t)
      if (hasFlask(g)) list.push(supply, ...drink)
      else list.push(...drink, supply)
      for (const s of g.player.items)
        if (s.item === 'flask' && s.water && s.dirty) list.push(waterChoice(g, t, s.id))
    }
    if (t.kind === 'stairs') offer('通り抜ける', () => stairs(g, t))
    if (t.kind === 'sign')
      offer(signAction(t), () => {
        witness(g, t.id)
        notify(g, inspect(g, t))
      })
    list.push(...transport(g, t))
    const shaft = t.items[0]
    const recovery = shaftAction(t)
    if (shaft && recovery) offer(recovery, () => transfer(g, shaft.id, t))
    if (
      ['bag', 'shelf', 'crate', 'cart', 'boat'].includes(t.kind) ||
      t.name === '巻き上げ場' ||
      t.items.some((s) => t.kind !== 'hearth' || s.item !== 'flint')
    ) {
      offer('中身を見る', () => open(t))
    }
    if (t.kind !== 'door' && t.kind !== 'well') list.push(...actions(g, t))
    list.push(...recipes(g, t), ...maintenance(g, t))
  } else {
    if (t.hp <= 0 && t.items.length)
      offer('持ち物を調べる', () => {
        if (!t.items.length) return
        const bag: Prop = {
          ...pos(t),
          id: uid(g),
          hp: 1,
          kind: 'bag',
          name: '遺品',
          w: 0.4,
          h: 0.4,
          items: t.items,
        }
        t.items = []
        addProp(g, bag)
        open(bag)
      })
    list.push(...actions(g, t))
  }
  return list
}
export function waterOption(g: Game) {
  return waterEdge(g) ? waterChoice(g, undefined) : null
}
