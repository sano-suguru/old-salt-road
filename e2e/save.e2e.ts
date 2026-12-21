import { test, expect } from '@playwright/test'

test('保存を直列化し、破損・書込中断を経ても正常な世代に戻れる', async ({ page }) => {
  await page.route('**/save-test.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>保存</title>' }),
  )
  await page.goto('/save-test.html')
  const result = await page.evaluate(async () => {
    const fixture = '/tests/saveFixture.ts'
    const { savedVillage }: typeof import('../tests/saveFixture') = await import(fixture)
    const g = savedVillage()

    const path = '/src/save/store.ts'
    const store: typeof import('../src/save/store') = await import(path)
    await store.probe()
    // 同じ参照を先の保存が完了する前に更新
    const first = store.save(1, g, true)
    g.tick = 10
    g.player.items.push(g.props[0]!.items.pop()!)
    const second = store.save(1, g)
    g.tick = 20
    await Promise.all([first, second])
    const occupied = await store.save(1, g, true).then(
      () => false,
      () => true,
    )
    const current = await store.load(1)
    const old = await store.load(1, true)
    await Promise.all([store.save(2, g), store.save(3, g)])
    const slots = (await store.list()).length
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('old-salt-road')
      open.onsuccess = () => resolve(open.result)
      open.addEventListener('error', () => reject(open.error))
    })
    async function corrupt(text: string) {
      const head = (await store.list()).find((h) => h.slot === 1)!
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction('worlds', 'readwrite')
        tx.objectStore('worlds').put(text, [1, head.current])
        tx.oncomplete = () => resolve()
        tx.addEventListener('abort', () => reject(tx.error))
      })
    }
    await corrupt('{')
    const damaged = await store.load(1).then(
      () => false,
      () => true,
    )
    const recovered = await store.load(1, true)
    recovered.tick = 30
    await store.save(1, recovered)
    const retained = (await store.load(1, true)).tick
    // メタデータの更新だけを容量不足で失敗させ、先に書いた本体も戻ることを確認。
    const put: typeof IDBObjectStore.prototype.put = Reflect.get(IDBObjectStore.prototype, 'put')
    IDBObjectStore.prototype.put = function (value: unknown, key?: IDBValidKey) {
      if (this.name === 'heads') throw new DOMException('保存領域が不足', 'QuotaExceededError')
      return put.call(this, value, key)
    }
    const quota = await store.save(1, g).then(
      () => false,
      (e: unknown) => e instanceof Error && e.message.includes('空き容量'),
    )
    IDBObjectStore.prototype.put = put
    const rollback = (await store.load(1)).tick
    const previous = (await store.load(1, true)).tick
    await corrupt(JSON.stringify({ ...g, schemaVersion: 2 }))
    const newer = await store.save(1, g).then(
      () => false,
      () => true,
    )
    db.close()
    await store.remove(1)
    return {
      occupied,
      slots,
      now: current.tick,
      old: old.tick,
      shelf: current.props[0]!.items.length,
      damaged,
      retained,
      quota,
      rollback,
      previous,
      newer,
      remaining: (await store.list()).length,
    }
  })
  expect(result).toEqual({
    occupied: true,
    slots: 3,
    now: 10,
    old: 0,
    shelf: 0,
    damaged: true,
    retained: 0,
    quota: true,
    rollback: 30,
    previous: 0,
    newer: true,
    remaining: 2,
  })
})
