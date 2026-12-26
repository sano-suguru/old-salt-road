import { keysOf } from '../../core/keys.ts'
import type { Brief, Slot } from '../../save/shelf.ts'
import type { ClassId } from '../../sim/state.ts'
import { button, el } from '../dom.ts'
import { classNames, kanji, partOfDay, regionNames } from '../words.ts'

// タイトル、世界を選ぶ、クラスを選ぶ。
export type TitleActs = {
  resume?: { brief: Brief; run: () => void }
  worlds: () => void
  settings: () => void
  about: () => void
}
export function titlePanel(a: TitleActs) {
  return el(
    'div',
    'title',
    el('h1', '', 'HERZGRAB'),
    el(
      'nav',
      '',
      a.resume &&
        button(
          el('span', '', '続きから', el('small', '', briefWords(a.resume.brief))),
          a.resume.run,
          'main',
        ),
      button('世界を選ぶ', a.worlds),
      button('設定', a.settings),
      button('素材と権利', a.about),
    ),
  )
}
export const briefWords = (b: Brief) =>
  `${classNames[b.cls] ?? ''}・${kanji(b.nth)}人目　${b.day}日目の${partOfDay(b.hour)}　${regionNames[b.region] ?? '街道'}　楔 ${b.stakes} / 4`
export type WorldActs = {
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
        button('ファイルへ書き出す', () => a.out(s.id)),
        button('消す', () => a.drop(s.id)),
      )
      box.append(acts)
      return box
    }),
  )
}
export const classTexts: Record<ClassId, { what: string; good: string; bad: string }> = {
  knight: {
    what: '楔を守る騎士団の、最後の1人。抜かれるのを止められなかった。',
    good: '剣と盾で受け、群れを押し返す',
    bad: '鎧の音で気づかれる',
  },
  headsman: {
    what: '起き上がった死者の首を落とす役人。首の数を帳面に付けている。',
    good: '大斧の一撃で、大きな敵もよろめく',
    bad: '振りが遅い。両手が塞がり、松明を持って戦えない',
  },
  hunter: {
    what: '神の血を浴びて変わった獣を追う猟師。',
    good: '遠くから射る。静かに歩き、足跡と血の跡を見分ける',
    bad: '囲まれると弱い。弓を持つ間は松明を持てない',
  },
  robber: {
    what: '神の血と、神の骨と呼ばれる白い石を盗んで売ってきた。',
    good: 'つるはしで錠を破る。鉤で小さな敵や物を引き寄せる',
    bad: '打たれ弱い。背負った血の匂いに、死者が振り向く',
  },
}
// 4人の姿は後ろの画面に描く。ここでは名と説明だけを出す。
export function classPanel(
  now: ClassId,
  nth: number,
  cause: string | undefined,
  pick: (c: ClassId) => void,
  go: () => void,
  back: (() => void) | undefined,
) {
  const t = classTexts[now]
  return el(
    'div',
    'classes',
    el(
      'header',
      '',
      el('h2', '', 'クラスを選ぶ'),
      nth > 1 &&
        el(
          'p',
          '',
          `${cause ? `${kanji(nth - 1)}人目は、${cause}。` : ''}${kanji(nth)}人目が、渡し場に着く`,
        ),
      el('span', 'grow'),
      back && button('戻る', back, 'plain'),
    ),
    el(
      'nav',
      '',
      ...keysOf(classTexts).map((c) => {
        const b = button(classNames[c], () => (c === now ? go() : pick(c)), c === now ? 'on' : '')
        b.dataset['cls'] = c
        b.addEventListener('focus', () => c !== now && pick(c))
        return b
      }),
    ),
    el(
      'div',
      'about',
      el('p', '', t.what),
      el('p', 'ok', t.good),
      el('p', 'bad', t.bad),
      button('このクラスで始める', go, 'main'),
    ),
  )
}
