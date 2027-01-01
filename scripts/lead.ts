import { execFileSync, spawnSync } from 'node:child_process'
import { parseArgs } from 'node:util'
import { usage } from '../tools/usage.ts'

const seconds = (s: string) => Date.parse(s) / 1000
function duration(n: number) {
  if (!(n >= 0)) throw Error('日時と順番を確認してください')
  return `${Math.floor(n / 60)}分${String(Math.floor(n % 60)).padStart(2, '0')}秒`
}

function api(path: string, query: string) {
  return execFileSync('gh', ['api', 'repos/{owner}/{repo}/' + path, '--jq', query], {
    encoding: 'utf8',
  }).trimEnd()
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

export function measure(id: string, start?: string, request = api, history = reflog) {
  if (!/^\d+$/.test(id)) throw Error('PR番号を指定してください')
  if (
    start !== undefined &&
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d)$/.test(start)
  )
    throw Error('着手日時には時差を含めてください')
  const [ref, head, commit, created, merged] = request(
    'pulls/' + id,
    'select(.base.ref == "main") | [.head.ref, .head.sha, .merge_commit_sha, .created_at, .merged_at] | @tsv',
  ).split('\t')
  if (!ref || !head || !commit || !created || !merged)
    throw Error(`#${id} はmainにマージされていません`)
  const branch = start === undefined ? branchStart(history(ref), head, commit) : undefined
  const born = branch !== undefined && branch <= seconds(created) ? branch : undefined
  const from = start !== undefined ? seconds(start) : (born ?? seconds(created))
  const label =
    start !== undefined ? '指定の着手時刻' : born !== undefined ? 'ブランチ作成' : 'PR作成'
  const before = duration(seconds(created) - from)

  const [run, result, begin, end, attempt] = request(
    'actions/workflows/ci.yml/runs?branch=main&event=push&head_sha=' + commit,
    '.workflow_runs[0] | [.id, .conclusion, .created_at, .updated_at, .run_attempt] | @tsv',
  ).split('\t')
  if (!run || result !== 'success' || !begin || !end)
    throw Error(`#${id} のmainのCIは ${result || '未完了'} です`)

  // 並列ジョブの合計と経過時間を分け、最後に終わったジョブの内訳を調べる。
  const jobs = request(
    `actions/runs/${run}/jobs?filter=all&per_page=100`,
    `select(.total_count == (.jobs | length)) | .jobs | sort_by(.completed_at)[] |
     [.name, .started_at, .completed_at, (.steps // [] | map(select(.started_at and .completed_at)) |
      max_by((.completed_at | fromdateiso8601) - (.started_at | fromdateiso8601)) |
      .name, .started_at, .completed_at)] | @tsv`,
  )
  if (!jobs) throw Error('全ジョブを取得できませんでした')
  let total = 0
  let last = ''
  const details = jobs.split('\n').map((line) => {
    const [name, a, b, step, c, d] = line.split('\t')
    if (!a || !b) throw Error('ジョブの時刻を取得できませんでした')
    const elapsed = seconds(b) - seconds(a)
    total += elapsed
    last =
      step && c && d
        ? `${name} で最長のステップは「${step}」${duration(seconds(d) - seconds(c))}`
        : ''
    return `${name} ${duration(elapsed)}`
  })

  return [
    `#${id}  ${label}からmainのCI成功まで ${duration(seconds(end) - from)}`,
    ...(start !== undefined || born !== undefined ? [`PR作成まで ${before}`] : []),
    `PR作成からマージまで ${duration(seconds(merged) - seconds(created))}`,
    `マージからCI成功まで ${duration(seconds(end) - seconds(merged))}`,
    `mainのCI ${duration(seconds(end) - seconds(begin))}（実行${attempt}回、ジョブ合計 ${duration(total)}）`,
    details.join('、'),
    last,
  ]
    .join('\n')
    .trimEnd()
}

if (import.meta.main) {
  usage(`node scripts/lead.ts PR番号… [--start=着手日時]
GitHub CLI で、mainにマージ済みのPRを調べます。
  node scripts/lead.ts 381 382
  node scripts/lead.ts 381 --start=2027-01-02T00:32:58+09:00
着手日時は1件を調べるときに時差を含めて指定できます。
省略すると手元のブランチ作成から、記録がなければPR作成から数えます。
ブランチを複数のPRで使う場合は、以前の作業が混ざらないように --start を指定します。
待ち時間は経過時間に含みます。ジョブ合計は並列実行や再実行も足した値です。`)
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { start: { type: 'string' } },
  })
  if (!positionals.length || (values.start !== undefined && positionals.length !== 1))
    throw Error('使い方は --help で確認してください')
  for (const id of positionals) console.log(measure(id, values.start))
}
