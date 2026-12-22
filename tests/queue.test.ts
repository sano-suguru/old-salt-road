import { expect, it } from 'vitest'
import { mkdtempSync, writeFileSync, rmSync, readFileSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'

const free = (file: string) => spawnSync('flock', ['-n', file, 'true']).status === 0

// 共有中の作業ツリーや実際の計測を待たせないよう、別のリポジトリで順番を試す。
it.skipIf(process.platform !== 'linux')(
  '撮影とCPUは別々に進み、一括検査中だけ両方を止める',
  async () => {
    const cwd = mkdtempSync(join(tmpdir(), 'osr-queue-'))
    const script = resolve('scripts/queue.sh')
    const env = { ...process.env, PATH: cwd + ':' + process.env.PATH }
    const cpu = join(cwd, '.git/old-salt-road-cpu.lock')
    const qa = join(cwd, '.git/old-salt-road-qa.lock')
    try {
      execFileSync('git', ['init', '-q'], { cwd })
      // 本番のロックと同じファイルに対して待つ。標準入力を閉じて一括検査を終了させる。
      writeFileSync(join(cwd, 'pnpm'), '#!/bin/sh\necho "$@"\ncat >/dev/null\n', { mode: 0o755 })
      const args = execFileSync('sh', [script, '--cpu', 'test:quick', 'tests/scene.test.ts'], {
        cwd,
        env,
        encoding: 'utf8',
      })
      expect(args.split('\n')).toContain('test --no-isolate tests/scene.test.ts --maxWorkers=1')
      // タイトルなどの操作試験と断面撮影で同じサーバーを一度だけ起動する。
      const look = resolve('scripts/look.sh')
      expect(spawnSync('sh', [look], { cwd, env }).status).toBe(2)
      writeFileSync(join(cwd, 'playwright'), '#!/bin/sh\nprintf "%s\\n" "$@"\n', { mode: 0o755 })
      const files = ['swatches.e2e.ts', 'sections.gallery.ts', '-g', '着水|23種類']
      expect(
        execFileSync('sh', [look, ...files], { cwd, env, encoding: 'utf8' })
          .trim()
          .split('\n'),
      ).toEqual(['test', '-c', 'playwright.look.config.ts', ...files])
      writeFileSync(
        join(cwd, 'pnpm'),
        '#!/bin/sh\necho "$OSR_TURNS"\necho "$OSR_TURN_PORT"\necho "$@"\ncat >/dev/null\n',
        { mode: 0o755 },
      )
      const turns = execFileSync('sh', [script, '--turns', 'test:e2e'], {
        cwd,
        env,
        encoding: 'utf8',
      })
        .trim()
        .split('\n')
      expect(turns).toEqual([qa, expect.stringMatching(/^[1-9]\d+$/), 'test:e2e'])
      expect(Number(turns[1])).toBeLessThan(65536)
      async function check(busy: string, unused: string) {
        const occupied = spawn('flock', [busy, 'sh', '-c', 'echo ready && cat >/dev/null'])
        const released = once(occupied, 'close')
        await once(occupied.stdout, 'data')
        const full = spawn('sh', [script, 'check'], { cwd, env })
        const finished = once(full, 'close')
        let log = ''
        full.stdout.on('data', (text) => {
          log += text
        })
        try {
          const inode = statSync(busy, { bigint: true }).ino
          // ロックを待ち始めた後に調べる。起動に要する時間は仮定しない。
          await expect
            .poll(
              () =>
                readFileSync('/proc/locks', 'utf8')
                  .split('\n')
                  .some((row) => row.includes('-> FLOCK') && row.includes(':' + inode + ' ')),
              { timeout: 5000 },
            )
            .toBe(true)
          expect(free(unused)).toBe(true)
          occupied.stdin.end()
          await expect.poll(() => log, { timeout: 5000 }).toContain('check')
          expect(free(qa)).toBe(false)
          expect(free(cpu)).toBe(false)
        } finally {
          occupied.stdin.end()
          full.stdin.end()
          await released
          await finished
        }
        expect(full.exitCode).toBe(0)
        expect(free(cpu)).toBe(true)
        expect(free(qa)).toBe(true)
      }
      await check(qa, cpu)
      await check(cpu, qa)
    } finally {
      rmSync(cwd, { recursive: true, force: true })
    }
  },
)
