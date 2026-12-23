import type { Player } from '../game/model'

// 上着を替えても残るのは麻服の色と首回り。再出発の粗衣は、四人とも着古した別の布でできている。
const clothes = {
  従士: { linen: 0x4c4a4d, trim: 0x6e3528, skin: 0xb08d74, hair: 0x43281c },
  弓兵: { linen: 0x4d5140, trim: 0x3c4336, skin: 0xa98871, hair: 0x2c241d },
  工兵: { linen: 0x6c5a40, trim: 0x6a4a30, skin: 0xa07c62, hair: 0x3a2318 },
  修道騎士: { linen: 0x333236, trim: 0x7a7468, skin: 0xb79a85, hair: 0x86714f },
}
const rags = {
  従士: { linen: 0x7d6a5a, trim: 0x5e352b },
  弓兵: { linen: 0x676a52, trim: 0x47493a },
  工兵: { linen: 0x86704c, trim: 0x5d4029 },
  修道騎士: { linen: 0x6f6d6c, trim: 0x4b4a4c },
}
export function outfit(a: Pick<Player, 'job' | 'items' | 'hp'>) {
  const body = a.items.find((s) => s.slot === 'body')?.item
  // 死亡時に荷を落としたら元の職の布地を残し、再出発で粗衣にする。
  const rough = body !== 'linen' && a.hp > 0
  const shirt = rough ? { ...clothes[a.job], ...rags[a.job] } : clothes[a.job]
  const armor = a.items.find((s) => s.slot === 'armor' && s.wear !== 0)?.item
  const helmet = a.items.some((s) => s.slot === 'head' && s.wear !== 0)
  const boots = a.items.some((s) => s.slot === 'feet')
  const cloth =
    armor === 'coat'
      ? a.job === '修道騎士'
        ? 0x5f5a50
        : a.job === '従士'
          ? 0x3d434c
          : shirt.linen
      : shirt.linen
  return { ...shirt, rough, armor, helmet, boots, cloth }
}
