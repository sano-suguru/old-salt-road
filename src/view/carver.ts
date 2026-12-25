import { bodies, stock, type Subject } from '../body/index.ts'
import type { Carved, Order } from './carver.worker.ts'

// 体の断面を先に頼んでおく窓口。揃うまで、その体は描かない。
export class Carver {
  private hand = new Worker(new URL('./carver.worker.ts', import.meta.url), { type: 'module' })
  private next = 1
  private state = new Map<string, 'wait' | 'ready'>()
  private keys = new Map<number, string>()
  constructor() {
    this.hand.onmessage = (e: MessageEvent<Carved>) => {
      stock(e.data.goods)
      const key = this.keys.get(e.data.id)
      if (key) this.state.set(key, 'ready')
      this.keys.delete(e.data.id)
    }
  }
  // 種類と個体ごとに一度だけ頼む。断面が手元にあれば true。
  ready(s: Subject) {
    if (!bodies[s.kind]) return false
    const key = `${s.kind}/${s.seed}/${s.right?.item ?? ''}/${s.left?.item ?? ''}/${s.back?.item ?? ''}/${s.vein ?? ''}/${s.form?.['risen'] ?? ''}`
    const old = this.state.get(key)
    if (old) return old === 'ready'
    this.state.set(key, 'wait')
    const id = this.next++
    this.keys.set(id, key)
    const { kind, seed, right, left, back, vein, bag, size, lost, form } = s
    const state = Object.fromEntries(
      Object.entries({ right, left, back, vein, bag, size, lost, form }).filter(
        ([, v]) => v !== undefined,
      ),
    )
    this.hand.postMessage({ id, kind, seed, state } satisfies Order)
    return false
  }
  get busy() {
    return this.keys.size
  }
  close() {
    this.hand.terminate()
  }
}
