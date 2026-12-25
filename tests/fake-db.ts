// oxlint-disable no-unsafe-type-assertion -- 保存の棚が使う機能だけを、本物の型として渡す。
// indexedDB の代役。1つの書き込みは全部残るか全部消えるかのどちらかで、失敗を起こせる。
type Row = { key: string; text: string; sum: string }
type Ask<T> = { result: T; error: unknown; onsuccess?: () => void; onerror?: () => void }
type Work = {
  error: unknown
  oncomplete?: () => void
  onerror?: () => void
  onabort?: () => void
}
const later = (f: () => void) => void Promise.resolve().then(f)

export class FakeDb {
  rows = new Map<string, Row>()
  // 次からの書き込みを、容量が足りない時と同じ形で失敗させる。
  full = false
  // 棚を開けなくする。
  shut = false
  install() {
    const g = globalThis as { indexedDB?: unknown }
    g.indexedDB = {
      open: () => {
        const r: Ask<unknown> & { onupgradeneeded?: () => void } = {
          result: this.db(),
          error: null,
        }
        later(() => {
          if (this.shut) {
            r.error = Error('開けない')
            r.onerror?.()
          } else r.onsuccess?.()
        })
        return r
      },
    }
    return this
  }
  private db() {
    return { createObjectStore: () => undefined, transaction: () => this.work() }
  }
  private work() {
    const next = new Map(this.rows),
      { full } = this
    const t: Work & { objectStore?: () => unknown } = { error: null }
    let open = 0,
      wrote = false
    const ask = <T>(run: () => T) => {
      open++
      const r: Ask<T | undefined> = { result: undefined, error: null }
      later(() => {
        r.result = run()
        r.onsuccess?.()
        // 続けて頼まれる読み書きを待ってから閉じる。
        setTimeout(() => {
          if (--open) return
          if (wrote && full) {
            t.error = Error('容量が足りない')
            t.onabort?.()
            return
          }
          if (wrote) this.rows = next
          t.oncomplete?.()
        })
      })
      return r
    }
    t.objectStore = () => ({
      get: (key: string) => ask(() => structuredClone(next.get(key))),
      getAll: () => ask(() => [...next.values()].map((v) => structuredClone(v))),
      put: (row: Row) => {
        wrote = true
        return ask(() => next.set(row.key, structuredClone(row)))
      },
      delete: (key: string) => {
        wrote = true
        return ask(() => next.delete(key))
      },
    })
    return t
  }
}
