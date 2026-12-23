# 製品の検収手順と確認範囲

同一コミットから作成した配布ビルドで判定します。自動テスト、実機での性能測定、初見テストの結果を区別し、対象コミットと検証条件をPRまたはCIに残します。未実施の項目を合格に含めません。

## リリース条件

- **マップ生成**　生成バージョンごとに1,000シードを全4クラスで検証します。最終違反は0件、固定配置への切り替えは10件未満とし、修正前の失敗率も記録します。開始地点は敵から20 m以上離れ、視界と攻撃範囲の外にあることを確認します。初期装備がなくても、井戸まで90 m、食料・清潔な布・武器まで各120 m、休める家まで150 m以内で歩けることを確認します。
- **建物と経路**　地上144棟は入口、室内設備、通行、屋根の表示、破損状態の保存を検査します。陸路7本は目標距離の±10％以内とし、1本ずつ除いても全地域に到達できることを確認します。地下6か所は入口と別の出口を利用できることを確認します。
- **キャラクターと装備**　全クラス、住民3人、野生動物、作業馬、全種類の敵について、使用する姿勢を4方向から確認します。武器、防具、盾、弾薬、道具の入手、装備、受け渡し、使用、破損、修理、保存を対象に応じて検証します。
- **戦闘**　16武器と人型4種・モンスター12種の[全256通り](measure/combat28.csv)で、正面、側面、障害物、スタミナ不足による判定理由とダメージを確認します。全クラスで全遭遇地点を敵を倒さずに通過し、雨や霧、消音、軽量設定でも予備動作と攻撃方向を確認します。区間単位のテストは連続プレイと区別します。
- **遠征**　1つのセーブで村、森林、砦、鉱山、葦原、市壁の町、村の順に移動し、全地域の地下と固有設備を利用します。全武器を入手し、全種類の敵または活動の痕跡を確認します。荷車とボートの間で積み荷を移し、帰宅後に保存します。ロード後も積み荷、通行可能な経路、ドアの開閉、建物の破損が一致することを確認します。
- **長期プレイ**　拠点と遠征先で作中30日間の生活を検証します。10日目に全NPCとの取引を停止し、設備の停止や乗船中の中断からも復旧できることを確認します。20日目の死亡後は装備がない状態から水、食料、布、工具、武器、住居を再確保します。アイテムの複製、二重消費、進行不能、マップの再生成があれば不合格です。
- **映像と音声**　昼夜と3種類の天候で、地図、設定、字幕、敵の効果音、設備の動作と音を確認します。内部画像とUI合成前の出力を同じ条件で保存し、等倍と整数倍で輪郭や遮蔽を調べます。静止画に加えて低速移動時のちらつきも確認します。
- **操作と復旧**　カメラ4方向、ズーム3段階、画質2段階を切り替えながら実時間60分間移動します。旧形式のロード、破損時の復旧、容量不足、WebGLの再初期化後も最後の確定データを保持し、操作を再開できることを確認します。
- **実機と試遊**　内蔵GPUと独立GPUで性能を測定します。初めて遊ぶ5人の操作を[記録用紙](first-play.md)にまとめ、同じ場所で3人以上が迷った場合は表示や形状を改善して再検証します。

## 個別テスト

`pnpm check`、`pnpm build`、`pnpm test:e2e` が標準のチェックです。Playwright は実行時に出力ディレクトリを初期化します。画像を比較する場合は `--output=coverage/before` と `--output=coverage/after` のように別の出力先を指定してください。

| 変更対象               | 再現方法                                                                                                                                                                                                                                                  |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 生成、鍵、経路探索     | `pnpm test tests/worldOrder.test.ts tests/church.test.ts tests/land.test.ts` で生成順、鍵の配置、開始地点からの到達性を検証します。                                                                                                                       |
| 攻撃、音、クラス補正   | `pnpm test tests/cadence.test.ts tests/bridgeCombat.test.ts tests/hearing.test.ts` で30・60・120 fpsの入力、命中 tick、聴覚判定を比較します。                                                                                                             |
| 敵AI                   | `pnpm test tests/hazards.test.ts tests/encounters.test.ts` で接触前後のロードを検証します。`pnpm test:wildlife` と `pnpm test:proof hazards.gallery.ts nearview.gallery.ts` で動作、攻撃予告、字幕を確認します。                                          |
| 飛行AI                 | [ワイバーンの急降下攻撃](../src/game/flight.ts)では、攻撃予告中に屋根や壁が進路を遮ると追尾を停止します。`pnpm test tests/roofline.test.ts tests/flight.test.ts` でガーゴイルの帰還時のパスファインディングと飛行高度に応じたドアの開閉判定を検証します。 |
| 攻撃予告の字幕と効果音 | `pnpm test:look ropecho.gallery.ts` で、堤防でのロード後に敵の攻撃予告字幕が重複しないことと、攻撃のキャンセル後に予約済みの効果音が再生されないことを確認します。                                                                                        |
| 照準と建築             | `pnpm test:sight` で配布版から4方向×3倍率で射撃します。`pnpm test tests/build.test.ts` で支柱の破壊とロード後の崩落判定を確認します。                                                                                                                     |
| 所有権と復旧           | `pnpm test tests/ownership.test.ts tests/save.test.ts` と `pnpm test:e2e save.e2e.ts resume.e2e.ts` で、アイテムの重複、容量不足、タブ切り替え、WebGLコンテキストの復旧を検証します。                                                                     |
| 描画                   | `pnpm test:proof` で内部画像とUI合成前の出力を比較します。整数倍拡大、余白の入力、低速移動、カメラ回転、雨の遮蔽、エフェクト、GPU復旧を確認します。                                                                                                       |
| 武器、防具、運搬       | `pnpm test tests/gear.test.ts tests/transport.test.ts` と `pnpm test:goods` を実行します。武器の変更時はクラス補正、重量、修理、入手方法、討伐までの攻撃回数を再検証します。                                                                              |
| 道路と建物             | `pnpm test:forks` と `pnpm test:doors` で7ルートと地上144棟の入口を検証します。道路変更時は徒歩、荷車、敵AIの移動テストも実行します。                                                                                                                     |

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
- `OSR_DETOUR=1` は全クラスで敵を倒さずに通過できるかを確認します。`OSR_DETOUR=return` で道路の進行方向を反転できます。遠征テストでは全地域の地下と設備を経由し、荷車とボート間で積み荷を移動します。
- 全武器と敵を確認するときは遠征のコマンドに `OSR_PILGRIM=1` を追加します。取引先を失った後の遠征には `OSR_LOSS=1` を使います。村の死亡前後だけを短時間で検証するには `OSR_HOME=practice` を使います。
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

メモリ8 GiB以上の内蔵GPU機と独立GPU機で以下を実行します。GPU区分と電源状態は実機に合わせて設定します。再実行前に `coverage/scene-results/` を別の場所にコピーしてください。

```sh
OSR_GPU=内蔵 OSR_POWER=AC接続 pnpm test:measure
pnpm report:measure
```

独立GPU機では `OSR_GPU=独立` を指定します。村、教会前、敵150体と連続破壊、森林、砦、町の6シーンを1280×720と1920×1080、通常と軽量で各3回測定します。各試行で15秒間ウォームアップし、90秒間計測します。`OSR_BRIEF=1 pnpm test:measure` は短縮テストです。

OS、ブラウザのバージョン、GPU名、電源状態、画面サイズとともに、平均、p95、p99、50 ms超のフレーム数、CPU更新、描画準備、実際の画質段階、取得可能な場合はGPU時間を記録します。フレーム間隔の目標は内蔵GPUの軽量設定でp95が35 ms以内、独立GPUの通常設定で18 ms以内です。通常設定での目安はCPU更新4 ms（敵AIと相互作用はp95で1 ms）、描画準備4 ms、生成などの処理2 ms、GPU処理12 ms、GPUリソース128 MiBです。モンスターの追加描画は12回以内、専用リソースは全体のうち24 MiBを目安にします。ソフトウェアレンダリングや短縮テストの結果は実機の判定から除外します。敵150体の限界テストでは操作、敵の表示、セーブ、ロードの成功を判定します。

## CIとリリース判定

[GitHub Actions](../.github/workflows/ci.yml) は push とPRで標準チェックを実行します。追加テストは push の最新コミットに付けたタグで選択します。

| 対象                                 | タグ                                                   |
| ------------------------------------ | ------------------------------------------------------ |
| 生成、遠征、30日間のシミュレーション | `[全域確認]`、`[遠征確認]`、`[長期確認]`               |
| 初日、道路、敵AI、アイテム           | `[初夜確認]`、`[街道確認]`、`[生態確認]`、`[品物確認]` |
| スプライト、ピクセル表示、照準       | `[断面確認]`、`[画素確認]`、`[照準確認]`               |
| 短縮測定、72試行の測定、60分間の操作 | `[負荷確認]`、`[通し負荷確認]`、`[一時間確認]`         |

`node scripts/dist.ts` で配布ファイルの相対パス、サイズ、SHA-256を確認します。CI の `compare` は対象ジョブ間で一覧を照合します。計測用ビルドは別に扱います。テストをスキップした場合は、対象と理由をPRに記載してください。
