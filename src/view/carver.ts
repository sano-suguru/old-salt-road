import { bodies, stock, type Subject } from '../body/index.ts'
import type { Carved, Order } from './carver.worker.ts'

// 体の断面を先に頼んでおく窓口。揃うまで、初めての体は描かず、持ち替えた体は前の持ち物のまま描く。
export class Carver {
  private hand = new Worker(new URL('./carver.worker.ts', import.meta.url), { type: 'module' })
  private next = 1
  private state = new Map<string, 'wait' | 'ready'>()
  private keys = new Map<number, string>()
  private last = new Map<string, Pick<Subject, 'right' | 'left' | 'back' | 'vein'>>()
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
    const key = `${s.kind}/${s.seed}/${s.right?.item ?? ''}/${s.left?.item ?? ''}/${s.back?.item ?? ''}/${s.vein ?? ''}/${s.form?.['risen'] ?? ''}/${s.form?.['leg'] ?? ''}${s.form?.['lame'] ?? ''}${s.form?.['cured'] ?? ''}`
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
  // 今描ける姿。持ち替えた物の断面を待つ間に、体が消えないようにする。
  shown(s: Subject): Subject | undefined {
    const who = `${s.kind}/${s.seed}`
    if (this.ready(s)) {
      const { right, left, back, vein } = s
      this.last.set(who, {
        ...(right && { right }),
        ...(left && { left }),
        ...(back && { back }),
        ...(vein !== undefined && { vein }),
      })
      return s
    }
    const old = this.last.get(who)
    if (!old) return undefined
    const { right: _r, left: _l, back: _b, vein: _v, ...rest } = s
    return { ...rest, ...old }
  }
  get busy() {
    return this.keys.size
  }
  close() {
    this.hand.terminate()
  }
}
