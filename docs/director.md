# HERZGRAB の紹介動画を撮影する

[起動の準備](../README.md#起動)に加え、Chromium と、libx264 と AAC を使える FFmpeg、ffprobe を用意します。Chromium は `pnpm exec playwright install chromium` で導入するか、既存の実行ファイルを環境変数 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` で指定します。GPU がない時は各コマンドに `--software` を付けます。

## まず短い場面を確認する

```sh
pnpm trailer --preview --scene village
pnpm trailer --preview
pnpm trailer --verify
```

シナリオを省略すると[75秒の例](../tools/director/trailer.json)を使います。初回の撮影前に `pnpm art` が走ります。試写は 640×360 の毎秒5コマ、本番はゲーム画面を縦横3倍に拡大した 1920×1080 の毎秒30コマです。どちらも毎秒30回、ゲームを進めて音を記録します。試写で見落としやすい一瞬の動きは `--scene` を付けて本番の速度で確認します。

出力先は順に `../herzgrab-renders/` の `HERZGRAB-village.preview.mp4`、`HERZGRAB.preview.mp4`、`HERZGRAB.mp4` です。同名の完成品は検査後に置き換えます。別の版を残す時は `--out-dir ../別の出力先` を使います。

## シナリオを差し替える

次の内容を `../rain.json` に保存し、`pnpm trailer ../rain.json --preview` で試します。配列の順に撮影し、各カットで初期状態から始めます。プレイ中のセーブは読み書きしません。

```json
[
  {
    "id": "rain",
    "seconds": 3,
    "x": 425.4,
    "y": 234.7,
    "hour": 13,
    "weather": "rain",
    "walk": [[-9, 85, -0.12]]
  },
  { "id": "end", "seconds": 4, "title": "close" }
]
```

- `id` は英数字で始め、半角英数字と `-`、`_` で64文字以内にします。重複はできません。`seconds` は試写と本番でつなぎ目が合うように0.2〜120秒を0.2秒単位で指定します。`db` で音量の目安を指定できます。
- 通常のカットでは座標 `x`、`y` と時刻 `hour` を指定します。`pre` 回（既定は60回）ゲームを進めてから撮るので、その分だけ時刻も進みます。`layer` は地上が0です。`weather` は clear、cloud、rain、fog、storm から選びます。
- `dir` はカメラの向きを0〜3、`zoom` は遠景から近景を0〜2、`bright` は明るさを0.7〜1.8で指定します。`torch` を true にすると準備の最初に灯りをつけます。
- `hero` は knight、headsman、hunter、robber から選びます。`foes` は `[種類, x, y]` の配列で、[敵の定義](../src/sim/data/foes.ts)にある種類を使います。`track` が true の時は追加した最寄りの敵を狙います。
- `walk` は `[開始, 終了, 角度, 走るか]`、`keys` は `[開始, 終了, 操作]` の配列です。開始を含み終了を含みません。試写でも毎秒30回で数え、撮影開始を0、準備中を負の値で指定します。歩く角度と照準の `aim` は x の正方向を0とするラジアンです。操作は attack、heavy、draw、guard、shove、dodge、crouch を使えます。
- タイトルは座標や操作を省き、`title` に open か close を指定します。

## 撮り直しと検査

同じ出力先の `cache/` に、撮影済みの映像と音をカットごとに残します。順序、名前、音量だけを変えた時は再編集だけで済みます。撮影を中断した時も同じコマンドで完了したカットを再利用できます。試写と本番は別に保存します。ゲームや撮影コードを変更すると再撮影します。ブラウザや FFmpeg を更新した時などは `--force` で撮り直せます。`--scene` と併用すればそのカットだけを更新できます。

毎回、解像度、コマ数、映像と音の開始時刻と長さを検査します。`--verify` を付けると全編を復号し、各コマの時刻も調べます。暗転、静止、無音の候補は FFmpeg のログに出ます。意図した演出か、動作と効果音が合うか、公開を控える場面が映っていないかは完成した動画を再生して確認します。
