import { ground, type Op } from '../../land.ts'

// 城塞の地形。白い岩山の頂を平らにならし、南に空堀を切って城を囲う。
export const floor = 22
export const quarter = Math.PI / 2
const p = (...list: readonly (readonly [number, number])[]) => list.map(([x, y]) => ({ x, y }))
// 眼窩の広間。南へ開いた口から、眼が城内を見渡す。
export const socket = { x: 1207, y: 165, face: 1.75 } as const
const ahead = (far: number, side = 0) => ({
  x: socket.x + Math.cos(socket.face) * far - Math.sin(socket.face) * side,
  y: socket.y + Math.sin(socket.face) * far + Math.cos(socket.face) * side,
})
export const seat = ahead(-5)
// 楔は眼の横にあり、眼を向けられる範囲の外になる。
export const spike = ahead(-1.4, -6.6)
export const gate = { x: 1192.4, y: 207 } as const
// 城壁の角。
export const ring = { west: 1155.2, east: 1223.3, north: 148.9, south: 207 } as const
export const moat = p(
  [1134, 209],
  [1146, 213.6],
  [1160, 214.6],
  [1176, 214.2],
  [1192.4, 214.1],
  [1208, 214.4],
  [1222, 215.2],
  [1234, 212],
  [1248, 206],
)
export const walks = {
  // 門から本丸の前まで、荷車の通った石畳。
  main: p([1192.4, 204], [1191, 194], [1186, 184], [1180, 174], [1175, 168]),
  west: p([1190, 200], [1180, 194], [1168, 189], [1161, 180], [1160.4, 168]),
  east: p([1194, 200], [1204, 196], [1210, 200], [1219, 196], [1220, 184]),
  // 西の崩れた壁へ外から上る、踏み跡。
  breach: p([1166, 226], [1152, 220], [1143, 208], [1144, 197], [1150, 188.6]),
}
export const land: Op[] = [
  ground.shelf(1189.2, 178, 76, 66, floor, 7),
  ground.shelf(1192.4, 221.6, 26, 9, floor - 0.1, 6),
  // 堀は外から下りられるように、両端で斜面へ抜ける。
  ground.ditch(moat, 2.5, 3.1, 1.3),
  // 水落としの前。城壁の足元を切り込んで、堀の底と同じ高さにする。
  ground.shelf(1180.6, 212.6, 5.4, 3, floor - 3, 0.8),
  ground.patch(1189, 178, 46, 'rock', 1.5, 10, 0.9),
  ground.strip(moat, 3.6, 'rock', 2.6, 1.2),
  ground.strip(moat, 1.8, 'mud', 4.2, 1.2),
  ground.patch(1192.4, 221, 9, 'cobble', 2.6, 4, 0.6),
  // 踏まれた中庭は土と砂利、壁際は草、敷石は通り道だけに残る。
  ground.field(1189.2, 178, 66, 56, 'earth', 2.2, 0, 3),
  ground.patch(1184, 190, 13, 'cobble', 2.4, 6, 0.7),
  ground.patch(1175, 170, 12, 'cobble', 2.6, 4, 0.5),
  ground.strip(walks.main, 4.4, 'cobble', 2.4, 1.4),
  ground.strip(walks.west, 2.4, 'cobble', 1.9, 1.4),
  ground.strip(walks.east, 2.4, 'cobble', 1.9, 1.4),
  ground.strip(walks.breach, 2, 'earth', 3, 1.4),
  ground.patch(1166, 173, 6, 'grass', 2.8, 4),
  ground.patch(1200, 201, 5, 'grass', 2.6, 4, 0.6),
  ground.patch(1216, 193.6, 4, 'grass', 2.8, 3),
  ground.patch(1178, 202, 4, 'grass', 2.6, 3),
  ground.patch(1161, 154, 5, 'wild', 2.8, 3),
  ground.patch(1191, 153, 4, 'grass', 2.6, 3),
  // 広間の床は磨いた骨。口から外へ、白い岩が帯になって覗く。
  ground.patch(socket.x, socket.y, 12.4, 'bone', 9, 1.2),
  ground.patch(ahead(15).x, ahead(15).y, 6, 'bone', 3, 5, 0.7),
  ground.patch(ahead(25, 5).x, ahead(25, 5).y, 3.4, 'bone', 3, 3),
  ground.patch(1172, 183, 2.6, 'bone', 3, 2),
  ground.patch(seat.x, seat.y, 3.4, 'gore', 11, 2.4),
  ground.patch(spike.x, spike.y, 3, 'gore', 12, 2),
]
