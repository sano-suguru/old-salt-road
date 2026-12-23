# フォントの記録

画面の文字は、次の2書体から使う字だけを切り出して同梱します。どちらも SIL Open Font License 1.1 で、同梱と切り出しが認められています。ライセンスの全文は `src/ui/fonts/` に置きます。

| 用途 | 書体        | 入手元                                  | 同梱ファイル               |
| ---- | ----------- | --------------------------------------- | -------------------------- |
| 本文 | DotGothic16 | npm の `@fontsource/dotgothic16`（5.x） | `src/ui/fonts/body.woff2`  |
| 題名 | Zen Antique | npm の `@fontsource/zen-antique`（5.x） | `src/ui/fonts/title.woff2` |

- 本文は16画素の格子に合わせた書体です。表示倍率100％では1字が16画素になり、輪郭がぼけません。
- 題名は書体をそのまま使わず、起動時に縁を欠けさせ、蝋の滴を足した画像にします（`src/ui/cover.ts` の `wordmark`）。
- 文章を変えたら `pnpm fonts` で切り出し直します。`tests/fonts.test.ts` は、使う字の不足と、切り出し直しの忘れを検出します。
