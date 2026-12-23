import design from '../../data/design.json' with { type: 'json' }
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
  // 弔いの灯のもとで書き留めた時点。最新の記録と入れ替わらない。
  kept?: Pick<Game, 'time'> & { region: string; saved: number }
}
// 世代の二つと、書き留めた記録の置き場所。
const keptAt = 2
// 枠番号とシードが同じでも、別タブの保存や削除・再作成を上書きしない。
// 読込時の世代はプレイ中の世界に紐付け、書き出す地図には混ぜない。
const sessions = new WeakMap<Game, Map<number, string>>()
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
  if (
    h.slot !== slot ||
    (h.current !== 0 && h.current !== 1) ||
    typeof h.previous !== 'boolean' ||
    !Number.isInteger(h.seed) ||
    h.seed < 0 ||
    h.seed > 0xffffffff ||
    !Number.isFinite(h.time) ||
    h.time < 0 ||
    !Number.isFinite(h.saved) ||
    typeof h.region !== 'string' ||
    typeof h.job !== 'string' ||
    (h.revision !== undefined && typeof h.revision !== 'string') ||
    (h.kept !== undefined &&
      (!Number.isFinite(h.kept.time) ||
        !Number.isFinite(h.kept.saved) ||
        typeof h.kept.region !== 'string'))
  )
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

type Copies = [string | undefined, string | undefined]
function readCopies(
  worlds: IDBObjectStore,
  slot: number,
  done: (pair: Copies, kept?: string) => void,
) {
  const first: IDBRequest<string | undefined> = worlds.get([slot, 0])
  const second: IDBRequest<string | undefined> = worlds.get([slot, 1])
  const kept: IDBRequest<string | undefined> = worlds.get([slot, keptAt])
  kept.onsuccess = () => done([first.result, second.result], kept.result)
}

const damaged = '世代情報が不正です。記録は変更せずに残しました。'
function inspect(source?: string) {
  if (source === undefined) return undefined
  if (typeof source !== 'string') throw new Error(damaged)
  try {
    return parse(source)
  } catch (error) {
    if (error instanceof Unsupported) throw error
    return undefined
  }
}
function sameWorld(a: Head, b: Game) {
  if (a.seed !== b.seed || a.generatorVersion !== b.generatorVersion)
    throw new Error('別の世界の記録が混ざっています。両世代をそのまま残しました。')
}

// 世代番号を失ったときだけ、検査できた最新tickを指す。保存本体には触れない。
function recover(slot: number, copies: Copies, kept?: string) {
  let latest: Head | undefined
  let tick = -1
  for (const [current, source] of copies.entries()) {
    const g = inspect(source)
    if (!g) continue
    if (latest) {
      sameWorld(latest, g)
      if (tick >= g.tick) {
        latest.previous = true
        continue
      }
    }
    latest = { ...describe(slot, g), current, previous: !!latest }
    tick = g.tick
  }
  const g = latest && inspect(kept)
  if (latest && g) {
    sameWorld(latest, g)
    const { time, region: place, saved } = describe(slot, g)
    latest.kept = { time, region: place, saved }
  }
  return latest
}

// 書込できない場合に限り、見出しを保存せず書き出し時に本体を再照合する。
const rescued = new WeakMap<Head, Copies>()
async function scan(writable: boolean, protectedSlots = new Map<number, string>()) {
  protectedSlots.clear()
  const entries = await transaction<Head[]>(
    writable ? 'readwrite' : 'readonly',
    (heads, worlds, done, abort) => {
      const result: Head[] = []
      for (const slot of [1, 2, 3]) {
        // 壊れた見出しの枠番号を信用せず、IndexedDBのキーで区別する。
        const request: IDBRequest<Head | undefined> = heads.get(slot)
        request.onsuccess = () => {
          const head = request.result
          if (head !== undefined) {
            try {
              checkHead(head, slot)
              result.push(head)
              return
            } catch (error) {
              if (error instanceof Unsupported) {
                protectedSlots.set(slot, error.message)
                return
              }
            }
          }
          readCopies(worlds, slot, (copies, kept) => {
            if (head === undefined && copies.every((s) => s === undefined)) return
            let repaired: Head | undefined
            try {
              repaired = recover(slot, copies, kept)
            } catch (error) {
              protectedSlots.set(slot, error instanceof Error ? error.message : damaged)
              return
            }
            if (!repaired) {
              protectedSlots.set(slot, damaged)
              return
            }
            // 元の保存日が読めれば、復旧しただけで「続きから」の順を変えない。
            if (head && Number.isFinite(head.saved)) repaired.saved = head.saved
            if (writable) {
              try {
                heads.put(repaired, slot)
              } catch (error) {
                abort(error)
                return
              }
            } else rescued.set(repaired, copies)
            result.push(repaired)
          })
        }
      }
      done(result)
    },
  )
  return entries.toSorted((a, b) => b.saved - a.saved)
}
export function list(protectedSlots?: Map<number, string>) {
  return scan(true, protectedSlots)
}
export function readOnlyList(protectedSlots?: Map<number, string>) {
  return scan(false, protectedSlots)
}

function usable(
  source: string | undefined,
  cached: string | undefined,
  head: Head,
  current: boolean,
) {
  if (source === undefined) return false
  if (source === cached) return true
  const g = inspect(source)
  if (!g) return false
  sameWorld(head, g)
  return !current || (g.time === head.time && g.player.job === head.job)
}

// 通常の連続保存は両世代を文字列で照合し、外部で変わった本体だけを再検査する。
let verified: { revision: string; current: string; previous: string | undefined } | undefined
export async function save(slot: number, g: Game, requireEmpty = false, keep = false) {
  checkSlot(slot)
  // 最初のawaitより前に、呼び出されたtickだけを切り取る。
  checkWorld(g)
  const source = JSON.stringify(g)
  const metadata = describe(slot, g)
  const { time, region: place, saved } = metadata
  let retained: string | undefined
  await transaction<void>('readwrite', (heads, worlds, done, abort) => {
    function write(current: number, previous: boolean, old?: Head['kept']) {
      const kept = keep ? { time, region: place, saved } : old
      try {
        worlds.put(source, [slot, current])
        if (keep) worlds.put(source, [slot, keptAt])
        heads.put({ ...metadata, current, previous, ...(kept && { kept }) } satisfies Head, slot)
        done()
      } catch (error) {
        abort(error)
      }
    }
    const read: IDBRequest<Head | undefined> = heads.get(slot)
    read.onsuccess = () => {
      const head = read.result
      const base = sessions.get(g)?.get(slot)
      if (head === undefined) {
        if (base !== undefined && !requireEmpty) {
          abort(conflict())
          return
        }
        // 参照先だけ失われた枠を空き扱いにして残る本体を潰さない。
        const old = worlds.getKey(IDBKeyRange.bound([slot, 0], [slot, keptAt]))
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
      // 壊れた世代へ戻す場合も通常の交互保存でも、書込先の版を同じ
      // トランザクションで確かめる。previous が偽のときも残存データを保護する。
      readCopies(worlds, slot, (copies) => {
        const current = copies[head.current]
        const previous = copies[1 - head.current]
        const cached = verified?.revision === base ? verified : undefined
        try {
          const intact = usable(previous, cached?.previous, head, false)
          if (usable(current, cached?.current, head, true)) {
            retained = current
            write(1 - head.current, true, head.kept)
          } else {
            // 復旧直後の最初の保存で、正常な前世代を押し出さない。
            retained = intact ? previous : undefined
            write(head.current, retained !== undefined, head.kept)
          }
        } catch (error) {
          abort(error)
        }
      })
    }
  })
  remember(g, slot, metadata.revision)
  verified = { revision: metadata.revision, current: source, previous: retained }
}

// 表示した枠と同じ記録かを、世代の選択と同じトランザクションで確かめる。
export class ChangedSelection extends Error {
  constructor() {
    super('別の画面で保存枠が変更されました。タイトルに戻り、最新の記録を確認してください。')
  }
}
export async function load(slot: number, previous = false, selected?: Head) {
  checkSlot(slot)
  const fallback = selected && rescued.get(selected)
  if (selected && fallback && selected.slot === slot) {
    const source = await transaction<string>('readonly', (_heads, worlds, done, abort) => {
      readCopies(worlds, slot, (copies) => {
        const copy = copies[previous ? 1 - selected.current : selected.current]
        if (copy === undefined || !copies.every((s, i) => s === fallback[i]))
          abort(new ChangedSelection())
        else done(copy)
      })
    })
    return decode(source, selected, previous)
  }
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
  verified = previous
    ? undefined
    : { revision: revision(savedHead), current: source, previous: undefined }
  return g
}

// 灯のもとの記録から開く。最新の記録は、次に保存するまで残る。
export async function recall(selected: Head) {
  const { slot } = selected
  checkSlot(slot)
  const { source, head } = await transaction<{ source: string; head: Head }>(
    'readonly',
    (heads, worlds, done, abort) => {
      const read: IDBRequest<Head | undefined> = heads.get(slot)
      read.onsuccess = () => {
        const now = read.result
        if (!now || revision(now) !== revision(selected)) {
          abort(new ChangedSelection())
          return
        }
        const copy: IDBRequest<string | undefined> = worlds.get([slot, keptAt])
        copy.onsuccess = () => {
          if (copy.result === undefined) abort(new Error('灯のもとの記録がありません。'))
          else done({ source: copy.result, head: now })
        }
      }
    },
  )
  const g = decode(source, head, true)
  remember(g, slot, revision(head))
  verified = undefined
  return g
}

// 削除も確認画面に出した世代を使う。後から読み直した別の一覧に左右されない。
export async function remove(selected: Head) {
  const { slot } = selected
  checkSlot(slot)
  const expected = revision(selected)
  await transaction<void>('readwrite', (heads, worlds, done, abort) => {
    const read: IDBRequest<Head | undefined> = heads.get(slot)
    read.onsuccess = () => {
      const head = read.result
      if (!head || revision(head) !== expected) {
        abort(new ChangedSelection())
        return
      }
      try {
        checkHead(head, slot)
      } catch (error) {
        abort(error)
        return
      }
      heads.delete(slot)
      worlds.delete([slot, 0])
      worlds.delete([slot, 1])
      worlds.delete([slot, keptAt])
      done()
    }
  })
  verified = undefined
}
