import { wrap } from '../../../core/math.ts'

// 先頭に引かれて付いてくる背骨。節の長さを保ったまま、前の節の跡をたどる。
export type Link = { x: number; y: number }
export function follow(
  links: Link[],
  head: Link,
  facing: number,
  lengths: readonly number[],
  bend: number,
) {
  const first = links[0]
  if (!first || Math.hypot(first.x - head.x, first.y - head.y) > 2) {
    // 初めて見た時と、地域を移った時は、まっすぐ後ろへ伸ばす。
    links.length = 0
    let { x, y } = head
    links.push({ x, y })
    for (const n of lengths) {
      x -= Math.cos(facing) * n
      y -= Math.sin(facing) * n
      links.push({ x, y })
    }
    return
  }
  links[0] = { x: head.x, y: head.y }
  let way = facing
  lengths.forEach((n, i) => {
    const a = links[i]!,
      b = links[i + 1]!
    const to = Math.atan2(a.y - b.y, a.x - b.x)
    const off = wrap(to - way)
    way += Math.max(-bend, Math.min(bend, off))
    links[i + 1] = { x: a.x - Math.cos(way) * n, y: a.y - Math.sin(way) * n }
  })
}
