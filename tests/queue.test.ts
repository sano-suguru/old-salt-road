import { expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, writeFileSync, rmSync, readFileSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'

const free = (file: string) => spawnSync('flock', ['-n', file, 'true']).status === 0

// 共有中の作業ツリーや実際の計測を待たせないよう、別のリポジトリで順番を試す。
it.skipIf(process.platform !== 'linux')(
  '撮影、長い遠征、ファイル指定の反復は別々に進み、一括検査中は全て止める',
  async () => {
    const cwd = mkdtempSync(join(tmpdir(), 'osr-queue-'))
    const script = resolve('scripts/queue.sh')
    const env = { ...process.env, PATH: cwd + ':' + process.env.PATH }
    const cpu = join(cwd, '.git/old-salt-road-cpu.lock')
    const quick = join(cwd, '.git/old-salt-road-quick.lock')
    const draft = join(cwd, '.git/old-salt-road-draft.lock')
    const qa = join(cwd, '.git/old-salt-road-qa.lock')
    const scan = join(cwd, '.git/old-salt-road-scan.lock')
    const compiler = join(cwd, '.git/old-salt-road-compiler.lock')
    try {
      execFileSync('git', ['init', '-q'], { cwd })
      // 本番のロックと同じファイルに対して待つ。標準入力を閉じて一括検査を終了させる。
      writeFileSync(join(cwd, 'pnpm'), '#!/bin/sh\necho "$@"\ncat >/dev/null\n', { mode: 0o755 })
      const invocation = execFileSync(
        'sh',
        [script, '--cpu', 'test:quick', 'tests/scene.test.ts'],
        {
          cwd,
          env,
          encoding: 'utf8',
        },
      )
      expect(invocation.split('\n')).toContain(
        'test --no-isolate tests/scene.test.ts --maxWorkers=1',
      )
      async function single(
        args: string[],
        channel: string,
        other: string,
        expected = '--maxWorkers=1',
        options: Record<string, string> = {},
      ) {
        const task = spawn('sh', [script, '--cpu', ...args], { cwd, env: { ...env, ...options } })
        const finished = once(task, 'close')
        let log = ''
        task.stdout.on('data', (out) => {
          log += out
        })
        try {
          await expect.poll(() => log, { timeout: 5000 }).toContain(expected)
          if (channel === scan) {
            expect(free(compiler)).toBe(args[0] === 'format:check')
            expect(free(cpu)).toBe(true)
            expect(spawnSync('flock', ['-s', '-n', scan, 'true']).status).toBe(0)
          } else expect(free(scan)).toBe(true)
          expect(free(channel)).toBe(false)
          expect(free(other)).toBe(true)
          expect(free(qa)).toBe(true)
        } finally {
          task.stdin.end()
          await finished
        }
        expect(task.exitCode).toBe(0)
        expect(free(channel)).toBe(true)
      }
      await single(['test:quick', 'tests/items.test.ts'], quick, cpu)
      await single(['test:quick', 'tests/land.test.ts'], quick, cpu, undefined, { OSR_SEEDS: '1' })
      await single(['test:quick', 'tests/land.test.ts'], cpu, quick, undefined, {
        OSR_SEEDS: '1000',
      })
      await single(
        ['test:quick', 'tests/items.test.ts', 'tests/expedition.test.ts'],
        cpu,
        quick,
        'test --no-isolate tests/items.test.ts tests/expedition.test.ts --maxWorkers=1',
        { OSR_EXPEDITION: '1' },
      )
      await single(['test:quick', 'tests/camp.test.ts'], cpu, quick, undefined, { OSR_CAMP: '30' })
      await single(['test:quick', 'tests/homelife.test.ts'], cpu, quick, undefined, {
        OSR_HOME: '30',
      })
      await single(['build'], quick, cpu, 'build')
      await single(
        ['typecheck'],
        scan,
        quick,
        'typecheck --incremental --tsBuildInfoFile coverage/queue/types.tsbuildinfo',
      )
      await single(['typecheck', '--project', 'src'], scan, quick, 'typecheck --project src\n')
      await single(['lint', 'src'], scan, quick, 'lint src')
      await single(['format:check', 'src'], scan, quick, 'format:check src')
      await single(['test:quick'], cpu, quick)
      await single(['test:compose'], cpu, quick, 'test:compose')
      await single(['test', 'tests/expedition.test.ts'], cpu, quick)
      // 一括検査はscanの共有が終わるまで待つ。試し撮り同士は別の作業ツリーでも重ねない。
      const shot = join(cwd, 'scripts')
      mkdirSync(shot)
      writeFileSync(
        join(shot, 'sketch.ts'),
        "console.log(process.env.OSR_DRAFT,process.argv.slice(2).join(' ')); process.stdin.resume()",
      )
      const job = spawn('sh', [script, '--draft', 'start', '--angle=120'], { cwd, env })
      const done = once(job, 'close')
      let output = ''
      job.stdout.on('data', (chunk) => {
        output += chunk
      })
      try {
        await expect.poll(() => output, { timeout: 5000 }).toContain('1 start --angle=120')
        expect(free(draft)).toBe(false)
        expect(free(scan)).toBe(false)
        expect(spawnSync('flock', ['-s', '-n', scan, 'true']).status).toBe(0)
        expect(free(quick)).toBe(true)
        expect(free(cpu)).toBe(true)
        expect(free(qa)).toBe(true)
      } finally {
        job.stdin.end()
        await done
      }
      expect(job.exitCode).toBe(0)
      expect(free(draft)).toBe(true)
      expect(free(scan)).toBe(true)
      // タイトルなどの操作試験と断面撮影で同じサーバーを一度だけ起動する。
      const look = resolve('scripts/look.sh')
      expect(spawnSync('sh', [look], { cwd, env }).status).toBe(2)
      writeFileSync(join(cwd, 'playwright'), '#!/bin/sh\nprintf "%s\\n" "$@"\n', { mode: 0o755 })
      const files = [
        'swatches.e2e.ts',
        'torch.gallery.ts',
        'elm.gallery.ts',
        'elm|helm',
        '-g',
        '着水|23種類',
        '--grep-invert',
        'torch.gallery.ts',
      ]
      expect(
        execFileSync('sh', [look, ...files], { cwd, env, encoding: 'utf8' })
          .trim()
          .split('\n'),
      ).toEqual([
        'test',
        '-c',
        'playwright.look.config.ts',
        '[/]swatches[.]e2e[.]ts$',
        '[/]torch[.]gallery[.]ts$',
        '[/]elm[.]gallery[.]ts$',
        ...files.slice(3),
      ])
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
      async function check(busy: string) {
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
          for (const remaining of [qa, cpu, quick, scan])
            if (remaining !== busy) expect(free(remaining)).toBe(true)
          occupied.stdin.end()
          await expect.poll(() => log, { timeout: 5000 }).toContain('check')
          expect(free(qa)).toBe(false)
          expect(free(cpu)).toBe(false)
          expect(free(quick)).toBe(false)
          expect(spawnSync('flock', ['-s', '-n', scan, 'true']).status).toBe(1)
        } finally {
          occupied.stdin.end()
          full.stdin.end()
          await released
          await finished
        }
        expect(full.exitCode).toBe(0)
        expect(free(scan)).toBe(true)
        expect(free(cpu)).toBe(true)
        expect(free(quick)).toBe(true)
        expect(free(qa)).toBe(true)
      }
      await check(qa)
      await check(cpu)
      await check(quick)
      await check(scan)
    } finally {
      rmSync(cwd, { recursive: true, force: true })
    }
  },
)
