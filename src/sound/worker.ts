import { forge, labelOf, type Order } from './forge.ts'

addEventListener('message', ({ data }: MessageEvent<Order>) => {
  const made = forge(data)
  postMessage({ label: labelOf(data), ...made }, { transfer: made.waves.map((x) => x.buffer) })
})
