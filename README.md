# HERZGRAB

中世ヨーロッパ風の島を舞台にした、1人用のサバイバルホラーです。島に送られた罪人となり、死者を起き上がらせる地の底の鼓動を止めるため、4本の巨大な楔を打ち直します。開発中です。

![夜の村で死者と向き合う聖堂騎士](docs/screenshots/village-fight.png)

## 起動

[Node.js 26](.node-version)、[pnpm](package.json)、WebGL 2 と IndexedDB に対応するブラウザを使います。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

`pnpm dev` は、最初に建物、小物、草木の形を計算して `public/packs/` に書き出します。初回は4コアのPCで8分ほどかかり、次からは変えた部品だけを計算します。終わると表示されるURLをブラウザで開きます。

## ビルドとテスト

```sh
pnpm check
pnpm build
pnpm test:e2e
```

配布用のファイルは `dist/` にできます。`pnpm exec vite preview` で手元で開けます。`pnpm test:e2e` は Chromium を使います。初回は `pnpm exec playwright install chromium` を実行するか、`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` に手元の Chromium の場所を設定します。

画面を撮るには、ブラウザで場面を選ぶ `pnpm studio` か、`pnpm shot` を使います。紹介動画は `pnpm trailer` で作ります。`pnpm shot --help` と `pnpm trailer --help` で使い方を表示します。

撮影結果を変更前後で見比べるには `node scripts/compare.ts --help`、開発からマージ後のCI成功までにかかった時間を調べるには `node scripts/lead.ts --help` で手順を確認できます。

設計で守ることは [docs/design.md](docs/design.md) にあります。
