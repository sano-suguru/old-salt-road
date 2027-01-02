import { isRecord } from '../core/keys.ts'
import type { ClassId, State } from '../sim/state.ts'
import { Broken, check, Old } from './check.ts'

// 保存の棚。枠ごとに、続き（now）と書き留めた記録（mark）を持ち、どちらも一つ前の世代を残す。
export type Kind = 'now' | 'mark'
export type Brief = {
  cls: ClassId
  day: number
  hour: number
  stakes: number
  region: string
  saved: number
  ending?: string
}
type Row = { key: string; text: string; sum: string; brief: Brief }
export type Slot = { id: number; now?: Brief; mark?: Brief; why?: string }
export const slots = 3
const store = 'saves'
const slotLock = (slot: number) => `herzgrab/${slot}`
const sum = (s: string) => {
  let a = 0x811c9dc5
  for (let i = 0; i < s.length; i++) a = Math.imul(a ^ s.charCodeAt(i), 0x01000193)
  return (a >>> 0).toString(16)
}
const wait = <T>(r: IDBRequest<T>) =>
  new Promise<T>((ok, no) => {
    r.onsuccess = () => ok(r.result)
    r.onerror = () => no(r.error ?? Error('保存'))
  })
const done = (t: IDBTransaction) =>
  new Promise<void>((ok, no) => {
    t.oncomplete = () => ok()
    t.onerror = t.onabort = () => no(t.error ?? Error('保存'))
  })
const parse = (text: string, mark: unknown) => {
  if (sum(text) !== mark) throw new Broken('内容が書き換わっている')
  return check(JSON.parse(text))
}
const briefOf = (s: State): Brief => ({
  cls: s.hero.cls,
  day: Math.floor(s.time / 24) + 1,
  hour: s.time % 24,
  stakes: s.stakes.length,
  region: s.region,
  saved: Date.now(),
  ...(s.ending ? { ending: s.ending } : {}),
})
export class Shelf {
  private db: Promise<IDBDatabase> | undefined
  private lock: (() => void) | undefined
  held = 0
  private open() {
    return (this.db ??= new Promise((ok, no) => {
      const r = indexedDB.open('herzgrab', 1)
      r.onupgradeneeded = () => r.result.createObjectStore(store, { keyPath: 'key' })
      r.onsuccess = () => ok(r.result)
      r.onerror = () => {
        this.db = undefined
        no(r.error ?? Error('保存先を開けません'))
      }
    }))
  }
  // 同じ枠を二つのタブで進めると、互いの続きを消し合う。先に開いた方だけが書ける。
  async claim(slot: number): Promise<boolean> {
    this.release()
    if (!navigator.locks) {
      this.held = slot
      return true
    }
    return new Promise((ok) => {
      void navigator.locks.request(slotLock(slot), { ifAvailable: true }, (l) => {
        if (!l) {
          ok(false)
          return undefined
        }
        this.held = slot
        ok(true)
        return new Promise<void>((free) => {
          this.lock = free
        })
      })
    })
  }
  release() {
    this.lock?.()
    this.lock = undefined
    this.held = 0
  }
  // 書き終えてから戻る。前の内容は、一つ前の世代として残す。
  async write(slot: number, kind: Kind, state: State) {
    const text = JSON.stringify(state)
    const row: Row = { key: `${slot}/${kind}`, text, sum: sum(text), brief: briefOf(state) }
    const db = await this.open(),
      t = db.transaction(store, 'readwrite', { durability: 'strict' }),
      s = t.objectStore(store)
    const end = done(t)
    const old = await wait<Row | undefined>(s.get(row.key))
    // 壊れた内容で、無事な前の世代を上書きしない。
    if (old && sum(old.text) === old.sum) s.put({ ...old, key: `${row.key}/old` })
    s.put(row)
    await end
  }
  async read(slot: number, kind: Kind): Promise<{ state: State; older: boolean }> {
    const db = await this.open(),
      s = db.transaction(store).objectStore(store)
    const key = `${slot}/${kind}`
    let why: unknown = new Broken('保存がない')
    const row = await wait<Row | undefined>(s.get(key))
    if (row)
      try {
        return { state: parse(row.text, row.sum), older: false }
      } catch (e) {
        if (e instanceof Old) throw e
        why = e
      }
    const old = await wait<Row | undefined>(s.get(`${key}/old`))
    if (!old) throw why
    return { state: parse(old.text, old.sum), older: true }
  }
  async list(): Promise<Slot[]> {
    const db = await this.open(),
      rows = await wait<Row[]>(db.transaction(store).objectStore(store).getAll())
    const of = (key: string) => rows.find((r) => r.key === key)
    return Array.from({ length: slots }, (_, i) => {
      const id = i + 1,
        out: Slot = { id }
      for (const kind of ['now', 'mark'] as const) {
        const row = of(`${id}/${kind}`) ?? of(`${id}/${kind}/old`)
        if (!row) continue
        out[kind] = row.brief
        try {
          check(JSON.parse(row.text))
        } catch (e) {
          if (e instanceof Old) out.why = `${e.message}のセーブデータなので開けない`
        }
      }
      return out
    })
  }
  async copy(slot: number, from: Kind, to: Kind) {
    const { state } = await this.read(slot, from)
    await this.write(slot, to, state)
  }
  // 確認やファイル選択の間に、別のタブで始めた旅を消さない。
  async changed(slot: Slot) {
    const current = (await this.list()).find((s) => s.id === slot.id)
    return current?.now?.saved !== slot.now?.saved || current?.mark?.saved !== slot.mark?.saved
  }
  async edit(slot: Slot, change: () => Promise<void>): Promise<'busy' | 'changed' | 'done'> {
    const apply = async () => {
      if (await this.changed(slot)) return 'changed' as const
      await change()
      return 'done' as const
    }
    if (!navigator.locks) return apply()
    return navigator.locks.request(slotLock(slot.id), { ifAvailable: true }, (lock) =>
      lock ? apply() : ('busy' as const),
    )
  }
  async remove(slot: number) {
    const db = await this.open(),
      t = db.transaction(store, 'readwrite'),
      s = t.objectStore(store),
      end = done(t)
    for (const k of ['now', 'now/old', 'mark', 'mark/old']) s.delete(`${slot}/${k}`)
    await end
  }
}
// 手元のファイルへの書き出しと読み込み。
export const pack = (s: State) => {
  const text = JSON.stringify(s)
  return JSON.stringify({ herzgrab: 1, sum: sum(text), text })
}
type Packed = { herzgrab: number; text: string; sum?: unknown }
const isPacked = (v: unknown): v is Packed =>
  isRecord(v) &&
  typeof v['herzgrab'] === 'number' &&
  v['herzgrab'] !== 0 &&
  typeof v['text'] === 'string' &&
  v['text'] !== ''
export function unpack(file: string): State {
  let v: unknown
  try {
    v = JSON.parse(file)
  } catch {
    throw new Broken('ファイルの形が違う')
  }
  if (!isPacked(v)) throw new Broken('ファイルの形が違う')
  if (v.herzgrab > 1) throw new Old('新しい版')
  return parse(v.text, v.sum)
}
export { Broken, Old }
