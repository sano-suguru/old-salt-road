import { type Game, type Job, type Land } from '../game/model'
import { kit, capacity, slots, mass, label } from '../game/items'
import { start } from '../game/simulation'
import * as store from '../save/store'
import { button, element, kg, panel, row, menu, clock } from './dom'
import { options } from './settings'
const jobs: Record<Job, string> = {
  従士: '木盾で正面の一撃を軽く受ける',
  弓兵: '揺れを早く鎮め、先頭を射抜く',
  工兵: '手斧で戸や木壁を素早く破る',
  修道騎士: '鉄槌で死者の振りかぶりを止める',
}
type Launch = (g: Game, slot: number) => void
function make(seed: number) {
  return new Promise<Land>((resolve, reject) => {
    const worker = new Worker(new URL('../world/worker.ts', import.meta.url), { type: 'module' })
    worker.addEventListener('message', (e: MessageEvent<Land>) => {
      worker.terminate()
      resolve(e.data)
    })
    worker.addEventListener('error', () => {
      worker.terminate()
      reject(new Error('地形の検査に失敗しました。別の種でお試しください。'))
    })
    // DedicatedWorker では送信元の指定は不要。
    // oxlint-disable-next-line unicorn/require-post-message-target-origin
    worker.postMessage(seed)
  })
}
export function download(g: Game) {
  const link = element('a')
  link.href = URL.createObjectURL(new Blob([JSON.stringify(g)], { type: 'application/json' }))
  link.download = '旧塩街道-' + g.seed + '-' + g.tick + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10000)
}
export function chooseJob(d: HTMLElement, again: boolean) {
  let job: Job = '従士'
  const buttons = element('div', '', 'jobs'),
    info = element('div', '', 'kit')
  function select(j: Job) {
    job = j
    const gear = kit(j, again)
    for (const el of buttons.children) el.classList.toggle('chosen', el.textContent === job)
    info.replaceChildren(
      element('h3', jobs[j]),
      element('p', gear.map((s) => label(s.item) + (s.count > 1 ? '×' + s.count : '')).join('、')),
      element(
        'p',
        '総重量 ' + kg(mass(gear)) + '　／　空き ' + (capacity(gear) - slots(gear)) + ' 枠',
      ),
    )
  }
  for (const j of ['従士', '弓兵', '工兵', '修道騎士'] as const)
    buttons.append(button(j, () => select(j)))
  d.append(buttons, info)
  select(job)
  return () => job
}
export function title(play: Launch, available: () => boolean) {
  const screen = document.querySelector<HTMLElement>('#cover')!
  screen.hidden = false
  menu.className = 'title'
  const again = () => title(play, available)
  let writable = true
  let saves: Awaited<ReturnType<typeof store.list>> = []
  function problem(e: unknown, back = again) {
    const d = panel('お知らせ', back)
    d.append(element('p', e instanceof Error ? e.message : String(e)))
    return d
  }

  async function read(n: number, prior = false, exporting = false) {
    try {
      const saved = await store.load(n, prior)
      if (exporting) download(saved)
      else if (available()) play(saved, n)
      else problem('WebGL 2 が必要です。ブラウザの描画設定を確かめてください。')
    } catch (e) {
      const d = problem(e, worlds)
      if (!prior && saves.find((s) => s.slot === n)?.previous)
        d.append(button('前の世代を開く', () => void read(n, true, exporting)))
    }
  }
  function create(n: number) {
    const d = panel('旅支度　／　' + n, worlds)
    const job = chooseJob(d, false)
    const seed = element('input')
    seed.placeholder = '空欄で自動生成'
    seed.inputMode = 'numeric'
    seed.ariaLabel = 'シード'
    const error = element('p', '', 'red')
    async function embark() {
      const raw = seed.value.trim()
      if (raw && (!/^\d+$/.test(raw) || Number(raw) > 4294967295)) {
        error.textContent = '0〜4294967295の整数を指定してください'
        return
      }
      const id = raw ? Number(raw) : crypto.getRandomValues(new Uint32Array(1))[0]!
      busy('谷に道を通しています')
      try {
        const land = await make(id).catch(() => make(id))
        const g = start(land, id, job())
        await store.save(n, g, true)
        play(g, n)
      } catch (e) {
        problem(e, again)
      }
    }
    d.append(
      row(element('label', 'シード'), seed),
      error,
      button('石橋村へ', () => void embark(), 'gold'),
    )
  }
  function worlds() {
    const d = panel('世界を選ぶ', again, 'worlds')
    for (let n = 1; n <= 3; n++) {
      const head = saves.find((s) => s.slot === n)
      const entry = element('article')
      if (!writable) {
        if (head)
          entry.append(
            element('h3', n + '　' + head.region + '　' + clock(head.time) + '　' + head.job),
            button('書き出す', () => void read(n, false, true)),
          )
      } else if (!head) {
        const add = button('新しい世界を作る', () => create(n))
        add.disabled = !available()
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
          row(
            element('h3', '空き枠　' + n),
            add,
            button('取り込む', () => file.click(), 'minor'),
          ),
        )
      } else {
        const name = n + '　' + head.region + '　' + clock(head.time) + '　' + head.job
        entry.append(
          element('h3', name),
          element('p', new Date(head.saved).toLocaleString('ja-JP') + '　種 ' + head.seed),
          row(
            button('読み込む', () => void read(n)),
            button('書き出す', () => void read(n, false, true)),
            button(
              '削除',
              () => {
                const confirm = panel('この世界を削除しますか', worlds)
                confirm.append(
                  element('p', name),
                  button(
                    '両世代を削除する',
                    () =>
                      void store
                        .remove(n)
                        .then(again)
                        .catch((e) => problem(e)),
                    'red',
                  ),
                )
              },
              'minor',
            ),
          ),
        )
      }
      d.append(entry)
    }
    if (writable && saves.length === 3)
      d.append(element('p', '取込には空き枠が必要です。先に記録を書き出してください。'))
  }
  const intro = element('div', '', 'intro')
  const resume = button('続きから', () => void read(saves[0]!.slot))
  resume.disabled = true
  const select = button('世界を選ぶ', worlds)
  select.disabled = true
  intro.append(
    element('div', '◆', 'crest'),
    element('h1', '旧塩街道'),
    element('div', '', 'rule'),
    resume,
    select,
    button('設定', () => options(again)),
  )
  menu.replaceChildren(intro)
  if (!available())
    intro.append(
      element('p', 'WebGL 2 が使えません。記録の書き出しは可能です。'),
      button('描画を再試行', () => location.reload()),
    )
  void store
    .probe()
    .then(store.list)
    .then((list) => {
      saves = list
      resume.disabled = !list.length || !available()
      select.disabled = false
      if (!list.length) select.classList.add('primary')
    })
    .catch((e) => {
      writable = false
      intro.append(element('p', String(e)), button('再試行', again))
      void store
        .readOnlyList()
        .then((list) => {
          if (!list.length) return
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
