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
export const spike = ahead(-3.1, -5.5)
export const gate = { x: 1192.4, y: 207 } as const
// 城壁の角。
export const ring = { west: 1155.2, east: 1223.3, north: 148.9, south: 207 } as const
const moat = p(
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
  breach: p(
    [1166, 226],
    [1152, 220],
    [1143, 208],
    [1144, 198],
    [1150, 193.8],
    [1158, 193.4],
    [1164, 189.6],
  ),
  // 北の岩場の舟着き場から、崖の割れ目へ上がる踏み跡。
  shore: p([1173, 93], [1176, 104], [1180.4, 111], [1187, 115], [1189, 120], [1187.2, 123]),
}
export const land: Op[] = [
  ground.shelf(1189.2, 178, 76, 66, floor, 7),
  ground.shelf(1192.4, 221.6, 26, 9, floor - 0.1, 6),
  // 堀は外から下りられるように、両端で斜面へ抜ける。
  ground.ditch(moat, 2.5, 3.1, 1.3),
  // 跳ね橋の先が掛かる岸。
  ground.shelf(1192.4, 218.6, 3.8, 5, floor - 0.1, 0.5),
  // 崖の割れ目の前。口が坂に埋もれないように、平らに均す。
  ground.shelf(1187, 123, 5.4, 4.6, 13.7, 1.6),
  // 排水口の前。城壁の足元を切り込んで、堀の底と同じ高さにする。
  ground.shelf(1180.6, 212.6, 5.4, 3, floor - 3, 0.8),
  ground.patch(1189, 178, 46, 'rock', 1.5, 10, 0.9),
  // 外の斜面は、土が流れて白い岩が覗く。
  ...(
    [
      [1146, 201, 6],
      [1140, 188, 7],
      [1149, 174, 5],
      [1147, 158, 7],
      [1168, 142, 6],
      [1190, 139, 8],
      [1214, 141, 6],
      [1236, 160, 7],
      [1234, 178, 6],
      [1238, 196, 6],
      [1165, 222, 6],
      [1216, 221, 5],
      [1180, 219, 3],
    ] as const
  ).map(([x, y, r]) => ground.patch(x, y, r, 'bone', 3.4, 4, 0.7)),
  ground.strip(moat, 3.6, 'rock', 2.6, 1.2),
  ground.strip(walks.shore, 1.5, 'earth', 1.6, 3),
  ground.strip(moat, 1.8, 'mud', 4.2, 1.2),
  ground.patch(1192.4, 221, 9, 'cobble', 2.6, 4, 0.6),
  // 中庭は、白い岩へ敷いた古い石畳。土が覗くのは、敷石の剥がれた所と馬屋の前だけにする。
  ground.field(1189.2, 178, 66, 56, 'cobble', 2.6, 0, 3),
  ground.patch(1165, 200, 7, 'earth', 3.4, 5, 0.6),
  ground.patch(1213, 202, 8, 'earth', 3.6, 4, 0.5),
  ground.patch(1190, 183, 6, 'earth', 3.2, 5, 0.8),
  ground.patch(1166, 182, 6, 'earth', 3.4, 4),
  ground.patch(1183, 197, 4, 'earth', 3.2, 3),
  ground.patch(1202, 190, 5, 'rock', 4, 4, 0.7),
  ground.patch(1178, 180, 5, 'rock', 4, 4, 0.8),
  ground.patch(1197, 178, 5, 'bone', 3.6, 4, 0.7),
  ground.patch(1186, 189, 2.4, 'bone', 3.6, 2),
  ground.patch(1161, 192, 3, 'rock', 4, 3),
  ground.strip(walks.main, 4, 'cobble', 3, 1.4),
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
