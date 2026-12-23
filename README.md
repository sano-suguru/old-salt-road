# 旧塩街道

中世の谷を旅する、PCブラウザ向けの一人用サバイバルゲームです。水と食料を確保し、夜をしのぐ家を見つけ、道具や物資を持ち帰ります。現在は開発版です。[検証した範囲と残る作業](docs/progress.md)を記録しています。

![石橋村で水をくむ](docs/screenshots/well.png)

[工兵が木盾を持ち帰る動画](docs/screenshots/chain.mp4) · [林の丸木橋](docs/screenshots/hunt.png) · [峠の砦](docs/screenshots/gate.png) · [銅山の軌道](docs/screenshots/mine.png) · [市壁の町の荷揚げ場](docs/screenshots/wharf.png) · [中庭で降下を避ける動画](docs/screenshots/flight.mp4)

## 石橋村からの旅

井戸で革袋を満たし、家の棚を調べてから、どの道を進むか決めます。帰りは拾った道具の重さや戸を壊した音で、行きと同じ道が危険になることがあります。

- [木盾を持ち帰る四つの帰路](docs/chain.md)　工兵で石橋を渡り、斧を振るった後の選択を比べます。
- [七か所の作業の動画](docs/screenshots/workshop.mp4)・[霧夜の葦原の動画](docs/screenshots/marsh.mp4)・[荷車と舟の動画](docs/screenshots/freight.mp4)
- [砦で振り向くときの羽音と敵16種の予告](docs/echo.md)　左右の音量差を確認できます。
- [六地域を巡る二つの旅](docs/pilgrim.md)　武器を探した場所と、住民を失ってから修理に使った物資を記録しています。

## 起動

[.node-version](.node-version) の Node.js 26 LTS と `package.json` 指定の pnpm 12.30.1 を使います。設定済みの Codex クラウドでは、シェルごとに `. /workspace/.old-salt-road-tools/activate` を実行してください。

リポジトリ直下で次のコマンドを実行し、Vite が表示するアドレスを開きます。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

WebGL 2 と IndexedDB が使えるブラウザで「世界を選ぶ」→「新しい世界を作る」から職を選び、「石橋村へ」で始めます。シードは空欄でも構いません。石橋村の画面例のシードは `518`、職は従士です。左上にある井戸で水をくみ、松明のそばの戸を開けて[農家の棚](docs/screenshots/farm.png)を調べてみてください。

| 操作                                     | 初期設定                          |
| ---------------------------------------- | --------------------------------- |
| 歩く・走る・しゃがむ                     | WASD・左Shift・C                  |
| 調べる・操作を選ぶ                       | E・E長押し                        |
| 攻撃・防御や照準・押し返す・持ち替える   | 左クリック・右ボタン・Space・R    |
| 弓を引く・放つ・高所の敵と重なる床を狙う | 右を押す・押したまま左・左Alt併用 |
| 持ち物と手仕事・品の一括移動             | Tab・収納を開いてShift＋クリック  |
| 建築・地図                               | B・M                              |
| 視点の回転・拡大縮小                     | QとF・ホイール                    |
| 画面を閉じる・一時停止                   | Esc                               |

[旅の地図](docs/footpath.md)は北が上です。開いたままQとFで視点を回すと、[青緑の矢印](docs/compass.md)がWで進む方角を示します。「遠く」を押すと歩いた道を見渡せます。「現在地」で足元に戻り、右クリックで選んだ印を付け外しできます。地上と地下は別の紙面です。

家具を動かすときは近づいて調べるキーを長押しし、移動を選んでください。ホイールで回転し、左クリックで確定、右クリックで取り消します。

メニューを調べている間も時間が進みます。中断するときはEscで一時停止し、「保存してタイトルへ」を選んでください。保存先はブラウザ内の3枠です。別の端末やアドレスに移るときは記録を書き出して空き枠へ取り込めます。

配布用の動作確認は `pnpm build` の後に `pnpm exec vite preview` で行います。開発中の画素見本5枚は `pnpm dev` の `/samples.html` から確認できます。

## 開発コマンド

| コマンド              | 内容                                                                                    |
| --------------------- | --------------------------------------------------------------------------------------- |
| `pnpm check`          | 型、lint、整形、単体テストを順番に確認                                                  |
| `pnpm typecheck`      | TypeScript strict、添字アクセス、オプションプロパティの型検査                           |
| `pnpm lint`           | Oxlint による型情報を使った検査                                                         |
| `pnpm format`         | Oxfmt でコードを整形                                                                    |
| `pnpm format:check`   | ファイルを書き換えずに整形を確認                                                        |
| `pnpm test`           | Vitest でゲームのロジック、描画計算、設定データを検査                                   |
| `pnpm test:compose`   | 林・浅瀬・草地での描画準備のCPU時間を比較。操作とGPUの性能は含まない                    |
| `pnpm test:seeds`     | 生成検査をまとめてビルドし、0〜999の地図と全職の支給品を検査。件数は `OSR_SEEDS` で指定 |
| `pnpm test:sight`     | 配布版で四方位・三倍率の照準を36射で確認。ポート5216                                    |
| `pnpm test:forks`     | [七街道の分岐](docs/forks.md)で道標を読み、回転後の矢印を照合する                       |
| `pnpm test:doors`     | [出入りの検収](docs/threshold.md)で建物の内外と主人公の遮蔽を確認する                   |
| `pnpm test:wildlife`  | 26A節と葦原の水面。ポート5215で、保存の前後から同じ操作を再生して比較する               |
| `pnpm test:goods`     | 納屋で所持品、収納、床の品、重なった荷物の選択を確認                                    |
| `pnpm test:sections`  | 小物の断面を四方向と三倍率で撮影し、[林の遠景](docs/boughs.md)の品質を往復              |
| `pnpm test:proof`     | 26B節の内部画像とUI前の転送を対で保存する。撮影はポート5215で実行                       |
| `pnpm test:quick`     | 単体試験のワーカーを再利用。変更中の短い反復用                                          |
| `pnpm test:measure`   | 22・22A節の負荷6場面を表示・保存し、処理時間と描画枚数を計測                            |
| `pnpm report:measure` | 負荷計測の結果を同じ条件の試行ごとに一覧表示                                            |
| `pnpm test:soak`      | 配布ビルドで60分間移動し、表示設定と保存再開を確認                                      |
| `pnpm test:release`   | 配布ビルドを起動し、村から納骨堂までの4地点と、鍵の修復後の脱出を検査                   |
| `pnpm sketch`         | [場所を絞った試し撮り](docs/sketch.md)。例 `pnpm sketch D-town-0@4,1 --angle=30,120`    |
| `pnpm test:look`      | 一度の起動で操作と撮影を続ける。例 `pnpm test:look bags.e2e.ts goods.gallery.ts`        |
| `pnpm test:e2e`       | Playwright で初動、保存復帰、音声、画素を確認。ポート5174で Vite を自動起動・終了       |
| `pnpm build`          | Vite で `dist/` に出力                                                                  |

`pnpm test:release` はシード518の移動試験から4地点の記録を `test-results/road/` に作り、ポート5175の製品ビルドで取り込み・描画・再保存します。G02では修復後の世界を読み込み、鍵番の棚から予備庫を経て裏庭まで歩きます。さらに3枠に別々の世界を保存し、別のChromiumに記録を移して再開します。画面は `test-results/release/` に残ります。通常のブラウザ試験は `test-results/` を初期化するため、必要な画像は先にコピーしてください。

`OSR_EXPEDITION=1 OSR_CHECKPOINTS=1 pnpm test tests/expedition.test.ts --maxWorkers=1` で、村から六つの地下を回る従士の移動試験を実行します。街道に出る前の記録は `coverage/expedition/` に保存されます。同じ生成版と条件で、例えば砦から再検査するときは `OSR_FROM=BC` を加えます。途中からの再検査は27節の通し試験には含めません。帰宅まで記録した後に `OSR_CARGO=1 pnpm test:release` を実行すると、舟と荷車に乗ったままの記録も製品ビルドに読み込み、移動してから積み荷を検査します。

`pnpm test:soak` は実時間を使います。シード518の農家の室内から始め、四方位の移動、カメラと品質切替、一分ごとの書き出し、最後の保存再開を行います。毎回、製品のWebGL投影から方位と倍率を読み、軽量設定、経過時間、位置、体力とともに `coverage/soak-results/` 以下の `walk.jsonl` に出力します。`OSR_SECONDS=12 pnpm test:soak` は起動と操作の予行、`OSR_SECONDS=24 pnpm test:soak` は短い歩行を24回繰り返す予行です。停止・設定・書き出しの時間は別にかかります。

`OSR_HOME=30 pnpm test tests/homelife.test.ts --maxWorkers=1` で、30日間の農家暮らしを徒歩で進めます。戦闘・設備を含むCPU試験で、保存先は `coverage/homelife/` です。`OSR_HOME=practice` では装備を失った後の再建だけを予行し、`OSR_HOME_FROM=20 OSR_HOME=21` では19日目の保存から2日間再試験します。

六地域を巡った記録を使うときは、上記の遠征の後、`OSR_RETURNED=coverage/expedition/returned.json OSR_HOME=30 pnpm test tests/homelife.test.ts --maxWorkers=1` を実行します。旅先の時間も初日に含め、保存先を `coverage/homecoming/` に分けます。

### 検査を分けて実行する

変更中は `pnpm test:quick tests/items.test.ts tests/ownership.test.ts` のように対象を指定します。ワーカーを再利用するので、変更をまとめた後の `pnpm check` では従来どおり各ファイルを独立に起動します。

`pnpm test:proof` は `coverage/proof/` に66組のPNGと怪物12種の予告を出力します。怪物は `-g C04` で指定します。格子は `-g grid`、ブラウザの125%表示は `-g P02`、教会と地下は `-g church`、水面と休止は `-g jetty`、降下とGPU復帰は `-g steam` で個別に検査できます。再実行時には出力先を初期化するので、比較用には `--output=coverage/after` のように別の場所を指定します。

枠の作成・移動だけを再検査するには、ビルド後に `pnpm exec playwright test -c playwright.release.config.ts -g 3枠` を実行します。照準だけを調べる場合は `pnpm test:sight` で `coverage/sight/` に結果が残ります。

`test:look` の先頭に並べたファイル名は一つずつ完全一致で選びます。`pnpm test:look torch.gallery.ts --list` で松明だけを確認できます。使用後の松明も含める場合は `pnpm test:look 'torch|spenttorch' --list` のように部分一致の式も使えます。ファイル名を先に、`-g` などのオプションを後に指定してください。

開発中の `test:look` は対象が見つからないクリックなどの1操作を20秒、ページ遷移を90秒で失敗として報告します。長い処理は完了を示す文字や状態を `expect` で待ち、個別に必要な制限時間を指定できます。試験全体の上限と撮影の順番待ちは別です。

同じLinux機の作業ツリーで重い検査が重なるときは、各コマンドに `queue` を挟みます。例は `pnpm queue check` と `pnpm queue test:proof -g jetty`。Gitの共通ディレクトリのロックを `flock`（util-linux）で取得し、空くまでの時間を検査の制限時間に含めません。終了や中断でロックは解除されます。短い対象指定の単体試験やlintまで並べると、直前の画面試験が終わるまで待つことになります。短い検査とCIでは通常のコマンドを使います。

### 画面と処理時間の確認

`[断面確認]` で木工・石工の断面と林の遠景を検査できます。通常のCIに長い検査を加えるときは、pushする最後のコミットのメッセージに `[遠征確認]` または `[負荷確認]` を含めます。前者は[現地調達](docs/supplies.md)、全職の迂回と従士の遠征・配布版での帰宅と退避、後者は次の短時間計測です。`[全域確認]` で1,000世界の生成、`[長期確認]` で遠征から30日目までを画面試験と別のジョブで実行します。`[街道確認]` で分岐と入口、`[生態確認]` で26A節、`[画素確認]` で26B節と怪物12種の予告、`[照準確認]` で36射、`[一時間確認]` で配布版の60分移動を行います。`[初夜確認]` では、配布版で新しい世界を作ってから翌朝まで[従士の支度と三度の休息](docs/first-supplies.md)を調べます。PRのCIでは重複実行しません。`[街道確認]` と `[遠征確認]` のいずれかで、[七街道の往復と満載の荷車、追跡](docs/through-road.md)も調べます。追加検査が重なるときの[実行順と計測方法](docs/ci-routes.md)。

`OSR_BRIEF=1 pnpm test:measure` で村、教会前60体、破壊と150体、林の浅瀬、砦、市壁の町を1280×720で予行します。通常と軽量で各1回、予熱1秒と計測4秒。1場面だけなら末尾に `-g 'siege 軽量'` のように付けます。全6場面の設定と配置は `e2e/places.ts` と `e2e/crowds.ts` にあります。通常のゲームとは別に、村以外は主人公の体力を検査側で毎tick補い、敵・炎・破壊を集中させます。

本計測では、実際に利用するGPUと電源状態を記録します。内蔵GPU機なら `OSR_GPU=内蔵 OSR_POWER=AC接続 pnpm test:measure`、独立GPU機なら `OSR_GPU=独立 OSR_POWER=AC接続 pnpm test:measure` のように機器ごとに実行します。予熱15秒＋計測90秒、各3回、通常・軽量、1280×720と1920×1080で計72回。計測用のビルドはポート5191で起動します。描画先は `coverage/scene-results/` です。再実行前に必要な記録を別の場所にコピーしてください。`pnpm report:measure` で同じ機器・電源・ブラウザの試行を一覧にします。フレーム間隔や固定更新と描画準備の経過時間はms単位です。GPU時間は計測用の拡張が有効で試料が得られたときだけ表示します。ソフトウェア描画では指定機の合格判定を行えません。各試行の「復帰」に○が付くのは、記録の全状態比較、読込、再開まで通ったときだけです。Playwrightの終了結果も確認してください。

選択した品質と、自動低減の各段階で実際に描いた枚数を別々に表示します。手動軽量は全て段階3です。独立GPUで速度を測る通常の画面が全て低減中だった場合は判定を保留し、各回の数値を表に残します。

本計測の72件が揃い、復帰・機器・電源・版を確認できたときだけ、内蔵の軽量35 ms、独立の通常18 msを超えた試行を表示します。各機器で速度を見るのは150体の包囲を除いた30件です。包囲では全員の表示と保存・復帰を検査します。GPUの種類は申告値です。表示されたGPU名と照合し、電源やドライバーの条件も記録してください。試遊の記録は[初見の記録用紙](docs/first-play.md)で分けます。

GitHub Actions は push とプルリクエストで `pnpm check`、`pnpm build`、`pnpm test:e2e` を実行します。push の先頭コミットのメッセージに `[負荷確認]` を含めたときに限り、同じ環境で六場面の予行と集計も実行します。

`[通し負荷確認]` は別の1台で[六場面の描画と復帰](docs/limit.md)を計72回調べます。予熱と計測だけで126分かかるため、通し試験用のpushで指定します。クラウドの結果には実機のGPU区分を指定しません。

ブラウザ検査をローカルで初めて実行する場合は `pnpm exec playwright install chromium` で Chromium を用意します。インストール済みの Chromium を使う場合は `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` に実行ファイルのパスを指定します。設定済みのクラウドでは追加インストールは不要です。

[検収手順と確認範囲](docs/acceptance.md) · [生成版28の通し試験](docs/run28.md) · [製品仕様](docs/spec.md) · [設定データと回帰テスト](docs/reference/README.md)

美術の途中で同じ四景までを撮り直すときは `pnpm queue --draft D-town-0@4,1 D-town-1 --angle=30,120` で試し撮り専用の順番を使えます。並行実行で重くなる場合や、もっと多くの画像を記録したいときには `pnpm queue --turns sketch start --angle=30,120,210,300 --scale=12,16,24` とすると通常の撮影の順番を待ちます。いずれも試し撮りです。実操作と検収は専用の試験で行います。

操作の試験と材質の撮影を続けたいときには、`pnpm queue --turns test:look swatches.e2e.ts sections.gallery.ts -g '松明から着水|23種類'` のように試験を絞れます。Vite と Chromium を共有し、各試験の保存と設定は分けます。配布版と負荷計測には専用のコマンドを使ってください。

同じLinux機で撮影と通し試験が重なる場合、`pnpm queue --turns test:e2e`、`pnpm queue --turns test:proof`、`pnpm queue --turns test:wildlife`、準備済みの配布版で `pnpm queue --turns exec playwright test -c playwright.release.config.ts` とすると、各試験の境目で次の作業ツリーに順番を渡します。これらの実行では空きポートを一つ選び、サーバーは起動したまま交替します。通常のブラウザ試験、分岐、戸口、姿勢、照準も `e2e/turn.ts` で一件ずつ交替します。`pnpm queue --turns test:goods` も同じ方法で、[納屋の床置きと収納](docs/goods.md)を比較できます。

- 短い負荷予行に限り、`OSR_BRIEF=1 pnpm queue --turns test:measure` で一場面ずつ交替できます。稼働中のブラウザを保ち、出力には待ち時間と撮影時間を別々に出します。90秒の性能測定と実時間の歩行試験は単独で行い、`--turns` を使いません。
- `OSR_EXPEDITION=1 pnpm queue --cpu test tests/expedition.test.ts` のようにして、撮影中にもCPUの試験を一つずつ進められます。Linuxでの優先度を下げ、Vitestのワーカーを1個にします。`test:seeds` や、ファイルを指定しない `test:quick` も同じ順番を待ちます。
- `pnpm queue --cpu test:quick tests/audio.test.ts tests/footfalls.test.ts` のように `test:quick` の直後に `.test.ts` ファイルを指定すると、撮影や遠征の途中でも単体試験を一つずつ始められます。遠征・滞在を有効にした `expedition`・`camp`・`homelife`、複数の種を指定した `land` は単一ファイルでも長い試験の順番を使います。`pnpm queue --cpu build` もこの短い作業の順番を使います。ほかの検査が使っている配布ファイルを上書きしないよう、並行する作業は別の作業ツリーで進めます。
- `pnpm queue --cpu lint` と `pnpm queue --cpu typecheck` は別の順番で一つずつ進めます。引数なしの型検査は前回の結果を同じ作業ツリーの中で再利用します。`pnpm queue --cpu format:check` なら、その間も整形を確認できます。[所要時間の比較](docs/sieve.md)。
- 一括検査の `pnpm queue check` や `pnpm queue test:measure` は撮影、遠征、短い作業、型・lint・整形の四つを確保してから実行し、終了まで一緒に使います。計測の際は同じ版の `queue` を使い、ほかに負荷をかけないようにします。

`[遠征確認]` を含むpushでは、通常の検査と並行して四職の迂回、設備・乗り物、配布版への引き継ぎを `voyage` で実行します。`[品物確認]` は納屋の操作、品目の検査と、新規作成から農家で保存・再開する[四職の支度](docs/first-supplies.md)を追加します。
