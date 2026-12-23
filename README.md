# 旧塩街道

PCブラウザ向けのシングルプレイサバイバルゲームです。6地域を探索し、物資を集めて拠点を建築・修理できます。現在は開発版です。[検証状況とリリース条件](docs/acceptance.md)を確認できます。

![石橋村で給水する操作画面](docs/screenshots/well.png)

[プレイ動画](docs/screenshots/chain.mp4) ・ [森林](docs/screenshots/hunt.png) ・ [砦](docs/screenshots/gate.png) ・ [鉱山](docs/screenshots/mine.png) ・ [港](docs/screenshots/wharf.png)

## 起動

[Node.js 26](.node-version)、[pnpm 12.30.1](package.json)、WebGL 2 と IndexedDB に対応するブラウザを使用します。設定済みの Codex クラウドでは、シェルを開くたびに `. /workspace/.old-salt-road-tools/activate` を実行してください。

リポジトリのルートで以下を実行し、Vite が表示するURLを開いてください。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

「世界を選ぶ」→「新しい世界を作る」でクラスを選び、「石橋村へ」を押します。スクリーンショットと同じ初期配置を試すには、シードに `518` を入力し、「従士」を選択します。最初に井戸で給水して、[農家の収納](docs/screenshots/farm.png)から食料を入手できます。

## 操作

| 操作                                     | 初期キー                       |
| ---------------------------------------- | ------------------------------ |
| 移動、ダッシュ、しゃがみ                 | WASD、左 Shift、C              |
| インタラクト、アクションの選択           | E、E 長押し                    |
| 攻撃、防御・照準、押し返し、武器切り替え | 左クリック、右ボタン、Space、R |
| 弓の照準と発射                           | 右ボタンを押したまま左クリック |
| 空中の敵と重なる床を狙う                 | 左 Alt を併用                  |
| インベントリとクラフト、収納との一括移動 | Tab、Shift ＋クリック          |
| 建築、マップ                             | B、M                           |
| カメラ回転、ズーム                       | Q・F、マウスホイール           |
| メニューを閉じる、ポーズ                 | Esc                            |

マップは北が上です。青緑色の矢印が W キーで移動する方向を示します。「遠く」で移動履歴を表示し、「現在地」でプレイヤーの位置に戻ります。右クリックでマーカーを追加・削除できます。家具を移動するには E を長押しして移動を選択し、ホイールで回転、左クリックで確定、右クリックでキャンセルします。

## セーブとロード

インベントリやマップを開いても時間は進みます。中断する場合は Esc でポーズし、「保存してタイトルへ」を選択してください。ブラウザの IndexedDB に最大3スロットのセーブデータを保存できます。

ブラウザや端末を変更する前に、セーブデータを「書き出す」でダウンロードしてください。移行先では「世界を選ぶ」→「取り込む」で空きスロットにインポートします。ポートが違う場合もセーブデータを共有できません。ロードに失敗した場合は、同じスロットの前の世代を選択できます。

## ビルドとテスト

配布用ファイルは `pnpm build` で `dist/` に出力します。`pnpm exec vite preview` でローカルの配布版を起動できます。開発サーバーでは `/samples.html` で描画サンプルを確認できます。

```sh
pnpm check
pnpm build
pnpm test:e2e
```

`pnpm check` は型チェック、lint、フォーマット、Vitest を実行します。Playwright の初回実行前に `pnpm exec playwright install chromium` で Chromium をインストールしてください。既存の Chromium を使う場合は `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` を設定します。設定済みのクラウドでは追加のインストールは不要です。

- [製品仕様](docs/spec.md)と[図版を含むPDF](docs/spec.pdf)で要件を確認できます。
- [設定データと回帰テスト](docs/reference/README.md)で単位、乱数、AI、描画処理を確認できます。
- [テスト手順とリリース条件](docs/acceptance.md)で個別テスト、CI、負荷測定を再現できます。
