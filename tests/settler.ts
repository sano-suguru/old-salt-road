import { capacity, slots } from '../src/game/catalog'
import { usable } from '../src/game/inventory'
import { equip, recipes } from '../src/game/items'
import { distance, pos, region, type Pos, type Prop } from '../src/game/model'
import { human } from '../src/game/strikes'
import { choices } from '../src/ui/interact'
import { barrier, inside } from '../src/world/space'
import { lodging, provision } from './lodging'
import type { Traveller } from './traveller'

const day = 108000
const idle = { x: 0, y: 0, run: false, attack: false, guard: false, push: false }

// 村では畑とパン焼き、森では狩りと果樹で、住民に頼らず暮らす。夜は壊れていない家を選んで眠る。
export function settler(t: Traveller, area: 'A' | 'D') {
  const { well, rest, forage } = lodging(t)
  const count = (item: string) =>
    t.g.player.items.reduce((n, s) => (s.item === item ? n + s.count : n), 0)
  const near = (b: Prop) => distance(b, t.g.player)
  const plots = (kind: Prop['kind']) =>
    t.g.props
      .filter((b) => b.kind === kind && !b.floor && region(b) === area && b.hp > 0)
      .toSorted((a, b) => near(a) - near(b))
  const calm = (b: Prop) => !t.foes(300).some((a) => distance(a, b) < 9)
  const late = () => t.clock() > 15.8 || t.clock() < 5
  // 採れる時刻になった物だけを、近い順に回る。
  function pick(kind: Prop['kind'], item: string, want: number) {
    for (const b of plots(kind)) {
      if (count(item) >= want || late()) return
      if ((b.ready ?? 0) > t.g.time || !calm(b) || !t.reachable(b)) continue
      t.act2(b, 'を採る')
    }
  }
  // bold なら、敵のそばの棚へも身を屈めて忍び寄る。
  function search(item: string, want: number, bold = false, ready = () => {}) {
    const boxes = t.g.props
      .filter(
        (b) =>
          ['shelf', 'crate'].includes(b.kind) &&
          !b.floor &&
          region(b) === area &&
          b.items.some((s) => s.item === item && s.wear !== 0),
      )
      .toSorted((a, b) => near(a) - near(b))
    for (const b of boxes) {
      if (count(item) >= want || late()) return
      if (!bold && !calm(b)) continue
      let reached = false
      const visit = () => (reached = t.reachable(b))
      if (bold) t.sneak(visit)
      else visit()
      if (!reached) continue
      ready()
      for (const s of b.items.filter((i) => i.item === item))
        if (count(item) < want) t.pick(b, s.id)
    }
  }
  const possible = (name: string) => recipes(t.g).some((r) => r.name.startsWith(name))
  function make(name: string) {
    if (possible(name)) t.craft(name)
  }
  function wood() {
    if (count('wood')) return
    search('wood', 1)
    if (count('wood')) return
    pick('branch', 'branch', 2)
    pick('rock', 'stone', 1)
    make('薪×')
  }
  // 折れる前に次の武器を用意する。棚になければ、枝で杖を作る。
  function weapon() {
    const sound = () => t.g.player.items.some((s) => t.melee.includes(s.item) && s.wear > 8)
    t.sharpen()
    // 投石紐を背負っていると、手を空けないと棚の長物を取れない。
    const free = () => {
      const old = hand()
      if (old && old.wear <= 8) t.drop(old.item)
    }
    // 近くに敵のいない棚を近い順に探し、なければ忍び込んででも手に入れる。
    const kinds = new Set(['mace', 'hammer', 'sword', 'greatsword', 'axe', 'club', 'staff', 'bill'])
    for (const bold of [false, true]) {
      const racks = t.g.props
        .filter((b) => !b.floor && region(b) === area)
        .flatMap((b) => b.items.map((s) => ({ b, s })))
        .filter(({ s }) => kinds.has(s.item) && s.wear > 8)
        .toSorted((p, q) => near(p.b) - near(q.b))
      for (const { s } of racks) if (!sound()) search(s.item, count(s.item) + 1, bold, free)
    }
    for (const s of t.g.player.items.filter((i) => i.wear === 0)) t.drop(s.item)
    if (!sound()) {
      pick('branch', 'branch', 3)
      make('粗い杖')
    }
    const best = t.g.player.items
      .filter((s) => t.melee.includes(s.item) && s.item !== 'knife')
      .toSorted((a, b) => b.wear - a.wear)[0]
    if (!best || best.slot === 'hand') return
    const old = hand()
    if (old) t.drop(old.item)
    t.wield(best.item)
  }
  // 使う見込みのない物を置き、食べ物と作物を入れる場所を空ける。
  function lighten() {
    const held = hand()
    const spare = t.g.player.items.filter(
      (s) =>
        (t.melee.includes(s.item) && s.id !== held?.id && s.item !== 'knife') ||
        (s.item === 'shield' && s.slot !== 'off') ||
        ['iron', 'whetstone', 'rope', 'torch', 'tallow', 'candle'].includes(s.item) ||
        (s.item === 'nail' && (area === 'A' || !!t.prop('D-town-52').stage)),
    )
    for (const s of spare) t.drop(s.item)
  }
  // 傷んだ食べ物は食べられないまま袋を塞ぐ。
  function discard() {
    const rotten = t.g.player.items.filter((s) => s.expires?.every((at) => at <= t.g.time))
    for (const s of rotten) t.drop(s.item, s.id)
  }
  const full = () => slots(t.g.player.items) >= capacity(t.g.player.items)
  const hand = () => t.g.player.items.find((s) => s.slot === 'hand')
  // 食べ物と道具を持ち歩くため、大きい袋に替える。
  function pack() {
    if (count('pack')) return
    const b = plots('crate').find((c) => c.items.some((s) => s.item === 'pack') && calm(c))
    if (b && t.reachable(b)) t.swap(b, 'pack')
  }
  function tools() {
    if (!count('mallet') && !count('crudeMallet')) {
      search('mallet', 1)
      if (!count('mallet')) {
        pick('branch', 'branch', 2)
        pick('rock', 'stone', 2)
        make('木の金槌')
      }
    }
    for (const bold of [false, true]) if (!count('flask')) search('flask', 1, bold)
  }
  function cloth() {
    const ready = () => count('clean') + count('bandage') > 1
    if (ready()) return
    for (const item of ['clean', 'bandage', 'cloth']) if (!ready()) search(item, 2)
    if (!ready() && !count('cloth')) weave()
  }
  function weave() {
    const loom = plots('loom')[0]!
    pick('straw', 'straw', 2)
    if (count('straw') < 2 || !t.reachable(loom)) return
    if (!loom.ready) t.act(loom, '布1を織る')
    collect(loom, 'cloth')
  }
  // 設備が止まるのを待ち、足元に出た品を拾う。
  function collect(b: Prop, item: string) {
    while ((b.ready ?? 0) > t.g.time) t.wait(15)
    t.approach(b)
    t.act(b, '取り出す')
    const bag = t.g.props.at(-1)!
    if (bag.items[0]?.item !== item) t.fail('取り出した品がない ' + item)
    t.take(bag, item)
  }
  // 四枚の畑を回す。次に播く分を残し、ほかの穀物は粉に挽く。
  const plotted = 4
  function farm() {
    if (count('flour') < 4) search('grain', 10)
    const fields = plots('field')
      .filter((b) => b.stage || calm(b))
      .toSorted((a, b) => (b.stage ?? 0) - (a.stage ?? 0) || near(a) - near(b))
      .slice(0, plotted)
    for (const b of fields) {
      if (late() || !t.reachable(b)) continue
      if (b.stage === 2 && b.ready! <= t.g.time && count('grain') < 10) t.act2(b, '収穫')
      if (!b.stage && count('grain')) t.act2(b, '播く')
      if (b.stage !== 1) continue
      if (!t.carried('flask')?.water) {
        t.drink(well(area))
        t.approach(b)
      }
      t.act2(b, '水をやる')
    }
    const mill = t.prop('D-town-52')
    if (!mill.stage && count('grain') > 1) {
      search('nail', 2)
      if (count('nail') < 2 || !count('mallet')) return
      const store = plots('crate').find((b) => b.items.some((s) => s.item === 'plank') && calm(b))
      t.haul(mill, 'plank', 1, () => store ?? t.timber(mill))
      t.visit(mill, '水車を直す', () => !!mill.stage)
      t.regear()
    }
    const sown = plots('field').filter((b) => b.stage).length
    const spare = () => count('grain') - Math.max(0, plotted - sown)
    const plenty = () => count('bread') >= 6 || count('flour') >= 6
    while (mill.stage && spare() >= 2 && !plenty() && !late()) {
      if (full() || !t.reachable(mill)) return
      if (!mill.ready) t.act(mill, '粉2に挽く')
      collect(mill, 'flour')
    }
  }
  // 備え付けの火打ち道具がある炉を使う。
  function fire() {
    wood()
    const hearth = plots('hearth').find(
      (h) =>
        (h.fuel ?? 0) > t.g.time ||
        (count('wood') && (h.items.some((s) => s.item === 'flint') || count('flint'))),
    )
    if (!hearth || !t.reachable(hearth)) return undefined
    // 歩いて来る間に燃え尽きていれば、薪を足して起こし直す。
    if ((hearth.fuel ?? 0) <= t.g.time) t.act2(hearth, '炉に火を起こす')
    t.finish()
    return (hearth.fuel ?? 0) > t.g.time ? hearth : undefined
  }
  // 噛み傷は半日で膿む。洗って巻く布を切らさず、膿んだら熱が上がる前に焼く。
  function nurse() {
    if (t.g.player.fester) {
      const hearth = fire()
      if (hearth && t.act2(hearth, '焼いた鉄')) t.finish()
    }
    if (count('clean') + count('bandage') > 1 || !count('cloth')) return
    // 鍋の場所がなければ、木の実を一束置く。
    if (full() && count('apple')) t.drop('apple')
    search('pot', 1)
    if (!count('pot')) return
    t.drink(well(area))
    const hearth = fire()
    if (!hearth) return
    while (count('cloth') && count('clean') < 3 && t.carried('flask')?.water) {
      if (!t.act2(hearth, '清潔な布')) break
      t.finish()
    }
    const box = plots('crate').find(calm)
    if (box && t.reachable(box)) t.put(box, 'pot')
  }
  function cook(raw: string, name: string) {
    const ready = () => t.g.player.items.some((s) => s.item === raw && usable(s, t.g.time) >= 0)
    if (!ready()) return
    const hearth = fire()
    if (!hearth) return
    for (let i = 0; i < 8 && ready(); i++) {
      if (raw === 'flour' && !t.carried('flask')?.water) {
        t.drink(well(area))
        t.approach(hearth)
      }
      if (!t.act2(hearth, name)) break
      t.finish()
    }
  }
  // 這う死者には追い付かれない。備えがあれば、歩く死者や走る死者の二人までは迎え撃てる。
  function risky(p: Pos) {
    const around = t.foes(300).filter((a) => distance(a, p) < 14 && a.name !== '這う死者')
    const ready = t.g.player.hp > 70 && (hand()?.wear ?? 0) > 8
    return around.some((a) => !human(a)) || around.length > (ready ? 2 : 0)
  }
  // 逃げ出さない距離から石か矢で仕留め、肉を持ち帰る。
  function hunt() {
    // 石はどこでも拾えるので、投石紐があれば矢を使わない。
    if (count('sling')) pick('rock', 'stone', 4)
    else {
      search('bow', 1, true)
      search('arrow', 12, true)
    }
    const armed = () => (count('sling') && count('stone')) || (count('bow') && count('arrow'))
    search('knife', 1)
    if (!count('knife') && !count('crudeKnife')) {
      pick('branch', 'branch', 1)
      pick('rock', 'stone', 2)
      make('欠けた小刀')
    }
    if (count('bow') && t.carried('bow')!.wear < 12) {
      const crate = plots('crate').find(calm)
      if (crate) t.haul(crate, 'plank', 1, () => t.timber(crate))
      make('弓を直す')
      t.regear()
    }
    // 猟犬に噛み殺された兎も、まだ捌ける。
    const hares = t.g.actors.filter(
      (a) => a.name === '兎' && region(a) === area && a.harvestedAt === undefined,
    )
    for (const hare of hares.toSorted(
      (a, b) => distance(a, t.g.player) - distance(b, t.g.player),
    )) {
      if (late() || count('raw') >= (stock() < 60 ? 4 : 2)) break
      if (risky(hare)) continue
      if (hare.hp) {
        if (!armed()) continue
        try {
          t.glimpse(hare, 13)
        } catch {
          continue
        }
        for (let i = 0; i < 4 && hare.hp && armed(); i++) shoot(hare)
      }
      if (!hare.hp) {
        t.walk(pos(hare), 0.8)
        choices(t.g, hare, () => {})
          .find((o) => o.name.includes('捌く'))
          ?.start()
        t.finish()
      }
      // 外れた矢も、射た先の草むらから拾い直す。
      for (const b of t.g.props.filter(
        (p) =>
          p.kind === 'bag' && distance(p, hare) < 18 && p.items.some((s) => s.item === 'arrow'),
      ))
        if (t.reachable(b)) t.pick(b, b.items.find((s) => s.item === 'arrow')!.id)
    }
    t.arm()
  }
  function shoot(hare: (typeof t.g.actors)[number]) {
    const p = t.g.player
    if (barrier(t.g, p, hare, 'sight') || distance(p, hare) > 13.5) return
    // 背の金槌を袋へしまい、長い武器を背負う場所を空ける。
    const mallet = t.carried('mallet')
    if (mallet?.slot === 'back') for (let i = 0; i < 2; i++) equip(t.g, mallet.id)
    const bow = t.carried(count('sling') && count('stone') ? 'sling' : 'bow')!
    if (bow.slot !== 'hand') equip(t.g, bow.id)
    if (t.carried(bow.item)?.slot !== 'hand') t.fail('構えられない ' + bow.item)
    const aim = () => pos(hare)
    for (let i = 0; i < 40; i++) t.tick({ ...idle, guard: true, aim: aim() })
    t.tick({ ...idle, guard: true, attack: true, aim: aim() })
    for (let i = 0; i < 40; i++) t.tick({ ...idle, aim: aim() })
  }
  // 腹に入っている分と、まだ食べられる手持ちの合計。
  const stock = () => provision(t.g)
  function work() {
    pack()
    t.drink(well(area))
    t.eat()
    weapon()
    lighten()
    discard()
    tools()
    cloth()
    nurse()
    // 深手の日は、食べて寝直す。
    if (t.g.player.hp < 45) return
    if (area === 'D') {
      farm()
      cook('flour', 'パン×')
    } else {
      wood()
      // 矢は減る一方なので、木の実で足りる日は射たない。
      pick('apple', 'apple', 12)
      if (stock() < 95) hunt()
      cook('raw', '焼き肉×')
    }
    pick('apple', 'apple', 12)
    t.eat()
    if (stock() < 60) forage(area, 3)
    t.drink(well(area))
  }
  // 区切りの時刻まで暮らす。朝と昼過ぎに働き、日が傾いたら休む家へ入る。
  function live(until: number) {
    const shifts = [5, 13]
    let done = -1
    while (t.g.tick < until) {
      const now = t.clock()
      const today = Math.floor(t.g.time / 86400) * 2
      const shift = today + (now < shifts[1]! ? 0 : 1)
      if (now >= shifts[0]! && now <= 15.8 && shift > done) {
        work()
        done = shift
        continue
      }
      // 区切りが次の仕事より先なら、そこまで休む。
      const left = (until - t.g.tick) / 4500
      const next = now >= shifts[0]! && now < shifts[1]! ? shifts[1]! - now : (30 - now) % 24
      const wake = left < next ? Math.min(17, now + left) : (now + next) % 24
      const bed = rest(area, wake, true)
      t.approach(bed)
      if (t.g.player.bed !== bed.id) t.act2(bed, '帰還先')
      if (left < next) while (t.g.tick < until) t.wait(1)
    }
  }
  return { live, work, weave, tools, weapon, cloth, count, home: () => inside(t.g, t.g.player) }
}
export { day }
