import { expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { test } from './turn'

for (const route of ['石橋', '浅瀬', '街道']) {
  const title =
    route === '街道'
      ? '石橋で鐘楼を見つけ、町へ向かう街道から振り返る'
      : route + 'から鐘楼を見つけ、前庭を抜けて正門へ'
  test(title, async ({ page }, info) => {
    await page.goto('/e2e/frames.ts')
    const shots = await page.evaluate(async (path) => {
      const bridge = path !== '浅瀬'
      const { generate } = await import('../src/world/land.ts')
      const { start, step } = await import('../tests/journey.ts')
      const { at } = await import('../src/world/terrain.ts')
      const { distance } = await import('../src/game/model.ts')
      const { altitude } = await import('../src/world/elevation.ts')
      const { compose } = await import('../src/view/scene.ts')
      const { pipeline } = await import('../src/view/pipeline.ts')
      const { projection } = await import('../src/view/projection.ts')
      const { readPixels } = await import('./frames.ts')
      const g = start(generate(518), 518, '従士')
      const p = g.player
      const bell = g.props.find((b) => b.id === 'D-bell')!
      const base = altitude(g, bell)
      const canvas = document.createElement('canvas')
      canvas.width = 640
      canvas.height = 360
      const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
      const render = pipeline(gl)
      const images: {
        name: string
        png: string
        cross: number
        bowl: number
        k: number
        check: boolean
      }[] = []
      function walk(x: number, y: number) {
        const aim = at(x, y)
        const end = g.tick + Math.ceil(distance(p, aim) * 24) + 45
        while (g.tick < end && distance(p, aim) > 0.115 && p.hp) {
          const run = bridge
            ? p.stamina > 28
            : g.actors.some((a) => a.name.includes('死者') && distance(p, a) < 7)
          step(g, { x: x - p.x, y: y - p.y, aim, attack: false, guard: false, run, push: false })
        }
        if (distance(p, aim) > 0.115 || !p.hp) throw Error('足場 ' + [x, y, p.x, p.y, p.hp])
      }
      let name = '',
        check = false
      let back: Parameters<typeof render>[0]['background']
      const draw = compose((frame) => {
        back = frame.background ?? back
        render(frame)
        const png = canvas.toDataURL().split(',')[1]!
        const shot = { name, png, cross: 0, bowl: 0, k: frame.camera.k, check }
        images.push(shot)
        if (!check) return
        const normal = readPixels(gl, 640, 360)
        const { angle, k } = frame.camera
        const split =
          180 +
          projection(angle, k).project(bell.x - p.x, bell.y - p.y, 12 + base - altitude(g, p)).y
        // 静止面の十字架と動く鐘の面だけを塗り替えて再描画。影と深度を変えない。
        for (const part of [back!.batch, frame.batch]) {
          const { data, count } = part
          for (let i = 0; i < count * 28; i += 7) {
            if (
              Math.abs(data[i]! - bell.x) < 1.1 &&
              Math.abs(data[i + 1]! - bell.y) < 1 &&
              data[i + 2]! >= base + (part === frame.batch ? 7.5 : 15.55)
            )
              data[i + 4] = 0xff00ff
          }
        }
        render({ ...frame, background: back })
        const probe = readPixels(gl, 640, 360)
        for (let i = 0; i < probe.length; i++)
          if (normal[i] !== probe[i]) {
            if (i >= 359 * 640) throw Error(name + ' 塔の先が上端にかかった')
            if (359 - Math.floor(i / 640) < split) shot.cross++
            else shot.bowl++
          }
      })
      function take(id: string, angle: number, k: number, light = 'day') {
        name = [id, angle, k, light].join('-')
        check = id === 'bridge' || id === 'east' || id === 'bank' || id === 'road'
        const { weather, time } = g
        g.weather = light === 'fog' ? '霧' : '晴れ'
        if (light === 'night') g.time = 23 * 3600
        if (light === 'dusk') g.time = 18.93 * 3600
        draw(g, { x: p.x, y: p.y, angle, k, alpha: 0, reveal: true, low: false })
        Object.assign(g, { weather, time })
      }
      function tower(id: string, angle: number) {
        for (const k of [20, 24, 32]) take(id, angle, k)
        for (const light of ['fog', 'dusk']) take(id, angle, 20, light)
      }
      if (bridge) {
        walk(526, 1509)
        walk(535, 1509)
        walk(541, 1512)
        walk(548, 1512)
        walk(555, 1511)
        walk(561, 1511)
        if (!g.discoveries?.includes(bell.house!))
          throw Error('石橋で見た教会が地図に記されなかった')
        if (path === '街道') {
          take('bridge', 120, 20)
          take('dark', 120, 20, 'night')
          walk(566, 1511)
          take('bank', 30, 20)
          for (const x of [576, 582, 588, 594, 600]) walk(x, 1510)
          take('road', 300, 20)
          take('road', 210, 24)
          walk(606, 1510)
          walk(612, 1510)
          take('road', 210, 20)
          take('road', 210, 20, 'fog')
          return images
        }
        tower('bridge', 120)
        walk(566, 1511)
        take('bank', 30, 20)
        walk(576, 1510)
        for (const light of ['day', 'fog', 'dusk']) take('west', 30, 20, light)
        walk(582, 1510)
        take('yard', 30, 24)
      } else {
        walk(513, 1511)
        walk(513, 1523)
        walk(553, 1523)
        walk(553, 1540)
        walk(568, 1540)
        walk(568, 1527)
        walk(582, 1527)
        take('south', 210, 20)
        walk(602, 1527)
        walk(602, 1518)
        tower('east', 210)
        walk(602, 1508)
        take('ward', 300, 20)
        walk(594, 1508)
      }
      walk(588, 1507)
      if (!g.discoveries?.includes(bell.house!)) throw Error('教会が地図に記されなかった')
      take('door', 30, 20)
      return images
    }, route)
    await Promise.all(
      shots.map(({ name, png, cross, bowl, check }) => {
        if (check) console.log(name, cross, bowl)
        return writeFile(info.outputPath(name + '.png'), Buffer.from(png, 'base64'))
      }),
    )
    const towers = shots.filter((s) => s.check)
    expect(towers).toHaveLength(route === '浅瀬' ? 5 : 6)
    // 見通せる距離の外でも、町へ入る前に塔の先か鐘のどちらかが闇の中に見分けられる。
    for (const { name, k, cross, bowl } of towers)
      if (/^(bridge|east)-\d+-\d+-(day|fog)$/.test(name))
        // 最も寄った画面では鐘が下端の外になり、屋根の十字架だけが目印になる。
        expect(cross + bowl, name).toBeGreaterThan(k * k * (bowl ? 0.1 : 0.06))
  })
}
