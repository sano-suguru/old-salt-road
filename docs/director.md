# HERZGRAB の紹介動画を撮影する

[起動の準備](../README.md#起動)を済ませ、[Chromium](../README.md#ビルドとテスト)、libx264 と AAC が使える FFmpeg、ffprobe を用意します。`pnpm dev` は不要です。GPU がない時は各撮影コマンドに `--software` を付けます。

## 場所とタイミングを決める

[作例](../tools/director/trailer.json)から撮りたい場面に近いカットをコピーします。新しい場所は [places](../src/world/chart.ts) で地域の中心を調べ、[地域ごとの定義](../src/world/regions/)で建物や敵の座標を探します。例えば[村の井戸](../src/world/regions/village/yard.ts)では、死者の列（`queue1`〜`queue3`）全体が見えるよう、主人公を数歩離して置きます。

次の例を `../well.json` に保存します。作例の `even` と同じ時刻から準備を始め、`pre` を60から90に増やすと、撮影開始が1秒遅くなり、最初の鼓動が映像の約2.3秒から約1.3秒に移ります。設定項目は[シナリオの定義](../tools/director/story.ts)を参照してください。

```json
[{ "id": "well", "seconds": 3, "x": 401.25, "y": 249, "hour": 18.945625, "pre": 90 }]
```

## 試写してから本番を撮る

旧版を残す時は先に MP4 をコピーします。出力先（`--out-dir`）を変えると、以前の撮影素材を再利用できません。

1. `pnpm trailer ../well.json --scene well --preview` で構図と明るさを確認します。鼓動で死者が振り向く瞬間は試写で見落としやすいので、`--preview` を外して音と動きを確かめます。
2. カットを追加したら `pnpm trailer ../well.json --preview` で全体の流れと、伏せたい場面の映り込みを確認します。
3. `pnpm trailer ../well.json --verify` で本番を書き出し、MP4 を音付きで通して再生します。暗転・静止・無音のログは該当時刻の前後を見直し、予定した演出と一致するか判断します。

修正後は、変更したカットだけを `--scene` で確認し、最後に `--scene` を外して全編をつなぎ直します。順序や音量の変更だけなら全編のコマンドを再実行します。ブラウザや FFmpeg の更新後に撮り直す時は `--force` を付けます。
