import type { Land } from '../game/model'
import { generatorVersion } from './version'

// 谷全体をひとつのWorkerで検査する。別枠や、やり直す前の応答を混ぜない。
export type Proposal = {
  world: string
  section: 'valley'
  version: number
  request: number
  seed: number
}
export type TerrainReply = Proposal & { land: Land }
let serial = 0

function requestMap(token: Proposal) {
  return new Promise<Land>((resolve, reject) => {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    function stop() {
      clearTimeout(timer)
      worker.terminate()
    }
    function failed() {
      stop()
      reject(new Error('地形の検査に失敗しました。保存した世界はそのままです。'))
    }
    const timer = setTimeout(failed, 60000)
    worker.addEventListener('message', ({ data }: MessageEvent<TerrainReply>) => {
      if (
        data?.world !== token.world ||
        data.section !== token.section ||
        data.request !== token.request ||
        data.seed !== token.seed
      )
        return
      if (data.version !== token.version || !data.land) {
        failed()
        return
      }
      stop()
      resolve(data.land)
    })
    worker.addEventListener('messageerror', failed)
    worker.addEventListener('error', (e) => {
      e.preventDefault()
      failed()
    })
    try {
      // oxlint-disable-next-line unicorn/require-post-message-target-origin
      worker.postMessage(token)
    } catch {
      failed()
    }
  })
}
export function make(slot: number, seed: number) {
  const world = slot + '-' + seed + '-' + ++serial
  const attempt = () =>
    requestMap({ world, section: 'valley', request: ++serial, version: generatorVersion, seed })
  return attempt().catch(attempt)
}
