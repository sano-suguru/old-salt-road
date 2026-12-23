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
