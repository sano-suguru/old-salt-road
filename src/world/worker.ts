import { generate } from './land'
// DedicatedWorker の postMessage は送信先を持たない。
self.addEventListener('message', (event: MessageEvent<number>) => {
  const result = generate(event.data)
  // oxlint-disable-next-line unicorn/require-post-message-target-origin
  self.postMessage(result)
})
