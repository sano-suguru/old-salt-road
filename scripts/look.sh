#!/bin/sh
set -eu
if [ "$#" = 0 ]; then
  echo "対象を指定してください。例　pnpm test:look bags.e2e.ts goods.gallery.ts" >&2
  exit 2
fi
exec playwright test -c playwright.look.config.ts "$@"
