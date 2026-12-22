#!/bin/sh
set -eu
if [ "$#" = 0 ]; then
  echo "対象を指定してください。例　pnpm test:look bags.e2e.ts goods.gallery.ts" >&2
  exit 2
fi
# Playwright はファイル名も部分一致の正規表現として扱う。
# 先頭から並べた単独のファイル名だけを区切る。-g 以降の試験名や式はそのまま渡す。
files=yes
for arg do
  shift
  case "$arg" in
    -*) files=no ;;
    *[!a-zA-Z0-9_.-]*) ;;
    *.gallery.ts|*.e2e.ts)
      if [ "$files" = yes ]; then
        stem=${arg%%.*}
        case "$arg" in
          "$stem.gallery.ts") arg="[/]$stem[.]gallery[.]ts$" ;;
          "$stem.e2e.ts") arg="[/]$stem[.]e2e[.]ts$" ;;
        esac
      fi
      ;;
  esac
  set -- "$@" "$arg"
done
exec playwright test -c playwright.look.config.ts "$@"
