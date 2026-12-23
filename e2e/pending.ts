import type { Page } from '@playwright/test'

export function blockSlot(page: Page) {
  // 確定前だけを再現するため、保存枠の書込順を先行トランザクションで確保する。
  return page.evaluateHandle(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('old-salt-road')
      open.onsuccess = () => resolve(open.result)
      open.addEventListener('error', () => reject(open.error))
    })
    const tx = db.transaction('heads', 'readwrite')
    const store = tx.objectStore('heads')
    let hold = true
    const until = performance.now() + 40000
    function read() {
      store.get(1).onsuccess = () => {
        if (hold && performance.now() < until) read()
        else db.close()
      }
    }
    read()
    return () => {
      hold = false
    }
  })
}
