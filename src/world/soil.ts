import { tableOf } from '../core/keys.ts'

// 地面の材。番号は塗りの重みの並びに使う。足音、速さ、隠れやすさ、足跡も材で変える。
export const soils = [
  'earth',
  'grass',
  'cobble',
  'mud',
  'rock',
  'sand',
  'ash',
  'flesh',
  'bone',
  'straw',
  'leaves',
  'flower',
  'tile',
  'reeds',
  'wild',
  'gore',
  'heath',
] as const
export type Soil = (typeof soils)[number]
export const soil = tableOf(soils, (_, i) => i)
export const kinds = soils.length
// going は歩く速さの倍率、noise は足音の届く倍率、cover はしゃがんだ時の隠れやすさ、mark は足跡の濃さ、keep は足跡が残る時間。
export const ways: Record<
  Soil,
  { going: number; noise: number; cover: number; mark: number; keep: number; stuff: string }
> = {
  earth: { going: 1, noise: 0.85, cover: 0, mark: 0.35, keep: 2, stuff: 'earth' },
  grass: { going: 0.98, noise: 0.7, cover: 0.12, mark: 0.15, keep: 0, stuff: 'grass' },
  cobble: { going: 1.05, noise: 1.25, cover: 0, mark: 0.05, keep: 0, stuff: 'stone' },
  mud: { going: 0.76, noise: 1, cover: 0, mark: 1, keep: 6, stuff: 'mud' },
  rock: { going: 0.95, noise: 1.1, cover: 0, mark: 0, keep: 0, stuff: 'stone' },
  sand: { going: 0.9, noise: 0.8, cover: 0, mark: 0.7, keep: 1.4, stuff: 'earth' },
  ash: { going: 0.95, noise: 0.55, cover: 0, mark: 0.9, keep: 3, stuff: 'earth' },
  flesh: { going: 0.85, noise: 0.6, cover: 0, mark: 0.3, keep: 0.25, stuff: 'flesh' },
  bone: { going: 1, noise: 1.35, cover: 0, mark: 0, keep: 0, stuff: 'bone' },
  straw: { going: 0.88, noise: 1.15, cover: 0.3, mark: 0.3, keep: 1, stuff: 'straw' },
  leaves: { going: 0.95, noise: 1.35, cover: 0.1, mark: 0.1, keep: 0, stuff: 'leaves' },
  flower: { going: 0.95, noise: 0.6, cover: 0.2, mark: 0.3, keep: 1.2, stuff: 'grass' },
  tile: { going: 1.05, noise: 1.3, cover: 0, mark: 0.05, keep: 0, stuff: 'stone' },
  reeds: { going: 0.7, noise: 1.2, cover: 0.85, mark: 0.2, keep: 0, stuff: 'grass' },
  wild: { going: 0.82, noise: 1, cover: 0.7, mark: 0.2, keep: 0, stuff: 'grass' },
  heath: { going: 0.92, noise: 1.05, cover: 0.45, mark: 0.15, keep: 0, stuff: 'grass' },
  gore: { going: 0.95, noise: 1, cover: 0, mark: 0.6, keep: 0.6, stuff: 'mud' },
}
