#!/bin/sh
# 同じホストで複数の作業ツリーから重い検査を走らせる場合に使う。
# ロックの待ち時間を試験本体の制限時間や計測結果に混ぜない。
set -eu
if [ "$#" -eq 0 ]; then
  echo "使い方　pnpm queue test:quick tests/ownership.test.ts" >&2
  exit 2
fi
common=$(git rev-parse --git-common-dir)
exec flock --verbose "$common/old-salt-road-qa.lock" pnpm "$@"
