import type { Game } from '../game/model'
import { carve } from './carver'

self.addEventListener('message', ({ data }: MessageEvent<Game>) => {
  const goods = carve(data)
  // 画素は渡しきる。こちらの置き場には寸法だけが残り、同じ断面を彫り直さない。
  const transfer = goods.flatMap(([, { colors, normals }]) => [colors.buffer, normals.buffer])
  self.postMessage(goods, { transfer })
})
