#!/bin/bash
# 使い方: build.sh <bpyを入れたPython> <MPFBを入れたフォルダ>
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p out/cache
BLENDER_USER_RESOURCES=$2 "$1" -I chr.py "$PWD" "$PWD/out" 1
python3 -I vox.py 1 out site &
python3 -I vox.py 1 out site g &
python3 -I vox.py 1 out site f &
wait
