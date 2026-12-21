import type { Game, Pos } from '../game/model'

// 補間のための直前位置はセーブに含めない。階移動・復活などの飛びは補間しない。
export class Motion {
  private previous = new Map<string, Pos>()
  clear() {
    this.previous.clear()
  }
  capture(g: Game) {
    this.record(g.player)
    for (const a of g.actors)
      if (
        a.floor === g.player.floor &&
        Math.abs(a.x - g.player.x) <= 68 &&
        Math.abs(a.y - g.player.y) <= 68
      )
        this.record(a)
  }
  private record(a: Pos & { id: string }) {
    const p = this.previous.get(a.id)
    if (p) {
      p.x = a.x
      p.y = a.y
      p.floor = a.floor
    } else this.previous.set(a.id, { x: a.x, y: a.y, floor: a.floor })
  }
  sample(a: Pos & { id: string }, alpha: number) {
    const p = this.previous.get(a.id)
    if (!p || p.floor !== a.floor || Math.abs(p.x - a.x) > 0.5 || Math.abs(p.y - a.y) > 0.5)
      return a
    return { x: p.x + (a.x - p.x) * alpha, y: p.y + (a.y - p.y) * alpha, floor: a.floor }
  }
}

// 22B節。遅延は捨てる前の値を記録し、画質だけを調整する。
export class Budget {
  level = 0
  private stable = 0
  private elapsed = 0
  private samples: number[] = []
  reset() {
    this.elapsed = 0
    this.stable = 0
    this.samples.length = 0
  }
  measure(ms: number) {
    this.samples.push(ms)
    this.elapsed += ms
    if (this.elapsed < 2000) return
    const values = this.samples.toSorted((a, b) => a - b)
    const p95 = values[Math.ceil(values.length * 0.95) - 1]!
    if (p95 > 18) {
      this.stable = 0
      this.level = Math.min(3, this.level + 1)
    } else {
      this.stable += this.elapsed
      if (this.stable >= 10000) {
        this.level = Math.max(0, this.level - 1)
        this.stable = 0
      }
    }
    this.samples.length = 0
    this.elapsed = 0
  }
}
