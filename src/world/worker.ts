import { generate } from './land'
import { generatorVersion } from './version'
import type { Proposal, TerrainReply } from './generation'

self.addEventListener('message', ({ data }: MessageEvent<Proposal>) => {
  const result: TerrainReply = { ...data, version: generatorVersion, land: generate(data.seed) }
  // DedicatedWorker の postMessage は送信先を持たない。
  // oxlint-disable-next-line unicorn/require-post-message-target-origin
  self.postMessage(result)
})
