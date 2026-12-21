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

export function list() {
  return transaction<Head[]>('readonly', (heads, _worlds, done) => {
    const request: IDBRequest<Head[]> = heads.getAll()
    request.onsuccess = () => done(request.result.toSorted((a, b) => b.saved - a.saved))
  })
}

// 直近に検査した1件だけ保持する。別タブによる書換や破損なら必ず再検査。
let verified: string | undefined
export async function save(slot: number, g: Game, requireEmpty = false) {
  checkSlot(slot)
  // 最初のawaitより前に、呼び出されたtickだけを切り取る。
  checkWorld(g)
  const source = JSON.stringify(g)
  const name = design.regions.find((r) => r.id === region(g.player))!.name
  const { schemaVersion, generatorVersion, seed, time } = g
  const metadata = {
    slot,
    schemaVersion,
    generatorVersion,
    seed,
    time,
    job: g.player.job,
    region: name,
    saved: Date.now(),
  }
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
      if (!head) {
        write(0, false)
        return
      }
      try {
        checkVersion(head)
      } catch (error) {
        abort(error)
        return
      }
      if (requireEmpty || head.seed !== seed) {
        abort(new Error('この保存枠には先に世界が作られています。世界を選び直してください。'))
        return
      }
      const last: IDBRequest<string> = worlds.get([slot, head.current])
      last.onsuccess = () => {
        try {
          if (verified === undefined || verified !== last.result) parse(last.result)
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
  verified = source
}

export async function load(slot: number, previous = false) {
  checkSlot(slot)
  const source = await transaction<string>('readonly', (heads, worlds, done, abort) => {
    const read: IDBRequest<Head | undefined> = heads.get(slot)
    read.onsuccess = () => {
      const head = read.result
      if (!head || (previous && !head.previous)) {
        abort(new Error('この世代の保存がありません。'))
        return
      }
      try {
        checkVersion(head)
      } catch (error) {
        abort(error)
        return
      }
      const copy: IDBRequest<string> = worlds.get([
        slot,
        previous ? 1 - head.current : head.current,
      ])
      copy.onsuccess = () => done(copy.result)
    }
  })
  const g = parse(source)
  verified = source
  return g
}

export async function remove(slot: number) {
  checkSlot(slot)
  return transaction<void>('readwrite', (heads, worlds, done) => {
    verified = undefined
    heads.delete(slot)
    worlds.delete([slot, 0])
    worlds.delete([slot, 1])
    done()
  })
}
