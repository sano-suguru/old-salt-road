#!/bin/sh
# Ubuntu の GitHub Actions。ブラウザの取得だけを時間で区切る。
# 1 回目に応答が途絶えたときだけ、同じ指定で一度だけやり直す。
set -eu
hosted=false
if [ "${GITHUB_ACTIONS:-}" = true ] && [ "${RUNNER_ENVIRONMENT:-}" = github-hosted ] &&
   [ "${ImageOS:-}" = ubuntu24 ]; then
  hosted=true
fi
install_browser() {
  if [ "$hosted" = true ]; then
    if timeout --kill-after=10s 240s sh scripts/hosted.sh "$@"; then
      return 0
    else
      status=$?
    fi
    case "$status" in
      124|137) return "$status" ;;
    esac
    echo "既存の環境で準備できないため、依存パッケージを含めて導入します" >&2
    hosted=fallback
  fi
  timeout --kill-after=10s 240s pnpm exec playwright install --with-deps "$@" chromium || return $?
  if [ "$hosted" = fallback ]; then
    timeout --kill-after=10s 45s node scripts/font.ts
  fi
}
if install_browser "$@"; then
  exit 0
else
  code=$?
fi
case "$code" in
  124|137)
    echo "Chromium の準備が中断されたため再試行します（終了値 $code）" >&2
    # sudo を経た apt-get が親より長く生き、もう一度 apt-get を起動すると
    # dpkg のロックを奪い合う。処理の終了を待ち、応答がなければ中断を返す。
    # ロックファイルは正常時にも残る。終了済みのプロセスも待たない。
    timeout 90s sh -c '
      while ps -C apt-get,dpkg -o stat= | grep -Eq "^ *[^ Z]"; do
        sleep 1
      done
    ' || {
      echo "パッケージの導入が終わらないため、重ねて起動せず終了します" >&2
      exit "$code"
    }
    install_browser "$@"
    ;;
  *) exit "$code" ;;
esac
