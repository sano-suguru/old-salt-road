import { former } from './former.ts'
import { has } from '../core/keys.ts'
import { dist, toward, wrap } from '../core/math.ts'
import { foeOf, foes } from './data/foes.ts'
import type { Game } from './game.ts'
import type { Blow } from './hurt.ts'
import { rate } from './state.ts'

const verbs: Record<Blow['how'], string> = {
  slash: '斬られて',
  blunt: '打たれて',
  pierce: '突かれて',
  bite: '噛まれて',
  grip: '首を絞められて',
  burn: '焼かれて',
  crush: '押し潰されて',
  fall: '突き落とされて',
  cold: '血を吸われて',
  drown: '水へ引き込まれて',
}
const winds = ['東', '南東', '南', '南西', '西', '北西', '北', '北東']
export const wayTo = (h: { x: number; y: number }, f: { x: number; y: number }) =>
  winds[(Math.round((toward(h, f) / Math.PI) * 4) + 8) % 8]!
// 背後や離れた所から傷を負わせた相手を、方角と一緒に伝える。同じ相手のことは、続けて言わない。
export function struckBy(g: Game, b: Blow): string | undefined {
  const h = g.state.hero,
    f = g.foe(b.by)
  if (!f || f.kind === 'eye') return undefined
  const last = f.form['told'],
    front = Math.abs(wrap(toward(h, f) - h.facing)) < 1 && dist(h, f) < 3
  if (front || (last !== undefined && g.tick - last < 20 * rate)) return undefined
  f.form['told'] = g.tick
  return `${wayTo(h, f)}から、${foeOf(f.kind).name}に${b.how === 'grip' ? '掴まれた' : wounds[b.how]}`
}
const wounds: Record<Exclude<Blow['how'], 'grip'>, string> = {
  slash: '斬られた',
  blunt: '打たれた',
  pierce: '突かれた',
  bite: '噛まれた',
  burn: '焼かれた',
  crush: '打ち倒された',
  fall: '突き落とされた',
  cold: '血を吸われた',
  drown: '引き込まれた',
}
// 何に倒されたか。次の主人公が、同じ死に方を避けられるように書く。
export function causeOf(g: Game, b: { by: string; how?: Blow['how'] }): string {
  const h = g.state.hero
  if (b.by === 'bleed') return '傷の血が止まらず、倒れた'
  if (b.by === 'need') {
    if (h.food < 6 || h.drink < 6) return h.drink < h.food ? '渇いて倒れた' : '飢えて倒れた'
    return h.warm < 18 ? '凍えて倒れた' : '膿んだ傷の熱で倒れた'
  }
  const foe = g.foe(b.by),
    kind = foe?.kind ?? b.by
  if (foe && former(foe)) return `起き上がった前の罪人に${verbs[b.how ?? 'bite']}倒れた`
  if (has(foes, kind)) return `${foeOf(kind).name}に${verbs[b.how ?? 'bite']}倒れた`
  if (b.by === 'valve') return '閉じる弁に挟まれて倒れた'
  if (b.how === 'burn') return '火に焼かれて倒れた'
  if (b.how === 'drown') return '息が続かず、溺れた'
  if (b.how === 'fall') return '高い所から落ちて倒れた'
  if (b.how === 'crush') return '落ちてきた物の下敷きになった'
  return ''
}
