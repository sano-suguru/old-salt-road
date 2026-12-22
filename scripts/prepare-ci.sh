#!/bin/sh
# Ubuntu の CI。通常の検査は Chromium の導入を待たずに始められる。
# どちらが先に失敗しても両方のログを残し、失敗を後続の成功で上書きしない。
set -eu
log="${RUNNER_TEMP:?}/playwright.log"
pnpm exec playwright install --with-deps chromium >"$log" 2>&1 &
browser=$!
result=0
pnpm check && pnpm build || result=$?
wait "$browser" || result=$?
echo "::group::Chromium の準備"
cat "$log"
echo "::endgroup::"
exit "$result"
