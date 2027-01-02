import { keysOf } from '../../core/keys.ts'
import type { Brief, Kind, Slot } from '../../save/shelf.ts'
import type { ClassId } from '../../sim/state.ts'
import { button, el } from '../dom.ts'
import { landscape } from './plain.ts'
import { wordmark } from '../wordmark.ts'
import { classNames, partOfDay, regionNames } from '../words.ts'

// タイトル、セーブデータ、クラスを選ぶ。
type TitleActs = {
  resume?: { brief: Brief; run: () => void }
  fresh: () => void
  saves: () => void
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
          el(
            'span',
            '',
            el('b', '', '続きから'),
            ...briefParts(a.resume.brief).map((t) => el('small', '', t)),
          ),
          a.resume.run,
          'main',
        ),
      button('はじめから', a.fresh, a.resume ? '' : 'main'),
      button('セーブデータ', a.saves),
      button('設定', a.settings),
      button('クレジット', a.about, 'plain'),
    ),
  )
}
const briefParts = (b: Brief) => [
  `${classNames[b.cls] ?? ''}　${b.day}日目の${partOfDay(b.hour)}`,
  `${regionNames[b.region]}　楔 ${b.stakes} / 4`,
]

type SaveActs = {
  start: (slot: number) => void
  open: (slot: number, kind: Kind) => void
  out: (slot: number, kind: Kind) => void
  load: (slot: number) => void
  drop: (slot: number) => void
  back: () => void
}
const when = (ms: number) => {
  const d = new Date(ms)
  return `${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours()}時${String(d.getMinutes()).padStart(2, '0')}分`
}
function record(name: string, b: Brief) {
  const [who, where] = briefParts(b)
  return el(
    'p',
    'record',
    el('b', '', name),
    el('span', '', who),
    el('span', '', where),
    el('small', '', when(b.saved)),
  )
}
export function savesPanel(slots: readonly Slot[], a: SaveActs, note = '') {
  return el(
    'div',
    'panel saves',
    el('header', '', el('h2', '', 'セーブデータ'), button('戻る', a.back, 'plain')),
    note && el('p', 'warn', note),
    el(
      'div',
      'scroll',
      ...slots.map((s) => {
        const latest = s.now ?? s.mark,
          label = el('h3', '', latest && !s.why && landscape(latest.region), `データ${s.id}`),
          acts = el('div', 'acts'),
          details = el('div', 'details'),
          box = el('section', 'save', label, details)
        if (!latest) {
          details.append(el('p', 'dim', '空き'), acts)
          acts.append(
            button('はじめから', () => a.start(s.id), 'main'),
            button('ファイルから読み込む', () => a.load(s.id)),
          )
          return box
        }
        const no = s.why ? '開けない' : false
        if (s.why) details.append(el('p', 'warn', s.why))
        if (s.now) {
          details.append(record('オートセーブ', s.now))
          acts.append(button('続きから', () => a.open(s.id, 'now'), 'main', no))
        }
        if (s.mark) {
          details.append(record('セーブ', s.mark))
          acts.append(button('セーブした所から再開', () => a.open(s.id, 'mark'), '', no))
        }
        acts.append(
          button('ファイルへ書き出す', () => a.out(s.id, s.now ? 'now' : 'mark'), '', no),
          button('削除', () => a.drop(s.id), 'danger'),
        )
        details.append(acts)
        return box
      }),
    ),
  )
}
const convicts: Record<ClassId, { crime: string; plea: string; can: string }> = {
  knight: {
    crime: '楔が抜かれるのを見過ごした',
    plea: '止めた。誰も聞かなかっただけだ。',
    can: '盾を持って走り、襲ってくる死者を押し倒す。鎧の音で気づかれる。',
  },
  headsman: {
    crime: '生きている者の首を落とした',
    plea: 'あれは、もう死んでいた。',
    can: '足の筋を断ち、死者を起き上がらせない。大斧で両手が塞がり、灯りを持てない。',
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
  pick: (c: ClassId) => void,
  go: () => void,
  back: () => void,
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
        b.setAttribute('aria-pressed', String(c === now))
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
      el('p', 'who', el('b', '', classNames[now]), t.crime),
      el('p', 'plea', `「${t.plea.replace(/。$/, '')}」`),
      el('p', 'can', t.can),
    ),
    el('footer', '', button('この人で始める', go, 'main'), button('戻る', back, 'plain')),
  )
}
