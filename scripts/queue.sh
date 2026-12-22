#!/bin/sh
# 同じホストで複数の作業ツリーから重い検査を走らせる場合に使う。
# ロックの待ち時間を試験本体の制限時間や計測結果に混ぜない。
set -eu
if [ "$#" -eq 0 ]; then
  echo "使い方　pnpm queue test:quick tests/ownership.test.ts" >&2
  exit 2
fi
common=$(git rev-parse --git-common-dir)
# 一つのコアで通し検査を進め、ほかの作業ツリーの撮影を待たせない。
cpu="$common/old-salt-road-cpu.lock"
if [ "$1" = --cpu ]; then
  shift
  case "${1-}" in
    test|test:quick) exec flock --verbose "$cpu" nice -n 10 pnpm "$@" --maxWorkers=1 ;;
    test:seeds) exec flock --verbose "$cpu" nice -n 10 pnpm "$@" ;;
    *) echo "CPU用は test、test:quick、test:seeds に対応" >&2; exit 2 ;;
  esac
fi
# 既に起動したサーバーとブラウザを保ち、試験ごとにロックを渡す。
if [ "$1" = --turns ]; then
  shift
  export OSR_TURNS="$(git rev-parse --path-format=absolute --git-common-dir)/old-salt-road-qa.lock"
  OSR_TURN_PORT=$(node -e 'const server=require("node:net").createServer();server.listen(0,"127.0.0.1",()=>{console.log(server.address().port);server.close()})')
  export OSR_TURN_PORT
  exec pnpm "$@"
fi
# 一括検査や本計測は両方の順番を取る。
exec flock --verbose "$cpu" flock --verbose "$common/old-salt-road-qa.lock" pnpm "$@"
