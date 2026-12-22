import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { test as base } from '@playwright/test'

// ローカルの同時開発時だけ一件ずつ順番を取る。試験の制限時間とロック待ちを分ける。
// ワーカー終了でも標準入力が閉じるため、破棄された試験が次の試験を止めない。
export const test = base.extend<{ turn: void }>({
  turn: [
    async ({ browserName }, use) => {
      const lock = process.env.OSR_TURNS
      if (!lock) {
        await use()
        return
      }
      const started = performance.now()
      const worker = spawn('flock', [lock, 'sh', '-c', 'echo ready && cat >/dev/null'], {
        stdio: ['pipe', 'pipe', 'inherit'],
      })
      const done = once(worker, 'close')
      try {
        const ack = await Promise.race([once(worker.stdout, 'data'), done])
        if (String(ack[0]).trim() !== 'ready') throw Error('撮影の順番を取得できません')
        const begin = performance.now()
        console.log(browserName + ' 撮影待ち ' + ((begin - started) / 1000).toFixed(2) + ' 秒')
        await use()
        console.log('撮影 ' + ((performance.now() - begin) / 1000).toFixed(2) + ' 秒')
      } finally {
        worker.stdin.end()
        await done
      }
    },
    { auto: true, timeout: 0 },
  ],
})
