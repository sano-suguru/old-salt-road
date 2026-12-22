import type { Land, Pos, Prop } from '../game/model'
import { InvalidLayout } from './alternative'
import { cartRadius, blocked } from './space'
import { at } from './terrain'

// 北端から南の車道の手前まで続く二本の岩稜。道の上にだけ通行制限を
// 掛けず、歩く人と荷車が同じ切通しで岩・柵の実際の幅を調べる。
const end = (id: string) => (id === 'AB' ? 1350 : 1540)
export function ridge(g: Land, id: string, pass: Pos) {
  const ridgeKey = 'road-' + id + '-4-'
  const forest = id === 'AB'
  for (const dir of [-1, 1]) {
    const length = dir < 0 ? pass.y : end(id) - pass.y
    // 古い柵と坑道の石積みは中央に1.4 mの開口を残す。
    const mouth = 5
    const add = (role: string, name: string, x: number, start: number, stop: number, w: number) => {
      const b: Prop = {
        ...at(x, pass.y + (dir * (start + stop)) / 2),
        id: ridgeKey + role,
        kind: 'stone',
        name,
        w,
        h: stop - start,
        hp: 1,
        items: [],
      }
      g.props.push(b)
    }
    add('edge' + dir, forest ? '尾根の柵' : '崩れた石垣', pass.x, 0.7, mouth, forest ? 0.52 : 0.84)
    const pieces = Math.ceil((length - mouth) / 5.5)
    const span = (length - mouth) / pieces
    // 山腹の屈曲に合わせて節をずらす。岩の肩が常に重なる範囲で曲げる。
    for (let i = 0; i < pieces; i++) {
      const d = span * i
      const shift = Math.sin(d / 87) * 12 + Math.sin(d / 31) * 3
      const x = pass.x + (forest ? dir : -dir) * shift
      const w = 2.9 + Math.sin(x * 0.4 + i * 0.89) * 0.58
      // 離れた獣道にも肩幅の切れ目を残す。
      const notch = i % 23 === 13 ? 1.25 : 0
      add(
        'ridge' + dir + '-' + i,
        forest ? '苔むした岩稜' : '緑青の岩稜',
        x,
        mouth + d + notch,
        mouth + d + span,
        w,
      )
    }
  }
}

// 各部材の当たり判定が連なれば斜めから車輪を入れても抜けられない。
// 直進だけの検査では最初の柵の脇を回り込めてしまう。
export function checkRidge(g: Land, objects: Map<string, Prop>, id: string, pass: Pos) {
  const key = 'road-' + id + '-4-'
  if (blocked(g, pass) || !blocked(g, pass, cartRadius))
    throw new InvalidLayout('切通しの幅が不正 ' + id)
  for (const dir of [-1, 1]) {
    let previous = objects.get(key + 'edge' + dir)
    for (let i = 0; previous?.hp; i++) {
      const next = objects.get(key + 'ridge' + dir + '-' + i)
      if (!next) break
      if (
        Math.abs(next.x - previous.x) > (next.w + previous.w) / 2 ||
        (next.y - previous.y) * dir - (next.h + previous.h) / 2 >= 2 * cartRadius
      )
        throw new InvalidLayout('岩稜に荷車が通る隙間 ' + id)
      previous = next
    }
    if (
      !previous?.hp ||
      Math.abs(previous.y + (dir * previous.h) / 2 - (dir < 0 ? 0 : end(id))) > 0.01
    )
      throw new InvalidLayout('岩稜の欠落 ' + id)
  }
}
