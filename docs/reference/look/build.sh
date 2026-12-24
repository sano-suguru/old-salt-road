#!/bin/sh
# 見本の画像を焼き直す。g++（C++20）、Python 3、Pillow が必要。引数で city か folk だけに絞れる。
set -eu
cd "$(dirname "$0")"
mkdir -p out site/img
what=${1:-all}
if [ "$what" != folk ]; then
  g++ -O3 -march=native -ffast-math -std=c++20 -pthread city.cpp -o out/city
  ./out/city out/f0 0
  ./out/city out/l0 1
  ./out/city out/i0 2 100 180 480 540
  ./out/city out/j0 3 100 180 480 540
  ./out/city out/grid 9
fi
if [ "$what" != city ]; then
  g++ -O3 -march=native -ffast-math -std=c++20 -pthread folk.cpp -o out/folk
  ./out/folk out
  ./out/folk out pose
fi
python3 pack.py
