import { pos, sound, uid, type Actor, type Game, type Prop } from '../src/game/model'
import { stack } from '../src/game/catalog'
import { changed } from '../src/world/district'
import { plans } from '../src/game/build'
import { postWidth } from '../src/game/hut'
import { breakPart } from '../src/game/strikes'
import { addProp, blocked, inside, invalidate } from '../src/world/space'
import { at } from '../src/world/terrain'

import { places, type Place } from './places'
function shift(a: Actor, u: number, v: number) {
  Object.assign(a, at(u, v))
  a.home = pos(a)
}

// 22・22A節の負荷配置。手前の路上を埋め、戸と壁には重ねない。
// 既存の個体を移し、検査終了時も同じIDで読み出せることを確かめる。
export function crowd(g: Game, place: Place) {
  const [x, y, total] = places[place]
  const p = g.player
  Object.assign(p, at(x, y))
  const find = (name: string) => g.actors.find((a) => a.name === name)!
  const torch = g.props.find((b) => b.kind === 'torch')!
  const gate = g.props.find((b) => b.name === '城門' && b.kind === 'door')!
  const pieces: Prop[] = []
  const flames: Prop[] = []
  let cart: Prop | undefined
  let latch: Prop | undefined
  function add(kind: Prop['kind'], name: string, dx: number, dy: number, w: number, h: number) {
    const b: Prop = { ...at(x + dx, y + dy), id: uid(g), kind, name, hp: 40, w, h, items: [] }
    addProp(g, b)
    return b
  }
  if (place === 'chapel' || place === 'siege') {
    for (const k of [-8, -5, -2, 2, 5, 8]) {
      const flame = { ...torch, id: uid(g), x: x + k, y: y - 2, floor: 0, items: [] }
      addProp(g, flame)
      flames.push(flame)
    }
    if (place === 'siege')
      for (let i = 0; i < 12; i++) pieces.push(add('wall', '板壁', i - 5.5, 3, 0.96, 0.15))
  }
  const beasts: Actor[] = []
  let roof: Prop | undefined
  let fish: Prop | undefined
  if (place === 'fort') {
    // 14時には巣を守ったままになる。巡回中に門・屋根を切り替える。
    g.time = 15 * 3600
    beasts.push(find('黒騎士'), find('ワイバーン'))
    shift(find('ワイバーン'), 1488, 392)
    latch = g.props.find((b) => b.kind === 'facility' && b.name === '城門')!
    // 柱で支えた製品と同寸の一枚。群れの外で、板戸と同じ画面に収める。
    const post = add('post', plans.post.name, -6, 0, postWidth, postWidth)
    post.hp = plans.post.hp
    roof = add('roof', plans.roof.name, -5.5, 0.5, 1, 1)
    roof.supports = [post.id]
    roof.hp = 0
  }
  if (place === 'woods') {
    g.time = 21 * 3600
    beasts.push(find('人狼'), find('死んだ猟犬'), find('トロール'))
    shift(find('人狼'), 441, 473)
    shift(find('死んだ猟犬'), 443, 473)
    // 収納と区別し、実際にプレイヤーが落とした荷と同じ袋にする。
    fish = add('bag', '置いた荷', 0, 4, 0.25, 0.25)
    fish.items.push(stack(uid(g), 'fish', 3, g.time))
  }
  if (place === 'town') {
    g.time = 21 * 3600
    g.weather = '雨'
    const second = g.actors.find((a) => a.name === 'ガーゴイル' && a.x > 1500)!
    beasts.push(find('首のない軍馬'), ...g.actors.filter((a) => a.name === 'ガーゴイル'))
    shift(second, x - 4, y + 3)
    // 町の補修済みの車輪が死者の山に隠れないよう、西の車道に寄せる。
    cart = g.props.find((b) => b.kind === 'cart' && b.id.startsWith('E-'))!
    Object.assign(cart, at(x - 9, y), { stage: 1, hp: 60 })
    invalidate(g)
  }
  const mob = g.actors.filter((a) => a.id.includes('-dead'))
  const visitors = mob.slice(0, total)
  // 先に近くの死者を退けて、人数は増やさない。
  if (total) {
    for (const a of mob.slice(total)) if (Math.hypot(a.x - x, a.y - y) < 72) shift(a, 880, 860)
    let count = 0
    for (let ring = 2; ring < 16 && count < total; ring++) {
      for (let i = 0; i < 6 * ring && count < total; i++) {
        const angle = (Math.PI * i) / (3 * ring)
        const site = at(x + Math.cos(angle) * ring, y + Math.sin(angle) * ring)
        if (inside(g, site) || blocked(g, site, 0.4)) continue
        shift(visitors[count++]!, site.x, site.y)
      }
    }
    if (count !== total) throw Error('配置できない死者あり')
  }
  return { g, place, visitors, beasts, fish, pieces, gate, latch, roof, flames, cart, broken: 0 }
}

// 配置と参照先をひとまとまりで複製し、同じ予熱済みの状態から再生できる。
export function advance(scene: ReturnType<typeof crowd>) {
  const { g, place, visitors, pieces, gate, roof } = scene
  // 主人公が倒れた瞬間で負荷試験が終わらないよう、毎回被弾前に回復させる。
  if (place !== 'village') g.player.hp = 10000
  if (g.tick % 15 === 0 && pieces.length) {
    const b = pieces[scene.broken % pieces.length]!
    b.hp = 40
    breakPart(g, b, 40)
    scene.broken++
  }
  if (roof && scene.latch && g.tick % 45 === 0) {
    gate.open = !gate.open
    // 初回だけ閂を引く。開閉と屋根の有無を交互に変え、経路と視線の再計算も含める。
    if (gate.barred) {
      delete gate.barred
      scene.latch.open = true
    }
    changed(g, gate)
    roof.hp = gate.open ? plans.roof.hp : 0
    changed(g, roof)
    sound(g, gate, '城門', 24)
  }
  if (visitors.length && g.tick % 90 === 0) sound(g, g.player, '鐘', 32)
}
