import { expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { test } from './turn'

const rate = 24000
function wav(pcm: Buffer) {
  const head = Buffer.alloc(44)
  head.write('RIFF')
  head.writeUInt32LE(36 + pcm.length, 4)
  head.write('WAVEfmt ', 8)
  head.writeUInt32LE(16, 16)
  head.writeUInt16LE(1, 20)
  head.writeUInt16LE(2, 22)
  head.writeUInt32LE(rate, 24)
  head.writeUInt32LE(rate * 4, 28)
  head.writeUInt16LE(4, 32)
  head.writeUInt16LE(16, 34)
  head.write('data', 36)
  head.writeUInt32LE(pcm.length, 40)
  return Buffer.concat([head, pcm])
}

// 中央に置いた音は左右で3 dBずつ下がる。
const decibel = (v: number) => 20 * Math.log10(v) + 3

test('全ての音名を一つずつ録り、大きさと長さを一覧にする', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const rows = await page.evaluate(async () => {
    const { playEffect } = await import('../src/view/sound.ts')
    const { loadRecordings } = await import('../src/view/samples.ts')
    const { voicedNames, omens } = await import('../src/view/voicing.ts')
    const { encode } = await import('./record.ts')
    const started = performance.now()
    if (!(await loadRecordings())) throw Error('録音を読めない')
    const loading = performance.now() - started
    const out = []
    for (const name of voicedNames) {
      const ctx = new OfflineAudioContext(2, 24000 * 4, 24000)
      playEffect(ctx, ctx.destination, name, 0, 1, 'earth', 0.3)
      // oxlint-disable-next-line no-await-in-loop
      const mix = await ctx.startRendering()
      const data = mix.getChannelData(0)
      let peak = 0,
        last = 0,
        loud = 0,
        sum = 0
      for (let i = 0; i < data.length; i++) {
        const v = data[i]!
        peak = Math.max(peak, Math.abs(v))
        if (Math.abs(v) > 0.002) last = i / 24000
        sum += v * v
        if (i >= 9600) sum -= data[i - 9600]! ** 2
        loud = Math.max(loud, sum / 9600)
      }
      const onset = data.findIndex((v) => Math.abs(v) > peak * 0.2) / 24000
      out.push({
        name,
        omen: name in omens,
        peak,
        loud: Math.sqrt(loud),
        onset: Number(onset.toFixed(3)),
        last: Number(last.toFixed(2)),
        pcm: encode(mix),
      })
    }
    return { out, loading }
  })
  console.log('読み込み ' + rows.loading.toFixed(0) + ' ms')
  await writeFile(
    info.outputPath('names.json'),
    JSON.stringify(rows.out, (key, value: unknown) => (key === 'pcm' ? undefined : value)),
  )
  await writeFile(
    info.outputPath('names.wav'),
    wav(Buffer.concat(rows.out.map((r) => Buffer.from(r.pcm, 'base64')))),
  )
  for (const row of rows.out) expect(decibel(row.peak), row.name).toBeLessThan(0)
})

const scenes = ['昼の村', '夜の村', '鐘の後の静止', '屋内の籠城', '地下', '戦闘'] as const
for (const [index, title] of scenes.entries())
  test(title + 'の三十秒を録る', async ({ page }, info) => {
    if (process.env.OSR_SYNTH) await page.route(/\.mp3$/, (route) => route.abort())
    await page.goto('/e2e/frames.ts')
    const { pcm, heard } = await page.evaluate(async (which) => {
      const { listen, unlock } = await import('../src/view/audio.ts')
      const { loadRecordings } = await import('../src/view/samples.ts')
      const { generate } = await import('../src/world/land.ts')
      const { start, step } = await import('../src/game/simulation.ts')
      const { sound } = await import('../src/game/model.ts')
      const { prepare } = await import('../src/world/district.ts')
      const { record, encode } = await import('./record.ts')
      await loadRecordings()
      const { ctx } = record(30)
      unlock()
      const g = start(generate(518), 518, '従士')
      const p = g.player
      g.weather = '晴れ'
      const hours = [13, 22.5, 19, 23, 14, 21][which]!
      g.time = hours * 3600
      if (which === 2) g.tolled = 19 * 3600
      const home = g.houses.find((h) => h.floor === 0 && Math.hypot(h.x - p.x, h.y - p.y) < 60)!
      if (which === 3) Object.assign(p, { x: home.x, y: home.y })
      if (which === 4) Object.assign(p, { x: 585, y: 1497, floor: -1 })
      prepare(g, p, 40)
      const foes = g.actors.filter((a) => a.hp > 0 && a.name === '歩く死者')
      const near = which === 5 ? 3 : which === 0 || which === 2 ? 0 : 1
      for (const [i, a] of foes.slice(0, near).entries()) {
        const far = which === 5 ? 3 + i : which === 3 ? home.w / 2 + 2 : 7
        const at = { x: p.x + far, y: p.y + i - 1, floor: p.floor }
        Object.assign(a, { ...at, home: at })
      }
      // 静けさと持続音を測る場面では、村の死者を遠ざける。夜の村では一体だけが近くをうろつく。
      if (which < 3)
        for (const a of g.actors)
          if (!foes.slice(0, near).includes(a) && Math.hypot(a.x - p.x, a.y - p.y) < 45) a.hp = 0
      Object.defineProperty(ctx, 'currentTime', { get: () => g.tick / 30 })
      listen(g, 30, 0.75, 0.3)
      const names: Record<string, number> = {}
      for (let i = 0; i < 899; i++) {
        const moving = which !== 3 && i % 240 < 120
        const attack = which === 5 && i % 45 === 20
        const foe = g.actors.find((a) => a.hp > 0 && Math.hypot(a.x - p.x, a.y - p.y) < 3)
        p.hp = 100
        if (which === 1) Object.assign(foes[0]!, { x: p.x + 7, y: p.y - 4 })
        if (which === 5) for (const a of foes.slice(0, near)) a.hp = Math.max(a.hp, 40)
        step(g, {
          x: which === 5 ? 0 : moving ? (i % 480 < 240 ? 1 : -1) : 0,
          y: 0,
          aim: foe ?? { x: p.x + 1, y: p.y, floor: p.floor },
          attack,
          guard: false,
          push: false,
          run: false,
        })
        if (which === 3 && i > 120) {
          const door = { x: home.x, y: home.y + home.h / 2, floor: 0 }
          if (i % 38 === 0 && i < 700) sound(g, door, '戸を叩く', 14)
          if (i === 420) sound(g, { ...door, x: door.x - 3 }, '窓が破れる', 22)
          if (i === 720) sound(g, door, '板が割れる', 22)
        }
        for (const n of g.noises) if (n.tick === g.tick) names[n.name] = (names[n.name] ?? 0) + 1
        listen(g, 30, 0.75, 0.3)
      }
      return { pcm: encode(await ctx.startRendering()), heard: names }
    }, index)
    console.log(title, heard)
    await writeFile(info.outputPath('scene.wav'), wav(Buffer.from(pcm, 'base64')))
  })
