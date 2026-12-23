# 製品の検収手順と確認範囲

[仕様25〜27節](spec.md#25制作と納品の単位)に従い、同じコミットから作成した配布ビルドで判定します。**リリース判定は保留しています。** 内蔵GPUと独立GPUでの測定、5人の初見テスト、最新の変更を含む統合テストが残っています。

## 現在の検証範囲

| 対象           | 条件と結果                                                                                                                                                                                                                                                  |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| マップ生成     | [生成バージョン28のテスト](https://github.com/sano-suguru/old-salt-road/actions/runs/51234447073)で、シード0〜999の全クラスを検証しました。生成中に17,851件の補正を実行し、最終違反、再抽選、固定マップへのフォールバックは各0件でした。                    |
| 戦闘と移動     | [戦闘テストの結果](measure/combat28.csv)に16武器×16種のダメージと判定理由を記録しています。シード518の経路テストは対象区間ごとに初期位置を設定します。                                                                                                      |
| セーブと互換性 | [配布版のテスト](https://github.com/sano-suguru/old-salt-road/actions/runs/51236933933)で、全武器を取得したセーブ、取引先NPCが死亡したセーブ、生成バージョン7〜10のセーブをロードしました。保存前後とページ再読み込み後にJSONの全文が一致しました。         |
| 長期プレイ     | [生成バージョン28の統合テスト](https://github.com/sano-suguru/old-salt-road/actions/runs/51211679002)では6地域を移動した後の村と森林で、それぞれ累計30日間、3,240,000 tick をシミュレートしました。両方のセーブを配布版からロードし、翌日も操作できました。 |
| 連続操作       | 同じ統合テストで、配布版の室内を[実時間で60分間移動](measure/walk28.csv)しました。カメラ4方向、ズーム3段階、画質2段階を切り替え、60区間すべてで位置が変化しました。                                                                                         |
| 負荷           | [計測用ビルドの72試行](measure/28.csv)すべてで保存とロードに成功しました。SwiftShader では通常設定の全84,301フレームで自動画質調整が最終段階に達していました。実機の性能は未評価です。                                                                      |

以前の実行結果はそのコミットでの確認範囲を示します。最新ビルドの判定には、対象コミットのCI結果と実機での測定を使います。

## 個別テスト

[起動手順](../README.md#起動)で依存パッケージを準備します。`pnpm check`、`pnpm build`、`pnpm test:e2e` が標準のチェックです。Playwright は実行時に出力ディレクトリを初期化します。画像を比較する場合は `--output=coverage/before` と `--output=coverage/after` のように別の出力先を指定してください。

| 変更対象                         | 再現方法                                                                                                                                                                                                                                                  |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 生成、鍵、経路探索（G01〜G03）   | `pnpm test tests/worldOrder.test.ts tests/church.test.ts tests/land.test.ts` で生成順、鍵の配置、開始地点からの到達性を検証します。                                                                                                                       |
| 攻撃、音、クラス補正（C01〜C03） | `pnpm test tests/cadence.test.ts tests/bridgeCombat.test.ts tests/hearing.test.ts` で30・60・120 fpsの入力、命中 tick、聴覚判定を比較します。                                                                                                             |
| 敵AI（C04・26A）                 | `pnpm test tests/hazards.test.ts tests/encounters.test.ts` で接触前後のロードを検証します。`pnpm test:wildlife` と `pnpm test:proof -g C04` で動作、攻撃予告、字幕を確認します。                                                                          |
| 飛行AI                           | [ワイバーンの急降下攻撃](../src/game/flight.ts)では、攻撃予告中に屋根や壁が進路を遮ると追尾を停止します。`pnpm test tests/roofline.test.ts tests/flight.test.ts` でガーゴイルの帰還時のパスファインディングと飛行高度に応じたドアの開閉判定を検証します。 |
| 攻撃予告の字幕と効果音           | `pnpm test:look ropecho.gallery.ts` で、堤防でのロード後に敵の攻撃予告字幕が重複しないことと、攻撃のキャンセル後に予約済みの効果音が再生されないことを確認します。                                                                                        |
| 照準と建築（V01・B01）           | `pnpm test:sight` で配布版から4方向×3倍率で射撃します。`pnpm test tests/build.test.ts` で支柱の破壊とロード後の崩落判定を確認します。                                                                                                                     |
| 所有権と復旧（S01・S02）         | `pnpm test tests/ownership.test.ts tests/save.test.ts` と `pnpm test:e2e save.e2e.ts resume.e2e.ts` で、アイテムの重複、容量不足、タブ切り替え、WebGLコンテキストの復旧を検証します。                                                                     |
| 描画（P01〜P07）                 | `pnpm test:proof` で内部画像とUI合成前の出力を比較します。`-g 'grid\|P02\|church\|jetty\|steam'` で整数倍拡大、入力座標、カメラ、雨、水面、エフェクト、GPU復旧を選択できます。                                                                            |
| 武器、防具、運搬                 | `pnpm test tests/gear.test.ts tests/transport.test.ts` と `pnpm test:goods` を実行します。武器の変更時はクラス補正、重量、修理、入手方法、討伐までの攻撃回数を再検証します。                                                                              |
| 道路と建物                       | `pnpm test:forks` と `pnpm test:doors` で7ルートと地上144棟の入口を検証します。道路変更時は徒歩、荷車、敵AIの移動テストも実行します。                                                                                                                     |

開発中は `pnpm test:quick tests/items.test.ts` でワーカーを再利用できます。`pnpm sketch D-town-0@4,1 --angle=30,120` で指定オブジェクト付近の画像を `coverage/sketch/` に出力します。Linuxで検証が重なる場合は `pnpm queue --cpu test:quick tests/gear.test.ts` や `pnpm queue --turns test:look bags.e2e.ts goods.gallery.ts` でCPUテストとブラウザテストを分けて実行します。性能測定は単独で実行します。

## 統合テスト

次の順序で実行してください。シード検証以外の移動テストはシード518を使います。遠征テストが生成する `coverage/expedition/` のセーブデータを長期テストと配布版の移動テストに渡します。

```sh
pnpm test:seeds
OSR_DETOUR=1 pnpm test tests/detours.test.ts --maxWorkers=1
OSR_EXPEDITION=1 OSR_CHECKPOINTS=1 pnpm test tests/expedition.test.ts --maxWorkers=1
OSR_RETURNED=coverage/expedition/returned.json OSR_HOME=30 OSR_CAMP=30 pnpm test tests/homelife.test.ts tests/camp.test.ts --maxWorkers=2
OSR_CARGO=1 OSR_LEGACY_TRIPS=1 pnpm test:release
pnpm test:soak
```

- `pnpm test:seeds` は1,000シードを検証します。`OSR_SEEDS=8` は開発中に使う短縮設定です。
- `OSR_DETOUR=1` は全クラスで敵を倒さずに通過できるかを確認します。遠征テストでは全地域の地下と設備を経由し、荷車とボート間で積み荷を移動します。
- 村の長期テストでは10日目に全NPCとの取引を停止し、20日目の死亡後に水、食料、布、工具、武器、住居を再確保します。`OSR_HOME=practice` は死亡後のテストだけを実行します。
- `pnpm test:release` は `dist/` をビルドし、セーブの移行、ロード失敗、複数タブでの競合も検証します。`pnpm test:soak` は実時間60分の操作を記録します。`OSR_SECONDS=24` は動作確認専用です。

## 性能測定

CPU の描画準備時間は `pnpm test:compose` で測定します。直前のコミットと生成バージョンが同じ場合は、リポジトリのルートで次の手順を実行して固定更新の処理時間を比較できます。初回実行時は `coverage/pursuit-base/` が存在しないことを確認してください。

```sh
mkdir -p coverage/pursuit-base/tests
git archive HEAD^ src data e2e | tar -xC coverage/pursuit-base
cp tests/pursuit.ts coverage/pursuit-base/tests/
pnpm exec vite build --mode measure --ssr coverage/pursuit-base/tests/pursuit.ts --outDir coverage/previous
pnpm exec vite build --mode measure --ssr tests/pursuit.ts --outDir coverage/current
pnpm queue exec nice -n 12 node coverage/current/pursuit.js coverage/previous/pursuit.js
```

仕様22節の測定では、メモリ8 GiB以上の内蔵GPU機と独立GPU機で以下を実行します。GPU区分と電源状態は実機に合わせて設定します。再実行前に `coverage/scene-results/` を別の場所にコピーしてください。

```sh
OSR_GPU=内蔵 OSR_POWER=AC接続 pnpm test:measure
pnpm report:measure
```

独立GPU機では `OSR_GPU=独立` を指定します。村、教会前、敵150体と連続破壊、森林、砦、町の6シーンを1280×720と1920×1080、通常と軽量で各3回測定します。各試行で15秒間ウォームアップし、90秒間計測します。`OSR_BRIEF=1 pnpm test:measure` は短縮テストです。

平均、p95、p99、50 ms超のフレーム数、CPU更新、描画準備、実際の画質段階、取得可能な場合はGPU時間を記録します。フレーム間隔の目標は内蔵GPUの軽量設定でp95が35 ms以内、独立GPUの通常設定で18 ms以内です。敵150体の限界テストでは操作、敵の表示、セーブ、ロードの成功を判定します。

## CIとリリース判定

[GitHub Actions](../.github/workflows/ci.yml) は push とPRで標準チェックを実行します。追加テストは push の最新コミットに付けたタグで選択します。

| 対象                                 | タグ                                                   |
| ------------------------------------ | ------------------------------------------------------ |
| 生成、遠征、30日間のシミュレーション | `[全域確認]`、`[遠征確認]`、`[長期確認]`               |
| 初日、道路、敵AI、アイテム           | `[初夜確認]`、`[街道確認]`、`[生態確認]`、`[品物確認]` |
| スプライト、ピクセル表示、照準       | `[断面確認]`、`[画素確認]`、`[照準確認]`               |
| 短縮測定、72試行の測定、60分間の操作 | `[負荷確認]`、`[通し負荷確認]`、`[一時間確認]`         |

`node scripts/dist.ts` で配布ファイルの相対パス、サイズ、SHA-256を確認します。CI の `compare` は対象ジョブ間で一覧を照合します。計測用ビルドは別に扱います。テストをスキップした場合は、対象と理由をPRに記載してください。初見テストには[記録用紙](first-play.md)を使い、自動テストの結果と分けて集計します。
