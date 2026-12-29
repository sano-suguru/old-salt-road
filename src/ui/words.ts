import { wrap } from '../core/math.ts'
import { foeOf } from '../sim/data/foes.ts'
import { itemOf } from '../sim/data/items.ts'
import { freshWord, loadWord, wearWord, weightWord } from '../sim/data/words.ts'
import { load } from '../sim/bag.ts'
import { bleeding } from '../sim/hurt.ts'
import { most } from '../sim/body.ts'
import type { Game } from '../sim/game.ts'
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
const digits = '〇一二三四五六七八九'
export const kanji = (n: number): string => {
  if (n < 10) return digits[n]!
  if (n > 99) return String(n)
  const ten = Math.floor(n / 10),
    one = n % 10
  return `${ten > 1 ? digits[ten] : ''}十${one ? digits[one] : ''}`
}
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
    left = Math.max(1, Math.round(night ? (h < 5.6 ? 5.6 - h : 29.6 - h) : 19 - h))
  return `${Math.floor(time / 24) + 1}日目の${partOfDay(h)}　${night ? '夜が明ける' : '日が落ちる'}まで、あと${left}時間ほど`
}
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
// told は、計算側が変わり目を別の言葉で知らせるもの。
export function bodyWords(h: Hero): { text: string; bad: 0 | 1 | 2; told: boolean }[] {
  const out: { text: string; bad: 0 | 1 | 2; told: boolean }[] = []
  let told = false
  const add = (text: string, bad: 0 | 1 | 2) => out.push({ text, bad, told })
  const v = h.hp / most(h)
  if (h.hp < 25) add('立っているのがやっとだ', 2)
  else if (h.hp < 50) add('体がひどく弱り、力が入らない', 2)
  else if (v < 0.8) add('あちこちが痛む', 1)
  if (bleeding(h) > 0.6) add('血が流れ続けている', 2)
  else if (bleeding(h) > 0) add('血がにじんでいる', 1)
  told = true
  if (h.drink < 15) add('喉が渇いて、目がかすむ', 2)
  else if (h.drink < 40) add('喉が渇いている', 1)
  if (h.food < 15) add('空腹で、手が震える', 2)
  else if (h.food < 40) add('腹が減っている', 1)
  if (h.warm < 25) add('寒さで指が動かない', 2)
  else if (h.warm < 50) add('体が冷えている', 1)
  if (h.wet > 60) add('服がずぶ濡れだ', 1)
  if (h.tired > 85) add('眠らないと倒れそうだ', 2)
  else if (h.tired > 60) add('疲れている', 1)
  told = false
  if (h.dread > 70) add('いないはずの足音が聞こえる', 2)
  told = true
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
  if (flags['heartOpen']) {
    if (flags['been/heart'])
      return '都の地下の、いちばん奥で鼓動を止める。大聖堂の裏の墓地にも、下へ抜ける裂け目が開いた'
    const way = flags['read/sign/city/gate/scrap']
      ? '正面を避けるなら、酒場の厨房の床下から水路へ下り、東の端の縦穴へ'
      : '正面が塞がれていたら、町の下の水路を探す'
    return `4本の楔を打っても、鼓動は止まらない。都の大聖堂の床が裂け、地下への口が開いた。その奥へ下りる。${way}`
  }
  if (flags['stakesKnown']) {
    const left = 4 - stakes.length,
      told =
        flags['read/sign/city/gate'] && !notes.includes('refuge')
          ? '。都の大聖堂に、楔のある土地から逃げて来た人の話が残っている'
          : ''
    return `地鳴りを止めるため、抜かれた4本の楔を打ち直す。${left > 1 ? `残り${left}本。どれから行ってもいい` : '残りは、あと1本'}。大槌は楔の根元にある${told}`
  }
  if (flags['lost/liese']) return '地鳴りの手掛かりを、五つ岩の村の空き家で探す'
  if (folk.liese.met && time > 24 + 5.6) return '薬師のリーゼに、地鳴りの話を聞く'
  if (folk.liese.met)
    return `最初の夜を、五つ岩の村で越す。${flags['tapOpen'] ? '塔の血を汲めるのは、夜明けまで。' : ''}朝になったら、薬師のリーゼに地鳴りの話を聞く`
  return flags['been/village']
    ? '日が落ちる前に、薬師のリーゼを訪ねる。広場の北の、石壁に赤い屋根の家にいる'
    : '石畳の道を東へたどり、五つ岩の村で最初の夜を越す。道の両側に灯りが続いている'
}

// 掴んでいる相手と、主人公から見た向き。大勢に囲まれた時、どれを斬れば離れるかを伝える。
export function gripWords(g: Game) {
  const { hero } = g.state,
    f = g.active.find((o) => o.id === hero.held?.by)
  if (!f) return ''
  const a = wrap(Math.atan2(f.y - hero.y, f.x - hero.x) - hero.facing)
  const side = Math.abs(a) < 0.8 ? '前' : Math.abs(a) > 2.3 ? '背後' : a > 0 ? '右' : '左'
  return `${side}から、${foeOf(f.kind).name}に掴まれている`
}
