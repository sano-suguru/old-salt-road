# 見た目の見本

作り直しの見た目を決めるために作った、歩ける見本です。ゲーム本体のコードではなく、この形のまま組み込む前提でもありません。

- `city.cpp` と `folk.cpp` は、街と人物の形を1画素ずつの色・法線・高さ・遮蔽・発光に焼きます。向きは固定です。
- `site/game.js` は、焼いた画像に WebGL2 で光、影、霧、雨だけを当てます。
- 主人公は同じ職の3つの姿（男、女、中性）です。`folk pose` で選択画面の立ち絵を焼きます。
- 画像は Git に入れていません。次の手順で焼き直します。

```sh
sh docs/reference/look/build.sh
python3 -m http.server 5299 --directory docs/reference/look/site
```
