import { oneOf } from '../core/keys.ts'
import { count, defOf, drop, give, has, stackOf, take, takeAt, twoHands } from './bag.ts'
import { consume, press, refuse, treat } from './body.ts'
import { bleeding } from './hurt.ts'
import { itemOf } from './data/items.ts'
import { recipeOf, type Recipe } from './data/recipes.ts'
import type { Game } from './game.ts'
import { act } from './hero.ts'
import type { Input } from './input.ts'
import { launch } from './strike.ts'
import { setSnare } from './works.ts'
import type { Hero, Stack } from './state.ts'

// 装備の持ち替え、作る、直す、投げる。
export type Slot = 'right' | 'left' | 'back' | 'body' | 'head' | 'feet' | 'cloak'
const wears = ['body', 'head', 'feet', 'cloak'] as const
const isWear = (s: string) => oneOf(wears, s)
const isHeld = (s: string) => oneOf(['right', 'left', 'back'] as const, s)
const stow = (h: Hero, s: Stack | undefined) => {
  if (!s) return
  if (itemOf(s.id).light) s.loaded = false
  give(h.bag, s)
}
const spare = (h: Hero) => {
  if (h.left && itemOf(h.left.id).shield) h.aside = h.left.id
}
export function regrip(h: Hero) {
  if (!h.aside || (h.left && itemOf(h.left.id).light)) return
  const i = h.bag.findIndex((s) => s.id === h.aside)
  if (!h.left && !twoHands(h.right) && i >= 0) h.left = takeAt(h.bag, i)!
  delete h.aside
}
export function equip(g: Game, i: number, hand?: 'right' | 'left' | 'back') {
  const h = g.state.hero,
    s = h.bag[i],
    d = defOf(s)
  if (!s || !d || h.act || h.held) return
  if (d.wear) {
    const { slot } = d.wear,
      old = h.wear[slot]
    h.wear[slot] = takeAt(h.bag, i)!
    if (old) give(h.bag, old)
    g.sound('cloths', h, 3, { by: 'hero' })
    return
  }
  const to =
    hand ?? (d.weapon ? 'right' : d.shield || d.light || s.id === 'hook' ? 'left' : undefined)
  if (!to) return
  const it = takeAt(h.bag, i)!
  if (to === 'back') {
    stow(h, h.back)
    h.back = it
  } else if (to === 'right') {
    stow(h, h.right)
    h.right = it
    // 両手で持つ武器は、もう片方の手も使う。
    if (twoHands(it) && h.left) {
      stow(h, h.left)
      delete h.left
    }
  } else {
    if (twoHands(h.right)) {
      stow(h, h.right)
      delete h.right
    }
    if (d.light) spare(h)
    stow(h, h.left)
    h.left = it
    if (d.light) {
      it.loaded = true
      g.sound('ignite', h, 4, { by: 'hero' })
    }
  }
  g.sound(d.weapon ? 'unsheathe' : 'equip', h, 3, { by: 'hero', stuff: it.id })
}
export function unequip(g: Game, slot: Slot) {
  const h = g.state.hero
  if (h.act || h.held) return
  if (isWear(slot)) {
    const s = h.wear[slot]
    if (s) give(h.bag, s)
    delete h.wear[slot]
  } else {
    stow(h, h[slot])
    delete h[slot]
  }
  g.sound('equip', h, 2, { by: 'hero' })
}
export function swap(g: Game) {
  const h = g.state.hero
  if (h.act || h.held) return
  const { right, back } = h
  if (!right && !back) return
  delete h.right
  delete h.back
  if (back) h.right = back
  if (right) h.back = right
  if (twoHands(h.right) && h.left) {
    stow(h, h.left)
    delete h.left
  }
  g.sound('unsheathe', h, 3, { by: 'hero', stuff: h.right?.id ?? '' })
  g.say(h.right ? `${itemOf(h.right.id).name}に持ち替えた` : `${itemOf(h.back!.id).name}を背負った`)
}
const fires = (g: Game) => {
  const h = g.state.hero
  return (
    has(h, 'flint') ||
    g.lamps.some(
      (l) =>
        l.kind !== 'window' &&
        l.kind !== 'sky' &&
        l.kind !== 'blood' &&
        l.layer === h.layer &&
        Math.hypot(l.x - h.x, l.y - h.y) < 2,
    )
  )
}
// 灯りを手にする。持っていれば消してしまう。
// 刃に神の血を塗る。深く斬れるが、塗った刃は光り、匂いが死者を呼ぶ。
const coated = 14
export const coatable = (s: Stack | undefined) => {
  const w = s && itemOf(s.id).weapon
  return !!w && !w.shot
}
export function coat(g: Game, i: number) {
  const h = g.state.hero
  if (h.act || h.held || h.bag[i]?.id !== 'bloodVial') return
  if (!coatable(h.right)) {
    refuse(g, '右手に、塗れる武器がない')
    return
  }
  if ((h.right!.coat ?? 0) >= coated) {
    refuse(g, 'もう塗ってある')
    return
  }
  takeAt(h.bag, i)
  h.right!.coat = coated
  g.state.used.blood++
  act(h, 'coat', {})
  g.sound('sizzle', h, 6, { by: 'hero' })
  g.say(`${itemOf(h.right!.id).name}に神の血を塗った。刃が熱を持つ`)
}
export function light(g: Game) {
  const h = g.state.hero
  if (h.act || h.held) return
  const held = h.left && itemOf(h.left.id).light
  if (held) {
    if (h.left!.loaded === false) {
      if (!fires(g)) {
        refuse(g, '火打ち石がない。火のそばなら、火を移せる')
        return
      }
      h.left!.loaded = true
      g.sound('ignite', h, 4, { by: 'hero' })
    } else {
      // 松明は、消すと少し短くなる。
      if (h.left!.id === 'torch') h.left!.wear = Math.max(0.02, (h.left!.wear ?? 1) - 0.03)
      stow(h, h.left)
      delete h.left
      g.sound('douse', h, 2, { by: 'hero' })
    }
    return
  }
  const i = ['lantern', 'torch', 'candle']
    .map((id) => h.bag.findIndex((s) => s.id === id && (s.wear ?? 1) > 0))
    .find((n) => n >= 0)
  if (i === undefined) {
    refuse(g, '灯りがない')
    return
  }
  if (twoHands(h.right)) {
    refuse(g, '両手がふさがっていて持てない。火をつけて地面に置くことはできる')
    return
  }
  if (!fires(g)) {
    refuse(g, '火打ち石がない。火のそばなら、火を移せる')
    return
  }
  spare(h)
  stow(h, h.left)
  h.left = takeAt(h.bag, i)!
  h.left.loaded = true
  g.sound('ignite', h, 5, { by: 'hero' })
}
// 火をつけて足元に置く。両手武器のまま使える。
export function ground(g: Game) {
  const h = g.state.hero
  if (h.act || h.held) return
  let s = h.left && itemOf(h.left.id).light ? h.left : undefined
  if (s) {
    if (s.loaded === false && !fires(g)) {
      refuse(g, '火打ち石がない。火のそばなら、火を移せる')
      return
    }
    delete h.left
  } else {
    const i = ['torch', 'lantern', 'candle']
      .map((id) => h.bag.findIndex((o) => o.id === id && (o.wear ?? 1) > 0))
      .find((n) => n >= 0)
    if (i === undefined) {
      refuse(g, '灯りがない')
      return
    }
    if (!fires(g)) {
      refuse(g, '火打ち石がない。火のそばなら、火を移せる')
      return
    }
    s = takeAt(h.bag, i)!
  }
  s.loaded = true
  drop(g, s, { ...h, x: h.x + Math.cos(h.facing) * 0.5, y: h.y + Math.sin(h.facing) * 0.5 }, true)
  g.sound('ignite', h, 5, { by: '' })
}
const thrown = ['stone', 'pot', 'firepot', 'lure'] as const
export const canThrow = (id: string) => id === 'torch' || oneOf(thrown, id)
export function toss(g: Game, i: number, input: Input) {
  const h = g.state.hero,
    s = h.bag[i]
  if (!s || h.act || h.held || !oneOf(thrown, s.id)) return
  if (s.id === 'firepot' && !fires(g)) {
    refuse(g, '火打ち石がない。火のそばなら、火を移せる')
    return
  }
  takeAt(h.bag, i)
  const aim = input.aimed ? input.aim : h.facing
  h.facing = aim
  act(h, 'throw', { aim, item: s.id })
  launch(
    g,
    {
      layer: h.layer,
      x: h.x + Math.cos(aim) * 0.4,
      y: h.y + Math.sin(aim) * 0.4,
      z: h.z + (h.crouch ? 1 : 1.5),
    },
    aim,
    s.id,
    {
      speed: 11.5,
      harm: s.id === 'stone' ? 7 : 5,
      weight: s.id === 'stone' ? 14 : 10,
      by: 'hero',
      to: { z: h.z + 0.1, d: Math.min(16, Math.max(2, input.far)) },
    },
  )
}
export function hookCast(g: Game, input: Input) {
  // 墓荒らしの鉤。軽い相手と物を引き寄せる。
  const h = g.state.hero
  if (h.left?.id !== 'hook' || h.act || h.breath < 12) return
  h.breath -= 12
  const aim = input.aimed ? input.aim : h.facing
  h.facing = aim
  act(h, 'cast', { aim, item: 'hook', form: { line: 0 } })
  g.sound('chain', h, 6, { by: 'hero' })
}
export function quick(g: Game, slot: number, input: Input) {
  const h = g.state.hero,
    id = h.quick[slot]
  if (!id) return
  const d = itemOf(id)
  if (d.light) {
    light(g)
    return
  }
  const i = h.bag.findIndex((s) => s.id === id)
  if (i < 0) {
    if (d.medicine === 'bandage' && bleeding(h) > 0.1) press(g)
    else refuse(g, `${d.name}がない`)
    return
  }
  if (canThrow(id)) {
    toss(g, i, input)
    return
  }
  if (id === 'snare') {
    setSnare(g)
    return
  }
  if (d.weapon || d.shield || d.wear) {
    equip(g, i)
    return
  }
  if (h.act) return
  consume(g, i)
}
export function lacking(g: Game, r: Recipe): string | undefined {
  const h = g.state.hero
  if (r.tools && !r.tools.some((t) => has(h, t)))
    return `${r.tools.map((t) => itemOf(t).name).join('か')}がない`
  const lack = r.needs.filter(([id, n]) => count(h.bag, id) < n)
  return lack.length ? `${lack.map(([id]) => itemOf(id).name).join('と')}が足りない` : undefined
}
export function make(g: Game, id: string, at: string) {
  const r = recipeOf(id)
  if (!r || (r.at && r.at !== at)) return
  const why = lacking(g, r)
  if (why) {
    refuse(g, why)
    return
  }
  g.state.hero.task = {
    act: 'make',
    target: id,
    name: `${itemOf(r.gives[0]).name}を作っている`,
    t: 0,
    need: r.time,
    data: at,
  }
}
export function made(g: Game, id: string) {
  const r = recipeOf(id),
    h = g.state.hero
  if (!r || lacking(g, r)) return
  for (const [i, n] of r.needs) take(h.bag, i, n)
  const s = stackOf(r.gives[0], r.gives[1], g.state.time)
  if (id === 'torchBlood') s.blood = true
  give(h.bag, s)
  g.sound('pickUp', h, 2, { by: 'hero' })
  g.say(`${itemOf(r.gives[0]).name}ができた`)
}
// 直す。砥石か鉄、布か革を使う。村の職人なら、もっと戻る。
export const mendWith = (s: Stack): [string, number][] => {
  const d = itemOf(s.id)
  if (d.wear) return s.id === 'mail' || s.id === 'helm' ? [['scrap', 2]] : [['cloth', 2]]
  if (d.shield)
    return [
      ['plank', 1],
      ['nails', 3],
    ]
  return [['whetstone', 1]]
}
export function fix(g: Game, slot: 'right' | 'left' | 'back' | 'body') {
  const h = g.state.hero,
    s = slot === 'body' ? h.wear.body : h[slot]
  if (!s || itemOf(s.id).light) return
  if ((s.wear ?? 1) > 0.92) {
    refuse(g, '傷みはない')
    return
  }
  const { folk } = g.state
  const smith = (['berta', 'jost'] as const).some(
    (i) =>
      folk[i].alive &&
      folk[i].invited &&
      folk[i].place === 'home' &&
      Math.hypot(folk[i].x - h.x, folk[i].y - h.y) < 14,
  )
  const need = mendWith(s)
  if (!smith) {
    const lack = need.filter(([id, n]) => count(h.bag, id) < n)
    if (lack.length) {
      refuse(g, `${lack.map(([id]) => itemOf(id).name).join('と')}が要る`)
      return
    }
  }
  h.task = {
    act: 'fix',
    target: slot,
    name: '手入れをしている',
    t: 0,
    need: smith ? 90 : 170,
    data: smith ? 'smith' : '',
  }
}
export function fixed(g: Game, slot: string, smith: boolean) {
  const h = g.state.hero,
    s = slot === 'body' ? h.wear.body : isHeld(slot) ? h[slot] : undefined
  if (!s) return
  if (!smith) {
    const need = mendWith(s)
    if (need.some(([id, n]) => count(h.bag, id) < n)) return
    for (const [id, n] of need) take(h.bag, id, n)
  }
  s.wear = Math.min(smith ? 1 : 0.85, (s.wear ?? 1) + (smith ? 0.8 : 0.35))
  g.sound('grind', h, 10, { by: 'hero', stuff: 'metal' })
}
export { treat }
