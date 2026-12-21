# 旧塩街道

PC ブラウザ向けの一人用ゲームの開発環境です。現在は WebGL 2 で仕様書20Cの画素見本5枚を表示できます。右上の選択欄で松明、着水、火花、血痕、煙を切り替えます。ゲーム本体は未実装です。

## 起動

[.node-version](.node-version) の Node.js 26 LTS と `package.json` 指定の pnpm 12.30.1 を使います。設定済みの Codex クラウドでは、シェルごとに `. /workspace/.old-salt-road-tools/activate` を実行してください。

リポジトリ直下で次のコマンドを実行し、Vite が表示するアドレスを開きます。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

## 開発コマンド

| コマンド            | 内容                                                                   |
| ------------------- | ---------------------------------------------------------------------- |
| `pnpm check`        | 型、lint、整形、単体テストを順番に確認                                 |
| `pnpm typecheck`    | TypeScript strict、添字アクセス、オプションプロパティの型検査          |
| `pnpm lint`         | Oxlint による型情報を使った検査                                        |
| `pnpm format`       | Oxfmt でコードを整形                                                   |
| `pnpm format:check` | ファイルを書き換えずに整形を確認                                       |
| `pnpm test`         | Vitest でゲームのロジック、描画計算、設定データを検査                  |
| `pnpm test:e2e`     | Playwright で WebGL 2 の画素を確認。ポート5174で Vite を自動起動・終了 |
| `pnpm build`        | Vite で `dist/` に出力                                                 |

GitHub Actions は push とプルリクエストで `pnpm check`、`pnpm build`、`pnpm test:e2e` を実行します。

ブラウザ検査をローカルで初めて実行する場合は `pnpm exec playwright install chromium` で Chromium を用意します。インストール済みの Chromium を使う場合は `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` に実行ファイルのパスを指定します。設定済みのクラウドでは追加インストールは不要です。

[製品仕様](docs/spec.md) · [設定データと回帰テスト](docs/reference/README.md)
