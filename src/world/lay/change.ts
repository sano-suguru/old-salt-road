import type { Door, Lay, Seat, Site } from '../site.ts'

// 離れている間に変わる所を置く道具。
const spot = (o: { x: number; y: number; turn?: number }, a: number, b: number) => {
  const c = Math.cos(o.turn ?? 0),
    n = Math.sin(o.turn ?? 0)
  return { x: o.x + a * c - b * n, y: o.y + a * n + b * c }
}
type Put = readonly [part: string, a: number, b: number, turn?: number, lay?: Lay]
type Come = readonly [kind: string, a: number, b: number, more?: Partial<Seat>]
// 楔を n 本打った後に荒れる所。位置は基準の点から測る。
export function worse(
  s: Site,
  id: string,
  n: number,
  at: { x: number; y: number; turn?: number },
  puts: readonly Put[],
  foes: readonly Come[] = [],
) {
  const turn = at.turn ?? 0
  return s.shift(`stakes/${id}`, at.x, at.y, { stakes: n }, () => {
    for (const [part, a, b, t = 0, lay] of puts) {
      const p = spot(at, a, b)
      s.put(part, p.x, p.y, { turn: turn + t, ...lay })
    }
    foes.forEach(([kind, a, b, more], i) => {
      const p = spot(at, a, b)
      s.seat(
        `stakes/${id}/${i}`,
        kind,
        { ...s.at(p.x, p.y), turn: turn + (more?.turn ?? i * 2.1) },
        {
          ...more,
          turn: turn + (more?.turn ?? i * 2.1),
        },
      )
    })
  })
}
// 戸や窓の脇の壁に付いた、同じ形の血の跡。a は穴の中央から壁に沿って測る。
export function print(s: Site, d: Door, a: number, up: number, inner = false) {
  const c = Math.cos(d.turn),
    n = Math.sin(d.turn),
    out = inner ? -0.17 : 0.17,
    along = d.w / 2 + a
  s.put('wallPrint', d.x + c * along - n * out, d.y + n * along + c * out, {
    z: (d.house?.item.z ?? d.z) + up,
    turn: d.turn + (inner ? Math.PI : 0),
    layer: d.layer,
  })
}
// 布を掛けて並べた遺体。日が経つと、後ろから一つずつ消えて、寝ていた跡だけが残る。
// 二つ目から先は、消えない世界もある。
export function bodies(
  s: Site,
  id: string,
  list: readonly (readonly [x: number, y: number, turn: number])[],
  days: readonly number[],
  texts: readonly string[],
  sign: { x: number; y: number; name: string },
) {
  const r = s.random(`bodies/${id}`),
    gone = days
      .filter((_, i) => !i || r() < 0.7)
      .map((n, i) => s.shift(`bodies/${id}${i}`, sign.x, sign.y, { days: n }))
  list.forEach(([x, y, turn], i) => {
    const flag = gone[list.length - 1 - i]
    s.put('corpseCloth', x, y, { turn, ...(flag ? { when: `!${flag}` } : {}) })
    if (flag) s.put('stainB', x, y, { turn, when: flag })
  })
  texts.slice(0, gone.length + 1).forEach((text, i) => {
    const on = gone[i - 1],
      off = gone[i]
    s.post(`bodies/${id}${i}`, 'sign', sign.name, s.at(sign.x, sign.y), {
      text,
      reach: 2,
      ...(on || off ? { when: [on, off && `!${off}`].filter(Boolean).join('&') } : {}),
    })
  })
}
