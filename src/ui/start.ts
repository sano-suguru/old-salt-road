import type { Game, Job } from '../game/model'
import { make } from '../world/generation'
import { kit, label } from '../game/items'
import { burden, dayPart, space } from '../game/wording'
import { start } from '../game/simulation'
import * as store from '../save/store'
import { button, element, panel, row, menu } from './dom'
import { options } from './settings'
import { itemIcon } from './itemIcon'
import { wordmark } from './cover'
import './departure.css'
const jobs: Record<Job, [string, string]> = {
  従士: ['盾で受けても息が乱れにくい', '盾が守るのは正面だけ。背を壁に。'],
  弓兵: ['短弓の狙いが早く定まる', '曲がり角では小刀に持ち替えよう。'],
  工兵: ['手斧で木戸や木壁を早く破る', '戸を割る音に死者が集まる。'],
  修道騎士: ['鉄槌で人の形をした者をよろめかせる', '振りかぶりを狙う。突進は止められない。'],
}
// 風景と同じ描画器で四人を描く。読み込めない端末でも、名前と装備で選べる。
const sketches = new Map<boolean, HTMLCanvasElement[]>()
async function stand(frames: HTMLElement[], again: boolean) {
  try {
    let cards = sketches.get(again)
    if (!cards) {
      const { lineup } = await import('../view/scene')
      const draw = await lineup(again)
      if (!frames[0]!.isConnected) return
      cards = draw()
      sketches.set(again, cards)
    }
    cards.forEach((card, i) => {
      card.setAttribute('aria-hidden', 'true')
      frames[i]!.replaceChildren(card)
    })
  } catch {
    /* 立ち姿がなくても選択は続けられる。 */
  }
}
type Launch = (g: Game, slot: number) => void
export function download(g: Game) {
  const link = element('a')
  link.href = URL.createObjectURL(new Blob([JSON.stringify(g)], { type: 'application/json' }))
  link.download = '弔いの灯-' + g.seed + '-' + g.tick + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10000)
}
export function chooseJob(d: HTMLElement, again: boolean) {
  d.classList.add('outfit')
  const buttons = element('div', '', 'jobs'),
    info = element('div', '', 'kit')
  buttons.setAttribute('role', 'group')
  buttons.ariaLabel = 'クラス'
  info.ariaLive = 'polite'
  const order: Job[] = ['従士', '弓兵', '工兵', '修道騎士']
  const roles = order.map((name) => ({ name, gear: kit(name, again), choice: element('button') }))
  const shared = roles[0]!.gear.filter((s) =>
    roles.every(({ gear }) => gear.some((t) => t.id === s.id)),
  )
  // 最後の蜜蝋は旅の始まりの文章で示す。
  let current = 0
  function select(index: number) {
    current = index
    const { name, gear } = roles[index]!
    const [action, risk] = jobs[name]
    for (let i = 0; i < roles.length; i++) {
      const { choice } = roles[i]!
      choice.ariaPressed = String(i === index)
      choice.tabIndex = i === index ? 0 : -1
    }
    const tactics = element('div', '', 'tactics')
    tactics.append(element('h3', action), element('p', risk))
    const stock = element('div', '', 'issue')
    for (const s of gear) {
      if (!again && shared.some((t) => t.id === s.id)) continue
      const entry = element('span', label(s.item) + (s.count > 1 ? '×' + s.count : ''))
      entry.prepend(itemIcon(s.item))
      stock.append(entry)
    }
    const weight = element('p', [burden(gear), space(gear)].filter(Boolean).join('　'), 'load')
    const pack = element('div', '', 'provisions')
    pack.append(stock, weight)
    info.replaceChildren(tactics, pack)
  }
  const frames: HTMLElement[] = []
  roles.forEach(({ name, choice }, i) => {
    choice.ariaLabel = name
    const frame = element('div', '', 'figure')
    choice.append(frame, element('span', name))
    frames.push(frame)
    choice.addEventListener('click', () => select(i))
    choice.addEventListener('keydown', (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
      e.preventDefault()
      const direction = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1
      select((current + roles.length + direction) % roles.length)
      roles[current]!.choice.focus()
    })
    buttons.append(choice)
  })
  const line = again
    ? '粗衣と肩袋だけで村に着く。前の荷は、倒れた場所にある。'
    : '共通の支給品　' +
      shared
        .filter((s) => s.item !== 'wax')
        .map((s) => label(s.item) + (s.water ? '（水入り）' : ''))
        .join('、')
  d.append(buttons, info, element('p', line, 'rations'))
  select(0)
  void stand(frames, again)
  return () => roles[current]!.name
}
export function title(play: Launch, failure: () => string, prepare: () => Promise<boolean>) {
  const screen = document.querySelector<HTMLElement>('#cover')!
  screen.hidden = false
  menu.className = 'title'
  const again = () => title(play, failure, prepare)
  let writable = true
  let listPosition = 0
  const protectedSlots = new Map<number, string>()
  let saves: Awaited<ReturnType<typeof store.list>> = []
  function problem(e: unknown, back = again, heading = 'お知らせ') {
    const d = panel(heading, back)
    d.append(element('p', e instanceof Error ? e.message : String(e)))
    return d
  }

  function unavailable() {
    const d = problem(
      (failure() || '描画の準備に失敗しました。') + '記録は「世界を選ぶ」から書き出せます。',
    )
    d.append(button('再読み込み', () => location.reload()))
  }
  async function read(selected: (typeof saves)[number], prior = false, exporting = false) {
    const n = selected.slot
    if (!prior) listPosition = menu.querySelector('.worlds')?.scrollTop ?? 0
    try {
      if (!exporting && failure()) {
        unavailable()
        return
      }
      // 書き出す世代を確かめる間は、同じ枠の削除や別の旅の選択へ進ませない。
      busy(exporting ? '記録を書き出しています' : '記録を読み込んでいます')
      const [saved, ready] = await Promise.all([
        store.load(n, prior, selected),
        exporting || prepare(),
      ])
      if (exporting) {
        download(saved)
        worlds()
      } else if (ready && !failure()) play(saved, n)
      else unavailable()
    } catch (e) {
      // 他のタブの復旧後に、古い案内から更新済みの枠の前世代を開かない。
      if (e instanceof store.ChangedSelection) {
        problem(e)
        return
      }
      const d = problem(e, worlds, '保存枠 ' + n + '　シード ' + selected.seed)
      if (!prior && selected.previous)
        d.append(
          button(
            exporting ? '前の世代を書き出す' : '前の世代を開く',
            () => void read(selected, true, exporting),
          ),
        )
    }
  }
  // 戻った後に保存すると、いまの続きは上書きされる。選ぶ前に、失うものを示す。
  function rekindle(head: (typeof saves)[number]) {
    const { kept } = head
    if (!kept) return
    const d = panel('灯のもとへ戻りますか', worlds)
    d.append(
      element('p', kept.region + '　' + dayPart(kept.time) + 'に書き留めた記録。'),
      element('p', 'その後に起きたことは、次に保存した時に消えます。'),
      button(
        '記録した時へ戻る',
        () => {
          busy('記録を読み込んでいます')
          void Promise.all([store.recall(head), prepare()])
            .then(([saved, ready]) => {
              if (ready && !failure()) play(saved, head.slot)
              else unavailable()
            })
            .catch((e) => problem(e, worlds))
        },
        'red',
      ),
    )
  }
  function create(n: number) {
    const d = panel('誰が行くか', worlds)
    const job = chooseJob(d, false)
    const seed = element('input')
    seed.placeholder = '空欄で自動生成'
    seed.inputMode = 'numeric'
    seed.ariaLabel = 'シード'
    const error = element('p', '', 'red')
    error.id = 'seed-error'
    seed.setAttribute('aria-describedby', error.id)
    error.setAttribute('role', 'alert')
    seed.addEventListener('input', () => {
      seed.removeAttribute('aria-invalid')
      error.textContent = ''
    })
    seed.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing && !e.repeat) void embark()
    })
    async function embark() {
      if (!d.isConnected) return
      const raw = seed.value.trim()
      if (raw && (!/^\d+$/.test(raw) || Number(raw) > 4294967295)) {
        seed.setAttribute('aria-invalid', 'true')
        error.textContent = '0〜4294967295の整数を指定してください'
        return
      }
      if (failure()) {
        unavailable()
        return
      }
      const id = raw ? Number(raw) : crypto.getRandomValues(new Uint32Array(1))[0]!
      busy('谷に道を通しています')
      try {
        const [land, ready] = await Promise.all([make(n, id), prepare()])
        if (!ready || failure()) {
          unavailable()
          return
        }
        const g = start(land, id, job())
        await store.save(n, g, true)
        play(g, n)
      } catch (e) {
        problem(e, worlds)
      }
    }
    const caption = element('label', 'シード')
    seed.id = 'seed'
    caption.htmlFor = seed.id
    const actions = row(
      caption,
      seed,
      button('アルブルック村へ', () => void embark(), 'gold'),
    )
    actions.classList.add('embark')
    d.append(actions, error)
  }
  function worlds() {
    const d = panel('世界を選ぶ', again, 'worlds')
    for (let n = 1; n <= 3; n++) {
      const head = saves.find((s) => s.slot === n)
      const entry = element('article')
      const reason = protectedSlots.get(n)
      if (reason) entry.append(element('h3', '保護中の枠　' + n), element('p', reason))
      else if (!head) {
        if (!writable) continue
        const add = button('新しい世界を作る', () => create(n))
        add.disabled = !!failure()
        const file = element('input')
        file.type = 'file'
        file.accept = '.json'
        file.addEventListener('change', () => {
          const f = file.files?.[0]
          if (!f) return
          busy('記録を照合しています')
          void f
            .text()
            .then((t) => store.save(n, store.parse(t), true))
            .then(again)
            .catch((e) => problem(e))
        })
        entry.append(
          element('h3', '空き枠　' + n),
          row(
            add,
            button('取り込む', () => file.click(), 'minor'),
          ),
        )
      } else {
        const name = n + '　' + head.region + '　' + dayPart(head.time) + '　' + head.job
        const stamp = new Date(head.saved).toLocaleString('ja-JP') + '　シード ' + head.seed
        const summary = () => {
          const block = element('div')
          block.append(element('h3', name), element('p', stamp))
          return block
        }
        const backup = button('書き出す', () => void read(head, false, true))
        entry.append(summary())
        if (!writable) entry.append(backup)
        else {
          const erase = button(
            '削除',
            () => {
              const confirm = panel('この世界を削除しますか', worlds)
              confirm.append(
                summary(),
                element(
                  'p',
                  head.kept
                    ? 'ひとつ前の保存分も、灯のもとの記録も消えます。元には戻せません。'
                    : head.previous
                      ? 'ひとつ前の保存分も消えます。元には戻せません。'
                      : 'この操作は元に戻せません。',
                ),
                button(
                  '削除する',
                  () => {
                    // 終了を待たずに別枠の生成を始めると、削除後のタイトルから二つ目の旅が開けてしまう。
                    if (!confirm.isConnected) return
                    busy('保存枠 ' + n + ' を削除しています')
                    void store
                      .remove(head)
                      .then(again)
                      .catch((e) => problem(e))
                  },
                  'red',
                ),
              )
            },
            'minor',
          )
          const load = button('読み込む', () => void read(head))
          load.disabled = !!failure()
          entry.append(row(load, backup, erase))
          if (head.kept) {
            const back = button('灯のもとの記録に戻る', () => rekindle(head), 'minor')
            back.disabled = !!failure()
            entry.append(back)
          }
        }
      }
      d.append(entry)
    }
    if (!writable) d.append(element('p', '保存できないため、記録の書き出しのみ行えます。'))
    else if (saves.length + protectedSlots.size === 3 && saves.length)
      d.append(
        element('p', '取り込むには空き枠が必要です。枠を空ける前に「書き出す」で記録を残せます。'),
      )
    // 小さい画面で下の枠を書き出した後も、同じ位置に戻す。
    d.scrollTop = listPosition
  }
  const intro = element('div', '', 'intro')
  const name = element('h1', '弔いの灯')
  void wordmark().then((mark) => {
    name.ariaLabel = '弔いの灯'
    name.replaceChildren(mark)
  })
  const resume = button('続きから', () => void read(saves[0]!))
  resume.disabled = true
  const select = button('世界を選ぶ', worlds)
  select.disabled = true
  intro.append(
    name,
    resume,
    select,
    button('設定', () => options(again)),
  )
  menu.replaceChildren(intro)
  if (failure())
    intro.append(
      element('p', failure() + '記録の書き出しは可能です。'),
      button('描画を再試行', () => location.reload()),
    )
  void store
    .probe()
    .then(() => store.list(protectedSlots))
    .then((list) => {
      saves = list
      resume.disabled = !list.length || !!failure()
      select.disabled = false
      if (!list.length) select.classList.add('primary')
    })
    .catch((e) => {
      writable = false
      intro.append(element('p', String(e)), button('再試行', again))
      void store
        .readOnlyList(protectedSlots)
        .then((list) => {
          if (!list.length && !protectedSlots.size) return
          saves = list
          select.disabled = false
          intro.append(element('p', '「世界を選ぶ」から記録を書き出せます。'))
        })
        .catch(() => {
          /* 読込にも失敗したときは元のエラーと再試行を残す。 */
        })
    })
}

function busy(name: string) {
  menu.replaceChildren(element('h2', name, 'busy'))
}
