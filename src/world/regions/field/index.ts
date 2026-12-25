import type { Region } from '../../region.ts'
import { below, ossuary } from './below.ts'
import { camp } from './camp.ts'
import { hill } from './hill.ts'
import { land } from './land.ts'
import { belt } from './trench.ts'
import { later } from './later.ts'

export const field: Region = {
  id: 'field',
  name: '赤旗の古戦場',
  look: 'field',
  // 野営地から丘の裏の出口までを、一つの地域とみなす。
  reach: 188,
  ground: () => land,
  caves: () => [ossuary],
  lay(s) {
    camp(s)
    belt(s)
    hill(s)
    below(s)
    later(s)
  },
}
