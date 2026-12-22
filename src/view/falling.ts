import type { Prop } from '../game/model'
import type { Paint } from './paint'
import { noise } from './palette'

// 軒下の人物を隠さないよう、梁と縁の瓦から落とす。age=0 が損傷の確定時刻。
export function falling(p: Paint, b: Prop, age: number, limit: number) {
  if (limit <= 0 || age > 1.47) return 0
  const stone = b.id.startsWith('roost-') && b.name !== '厩'
  const columns = Math.max(2, Math.ceil(b.w / 0.8))
  const strips = b.h > 2 ? 3 : 2
  const total = columns * strips
  const fall = Math.max(0, Math.min(1, 1 + age / 0.69))
  const after = Math.max(0, age)
  let count = 0
  for (let i = 0; i < total && count < limit; i++) {
    const col = i % columns,
      row = Math.floor(i / columns)
    const r = noise(i + b.x, b.y),
      s = noise(b.x, b.y + i + 55)
    const life = Math.min(1, Math.max(0, (1.025 + 0.44 * r - after) * 3.6))
    if (!life) continue
    const u = ((col + 0.5) / columns - 0.5) * b.w,
      v = ((row + 0.5) / strips - 0.5) * b.h
    const arc = (r - 0.5) * 0.31 * fall
    const drift = Math.min(0.33, after)
    const x = b.x + u + arc + drift * (s - 0.5) * 1.45
    const y = b.y + v + (s - 0.5) * 0.18 * fall + drift * (r - 0.5)
    const z =
      0.082 +
      (0.45 + 2.03 * (1 - fall * fall) - 0.45 * fall) * (1 + 0.12 * s) +
      Math.max(0, after * (1.35 + 1.8 * r) - after * after * 6)
    const timber = !stone || row === 0
    const width = (b.w / columns) * (0.65 + 0.27 * s) * life
    const depth = timber ? 0.153 : 0.365 + 0.166 * r
    const color = timber ? (i % 2 ? 0x996037 : 0x633d29) : i % 2 ? 0x666368 : 0x908778
    p.box(x, y, z, width, depth * life, 0.137 * life, color, 0, arc * 4 + drift * (r - 0.5) * 2)
    count++
  }
  return count
}
