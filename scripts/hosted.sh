#!/bin/sh
# ubuntu-24.04 の使い捨てランナーには既に Chromium 用の共有ライブラリがある。
# 日本語書体のない場合に限り、これまで Playwright が入れていた IPA ゴシックを取得。
set -eu
if ! fc-list :lang=ja family | grep -q .; then
  package() {
    sudo -n apt-get -o Acquire::Retries=1 -o Acquire::http::Timeout=18 \
      -o Acquire::https::Timeout=18 -o DPkg::Lock::Timeout=20 "$@"
  }
  if ! apt-cache show fonts-ipafont-gothic >/dev/null 2>&1; then
    package update
  fi
  package install -y --no-install-recommends --no-upgrade fonts-ipafont-gothic
fi
fc-list :lang=ja family | grep .
pnpm exec playwright install "$@" chromium
node scripts/font.ts
