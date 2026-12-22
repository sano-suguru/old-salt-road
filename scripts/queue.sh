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
quick="$common/old-salt-road-quick.lock"
# 型とlintは一つずつ。読み取りだけの整形検査はその間も許し、一括検査の間は両方を止める。
scan="$common/old-salt-road-scan.lock"
compiler="$common/old-salt-road-compiler.lock"
draft="$common/old-salt-road-draft.lock"
# 画面を直しながら四枚までを取り直す。全量や性能測定とは重ねない。
if [ "$1" = --draft ]; then
  shift
  export OSR_DRAFT=1
  exec flock --verbose "$draft" flock --verbose --shared "$scan" nice -n 10 node scripts/sketch.ts "$@"
fi
if [ "$1" = --cpu ]; then
  shift
  # test:quick は単独ならワーカー2個。Vitest の --maxWorkers を重ねない。
  if [ "${1-}" = test:quick ]; then
    shift
    # ファイル指定の反復だけ通し試験から分ける。全件を走らせる場合は従来の順番。
    # 長期滞在や遠征は単独ファイルでも数分かかる。ファイルが後ろでも同じ判定にする。
    short=yes
    for file in "$@"; do
      case "/$file" in
        */expedition.test.ts) [ "${OSR_EXPEDITION-}" != 1 ] || short=no ;;
        */camp.test.ts) [ -z "${OSR_CAMP-}${OSR_REVISIT-}" ] || short=no ;;
        */homelife.test.ts) [ -z "${OSR_HOME-}${OSR_REVISIT-}" ] || short=no ;;
        */land.test.ts) [ "${OSR_SEEDS:-1}" = 1 ] || short=no ;;
      esac
    done
    case "${1-}" in *.test.ts) if [ "$short" = yes ]; then cpu=$quick; fi ;; esac
    set -- test --no-isolate "$@"
  fi
  case "${1-}" in
    test) exec flock --verbose "$cpu" nice -n 10 pnpm "$@" --maxWorkers=1 ;;
    build) exec flock --verbose "$quick" nice -n 10 pnpm "$@" ;;
    format:check) exec flock --verbose --shared "$scan" nice -n 10 pnpm "$@" ;;
    lint|typecheck)
      # 作業ツリーごとに分け、引数でプロジェクトや出力先を変える場合は再利用しない。
      if [ "$1" = typecheck ] && [ "$#" -eq 1 ]; then
        set -- typecheck --incremental --tsBuildInfoFile coverage/queue/types.tsbuildinfo
      fi
      export GOMAXPROCS=2 RAYON_NUM_THREADS=2
      exec flock --verbose "$compiler" flock --verbose --shared "$scan" nice -n 10 pnpm "$@"
      ;;
    test:seeds|test:compose) exec flock --verbose "$cpu" nice -n 10 pnpm "$@" ;;
    *) echo "CPU用は test、test:quick、test:seeds、test:compose、build、lint、typecheck、format:check に対応" >&2; exit 2 ;;
  esac
fi
# 既に起動したサーバーとブラウザを保ち、試験ごとにロックを渡す。
if [ "$1" = --turns ]; then
  if [ "${2-}" = sketch ]; then
    shift
    exec flock --verbose "$qa" pnpm "$@"
  fi
  shift
  export OSR_TURNS="$qa"
  OSR_TURN_PORT=$(node -e 'const server=require("node:net").createServer();server.listen(0,"127.0.0.1",()=>{console.log(server.address().port);server.close()})')
  export OSR_TURN_PORT
  exec pnpm "$@"
fi
# 一括検査は四つの順番を確保する。撮影だけを確保したまま待つと、
# 長い撮影中に空いたCPUで次の単体試験を始められない。
exec 6>"$scan" 7>"$quick" 8>"$cpu" 9>"$qa"
flock --verbose 9
if ! flock --nonblock 8; then
  flock --unlock 9
  flock --verbose 8
  # 遠征が終わってから撮影を取り直す。
  flock --verbose 9
fi
if ! flock --nonblock 7; then
  # 短い試験の途中も、空いている撮影と遠征は進める。取り直す順番を固定する。
  flock --unlock 9
  flock --unlock 8
  flock --verbose 7
  flock --verbose 8
  flock --verbose 9
fi
if ! flock --nonblock 6; then
  flock --unlock 9
  flock --unlock 8
  flock --unlock 7
  flock --verbose 6
  flock --verbose 7
  flock --verbose 8
  flock --verbose 9
fi
pnpm "$@" 6>&- 7>&- 8>&- 9>&-
