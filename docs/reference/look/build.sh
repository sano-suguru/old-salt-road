#!/bin/sh
# 見本の画像を焼き直す。g++（C++20）、Python 3、Pillow が必要。
set -eu
cd "$(dirname "$0")"
mkdir -p out site/img
for n in city folk; do g++ -O3 -march=native -ffast-math -std=c++20 -pthread $n.cpp -o out/$n; done
./out/city out/f0 0
./out/city out/l0 1
./out/city out/i0 2 100 180 480 540
./out/city out/j0 3 100 180 480 540
./out/city out/grid 9
./out/folk out
python3 pack.py
