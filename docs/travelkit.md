# 盾を背負う、鎖帷子に着替える（05・06A・10・10A・24節）

石橋村で木盾を外す前に「移動後 7.3 kg」と表示された。外しても木盾は背に残り、実際の総重量は10.5 kgのままだった。7.3 kgになるのは地面に置いたときだけ。装備で動く品と、荷物を手放した場合の重量を分けて示した。

## 持ち替えと受け渡し

種518、640×360、表示150％。従士の支給品で木盾を外し、片手剣を背に収められないことを確認。上着を脱ぐ前に麻服だけを地面へ置くことも、肌着を戻さずに上着を着ることもできなかった。次に施療の備蓄の前へ移し、下表の状況を作った。左の画像は `a286419`、右は変更後。装備、受け渡し、持ち替えは実際のキーとボタンで操作した。

| 操作                                       | 変更前                                                                                 | 変更後                                                                                                              |
| ------------------------------------------ | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| 松明を点けたまま背の木盾を選ぶ             | [装備と預ける操作](screenshots/travelkit-torch-old.webp)                               | [副手の松明が袋へ移ると再点火できない](screenshots/travelkit-torch.webp)                                            |
| 鎖帷子を取るか決める                       | [重量と耐久](screenshots/travelkit-mail-old.webp)                                      | [上着の軽減3と防寒、鎖帷子の軽減7と足音を比較](screenshots/travelkit-mail.webp)                                     |
| 取った鎖帷子に着替える                     | [移動後11 kg](screenshots/travelkit-replace-old.webp)                                  | [上着は袋へ。装備後も18 kg。11 kgは預けるか置く場合](screenshots/travelkit-replace.webp)                            |
| 弓兵が短弓を構えて松明を選ぶ               | [副手を空けるよう求められ、点火も押せる](screenshots/travelkit-blocked-torch-old.webp) | [短弓で両手がふさがり、点火も装備も不可。Rで小刀に持ち替えると点火できる](screenshots/travelkit-blocked-torch.webp) |
| 鎖帷子2着を運ぶ従士が鉄兜をShift＋クリック | [上限の通知だけ残り選択が解除される](screenshots/travelkit-overweight-shift-old.webp)  | [鉄兜を選んだまま取得後26.1 kgと表示。布1枚を預けると26 kgで取れる](screenshots/travelkit-overweight-shift.webp)    |

備蓄に鎖帷子、短弓、破損した小盾、鉄兜を試験用に追加した。松明は従士には点灯中の一本、弓兵には新品を追加した。点灯中の一本をShift＋クリックしたときも、消す前に選択して再点火できないことを知らせる。預けた場合と地面に置いた場合の通知も区別した。

防具の直撃軽減、通常の盾受けの角度と持久消費は戦闘判定と表示で同じ値を参照する。破損している品には性能の代わりに補修の案内を出す。装備中の品と肩袋・収納・登録欄のいずれでも破損を文字で示す。攻撃、耐久消費、修理、収納容量と保存の規則は変えていない。

## 最終枠を使う持ち替え

弓兵、640×360、表示125％。小刀と盾を構え、袋には予備の壊れた小刀と砥石を追加した。[短弓を選んだところ](screenshots/travelkit-bow-preview.webp)と[Rで実際に持ち替えたところ](screenshots/travelkit-bow.webp)を照合。主手にあった耐久20の小刀は袋、木盾は背に移った。袋は8枠すべてを使い、総重量は7.74 kg。手仕事で破損した方を選び、修理を中断して最後の砥石が残ることも確認した。

## 再検査

- `docker-init -s -- pnpm queue --cpu test:quick tests/swap.test.ts tests/items.test.ts tests/pantry.test.ts tests/unarmed.test.ts tests/woodpile.test.ts tests/duels.test.ts tests/combat.test.ts tests/life.test.ts tests/costumes.test.ts` は110件成功。共有環境の待ち84.44秒、本体46.28秒。
- `docker-init -s -- pnpm queue --turns test:look travelkit.gallery.ts swap.gallery.ts` で再現できる。開発版Chromiumで各ファイルを個別に実行し、2件成功。前者は待ち106.92秒、撮影73.46秒。後者は待ち25.58秒、撮影28.79秒。品物確認の対象に加えた。
- 初回は小画面の詳細が約9.9 pxだった。細い行間を詰めて約10.9 pxに上げ、表示150％の7場面でパネル、装備8欄、詳細と操作の縦横のはみ出しを1 px以内に収めた。比較画像はChromiumの画面を等倍の可逆WebPにし、変換前後のRGBA画素が一致した。配布版全体や実機の性能はこの撮影では測っていない。
