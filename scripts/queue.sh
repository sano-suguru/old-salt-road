#!/bin/sh
# 同じホストで複数の作業ツリーから重い検査を走らせる場合に使う。
# ロックの待ち時間を試験本体の制限時間や計測結果に混ぜない。
set -eu
if [ "$#" -eq 0 ]; then
  echo "使い方　pnpm queue test:quick tests/ownership.test.ts" >&2
  exit 2
fi
common=$(git rev-parse --git-common-dir)
# 既に起動したサーバーとブラウザを保ち、試験ごとにロックを渡す。
if [ "$1" = --turns ]; then
  shift
  export OSR_TURNS="$(git rev-parse --path-format=absolute --git-common-dir)/old-salt-road-qa.lock"
  OSR_TURN_PORT=$(node -e 'const server=require("node:net").createServer();server.listen(0,"127.0.0.1",()=>{console.log(server.address().port);server.close()})')
  export OSR_TURN_PORT
  exec pnpm "$@"
fi
exec flock --verbose "$common/old-salt-road-qa.lock" pnpm "$@"
