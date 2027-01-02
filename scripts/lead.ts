import { execFile, spawnSync } from 'node:child_process'
import { parseArgs, promisify } from 'node:util'
import { usage } from '../tools/usage.ts'

const seconds = (s: string) => Date.parse(s) / 1000
function duration(n: number) {
  if (!(n >= 0)) throw Error('日時と順番を確認してください')
  return `${Math.floor(n / 60)}分${String(Math.floor(n % 60)).padStart(2, '0')}秒`
}

const exec = promisify(execFile)
type Query = (path: string, query: string) => Promise<string> | string
async function api(path: string, query: string) {
  const { stdout } = await exec('gh', ['api', 'repos/{owner}/{repo}/' + path, '--jq', query], {
    timeout: 8000,
  })
  return stdout.trimEnd()
}

// 本文から取り出すのは、この作業の開始を記録したUTCの時刻だけ。
const stamp = `((.body // "") | [match("<!-- herzgrab-start=([0-9T:.Z-]+) -->").captures[0].string][0])`

function recorded(value: string | undefined, created: string) {
  if (!value || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/.test(value)) return undefined
  return seconds(value) <= seconds(created) ? value : undefined
}

async function jobsFor(run: string, request: Query) {
  const jobs = await request(
    `actions/runs/${run}/jobs?filter=all&per_page=100`,
    `select(.total_count == (.jobs | length)) | .jobs[] | select(.conclusion != "skipped") |
     [.name, .started_at, .completed_at, (.steps // [] | map(select(.started_at and .completed_at)) |
      max_by((.completed_at | fromdateiso8601) - (.started_at | fromdateiso8601)) |
      .name, .started_at, .completed_at)] | @tsv`,
  )
  if (!jobs) throw Error('全ジョブを取得できませんでした')
  return jobs
    .split('\n')
    .map((line) => {
      const [name, a, b, step, c, d] = line.split('\t')
      if (!name || !a || !b) throw Error('ジョブの時刻を取得できませんでした')
      const end = seconds(b)
      return {
        name,
        start: seconds(a),
        end,
        time: end - seconds(a),
        step,
        longest: c && d ? seconds(d) - seconds(c) : 0,
      }
    })
    .toSorted((a, b) => a.end - b.end)
}

function reflog(ref: string) {
  return (
    spawnSync(
      'git',
      ['reflog', 'show', '--date=unix', '--format=%H %gD %gs', 'refs/heads/' + ref],
      { encoding: 'utf8' },
    ).stdout ?? ''
  )
}

// PRの先端か、マージ直後にそのコミットまで進めたブランチだけを使う。
function branchStart(log: string, head: string, commit: string) {
  const lines = log.trimEnd().split('\n')
  const [first, previous] = lines
  const merged = first?.startsWith(commit + ' ') && previous?.startsWith(head + ' ')
  if (!merged && !first?.startsWith(head + ' ')) return undefined
  const birth = /@\{(\d+)\} branch: Created from .+$/.exec(lines.at(-1) ?? '')
  return birth ? Number(birth[1]) : undefined
}

export async function measure(id: string, start?: string, request: Query = api, history = reflog) {
  if (!/^\d+$/.test(id)) throw Error('PR番号を指定してください')
  if (
    start !== undefined &&
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d)$/.test(start)
  )
    throw Error('着手日時には時差を含めてください')
  const [ref, head, commit, created, merged, saved] = (
    await request(
      'pulls/' + id,
      `select(.base.ref == "main") | [.head.ref, .head.sha, .merge_commit_sha, .created_at, .merged_at, ${stamp}] | @tsv`,
    )
  ).split('\t')
  if (!ref || !head || !commit || !created || !merged)
    throw Error(`#${id} はmainにマージされていません`)
  const fromPR = recorded(saved, created)
  const branch = start || fromPR ? undefined : branchStart(history(ref), head, commit)
  const born = branch !== undefined && branch <= seconds(created) ? branch : undefined
  const entered = start ?? fromPR
  const from = entered ? seconds(entered) : (born ?? seconds(created))
  const label = start
    ? '指定の着手時刻'
    : fromPR
      ? '記録した着手時刻'
      : born !== undefined
        ? 'ブランチ作成'
        : 'PR作成'
  const before = duration(seconds(created) - from)

  const [run, result, begin, end, attempt] = (
    await request(
      'actions/workflows/ci.yml/runs?branch=main&event=push&head_sha=' + commit,
      '.workflow_runs[0] | [.id, .conclusion, .created_at, .updated_at, .run_attempt] | @tsv',
    )
  ).split('\t')
  if (!run || result !== 'success' || !begin || !end)
    throw Error(`#${id} のmainのCIは ${result || '未完了'} です`)

  const jobs = await jobsFor(run, request)
  const total = jobs.reduce((sum, j) => sum + j.time, 0)
  const last = jobs.at(-1)!
  return [
    `#${id}  ${label}からmainのCI成功まで ${duration(seconds(end) - from)}`,
    ...(entered || born !== undefined ? [`PR作成まで ${before}`] : []),
    `PR作成からマージまで ${duration(seconds(merged) - seconds(created))}`,
    `マージからCI成功まで ${duration(seconds(end) - seconds(merged))}`,
    `mainのCI ${duration(seconds(end) - seconds(begin))}（実行${attempt}回、ジョブ合計 ${duration(total)}）`,
    jobs.map((j) => `${j.name} ${duration(j.time)}`).join('、'),
    last.step ? `${last.name} で最長のステップは「${last.step}」${duration(last.longest)}` : '',
  ]
    .join('\n')
    .trimEnd()
}

type Jobs = Awaited<ReturnType<typeof jobsFor>>

// 全組が待つビルドを短縮しても、並行する check が終わるまではCIが終わらない。
function delays(all: Jobs) {
  const jobs = all.filter((j) => j.name !== 'tested')
  const last = jobs.at(-1)
  const checks = jobs.filter((j) => /^check\b/.test(j.name))
  const build = jobs.find((j) => j.name === 'build')
  const tests = jobs.filter((j) => /^e2e \(\d+\)$/.test(j.name))
  if (
    !last ||
    !checks.length ||
    !build ||
    jobs.length !== tests.length + checks.length + 1 ||
    !tests.length ||
    tests.some((j) => j.start < build.end)
  )
    return []
  const gap = last.end - jobs.at(-2)!.end
  const candidates = []
  if (
    tests.includes(last) &&
    Math.min(build.longest, last.end - Math.max(...checks.map((j) => j.end))) >= 60
  )
    candidates.push(`ブラウザテスト開始前の ${build.step}`)
  if (gap >= 60 && last.longest >= 60) candidates.push(`${last.name} の ${last.step}`)
  return candidates
}

function median(values: number[]) {
  const sorted = values.toSorted((a, b) => a - b)
  const i = Math.floor(sorted.length / 2)
  return Math.round((sorted[i]! + sorted[sorted.length - 1 - i]!) / 2)
}

export async function recent(run?: string, request: Query = api) {
  const [pulls, runs] = await Promise.all([
    request(
      'pulls?state=closed&base=main&sort=updated&direction=desc&per_page=20',
      `.[] | select(.merged_at) | [.merge_commit_sha,.number,.created_at,.merged_at,.head.sha,${stamp}] | @tsv`,
    ),
    request(
      'actions/workflows/ci.yml/runs?per_page=40',
      '.workflow_runs[] | select(.event=="pull_request" or (.event=="push" and .head_branch=="main")) | [.id,.head_sha,.conclusion,.created_at,.updated_at,.run_attempt,.event] | @tsv',
    ),
  ])
  const prs = pulls.split('\n').map((line) => line.split('\t'))
  const events = runs.split('\n').map((line) => line.split('\t'))
  const history = events.filter((row) => row[6] === 'push')
  const first = run ? history.findIndex(([id]) => id === run) : 0
  if (first < 0) throw Error('対象のCIが直近の履歴にありません')
  const rows = await Promise.all(
    history.slice(first, first + 5).map(async ([id, sha, result, begin, end, attempt]) => {
      const [, pr, created, merged, head, stampValue] = prs.find(([commit]) => commit === sha) ?? []
      if (!id || !pr || !created || !merged || !begin || !end || result !== 'success')
        return undefined
      const jobs = await jobsFor(id, request)
      const start = recorded(stampValue, created)
      const total = start ? seconds(end) - seconds(start) : undefined
      const elapsed = seconds(end) - seconds(created)
      const ci = seconds(end) - seconds(begin)
      const cost = jobs.reduce((n, j) => n + j.time, 0)
      const reused = !jobs.some((j) => /^(check|e2e)\b/.test(j.name))
      const hints = attempt === '1' ? delays(jobs) : []
      const review = seconds(merged) - seconds(created)
      // ブランチを使い回すため、最終コミットとPRの期間がともに一致したCIだけを引く。
      const final = events.find(
        ([, revision, state, a, b, , event]) =>
          event === 'pull_request' &&
          revision === head &&
          state === 'success' &&
          a &&
          b &&
          seconds(a) >= seconds(created) &&
          seconds(b) <= seconds(merged),
      )
      const prCI = final ? seconds(final[4]!) - seconds(final[3]!) : undefined
      if (prCI !== undefined && final?.[5] === '1' && review - prCI >= Math.max(120, prCI))
        hints.push('PR作成からマージまでの最終CI以外の時間')
      return { pr, start, total, elapsed, ci, cost, reused, hints, attempt, review, prCI }
    }),
  )
  const valid = rows.filter((row) => row !== undefined)
  const lines = valid.map(
    (r) =>
      `#${r.pr}　着手から ${r.total === undefined ? '不明' : duration(r.total)}　PR作成から ${duration(r.elapsed)}（マージまで ${duration(r.review)}、最終CI ${r.prCI === undefined ? '不明' : duration(r.prCI)}）\n      mainのCI ${duration(r.ci)}（${r.reused ? 'テストはPRで確認済み、' : ''}${r.attempt}回、ジョブ合計 ${duration(r.cost)}）`,
  )
  if (valid.length < rows.length)
    lines.push(`CI未成功またはPR不明の${rows.length - valid.length}件は集計から除きました。`)
  const [current, ...previous] = valid
  if (!current || (run && !rows[0]) || previous.length < 2)
    return [...lines, '比較できる記録が足りません。'].join('\n')
  // 同じ作業を複数のPRに分けたときは、同じ着手時刻から最後の完了までを1件と数える。
  const tasks = new Map(valid.toReversed().map((r) => [r.start, r.total]))
  tasks.delete(current.start)
  const totals = [...tasks.values()].filter((t) => t !== undefined)
  const elapsed = median(previous.map((r) => r.elapsed))
  const ci = median(previous.map((r) => r.ci))
  const cost = median(previous.map((r) => r.cost))
  lines.push(
    `過去${previous.length}件の中央値　PR作成から ${duration(elapsed)}　mainのCI ${duration(ci)}　ジョブ合計 ${duration(cost)}`,
  )
  const full = current.total !== undefined && totals.length >= 2 ? median(totals) : undefined
  if (full !== undefined)
    lines.push(`着手時刻がある過去${totals.length}件の中央値は${duration(full)}です。`)
  if (
    !current.reused &&
    current.ci < ci &&
    (current.elapsed >= elapsed ||
      current.cost > cost ||
      (full !== undefined && current.total !== undefined && current.total >= full))
  )
    lines.push(
      'mainのCIは短縮しましたが、経過時間かジョブ合計は改善していません。変更の規模や手戻りも確認してください。',
    )
  const repeat = current.hints.filter(
    (h) => previous.filter((r) => r.hints.includes(h)).length >= 2,
  )
  lines.push(
    repeat.length
      ? `今回を含む3件以上で時間がかかった調査候補　${repeat.join('、')}`
      : '繰り返す待ち時間の候補はありません。',
  )
  return lines.join('\n')
}

if (import.meta.main) {
  usage(`node scripts/lead.ts [--begin | --run=CI実行番号 | PR番号… [--start=着手日時]]
GitHub CLI で直近5回のmainのCIを調べます。作業開始時に --begin を付け、先頭のコメントをPR本文に残すと、着手からの時間も比較できます。
  node scripts/lead.ts --begin
  node scripts/lead.ts 381 382
  node scripts/lead.ts 381 --start=2027-01-02T00:32:58+09:00
PRを1件調べるときは着手日時を時差付きで指定できます。省略するとPRの記録、手元のブランチ作成、PR作成の順に使います。
ブランチを再利用した場合は以前の作業が混ざらないように着手日時を指定します。
経過時間は待ち時間を含み、ジョブ合計は並列実行や再実行も足します。
直近5回のうち今回を含む3回以上で、CI全体を1分以上延ばし得る同じ処理や、PRの最終CI以外にそのCI以上かつ2分以上かかる場合を調べます。
再実行したCIの遅れは候補から除きます。作業規模や検証範囲を確認してから判断します。`)
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { start: { type: 'string' }, begin: { type: 'boolean' }, run: { type: 'string' } },
  })
  if (
    (values.start !== undefined && positionals.length !== 1) ||
    (values.run !== undefined && (values.begin || !/^\d+$/.test(values.run))) ||
    (positionals.length && (values.run || values.begin))
  )
    throw Error('使い方は --help で確認してください')
  if (values.begin) console.log(`<!-- herzgrab-start=${new Date().toISOString().slice(0, 19)}Z -->`)
  if (!positionals.length) {
    try {
      console.log(await recent(values.run))
    } catch (error) {
      if (!values.begin) throw error
      console.warn('履歴を取得できません。着手時刻だけ記録して作業を続けてください。')
    }
  }
  for (const id of positionals) {
    // oxlint-disable-next-line no-await-in-loop -- 多数のPRを指定しても一斉に問い合わせない。
    console.log(await measure(id, values.start))
  }
}
