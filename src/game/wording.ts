import { capacity, description, isBulky, mass, slots } from './catalog'
import type { Player, Stack } from './model'

// 持つ者の手触りで伝える段階。計算に使う数値は画面に出さない。
const edged = new Set([
  'knife',
  'crudeKnife',
  'sword',
  'axe',
  'poleaxe',
  'greatsword',
  'bill',
  'spear',
  'javelin',
])
const strung = new Set(['bow', 'longbow', 'crossbow', 'sling'])
const worn = new Set(['coat', 'leather', 'mail', 'helmet'])
export function condition(s: Stack) {
  const full = description(s.item).wear
  if (s.wear < 0 || full <= 0 || s.item === 'candle' || s.item === 'tallow') return ''
  const left = s.wear / full
  if (!s.wear) return worn.has(s.item) ? '破れている' : '壊れている'
  if (left > 0.6) return ''
  const near = s.wear <= 5 || left < 0.2
  if (worn.has(s.item))
    return near ? '破れかけ' : ['mail', 'helmet'].includes(s.item) ? 'へこみ' : 'ほつれ'
  if (strung.has(s.item)) return near ? '切れかけ' : '弦のほつれ'
  if (edged.has(s.item)) return near ? '折れかけ' : '刃こぼれ'
  return near ? '割れかけ' : 'ひび'
}
export function sturdiness(hp: number, full: number) {
  if (hp <= 0) return '壊れている'
  const left = hp / full
  return left > 0.85 ? '' : left > 0.45 ? '傷んでいる' : left > 0.2 ? '割れている' : '崩れかけ'
}
export function heft(grams: number) {
  return grams >= 4000 ? 'とても重い' : grams >= 1500 ? '重い' : grams <= 250 ? '軽い' : ''
}
// 走れる、走ると息が切れる、走れない、の境目に合わせる。
export function burden(items: Stack[]) {
  const grams = mass(items)
  if (grams > 26000) return '重くて動けない'
  if (isBulky(items)) return '両手がふさがる'
  return grams > 20000 ? '歩くのがやっと' : grams > 12000 ? '荷が重い' : ''
}
export function space(items: Stack[]) {
  const all = capacity(items),
    used = slots(items)
  if (!all) return '袋がない'
  return used >= all ? '袋はいっぱい' : used * 2 > all ? '袋にもう少し入る' : '袋に余裕がある'
}
export function draught(water: number, dirty = false) {
  if (!water) return '空'
  return (dirty ? '濁り水' : '水') + (water >= 4 ? 'が満ちている' : water >= 2 ? '' : 'が少し')
}
// 体の具合。重いものから並べ、数値は出さない。
export function ailments(p: Player) {
  const list: string[] = []
  if (p.bleeding) list.push('血が止まらない')
  if (p.hp < 25) list.push('立っているのがやっとだ')
  else if (p.hp < 55) list.push('足元がふらつく')
  else if (p.hp < 85) list.push('傷が痛む')
  if (p.fester) list.push('傷が熱い')
  else if (p.bite !== undefined) list.push('噛まれた傷を洗っていない')
  if ((p.leg ?? 0) > 0)
    list.push(p.splint === 'leg' ? '脚に添え木を当てている' : '脚の骨が折れている')
  if ((p.arm ?? 0) > 0)
    list.push(p.splint === 'arm' ? '腕に添え木を当てている' : '腕の骨が折れている')
  if ((p.tired ?? 0) >= 85) list.push('まぶたが落ちる')
  else if ((p.tired ?? 0) >= 60) list.push('体が重い')
  if (p.stamina < 30) list.push('息が切れている')
  if (p.water <= 20) list.push('喉が渇いた')
  else if (p.water <= 45) list.push('口の中が乾く')
  if (p.food <= 20) list.push('腹が減った')
  else if (p.food <= 45) list.push('腹が鳴る')
  if (p.cold > 0) list.push('体が冷えている')
  if (p.wet > 50) list.push('ずぶ濡れだ')
  else if (p.wet > 15) list.push('服が湿っている')
  return list
}
// 傷む期限のうち、残りが三分の一を切ると傷みかけになる。
export function freshness(s: Stack, time: number) {
  const hours = description(s.item).hours
  if (!hours || !s.expires) return ''
  const bad = s.expires.filter((t) => t <= time).length
  if (bad === s.count) return '傷んでいる'
  if (bad) return '傷み混じり'
  return s.expires[0]! - time < hours * 1200 ? '傷みかけ' : ''
}
export function glow(left: number, full: number) {
  return left < full * 0.25 ? '消えかけ' : left < full * 0.6 ? '短くなった' : '燃えている'
}
// 手を動かす長さ。待っている間に近づかれる危険を選ぶ前に伝える。
export function effort(seconds: number) {
  return seconds <= 4 ? '' : seconds <= 8 ? '少しかかる' : '長くかかる'
}
const parts = ['夜更け', '夜明け前', '朝', '昼', '夕方', '夜'] as const
const numerals = '〇一二三四五六七八九'
function count(n: number) {
  if (n < 10) return numerals[n]!
  if (n > 99) return String(n)
  const tens = Math.floor(n / 10)
  return (tens > 1 ? numerals[tens] : '') + '十' + (n % 10 ? numerals[n % 10] : '')
}
// 記録を選ぶ時に使う大まかな日と頃合い。
export function dayPart(time: number) {
  const hour = (time / 3600) % 24
  const part = hour < 3 ? 0 : hour < 6 ? 1 : hour < 10 ? 2 : hour < 16 ? 3 : hour < 19 ? 4 : 5
  return count(Math.floor(time / 86400) + 1) + '日目の' + parts[part]
}
// 待つ仕事の終わりを、今からの頃合いで伝える。
export function until(at: number, now: number) {
  const hours = (at - now) / 3600
  if (hours < 0.5) return 'もうすぐ'
  if (hours < 3) return 'しばらく先'
  const days = Math.floor(at / 86400) - Math.floor(now / 86400)
  if (!days) return '今日のうち'
  return days === 1 ? '明日' : days < 4 ? '数日先' : 'ずっと先'
}
