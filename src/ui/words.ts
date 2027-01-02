import { itemOf } from '../sim/data/items.ts'
import { freshWord, loadWord, wearWord, weightWord } from '../sim/data/words.ts'
import { load } from '../sim/bag.ts'
import { bleeding } from '../sim/hurt.ts'
import { most } from '../sim/body.ts'
import type { Region } from '../world/region.ts'
import { stageOf, type ClassId, type Hero, type Stack, type State } from '../sim/state.ts'

// 画面に出す言葉。数値は出さず、段階で伝える。
export const classNames: Record<ClassId, string> = {
  knight: '聖堂騎士',
  headsman: '処刑人',
  hunter: '狩人',
  robber: '墓荒らし',
}
export const regionNames: Record<string, string> = {
  road: '街道',
  ferry: '渡し場',
  village: '五つ岩の村',
  field: '赤旗の古戦場',
  marsh: '沈み村の沼',
  mine: '血の鉱山',
  city: 'ローデンの都',
  forest: '呼び声の森',
  fortress: '見張りの城塞',
  flower: '花の丘',
  heart: '地下',
} satisfies Record<Region['id'], string>
export const slotNames = {
  right: '右手',
  left: '左手',
  back: '背中',
  body: '体',
  head: '頭',
  feet: '足',
  cloak: '外套',
} as const
// 一日の中の時を、時計を使わずに言う。
export const partOfDay = (hour: number) =>
  hour < 4
    ? '真夜中'
    : hour < 5.6
      ? '夜明け前'
      : hour < 9
        ? '朝'
        : hour < 15
          ? '昼'
          : hour < 17.5
            ? '夕方前'
            : hour < 19
              ? '夕方'
              : '夜'
// 日暮れと夜明けまでの残り。急ぐか、朝を待つかを決める時に使う。
export const hourWords = (time: number) => {
  const h = time % 24,
    night = h >= 19 || h < 5.6,
    left = night ? (h < 5.6 ? 5.6 - h : 29.6 - h) : 19 - h,
    turn = night ? '夜明け' : '日暮れ',
    until =
      left > 7.5
        ? `${turn}はまだ遠い`
        : left > 3.5
          ? `${turn}まで、まだ間がある`
          : left > 1.5
            ? `${turn}が近い`
            : night
              ? 'まもなく夜が明ける'
              : 'まもなく日が落ちる'
  return `${Math.floor(time / 24) + 1}日目の${partOfDay(h)}　${until}`
}
export const sleepWord = (hours: number) =>
  hours <= 2
    ? 'うたた寝をして'
    : hours <= 5
      ? 'しばらく眠って'
      : hours <= 8
        ? 'ぐっすり眠って'
        : '長く眠って'
export function stackWords(s: Stack, time: number): string[] {
  const d = itemOf(s.id),
    out: string[] = []
  if (d.food?.keep && s.made !== undefined) out.push(freshWord(time - s.made, d.food.keep))
  if ((d.weapon || d.shield || d.wear || d.light) && s.wear !== undefined)
    out.push(wearWord(s.id, s.wear))
  if (s.blood) out.push('神の血で燃える')
  if (s.coat) out.push(s.coat > 5 ? '刃に神の血を塗ってある' : '刃の神の血が乾きかけている')
  if (d.weapon?.shot?.reload) out.push(s.loaded ? 'つがえてある' : '')
  out.push(weightWord(d.weight * s.n))
  return out.filter(Boolean)
}
const parts = { arm: '腕', leg: '脚', body: '胴', head: '頭' } as const
export function woundWord(w: Hero['wounds'][number]) {
  const what =
    w.kind === 'cut'
      ? w.grade > 1
        ? '深い切り傷'
        : '切り傷'
      : w.kind === 'bite'
        ? '噛み傷'
        : '骨折'
  const how = w.dressed
    ? w.kind === 'break'
      ? '添え木を当てた'
      : '布を巻いた'
    : w.kind === 'break'
      ? '添え木が要る'
      : '血が出ている'
  const rot = w.rot > 0.6 ? '熱を持ち、膿んでいる' : w.rot > 0.25 ? '赤く腫れている' : ''
  return { title: `${parts[w.part]}の${what}`, text: [how, rot].filter(Boolean).join('。') }
}
// 持ち物の画面で確かめる体の様子。悪い所から並べる。
export function bodyWords(h: Hero): { text: string; bad: 0 | 1 | 2 }[] {
  const out: { text: string; bad: 0 | 1 | 2 }[] = []
  const add = (text: string, bad: 0 | 1 | 2) => out.push({ text, bad })
  const v = h.hp / most(h)
  if (h.hp < 25) add('立っているのがやっとだ', 2)
  else if (h.hp < 50) add('体がひどく弱り、力が入らない', 2)
  else if (v < 0.8) add('あちこちが痛む', 1)
  if (bleeding(h) > 0.6) add('血が流れ続けている', 2)
  else if (bleeding(h) > 0) add('血がにじんでいる', 1)
  if (h.drink < 15) add('喉が渇いて、目がかすむ', 2)
  else if (h.drink < 40) add('喉が渇いている', 1)
  if (h.food < 15) add('空腹で、手が震える', 2)
  else if (h.food < 40) add('腹が減っている', 1)
  if (h.warm < 25) add('寒さで指が動かない', 2)
  else if (h.warm < 50) add('体が冷えている', 1)
  if (h.wet > 60) add('服がずぶ濡れだ', 1)
  if (h.tired > 85) add('眠らないと倒れそうだ', 2)
  else if (h.tired > 60) add('疲れている', 1)
  if (h.dread > 70) add('いないはずの足音が聞こえる', 2)
  const stage = stageOf(h.vein)
  if (stage)
    add(
      [
        '',
        '手首の血管が、薄い琥珀色に光る',
        '鼓動が二つ聞こえる',
        '暗がりがよく見え、食べ物が喉を通りにくい',
        '血管の光が消えない。もう戻らない',
      ][stage]!,
      stage > 2 ? 2 : 1,
    )
  if (!out.length) add('体に悪い所はない', 0)
  return out.toSorted((a, b) => b.bad - a.bad)
}
export const burden = (h: Hero) => loadWord(load(h))
// 地図の下に出す、今の目的。
export function aimWord({ ending, flags, stakes, folk, notes, time }: State) {
  if (ending) return ''
  if (flags['sextonDown']) return '墓守は、もう動かない。広間の心臓に手を伸ばし、鼓動を止める'
  if (flags['heartOpen']) {
    if (flags['been/heart'])
      return '都の地下の、いちばん奥で鼓動を止める。大聖堂の裏の墓地にも、下へ抜ける裂け目が開いた'
    return '4本の楔を打っても、鼓動は止まらない。都の大聖堂の床が裂け、地下への口が開いた。その奥へ下りる'
  }
  if (flags['stakesKnown']) {
    const left = 4 - stakes.length,
      told =
        flags['read/sign/city/gate'] && !notes.includes('refuge')
          ? '。都の大聖堂に、楔のある土地から逃げて来た人の話が残っている'
          : ''
    return `死者を起き上がらせる地の底の鼓動を止めるため、抜かれた4本の楔を打ち直す。${left > 1 ? `残り${left}本。どれから行ってもいい` : '残りは、あと1本'}。大槌は楔の根元にある${told}`
  }
  if (flags['lost/liese']) return '死者が歩き出すわけを、五つ岩の村の空き家で調べる'
  if (folk.liese.met && time > 24 + 5.6) return '死者が歩き出すわけを、薬師のリーゼに聞く'
  if (folk.liese.met)
    return `最初の夜を、五つ岩の村で越す。${flags['tapOpen'] ? '塔の血を汲めるのは、夜明けまで。' : ''}朝になったら、死者が歩き出すわけを薬師のリーゼに聞く`
  return flags['been/village']
    ? `${time < 19 ? '日が落ちる前に、' : ''}五つ岩の村の、薬師のリーゼを訪ねる。広場の北、戸口に薬草を干し、夜も窓に灯りが残る家だ`
    : `石畳の道を東へたどり、五つ岩の村${time < 24 + 5.6 ? 'で最初の夜を越す' : 'へ行く'}。道の両側に灯りが続いている`
}
