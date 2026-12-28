import { mallet, spike as stand, things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'
import { lighthouse } from './lamp.ts'
import { quarter, seat, socket, spike } from './land.ts'

// 眼窩の広間。南の口は低い歯の列だけで塞がれ、眼の光が城内へ出ていく。人が入る戸は西にある。
const step = Math.PI / 6
// 神経の道が壁を破って出てくる向き。
export const tearAt = -2.42
export const around = (a: number, r: number) => ({
  x: socket.x + Math.cos(socket.face + a) * r,
  y: socket.y + Math.sin(socket.face + a) * r,
})
export const eyeGate = { ...around(step * 3, 11.6), turn: socket.face + step * 3 - quarter }
export function hall(s: Site) {
  const seg = (name: string, k: number) =>
    s.put(name, socket.x, socket.y, { turn: socket.face + step * k })
  for (const [k, name] of [
    [4, 'socketWall'],
    [5, 'socketWallB'],
    [6, 'socketWall'],
    [7, 'socketWallB'],
    [8, 'socketWall'],
    [9, 'socketWallB'],
  ] as const)
    seg(name, k)
  seg('socketStair', 4)
  for (const k of [5, 6]) seg('socketLedge', k)
  const door = s.house('eyeDoor', '骨の門', eyeGate.x, eyeGate.y, {
    turn: eyeGate.turn,
    doors: { 0: { bar: -1, hard: 420 } },
  })
  const scratch = around(step * 3 + 0.2, 13.4)
  s.post('gate', 'sign', '骨の門の脇の引っかき傷', s.at(scratch.x, scratch.y), {
    text: '「閂は中だ。北の壁の外、石積みの先の割れ目から、頭蓋の下へ入れ。白い管をたどれば、眼の後ろへ出る。出る前に、庭の鏡を眼へ向けておけ」',
    reach: 2.4,
  })
  const bolt = around(step * 3 + 0.17, 10.1)
  s.post('bolt', 'act', '骨の門の閂', s.at(bolt.x, bolt.y), {
    reach: 2.2,
    when: 'fortressUnbarred',
    data: { verb: '骨の閂を下ろす', time: 30, again: true, sets: { fortressBolt: 1 } },
  })
  // 口の縁。歯の列は腰の高さで、光は通すが、歩いては越えられない。
  for (let i = -4; i <= 4; i++) {
    const p = around(i * 0.292, 11.7)
    s.put('toothRow', p.x, p.y, {
      turn: socket.face + i * 0.292 - quarter,
      size: 0.62,
      // 真ん中の列は、落ちた灯りが砕く。
      ...(i === 0 && { when: '!fell/lamp' }),
    })
  }
  for (const a of [-1.34, 1.34]) {
    const p = around(a, 12.4)
    s.put('bonePillar', p.x, p.y, { turn: a })
  }
  stand(s, 'fortress', spike.x, spike.y, { turn: -0.5 })
  s.seat('eye', 'eye', { ...s.at(seat.x, seat.y), turn: socket.face })
  // 広間の柱。眼がにらむ時に、この陰へ入る。
  for (const [a, r] of [
    [0.72, 6.2],
    [-0.62, 6.6],
    [1.75, 6.8],
  ] as const) {
    const p = around(a, r)
    s.put('bonePillar', p.x, p.y, { turn: a, size: 1.15 })
  }
  const at = (a: number, r: number) => around(a, r)
  things(s, [
    ['boneHeap', at(0.98, 10).x, at(0.98, 10).y, 0.4],
    ['skulls', at(0.55, 9).x, at(0.55, 9).y, 1],
    ['bones', at(-0.2, 8.4).x, at(-0.2, 8.4).y, 0.4],
    ['corpseCloth', at(0.05, 3.6).x, at(0.05, 3.6).y, 1.2],
    ['bones', at(1.1, 4.2).x, at(1.1, 4.2).y, 2],
    ['bloodPool', at(-1.5, 6.4).x, at(-1.5, 6.4).y, 0.4],
    ['chainPost', at(-1.15, 8.4).x, at(-1.15, 8.4).y, 0.3],
    ['ropeCoil', at(-1.3, 9.4).x, at(-1.3, 9.4).y, 0],
  ])
  // 神経の道の口。壁の裂け目から、管の間を抜けて広間へ出る。
  const tear = at(tearAt, 10.4)
  s.put('membraneTorn', tear.x, tear.y, { turn: socket.face + tearAt + quarter, size: 0.8 })
  s.post('tear', 'sign', '柱に刻んだ字', s.at(at(1.75, 5.9).x, at(1.75, 5.9).y), {
    text: '「眼は、横の楔を見られない。首がないからだ。正面を渡るな。後ろの管の下をくぐれ」',
    reach: 1.9,
  })
  // 棚の上。ここから天井の丸みが見える。
  const shelf = at(step * 5.6, 10)
  s.put('candles', at(step * 5.75, 10.7).x, at(step * 5.75, 10.7).y, { up: 3, lit: true })
  s.post('elsa5', 'note', 'エルゼの書き置き', s.at(shelf.x, shelf.y, 3), {
    data: { note: 'elsa5' },
    reach: 2.2,
  })
  const pack = at(step * 6.25, 10.2)
  s.put('crate', pack.x, pack.y, { up: 3, turn: 0.4, size: 0.8 })
  s.store('shelf', '棚の上の荷', s.at(pack.x, pack.y, 3), {
    fixed: ['tonic', 'bandage*2', 'rope'],
    reach: 1.8,
  })
  // 大槌は岩の手前に置き、楔のどの側からも取れるようにする。眼の届かない裏側を選ぶかは、遊ぶ人に任せる。
  lighthouse(s)
  mallet(s, 'fortress', spike.x - 1.8, spike.y + 2.3)
  s.post('stake', 'stake', '楔', s.at(spike.x, spike.y), {
    data: { id: 'fortress' },
    reach: 3.6,
  })
  s.zone('hall', socket.x, socket.y, 11, { name: '丸い広間', wide: true })
  return door
}
