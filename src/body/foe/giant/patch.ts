import { mottle, type Field, type Layer } from '../../core/sculpt.ts'
import { shade, type Ramp } from './ink.ts'
import { crag } from './rock.ts'
import { bald, weave } from './skin.ts'

// 仕立屋と、縫い合わせた遺体に共通の布と皮。
export const cloths = {
  teal: [0x101418, 0x3a4542, 0x7c877c],
  ochre: [0x15100f, 0x57432c, 0x9c8058],
  linen: [0x1c1a20, 0x77705f, 0xcfc4a4],
  drab: [0x121017, 0x3d3636, 0x7e7264],
  rust: [0x140e11, 0x45302a, 0x785542],
} as const satisfies Record<string, Ramp>
export const skins = {
  pale: [0x211c25, 0x8b8072, 0xe6dabf],
  grey: [0x191822, 0x5f605f, 0xb0a998],
  dark: [0x17131b, 0x4a3f3b, 0x84715f],
} as const satisfies Record<string, Ramp>
export const thread: Ramp = [0x100a0c, 0x40221f, 0x80503f]
type Piece = { ramp: Ramp; skin?: boolean }
// 大きさの違う切れ端を縫い合わせた面。継ぎ目には、粗い縫い目が残る。
export function patched(
  field: Field,
  pieces: readonly Piece[],
  seed: number,
  size = 0.34,
  base = 0.5,
  fine = 3.4,
): Layer {
  const { rock, plate } = crag(field, size, seed, 0.03, 0.022)
  const inks = pieces.map((p, i) =>
    p.skin ? bald(p.ramp, seed + i, base, fine) : weave(p.ramp, seed + i, base, 0, fine),
  )
  return {
    field: rock,
    ink: (x, y, z, d) => {
      if (plate.edge < 0.014)
        return shade(thread, mottle(x, y, z, 15, seed + 9) > 0.5 ? 0.85 : 0.12)
      return inks[Math.min(inks.length - 1, Math.floor(plate.id * inks.length))]!(x, y, z, d)
    },
  }
}
