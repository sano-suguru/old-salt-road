import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'

test('種518の工兵が穀物を取り出し、石垣の畑に播いて収穫する', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const result = await page.evaluate(async () => {
    const { start, step } = await import('../src/game/simulation.ts')
    const { distance } = await import('../src/game/model.ts')
    const { at } = await import('../src/world/terrain.ts')
    const { reach, choices } = await import('../src/ui/interact.ts')
    const { transfer } = await import('../src/game/items.ts')
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { album, monitor } = await import('./frames.ts')
    const g = start(valley518(), 518, '工兵'),
      p = g.player
    const walk = (x: number, y: number) => {
      const aim = at(x, y),
        end = g.tick + 150
      while (distance(p, aim) > 0.06) {
        if (g.tick >= end) throw Error('道が塞がった ' + [x, y])
        step(g, {
          x: x - p.x,
          y: y - p.y,
          aim,
          run: false,
          attack: false,
          push: false,
          guard: false,
        })
      }
    }
    function use(id: string, what: string) {
      const b = reach(g).find((t) => t.id === id)
      if (!b || !('kind' in b)) throw Error('手が届かない ' + id)
      const list = choices(g, b, () => {})
      const o = list.find((a) => a.name.includes(what))
      if (!o) throw Error(what + ' がない ' + list.map((a) => a.name))
      o.start()
      return b
    }
    const count = () => p.items.filter((s) => s.item === 'grain').reduce((n, s) => n + s.count, 0)
    walk(511, 1506.6)
    use('D-h0-0', '戸を開ける')
    walk(511, 1504)
    walk(510.4, 1503.7)
    const box = use('D-h0-36', '中身を見る')
    transfer(g, box.items.find((s) => s.item === 'grain')!.id, box)
    walk(511, 1504.4)
    walk(511, 1506.6)
    use('D-h0-0', '戸を閉める')
    walk(510, 1510)
    walk(508, 1518.9)
    const canvas = document.createElement('canvas')
    canvas.width = 1280
    canvas.height = 720
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const book = album(),
      out = monitor(gl),
      draw = createScene(gl)
    const field = g.props.find((b) => b.id === 'D-town-32')!
    const wild = reach(g).find(
      (b) => 'kind' in b && b.kind === 'grain' && b.x === 507 && b.y === 1519,
    )!
    const stages: Record<string, string | number | undefined>[] = []
    const capture = (id: string, angle = 30, k = 24, low = false) => {
      stages.push({
        id,
        tick: g.tick,
        x: p.x,
        y: p.y,
        time: g.time,
        stage: field.stage,
        ready: field.ready,
        grain: count(),
      })
      draw(g, { x: p.x, y: p.y, k, angle, low, alpha: 0, reveal: true })
      const image = out()
      book.record(id, gl, image)
      return image
    }
    const empty = capture('empty')
    use(field.id, '播く')
    const dry = capture('seed')
    use(field.id, '水をやる')
    const wet = capture('wet')
    if (empty.every((v, i) => dry[i] === v) || dry.every((v, i) => wet[i] === v))
      throw Error('播種・給水の畝が変わらない')
    use(wild.id, '採る')
    capture('cut')
    const watered = g.time
    for (const hour of [4, 20, 24, 40, 48]) {
      // 操作可能な地点と既存の収穫時刻を保ち、待ち時間だけ省く。
      g.time = watered + hour * 3600
      const frame = capture('hour' + hour)
      if (hour === 48 && frame.every((v, i) => v === dry[i]))
        throw Error('播種した時から実っている')
    }
    const before = count()
    use(field.id, '収穫')
    capture('empty-again')
    const after = count()
    g.weather = '雨'
    use(field.id, '播く')
    capture('rain', 120, 20, true)
    // 同じ六区画を時差播き。比較用に天候と収穫を待つ分だけ時計を進める。
    walk(508, 1520.5)
    const plots = g.props.filter(
      (b) => b.kind === 'field' && b.id.startsWith('D-town-') && b !== field,
    )
    for (const [i, h] of [24, 20, 4, 0].entries()) {
      g.time += h * 3600
      if (i === 3) g.weather = '晴れ'
      use(plots[i]!.id, '播く')
    }
    walk(510.7, 1520.4)
    const first = capture('garden')
    for (const angle of [120, 210, 300]) capture('garden' + angle, angle)
    capture('distant', 210, 20, true)
    const back = capture('back')
    if (first.some((v, i) => back[i] !== v)) throw Error('畝が回転で変わった')
    return { pairs: book.pairs, stages, before, after }
  })
  console.table(result.stages)
  await Promise.all(
    result.pairs.flatMap(({ name, inner, outer }) => [
      writeFile(info.outputPath(name + '.png'), Buffer.from(inner, 'base64')),
      writeFile(info.outputPath(name + '-2x.png'), Buffer.from(outer, 'base64')),
    ]),
  )
  expect(result.after - result.before).toBe(4)
})
