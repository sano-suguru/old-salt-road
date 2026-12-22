import type { Land, Prop } from '../game/model'

export const patchStrength = 4

export function isPatch(b: Prop) {
  return b.kind === 'stone' && b.name === '補修壁'
}

// 門楼の基礎は一枚岩。詰所・兵舎と被災した建物には、旧裏口を塞いだ石積みが残る。
// 幅1.4 mの旧開口を使い、扉、角石、施錠区画や家具に重ねない。
export function masonry(g: Land) {
  const stone = new Map(
    g.houses
      .filter((h) => ['兵舎', '塔', '詰所', '炉屋', '門楼'].includes(h.name))
      .map((h) => [h.id, h]),
  )
  for (const b of g.props) {
    if (b.kind !== 'wall' || !b.house) continue
    const h = stone.get(b.house)
    if (!h) continue
    const patch =
      b.x === h.x &&
      b.w === 1.4 &&
      h.name !== '門楼' &&
      (h.name === '兵舎' || h.name === '詰所' || h.history === 'raid')
    b.kind = 'stone'
    b.name = patch ? '補修壁' : '石壁'
    b.hp = patch ? patchStrength : 1
  }
}
