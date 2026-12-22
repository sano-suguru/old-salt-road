import { distance, pos, type Land, type Prop } from '../game/model'
import { canReachBrush, thicket } from '../game/hare'
import { InvalidLayout } from './alternative'
import { worldRoll } from './random'
import { addProp, blocked, nearby } from './space'
import { meadowVersion } from './version'

// 09A・16A。南は果樹畑の外、北は家並みと街道の間。草の密度や飾りを変えても
// 兎の帰る場所と逃げ先を変えず、荷車や他の個体、家の当選位置も動かさない。
export function meadow(g: Land, seed: number) {
  for (const a of g.actors) {
    if (!a.id.startsWith('D-hare')) continue
    const home = a.home
    if (blocked(g, home)) throw new InvalidLayout('兎の巣が塞がっています ' + a.id)
    const draw = (purpose: string, index = 0) =>
      worldRoll(seed, { version: meadowVersion, regionId: 'D', placeId: a.id, purpose, index })
    // 林と同様に、狩った後も巣穴が残る。床や柱を重ねられない。
    addProp(g, {
      ...pos(home),
      id: 'hunt-den-' + a.id + '-trace',
      name: '兎の巣',
      kind: 'sign',
      w: 0.96,
      h: 0.76,
      hp: 1,
      items: [],
    })
    // 接近した人と反対側にも茂みがあるよう、大きく三方に分ける。
    // 幹より手前の下草を目指せること、巣からそこまで歩けることを確かめる。
    const offset = draw('edge') * Math.PI * 2
    for (let i = 0; i < 3; i++) {
      const angle = offset + (i * 2 * Math.PI) / 3 + (draw('tilt', i) - 0.5) * 0.42
      const radius = 4.6 + draw('distance', i) * 2.35
      // 19A。巣に近い側で、四方位から見ても幹の真裏にならない茂みを使う。
      // 方位30度に対して斜め45度の位置から、幹の周りを90度ずつ選ぶ。
      const first = Math.PI / 12
      const side = first + Math.round((angle + Math.PI - first) / (Math.PI / 2)) * (Math.PI / 2)
      const tree: Prop = {
        ...pos(home),
        id: 'D-copse-' + a.id + '-' + i,
        name: '楡',
        kind: 'tree',
        w: 0.4,
        h: 0.4,
        hp: 1,
        angle: side + (draw('side', i) - 0.5) * 0.28,
        items: [],
      }
      // 重なった一本だけ位置を直し、巣も他の茂みも引き直さない。
      const chosen = [radius, 4.6, 5.75, 6.95].find((r) => {
        tree.x = home.x + Math.cos(angle) * r
        tree.y = home.y + Math.sin(angle) * r
        return (
          !nearby(g, tree, 0.6).some((b) => b.hp) &&
          !g.actors.some((v) => distance(v, tree) < 0.8) &&
          canReachBrush(g, home, thicket(tree))
        )
      })
      if (chosen === undefined) throw new InvalidLayout('巣から茂みへ抜けられない ' + tree.id)
      if (chosen !== radius) g.repairs?.push('巣から茂みへの道を補正 ' + tree.id)
      addProp(g, tree)
    }
  }
}
