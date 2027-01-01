import { convict } from './convict.ts'
import { has } from '../core/keys.ts'
import { dist, toward } from '../core/math.ts'
import { foeOf, foes } from './data/foes.ts'
import type { Game } from './game.ts'
import type { Blow } from './hurt.ts'

// 倒れるまでに本人が見届けた変化だけを残す。起き上がれば次の命へは持ち越さない。
export function recordProgress(g: Game, text: string) {
  const { hero, time } = g.state
  if (hero.dead !== undefined || hero.asleep) return
  const { x, y, layer } = hero
  hero.progress = { x, y, layer, time, text }
}
export function recentProgress(g: Game) {
  const { hero, time } = g.state,
    p = hero.progress
  if (p && hero.layer === p.layer && time - p.time < 1 && dist(p, hero) < 40) return p.text
  return undefined
}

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
// 何に倒されたか。起き上がった時に、同じ死に方を避けられるように書く。
export function causeOf(g: Game, b: { by: string; how?: Blow['how'] }): string {
  const h = g.state.hero
  if (b.by === 'bleed') return '傷の血が止まらず、倒れた'
  if (b.by === 'need') {
    if (h.food < 6 || h.drink < 6) return h.drink < h.food ? '渇いて倒れた' : '飢えて倒れた'
    return h.warm < 18 ? '凍えて倒れた' : '膿んだ傷の熱で倒れた'
  }
  const foe = g.foe(b.by),
    kind = foe?.kind ?? b.by
  if (foe && convict(foe)) return `同じ舟で来た罪人に${verbs[b.how ?? 'bite']}倒れた`
  if (has(foes, kind)) return `${foeOf(kind).name}に${verbs[b.how ?? 'bite']}倒れた`
  if (b.by === 'valve') return '閉じる弁に挟まれて倒れた'
  if (b.how === 'burn') return '火に焼かれて倒れた'
  if (b.how === 'drown') return '息が続かず、溺れた'
  if (b.how === 'fall') return '高い所から落ちて倒れた'
  if (b.how === 'crush') return '落ちてきた物の下敷きになった'
  return ''
}
