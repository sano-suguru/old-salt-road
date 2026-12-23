import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { test as base, type Page } from '@playwright/test'

async function acquire(lock: string) {
  const worker = spawn('flock', [lock, 'sh', '-c', 'echo ready && cat >/dev/null'], {
    stdio: ['pipe', 'pipe', 'inherit'],
  })
  const done = once(worker, 'close')
  try {
    const ack = await Promise.race([once(worker.stdout, 'data'), done])
    if (String(ack[0]).trim() !== 'ready') throw Error('撮影の順番を取得できません')
  } catch (error) {
    worker.stdin.end()
    throw error
  }
  return async () => {
    worker.stdin.end()
    await done
  }
}

// ローカルの同時開発時だけ一件ずつ順番を取る。試験の制限時間とロック待ちを分ける。
// ワーカー終了でも標準入力が閉じるため、破棄された試験が次の試験を止めない。
export const test = base.extend<{ turn: () => Promise<void> }>({
  turn: [
    async ({ browserName }, use) => {
      const lock = process.env.OSR_TURNS
      if (!lock) {
        await use(() => Promise.resolve())
        return
      }
      const started = performance.now()
      let release = await acquire(lock)
      const begin = performance.now()
      let waiting = 0
      console.log(browserName + ' 撮影待ち ' + ((begin - started) / 1000).toFixed(2) + ' 秒')
      try {
        // 画面の時計を停止した長い試験だけ、途中で別の撮影に順番を渡せる。
        await use(async () => {
          const last = performance.now()
          await release()
          release = await acquire(lock)
          waiting += performance.now() - last
        })
        if (waiting) console.log('交替待ち ' + (waiting / 1000).toFixed(2) + ' 秒')
        console.log('撮影 ' + ((performance.now() - begin - waiting) / 1000).toFixed(2) + ' 秒')
      } finally {
        await release()
      }
    },
    { auto: true, timeout: 0 },
  ],
})

// 音の字幕は標準で出ない。字幕の文面を調べる試験だけ、開始前の設定で有効にする。
export async function withCaptions(page: Page) {
  await page.addInitScript(() => {
    const saved = localStorage.getItem('road-settings')
    localStorage.setItem(
      'road-settings',
      saved
        ? saved.replace('{', '{"captions":true,').replace(/,"captions":false/, '')
        : '{"captions":true}',
    )
  })
}

// 開始直後の支給と時刻ではなく、装備を整えた昼から操作を調べる試験で使う。
export async function seasoned(page: Page, hour = 14) {
  await page.evaluate(async (at) => {
    const { kit } = await import('../tests/journey.ts')
    const g = window.road
    g.time = at * 3600
    g.player.items = kit(g.player.job)
  }, hour)
}
// 戸が開き切るまで、画面の時計を一コマずつ進める。
export async function swing(page: Page) {
  // oxlint-disable-next-line no-await-in-loop
  for (let i = 0; i < 9; i++) await page.clock.fastForward(135)
}
// 家並みは生成で変わる。道順だけを地図から求め、移動は方向キーで行う。
// goal は物のIDか位置。戸は開けず、手の届く手前で止まる。
export async function walk(
  page: Page,
  goal: string | { x: number; y: number },
  { angle = 30, run = false, near = 0.3 } = {},
) {
  const held = new Set<string>()
  const hold = async (keys: string[]) => {
    const change = [...held].filter((k) => !keys.includes(k)).map((k) => page.keyboard.up(k))
    await Promise.all([
      ...change,
      ...keys.filter((k) => !held.has(k)).map((k) => page.keyboard.down(k)),
    ])
    held.clear()
    for (const k of keys) held.add(k)
  }
  for (let i = 0; i < 900; i++) {
    // oxlint-disable-next-line no-await-in-loop
    const keys = await page.evaluate(
      async ({ to, turned, close, shift }) => {
        const { beside, plan } = await import('../tests/stroll.ts')
        const { heading } = await import('../e2e/keys.ts')
        const g = window.road,
          p = g.player
        const end =
          typeof to === 'string'
            ? beside(
                g,
                g.props.find((q) => q.id === to)!,
                p,
              )
            : { ...p, ...to }
        if (Math.hypot(end.x - p.x, end.y - p.y) < close) return []
        const next = plan(g, p, end).find((q) => Math.hypot(q.x - p.x, q.y - p.y) > 0.2) ?? end
        const pressed = heading(g, p, next.x - p.x, next.y - p.y, turned)
        return shift ? [...pressed, 'Shift'] : pressed
      },
      { to: goal, turned: angle, close: near, shift: run },
    )
    // oxlint-disable-next-line no-await-in-loop
    await hold(keys)
    if (!keys.length) return
    // oxlint-disable-next-line no-await-in-loop
    await page.clock.fastForward(67)
  }
  const at = await page.evaluate(() => [window.road.player.x, window.road.player.y])
  throw Error('歩いて着けない ' + JSON.stringify(goal) + ' ' + at)
}
// 短押しの対象が、その物になる立ち位置。隣に落ち枝などがあっても選び間違えない。
export const front = (page: Page, id: string) =>
  page.evaluate(async (name) => {
    const { reach } = await import('../src/ui/interact.ts')
    const { stand } = await import('../tests/stroll.ts')
    const g = window.road
    const b = g.props.find((q) => q.id === name)!
    const probe = { ...g, player: { ...g.player } }
    const { x, y } = stand(g, b, 0.9, (p) => {
      Object.assign(probe.player, p)
      return reach(probe)[0] === b
    })
    return { x, y }
  }, id)
