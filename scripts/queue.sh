#!/bin/sh
# 同じホストで複数の作業ツリーから重い検査を走らせる場合に使う。
# ロックの待ち時間を試験本体の制限時間や計測結果に混ぜない。
set -eu
if [ "$#" -eq 0 ]; then
  echo "使い方　pnpm queue test:quick tests/ownership.test.ts" >&2
  exit 2
fi
common=$(git rev-parse --path-format=absolute --git-common-dir)
qa="$common/old-salt-road-qa.lock"
# 一つのコアで通し検査を進め、ほかの作業ツリーの撮影を待たせない。
cpu="$common/old-salt-road-cpu.lock"
if [ "$1" = --cpu ]; then
  shift
  # test:quick は単独ならワーカー2個。Vitest の --maxWorkers を重ねない。
  if [ "${1-}" = test:quick ]; then
    shift
    set -- test --no-isolate "$@"
  fi
  case "${1-}" in
    test) exec flock --verbose "$cpu" nice -n 10 pnpm "$@" --maxWorkers=1 ;;
    test:seeds) exec flock --verbose "$cpu" nice -n 10 pnpm "$@" ;;
    *) echo "CPU用は test、test:quick、test:seeds に対応" >&2; exit 2 ;;
  esac
fi
# 既に起動したサーバーとブラウザを保ち、試験ごとにロックを渡す。
if [ "$1" = --turns ]; then
  shift
  export OSR_TURNS="$qa"
  OSR_TURN_PORT=$(node -e 'const server=require("node:net").createServer();server.listen(0,"127.0.0.1",()=>{console.log(server.address().port);server.close()})')
  export OSR_TURN_PORT
  exec pnpm "$@"
fi
# 一括検査は両方を使う。片方だけを確保したまま待つと、
# 長い撮影中に空いたCPUで次の単体試験を始められない。
exec 8>"$cpu" 9>"$qa"
flock --verbose 9
if ! flock --nonblock 8; then
  flock --unlock 9
  flock --verbose 8
  # 入れ替えは一度だけ。撮影とCPUの検査が交互に続いても計測の順番を逃さない。
  flock --verbose 9
fi
pnpm "$@" 8>&- 9>&-
