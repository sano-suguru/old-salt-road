import { worse } from '../../lay/change.ts'
import { things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'

// 花の丘には敵を置かない。誰もいないはずの場所に、人の仕事の跡だけが増える。
export function later(s: Site) {
  const one = s.shift('mound', 1181, 827, { days: 1 }),
    two = s.shift('mound2', 1181, 827, { days: 3 })
  things(s, [
    ['graveMound', 1185.8, 828.6, 0.15, { when: one }],
    ['flowersWhite', 1186, 830.2, 0.4, { when: one }],
    ['petalStone', 1185.8, 827, 0.6, { when: one }],
    ['graveOpen', 1188.6, 829.8, 0.1, { when: two }],
    ['flowersWhite', 1190.6, 830.2, 1.4, { when: two }],
  ])
  const sign = (id: string, when: string, text: string) =>
    s.post(`later/${id}`, 'sign', '花の中の塚', s.at(1181.8, 829.2), { when, text, reach: 2.4 })
  sign(
    'graves',
    `!${one}&!${two}`,
    '掘り返された跡がない。ここでは、埋められた人が、埋められたままでいる。',
  )
  sign('mound', `${one}&!${two}`, '塚が3つになった。花は、もう根を張っている。')
  sign('open', two, '塚の隣に、新しい穴がある。底に、摘んだばかりの白い花が、人の形に敷いてある。')
  s.shift('name', 1131, 821, { days: 2 }, () => {
    things(s, [
      ['candles', 1129.6, 822, 0.3, { lit: true }],
      ['candles', 1132.8, 822.6, 1.1, { lit: true }],
    ])
    s.post('later/name', 'sign', '祈りの座の横', s.at(1129.8, 821.6), {
      text: '新しい名が一つ、彫り足してある。あなたの名だ。石の粉は、もう苔に覆われている。',
      reach: 1.6,
    })
  })
  worse(s, 'foot', 2, { x: 1146, y: 840 }, [
    ['bloodVein', 0, 0, 0.6],
    ['flowersPale', 1.6, 1.4],
    ['bones', -2, 1, 0.4],
  ])
  worse(s, 'spring', 3, { x: 1153, y: 822 }, [
    ['bloodVein', 0, 0, 0.1],
    ['bloodVein', -3.4, 2, 1],
    ['stainC', 1.6, 0.6],
  ])
}
