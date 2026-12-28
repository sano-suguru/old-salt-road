import { keysOf } from '../../core/keys.ts'
import type { Brief, Slot } from '../../save/shelf.ts'
import type { ClassId } from '../../sim/state.ts'
import { button, el } from '../dom.ts'
import { wordmark } from '../wordmark.ts'
import { classNames, kanji, partOfDay, regionNames } from '../words.ts'

// タイトル、世界を選ぶ、クラスを選ぶ。
type TitleActs = {
  resume?: { brief: Brief; run: () => void }
  worlds: () => void
  settings: () => void
  about: () => void
}
export function titlePanel(a: TitleActs) {
  return el(
    'div',
    'title',
    wordmark(),
    el(
      'nav',
      '',
      a.resume &&
        button(
          el('span', '', '続きから', ...briefParts(a.resume.brief).map((t) => el('small', '', t))),
          a.resume.run,
          'main',
        ),
      button('世界を選ぶ', a.worlds),
      button('設定', a.settings),
      button('素材と権利', a.about, 'plain'),
    ),
  )
}
const briefParts = (b: Brief) => [
  `${classNames[b.cls] ?? ''}・${kanji(b.nth)}人目　${b.day}日目の${partOfDay(b.hour)}`,
  `${regionNames[b.region]}　楔 ${b.stakes} / 4`,
]
const briefWords = (b: Brief) => briefParts(b).join('　')
type WorldActs = {
  start: (slot: number) => void
  open: (slot: number, kind: 'now' | 'mark') => void
  out: (slot: number) => void
  load: (slot: number) => void
  drop: (slot: number) => void
  back: () => void
}
const when = (ms: number) => {
  const d = new Date(ms)
  return `${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours()}時${String(d.getMinutes()).padStart(2, '0')}分に保存`
}
export function worldsPanel(slots: readonly Slot[], a: WorldActs, note = '') {
  return el(
    'div',
    'panel wide worlds',
    el(
      'header',
      '',
      el('h2', '', '世界を選ぶ'),
      el('span', 'grow'),
      button('戻る', a.back, 'plain'),
    ),
    note && el('p', 'warn', note),
    ...slots.map((s) => {
      const box = el('section', 'world', el('h3', '', `世界${kanji(s.id)}`))
      if (!s.now && !s.mark) {
        box.append(
          el('p', 'dim', 'まだ誰も着いていない'),
          el(
            'div',
            'acts',
            button('ここで始める', () => a.start(s.id), 'main'),
            button('ファイルから読み込む', () => a.load(s.id)),
          ),
        )
        return box
      }
      if (s.why) box.append(el('p', 'warn', s.why))
      const acts = el('div', 'acts')
      if (s.now) {
        box.append(el('p', '', briefWords(s.now), el('small', '', `　${when(s.now.saved)}`)))
        acts.append(
          button('続きから', () => a.open(s.id, 'now'), 'main', s.why ? '開けない' : false),
        )
      }
      if (s.mark) {
        box.append(el('p', 'mark', `記録した時　${briefWords(s.mark)}`))
        acts.append(
          button('記録した時へ戻る', () => a.open(s.id, 'mark'), '', s.why ? '開けない' : false),
        )
      }
      acts.append(
        button('ファイルへ書き出す', () => a.out(s.id), '', s.why ? '開けない' : false),
        button('消す', () => a.drop(s.id)),
      )
      box.append(acts)
      return box
    }),
  )
}
const convicts: Record<ClassId, { crime: string; plea: string; can: string }> = {
  knight: {
    crime: '楔が抜かれるのを見過ごした',
    plea: '止めた。誰も聞かなかっただけだ。',
    can: '盾で群れを押し返す。鎧の音で気づかれる。',
  },
  headsman: {
    crime: '生きている者の首を落とした',
    plea: 'あれは、もう死んでいた。',
    can: '大斧で巨体もよろめかせる。両手が塞がり、灯りを持てない。',
  },
  hunter: {
    crime: '領主の息子を射殺した',
    plea: '獣だった。服を着ていただけだ。',
    can: '遠くから射て、足跡を読む。囲まれると脆い。',
  },
  robber: {
    crime: '白い石を盗み、売りさばいた',
    plea: 'みんな、買ったくせに。',
    can: '錠を破り、鉤で引き寄せる。血の匂いで気づかれる。',
  },
}
// 絵の中で、それぞれが座っている範囲。左、上、幅、高さ。
const frames: Record<ClassId, readonly [number, number, number, number]> = {
  knight: [50, 40, 125, 165],
  headsman: [195, 65, 135, 150],
  hunter: [335, 25, 140, 115],
  robber: [365, 140, 130, 125],
}
// 4人の姿は後ろの画面に描く。ここでは、選ぶ所を各人の姿に重ね、言葉を下の字幕に出す。
export function classPanel(
  now: ClassId,
  nth: number,
  cause: string | undefined,
  pick: (c: ClassId) => void,
  go: () => void,
  back: (() => void) | undefined,
) {
  const t = convicts[now]
  return el(
    'div',
    'classes',
    el(
      'nav',
      '',
      ...keysOf(convicts).map((c) => {
        const b = button('', () => pick(c), c === now ? 'on' : '')
        b.setAttribute('aria-label', classNames[c])
        b.dataset['cls'] = c
        for (const [i, k] of ['--x', '--y', '--w', '--h'].entries())
          b.style.setProperty(k, String(frames[c][i]))
        // 決めるのは Enter だけにする。姿を押し直しても、選ぶだけで始まらない。
        b.addEventListener('click', (e) => c === now && e.detail === 0 && go())
        b.addEventListener('focus', () => c !== now && pick(c))
        return b
      }),
    ),
    el(
      'div',
      'told',
      nth > 1 &&
        el(
          'p',
          'before',
          `${cause ? `${kanji(nth - 1)}人目は、${cause}。` : ''}${kanji(nth)}人目を乗せた舟が出る。`,
        ),
      el('p', 'who', el('b', '', classNames[now]), t.crime),
      el('p', 'plea', `「${t.plea.replace(/。$/, '')}」`),
      el('p', 'can', t.can),
    ),
    el('footer', '', button('この人で始める', go, 'main'), back && button('戻る', back, 'plain')),
  )
}
