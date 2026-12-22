#!/bin/sh
# Ubuntu の GitHub Actions。ブラウザの取得だけを時間で区切る。
# 1 回目に応答が途絶えたときだけ、同じ指定で一度だけやり直す。
set -eu
install_browser() {
  timeout --kill-after=10s 240s pnpm exec playwright install --with-deps "$@" chromium
}
if install_browser "$@"; then
  exit 0
else
  code=$?
fi
case "$code" in
  124|137)
    echo "Chromium の準備が中断されたため再試行します（終了値 $code）" >&2
    install_browser "$@"
    ;;
  *) exit "$code" ;;
esac
