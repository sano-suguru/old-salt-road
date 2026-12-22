# 古い谷へ帰る（23・25・27節）

配布ビルドで旧版の旅を空き枠に取り込み、再開して視点を回し、保存してからブラウザのページを読み直す。手動保存した枠からもう一度開き、旧版の地形や荷物、住民の生死が残るかを調べる。新しい生成版で始めた旅の検査は別に行う。

## 試験に使う記録

全て種518、従士、保存形式1。`tests/expedition.test.ts` の固定入力で作ったゲーム内の記録を使う。試遊者の保存やブラウザの設定は含まない。4件のJSONを版順に改行でつなぎ、Node.jsのBrotliで6,072,989バイトから240,432バイトに圧縮した。読込時に生成版を差し替えない。

| 生成版 | 確定tick | 地点と来歴                                 | 再開しても残すもの                                                |
| ------ | -------: | ------------------------------------------ | ----------------------------------------------------------------- |
| 7      |   83,519 | 晴れの村。通常の遠征後                     | 水車の旧寸法0.8×0.8 m。追加城壁なし。死亡17体                     |
| 8      |   83,383 | 霧の農家。取引先を全て失った後の食事       | 住民3人を含む死亡19体。パンを消費し満腹60超。水車1.25×3.24 m      |
| 9      |   84,273 | 雨の村。[城門を開けた後の帰路](rampart.md) | 砦の城壁36点。農家D-h0に裏木戸なし。死亡18体                      |
| 10     |  826,148 | 霧の村。葦原で長く滞在した巡礼の帰路       | 城壁36点、農家D-h0の裏木戸、棚へ戻した小刀、古い包み5個。死亡25体 |

版8では出発時に限り、試験で住民3人を死亡状態にした。その後、通常の操作で舟を修理し、帰宅後に食器棚のパンを食べた。主人公が死亡した記録は含まない。版9は帰村前、版10は葦原の宿泊記録 `inn6`（790,000 tick）から再開した試行。いずれも27節の通し試遊の合格数に加えない。

## 確認方法

```sh
pnpm test:quick tests/oldtrips.test.ts
pnpm build
OSR_LEGACY_TRIPS=1 pnpm exec playwright test -c playwright.release.config.ts -g 旧版
```

- CPUでは旧版の確定地点と死亡数、崖が追加されていないこと、砦と鉱山の標高が以前の0 mのままであることを確認する。4 tick進めてから再保存と読込を照合する。
- Chromiumでは画面に出る操作だけで読み書きする。時計を止め、最初の固定更新前に一時停止画面で書き出した全文を元のファイルと照合する。再開しFを押し、120 ms進めて撮影する。
- 時間が進む区間では家、全ての設備や家具と内容物、道、印、修復、手荷物、敵と住民の生死・所持品を照合する。開いた城門、荷車の火打ち道具、補修済みの舟も調べる。経過中の体調や移動中の敵の座標は変化しうる。
- 再保存する直前に書き出した全文と、保存後に枠から書き出した全文を照合する。ページを読み直して「世界を選ぶ」から枠を開き、その時点の全文も照合する。再開してもう一度120 ms進め、所在地を確認する。
- 画像は `test-results/release/` の各試験の `village.png`。同じLinuxホストで別の撮影と共用するときは `pnpm exec` の箇所を `pnpm queue --turns exec` に替える。`OSR_JOURNEYS=1` は現行版で出発した旅のための別の指定で、併用できる。

生成版11（`74ce0ba`）の配布ビルドをChromium 1280×720で確認した。4件とも、取込直後は元のファイルと、再保存後とページ再読込直後は保存前の一時停止中に書き出したファイルと全文が一致した。CPU試験4件も成功した。撮影待ちを除いたブラウザ試験の所要時間は1件あたり29〜49秒。

## 由来と再生成

各版の作業ツリーで `pnpm install --frozen-lockfile` を実行する。以下の対応する履歴で `OSR_EXPEDITION=1 OSR_CHECKPOINTS=1 pnpm test tests/expedition.test.ts --maxWorkers=1` を使う。追加指定がある場合は同じコマンドの先頭に置く。途中再開には対応する旧版の途中記録も必要。改修前後をまたぐと経路や所要tickが変わるため、同じ旅を確実に検査するときは同梱の記録を使う。

| 版  | 参照する履歴 | 追加指定                                            | 試験の出力                          |
| --- | ------------ | --------------------------------------------------- | ----------------------------------- |
| 7   | `03e0524`    | なし                                                | `coverage/expedition/returned.json` |
| 8   | `4155bd2`    | `OSR_LOSS=1`                                        | `coverage/loss/dinner.json`         |
| 9   | `ef2b368`    | 帰村前の記録からは `OSR_FROM=ED`                    | `coverage/expedition/returned.json` |
| 10  | `0b41a63`    | `OSR_PILGRIM=1`、宿泊後からはさらに `OSR_FROM=inn6` | `coverage/pilgrim/returned.json`    |

版8と9は[間取り変更時](layouts.md)に使った記録と、それぞれ元の出力が一致した。版10は当時の作業ツリーの `c2bf3c9` での再開結果で、上表にはゲーム更新と遠征経路が一致する統合後の履歴を示した。

テスト用の出力4件を `coverage/legacy/7.json` から `coverage/legacy/10.json` に複製した後、以下で同じ形式にまとめられる。展開だけなら `brotliDecompressSync` と改行による分割で各版のJSONを取り出せる。

```sh
node --input-type=module <<'NODE'
import { readFileSync, writeFileSync } from 'node:fs'
import { brotliCompressSync, constants } from 'node:zlib'
const records = [7, 8, 9, 10].map(version => {
  const text = readFileSync('coverage/legacy/' + version + '.json', 'utf8')
  const g = JSON.parse(text)
  if (g.generatorVersion !== version || g.seed !== 518 || JSON.stringify(g) !== text)
    throw Error('記録を確認してください　版' + version)
  return text
})
writeFileSync('tests/fixtures/oldtrips.jsonl.br', brotliCompressSync(records.join('\n'), {
  params: { [constants.BROTLI_PARAM_QUALITY]: 8, [constants.BROTLI_PARAM_LGWIN]: 23 },
}))
NODE
```
