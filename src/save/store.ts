import design from '../../data/design.json'
import { region, type Game, type Job } from '../game/model'
import { parse, checkWorld, checkVersion, Unsupported } from './check'
export { parse }

type Head = Pick<Game, 'schemaVersion' | 'generatorVersion' | 'seed' | 'time'> & {
  slot: number
  job: Job
  region: string
  saved: number
  current: number
  previous: boolean
  revision?: string
}
// 枠番号とシードが同じでも、別タブの保存や削除・再作成を上書きしない。
// 読込時の世代はプレイ中の世界に紐付け、書き出す地図には混ぜない。
const sessions = new WeakMap<Game, Map<number, string>>()
const selections = new Map<number, string>()
const revision = (h: Head) => h.revision ?? [h.saved, h.current, h.seed].join('/')
function conflict() {
  return new Error(
    '別の画面で保存枠が変更されています。プレイ中の世界は書き出してから、保存枠を選び直してください。',
  )
}
function remember(g: Game, slot: number, id: string) {
  const seen = sessions.get(g) ?? new Map<number, string>()
  seen.set(slot, id)
  sessions.set(g, seen)
}
function checkHead(h: Head, slot: number) {
  checkVersion(h)
  if (h.slot !== slot || (h.current !== 0 && h.current !== 1) || typeof h.previous !== 'boolean')
    throw new Error('保存枠の世代情報が不正です。')
}
function decode(source: string, h: Head, previous = false) {
  const g = parse(source)
  if (
    g.seed !== h.seed ||
    g.generatorVersion !== h.generatorVersion ||
    (!previous && (g.time !== h.time || g.player.job !== h.job))
  )
    throw new Error('世界と保存枠の記録が一致しません。')
  return g
}
function checkSlot(slot: number) {
  if (!Number.isInteger(slot) || slot < 1 || slot > 3) throw new RangeError('保存枠は1〜3です。')
}

function failure(reason: unknown) {
  if (reason instanceof DOMException && reason.name === 'QuotaExceededError')
    return new Error('空き容量が足りません。世界を書き出してから空きを増やしてください。')
  if (reason instanceof Error && !(reason instanceof DOMException)) return reason
  return new Error('保存領域を利用できません。ブラウザの設定を確認してください。')
}

let opened: Promise<IDBDatabase> | undefined
function open() {
  opened ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('old-salt-road', 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore('heads')
      request.result.createObjectStore('worlds')
    }
    request.addEventListener('error', () => reject(request.error))
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => {
        db.close()
        opened = undefined
      }
      db.addEventListener('close', () => {
        opened = undefined
      })
      resolve(db)
    }
  }).catch((err: unknown) => {
    opened = undefined
    throw failure(err)
  })
  return opened
}

// 同じ2ストアに対する書込はIndexedDBが別タブも含めて直列化する。
// putの成功後にもトランザクション全体が失敗しうるため、完了通知を待つ。
async function transaction<T>(
  mode: IDBTransactionMode,
  run: (
    heads: IDBObjectStore,
    worlds: IDBObjectStore,
    done: (result: T) => void,
    abort: (reason: unknown) => void,
  ) => void,
): Promise<T> {
  const db = await open()
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(['heads', 'worlds'], mode, { durability: 'strict' })
    let result: T
    let reason: unknown
    tx.oncomplete = () => resolve(result)
    tx.addEventListener('abort', () => reject(failure(reason ?? tx.error)))
    try {
      run(
        tx.objectStore('heads'),
        tx.objectStore('worlds'),
        (value) => {
          result = value
        },
        (error) => {
          reason = error
          tx.abort()
        },
      )
    } catch (error) {
      reason = error
      tx.abort()
    }
  })
}

export function probe() {
  return transaction<void>('readwrite', (_heads, worlds, done) => {
    worlds.put(1, 'probe')
    worlds.delete('probe')
    done()
  })
}

function describe(slot: number, g: Game) {
  const name = design.regions.find((r) => r.id === region(g.player))!.name
  const { schemaVersion, generatorVersion, seed, time } = g
  return {
    slot,
    revision: crypto.getRandomValues(new Uint32Array(4)).join('-'),
    schemaVersion,
    generatorVersion,
    seed,
    time,
    job: g.player.job,
    region: name,
    saved: Date.now(),
  }
}

// 世代情報だけが失われたときは保存本体を動かさず、検査できた最新tickを指す。
// 新しい版が混ざる場合と、同じ世界か判断できない場合はどちらも書き換えない。
function recover(slot: number, copies: (string | undefined)[]) {
  let latest: Head | undefined
  let tick = -1
  for (const [current, source] of copies.entries()) {
    if (source === undefined) continue
    let g: Game
    try {
      g = parse(source)
    } catch (e) {
      if (e instanceof Unsupported) return undefined
      continue
    }
    if (latest) {
      if (latest.seed !== g.seed || latest.generatorVersion !== g.generatorVersion) return undefined
      if (tick >= g.tick) {
        latest.previous = true
        continue
      }
    }
    latest = { ...describe(slot, g), current, previous: !!latest }
    tick = g.tick
  }
  return latest
}
// 保存できない環境でも、読める記録を外部へ退避する。
export function readOnlyList() {
  return transaction<Head[]>('readonly', (heads, _worlds, done) => {
    const request: IDBRequest<Head[]> = heads.getAll()
    request.onsuccess = () => done(request.result)
  })
}
export async function list() {
  const entries = await transaction<Head[]>('readwrite', (heads, worlds, done) => {
    const request: IDBRequest<Head[]> = heads.getAll()
    request.onsuccess = () => {
      const result = request.result
      for (const slot of [1, 2, 3]) {
        if (result.some((h) => h.slot === slot)) continue
        const first: IDBRequest<string | undefined> = worlds.get([slot, 0])
        const second: IDBRequest<string | undefined> = worlds.get([slot, 1])
        second.onsuccess = () => {
          const repaired = recover(slot, [first.result, second.result])
          if (!repaired) return
          heads.put(repaired, slot)
          result.push(repaired)
        }
      }
      // transactionは全リクエストの完了後にこの配列を返す。
      done(result)
    }
  })
  selections.clear()
  for (const h of entries) selections.set(h.slot, revision(h))
  return entries.toSorted((a, b) => b.saved - a.saved)
}

// 直近に検査した1件だけ保持する。別タブによる書換や破損なら必ず再検査。
let verified: string | undefined
export async function save(slot: number, g: Game, requireEmpty = false) {
  checkSlot(slot)
  // 最初のawaitより前に、呼び出されたtickだけを切り取る。
  checkWorld(g)
  const source = JSON.stringify(g)
  const metadata = describe(slot, g)
  await transaction<void>('readwrite', (heads, worlds, done, abort) => {
    function write(current: number, previous: boolean) {
      try {
        worlds.put(source, [slot, current])
        heads.put({ ...metadata, current, previous } satisfies Head, slot)
        done()
      } catch (error) {
        abort(error)
      }
    }
    const read: IDBRequest<Head | undefined> = heads.get(slot)
    read.onsuccess = () => {
      const head = read.result
      const base = sessions.get(g)?.get(slot)
      if (!head) {
        if (base !== undefined && !requireEmpty) {
          abort(conflict())
          return
        }
        // 参照先だけ失われた枠を空き扱いにして残る本体を潰さない。
        const old = worlds.getKey(IDBKeyRange.bound([slot, 0], [slot, 1]))
        old.onsuccess = () => {
          if (old.result !== undefined)
            abort(
              new Error('この枠には世代情報を失った記録が残っています。別の枠を選んでください。'),
            )
          else write(0, false)
        }
        return
      }
      try {
        checkHead(head, slot)
      } catch (error) {
        abort(error)
        return
      }
      if (
        requireEmpty ||
        head.seed !== metadata.seed ||
        head.generatorVersion !== metadata.generatorVersion ||
        base !== revision(head)
      ) {
        abort(conflict())
        return
      }
      const last: IDBRequest<string> = worlds.get([slot, head.current])
      last.onsuccess = () => {
        try {
          if (verified === undefined || verified !== last.result) decode(last.result, head)
        } catch (error) {
          // 復旧直後の最初の保存で、正常な前世代を押し出さない。
          if (error instanceof Unsupported) abort(error)
          else write(head.current, head.previous)
          return
        }
        write(1 - head.current, true)
      }
    }
  })
  remember(g, slot, metadata.revision)
  selections.set(slot, metadata.revision)
  verified = source
}

// 表示した枠と同じ記録かを、世代の選択と同じトランザクションで確かめる。
export class ChangedSelection extends Error {
  constructor() {
    super('別の画面で保存枠が変更されました。タイトルに戻り、最新の記録を確認してください。')
  }
}
export async function load(slot: number, previous = false, selected?: Head) {
  checkSlot(slot)
  const { source, head: savedHead } = await transaction<{ source: string; head: Head }>(
    'readonly',
    (heads, worlds, done, abort) => {
      const read: IDBRequest<Head | undefined> = heads.get(slot)
      read.onsuccess = () => {
        const head = read.result
        if (
          selected &&
          (!head || selected.slot !== slot || revision(head) !== revision(selected))
        ) {
          abort(new ChangedSelection())
          return
        }
        if (!head || (previous && !head.previous)) {
          abort(new Error('この世代の保存がありません。'))
          return
        }
        try {
          checkHead(head, slot)
        } catch (error) {
          abort(error)
          return
        }
        const copy: IDBRequest<string> = worlds.get([
          slot,
          previous ? 1 - head.current : head.current,
        ])
        copy.onsuccess = () => done({ source: copy.result, head })
      }
    },
  )
  const g = decode(source, savedHead, previous)
  remember(g, slot, revision(savedHead))
  verified = previous ? undefined : source
  return g
}

export async function remove(slot: number) {
  checkSlot(slot)
  const expected = selections.get(slot)
  await transaction<void>('readwrite', (heads, worlds, done, abort) => {
    const read: IDBRequest<Head | undefined> = heads.get(slot)
    read.onsuccess = () => {
      const head = read.result
      if (!head || revision(head) !== expected) {
        abort(conflict())
        return
      }
      heads.delete(slot)
      worlds.delete([slot, 0])
      worlds.delete([slot, 1])
      done()
    }
  })
  selections.delete(slot)
  verified = undefined
}
