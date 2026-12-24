# 人物の見本

主人公「楔打ち」のうち、苦行の巡礼者の姿をスプライトスタッキングで表示します。人体の形と布の垂れ方をBlenderで作り、高さごとの断面に切って積みます。

## 作り方

1. `python3 -m venv` で環境を作り、`pip install bpy` を実行します。
2. [MPFB](https://extensions.blender.org/add-ons/mpfb/) を取得し、`BLENDER_USER_RESOURCES` に空のフォルダを指定して `setup.py <zip>` を実行します。人体の素材はCC0です。
3. `build.sh <Python> <フォルダ>` を実行します。布の計算結果は `out/cache` に残り、次から再利用します。
4. `site` を `python3 -m http.server` で開きます。

## ファイル

- `body.py`、`pose.py`: 人体、姿勢、指の握り。
- `dress.py`: 布、革、帯、髪、金具を作る部品。
- `chr.py`、`pilgrim.py`: 共通の手順と、巡礼者の衣装。
- `points.py`、`vox.py`: 表面を点にし、色の系列、明るさ、面の向き、隅の陰を持つ断面にします。
- `site/stack.js`: 断面を積み、光と影を画素ごとに付けます。

## 合格の基準

- 影絵だけで、人の体つきと、どの人物かが分かること。
- 13〜15世紀の服、道具、信仰から衣装を組み立てること。大きな肩鎧や誇張した武器を使わないこと。
- 姿勢に重心があり、左右対称に立たせないこと。
