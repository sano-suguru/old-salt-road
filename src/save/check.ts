import { isRecord } from '../core/keys.ts'
import { itemOf } from '../sim/data/items.ts'
import { foes } from '../sim/data/foes.ts'
import { size } from '../world/chart.ts'
import { soils } from '../world/soil.ts'
import { isFoot, most as mostPrints } from '../sim/tracks.ts'
import { classes, edition, speakerIds, newState, type State } from '../sim/state.ts'

// 読み込む前に、版、座標、番号、持ち主、数を確かめる。壊れた保存で世界を始めない。
export class Broken extends Error {}
export class Old extends Error {}
const num = (v: unknown, lo: number, hi: number, what: string) => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi) throw new Broken(what)
}
const obj = (v: unknown, what: string): Record<string, unknown> => {
  if (!isRecord(v)) throw new Broken(what)
  return v
}
const list = (v: unknown, most: number, what: string): unknown[] => {
  if (!Array.isArray(v) || v.length > most) throw new Broken(what)
  return v
}
function stack(v: unknown) {
  const s = obj(v, '品物'),
    id = String(s['id'])
  try {
    itemOf(id)
  } catch {
    throw new Broken(`品物 ${id}`)
  }
  num(s['n'], 1, 9999, '品物の数')
  if (!Number.isInteger(s['n'])) throw new Broken('品物の数')
  if (s['wear'] !== undefined) num(s['wear'], -1, 1.001, '品物の傷み')
}
const place = (v: unknown, what: string) => {
  const p = obj(v, what)
  num(p['x'], -200, size.w + 200, what)
  num(p['y'], -200, size.h + 200, what)
  num(p['z'], -400, 400, what)
  num(p['layer'], 0, 40, what)
  return p
}
// 新しい世界と同じ項目が、同じ形で揃っているか。
const like = (v: unknown, model: object, what: string) => {
  const o = obj(v, what)
  for (const [k, m] of Object.entries(model)) {
    const n: unknown = o[k]
    if (Array.isArray(m) ? !Array.isArray(n) : isRecord(m) ? !isRecord(n) : typeof n !== typeof m)
      throw new Broken(`${what}の${k}`)
    if (typeof n === 'number' && !Number.isFinite(n)) throw new Broken(`${what}の${k}`)
  }
  return o
}
const body = {
  id: '',
  kind: '',
  seed: 0,
  facing: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  hp: 0,
  mind: '',
  since: 0,
  home: {},
  aware: 0,
  plan: 0,
  cool: {},
  poise: 0,
  stagger: 0,
  hurt: 0,
  lost: [],
  risen: 0,
  form: {},
}
function verify(v: unknown): asserts v is State {
  const s = obj(v, '形')
  if (typeof s['edition'] !== 'number') throw new Broken('版')
  if (s['edition'] !== edition) throw new Old(s['edition'] > edition ? '新しい版' : '以前の版')
  const model = newState(1, 'knight', { layer: 0, x: 0, y: 0, z: 0, turn: 0 })
  // 手に持つ物は、空のことがある。
  delete model.hero.right
  delete model.hero.left
  delete model.hero.back
  like(s, model, '世界')
  like(s['night'], model.night, '夜')
  like(s['beat'], model.beat, '鼓動')
  like(s['weather'], model.weather, '天気')
  like(s['used'], model.used, '記録')
  num(s['seed'], 0, 2 ** 32, '種')
  num(s['tick'], 0, 1e10, '時刻')
  num(s['time'], 0, 1e7, '時刻')
  num(s['next'], 0, 1e9, '番号')
  const h = like(place(s['hero'], '主人公'), model.hero, '主人公')
  like(h['stride'], model.hero.stride, '歩幅')
  if (!(classes as readonly unknown[]).includes(h['cls'])) throw new Broken('クラス')
  num(h['hp'], 0, 100, '体力')
  list(h['bag'], 400, '持ち物').forEach(stack)
  for (const k of ['right', 'left', 'back']) if (h[k] !== undefined) stack(h[k])
  Object.values(obj(h['wear'], '防具')).forEach((w) => w !== undefined && stack(w))
  const ids = new Set<string>()
  for (const f of list(s['foes'], 6000, '敵')) {
    const o = like(place(f, '敵'), body, '敵')
    if (!(String(o['kind']) in foes)) throw new Broken(`敵 ${String(o['kind'])}`)
    const id = String(o['id'])
    if (ids.has(id)) throw new Broken('敵の番号の重なり')
    ids.add(id)
    if (o['stock']) list(o['stock'], 400, '遺体の持ち物').forEach(stack)
  }
  if (s['ashore'] !== undefined)
    list(place(s['ashore'], '渡し場')['arms'], 2, '渡し場の武器').forEach(stack)
  if (s['elsa'] !== undefined) {
    const e = place(s['elsa'], 'エルゼ')
    for (const k of ['facing', 'way', 'gone']) num(e[k], -1e3, 1e3, 'エルゼ')
  }
  const own = new Set<number>()
  for (const d of list(s['drops'], 6000, '落とし物')) {
    const o = place(d, '落とし物')
    if (own.has(Number(o['id']))) throw new Broken('落とし物の番号の重なり')
    own.add(Number(o['id']))
    stack(o['stack'])
    if (o['turn'] !== undefined) num(o['turn'], -1e3, 1e3, '落とし物の向き')
  }
  for (const v2 of list(s['sacks'], 6000, '袋')) {
    const o = place(v2, '袋')
    num(o['id'], 0, 1e9, '袋の番号')
    list(o['load'], 400, '袋の中身').forEach(stack)
  }
  for (const l of Object.values(obj(s['stores'], '入れ物'))) list(l, 600, '入れ物').forEach(stack)
  const carts = new Set<string>()
  for (const v2 of list(s['vehicles'], 200, '荷車')) {
    const o = place(v2, '荷車')
    carts.add(String(o['id']))
    list(o['load'], 600, '荷').forEach(stack)
  }
  for (const k of ['cart', 'boat']) {
    const id = String(h[k])
    if (h[k] !== undefined && !carts.has(id)) throw new Broken('荷車の持ち主')
  }
  for (const p of list(s['prints'], mostPrints, '足跡')) {
    const o = place(p, '足跡')
    if (!isFoot(String(o['foot'])) || !(soils as readonly unknown[]).includes(o['soil']))
      throw new Broken('足跡の形')
    for (const k of ['turn', 'size', 't']) num(o[k], -1e7, 1e7, '足跡')
  }
  const folk = obj(s['folk'], '住民')
  for (const id of speakerIds) like(place(folk[id], '住民'), model.folk[id], '住民')
  for (const k of [
    'shots',
    'blazes',
    'marks',
    'built',
    'wrecks',
    'snares',
    'stakes',
    'map',
    'places',
    'notes',
    'hints',
    'gone',
    'followers',
    'active',
    'noises',
  ])
    list(s[k], 20000, k)
  const stakes = list(s['stakes'], 20000, 'stakes')
  if (new Set(stakes).size !== stakes.length || stakes.length > 4) throw new Broken('楔')
}
export function check(v: unknown): State {
  verify(v)
  return v
}
