import { Framing } from './view/framing'
import { harvestHint, harvestLoad, takeRecord } from './game/life'
import { restTime } from './ui/rest'
import { Whisper } from './ui/body'
import { ailments } from './game/wording'
import { itemIcon } from './ui/itemIcon'
import { inscription } from './ui/inscription'
import { signPrompt } from './ui/clues'
import { confronted } from './game/strikes'
import { stoneHint } from './game/masonry'
import { atRisk } from './ui/neighbors'
import { canTrade } from './game/village'
import { meter } from '../e2e/meter'
import { Motion, Budget, FrameClock, restSpeed } from './view/motion'
import { supported } from './view/pipeline'
import type { createScene } from './view/scene'
import { pointer, viewport } from './view/pixels'
import { lookAhead, missile, pick } from './view/aim'
import { projection } from './view/projection'
import { cover } from './ui/cover'
import { settings, binding, keyName, options, persist } from './ui/settings'
import { chooseJob, download, title } from './ui/start'
import { area, button, element, menu, panel } from './ui/dom'
import { examine } from './ui/examine'
import { bags } from './ui/bags'
import { foreword, showEnding } from './ui/story'
import { map } from './ui/map'
import {
  cargoPrompt,
  choices,
  buildingPrompt,
  pile,
  reach,
  subject,
  waterOption,
} from './ui/interact'
import { canPeek } from './game/hinges'
import { step, respawn, waterEdge } from './game/simulation'
import { costText, construct, plans, preview, type Part } from './game/build'
import { type Game, type Prop, notify } from './game/model'
import { useQuick, work, swap } from './game/items'
import { save } from './save/store'
import { gap, inside } from './world/space'
import { unlock, silence, listen, restoreAudio } from './view/audio'
import { closeUp } from './view/cut'
import { workshop } from './view/workshop'

const canvas = document.querySelector<HTMLCanvasElement>('#world')!
const backdrop = document.querySelector<HTMLCanvasElement>('#cover')!
const hud = document.querySelector<HTMLElement>('#hud')!
const keys = new Set<string>()
const write = (id: string, text: string) => {
  const el = document.getElementById(id)!
  if (el.textContent !== text) el.textContent = text
}
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false })
let painter: typeof createScene | undefined
const tooSmall = '描画用の画像を確保できません。'
let unavailable = ''
let scene: ReturnType<typeof createScene> | undefined
// 復旧時に窓が小さければ、描画できる大きさに戻るまで最初の転送を待つ。
let needsFrame = false
// 確定画面は現在の世界のものだけを使う。別枠やGPU復旧前の像は使わない。
let hasPicture = false
let game: Game | undefined,
  slot = 0,
  paused = true,
  angle = 30,
  zoom = 1,
  nextAngle = angle,
  nextZoom = zoom,
  turn = 0,
  moving: Prop | undefined,
  building: Part | undefined
let view = viewport(0, 0),
  cursor: { x: number; y: number } | null = null
let line: ReturnType<typeof pick> | undefined
let attack: { at: ReturnType<typeof pick>; guard: boolean } | undefined
let guard = false,
  push = false,
  wake = false,
  brake: string | undefined,
  closeOnShift: string | undefined,
  held = -1,
  last = performance.now(),
  elapsed = 0
let traders: Game['actors'] = []
let pane = '',
  box: Prop | null = null,
  risk: Prop[] | undefined,
  refreshPanel: (() => void) | undefined
let forewordUntil = 0
let region = '',
  regionUntil = 0
const body = new Whisper()
const motion = new Motion(),
  sculptNear = workshop(),
  timebase = new FrameClock(),
  budget = new Budget()
let savePending: { stopped: boolean; exit: boolean; automatic: boolean } | undefined,
  pausedError = ''
let cx = 0,
  cy = 0
// 屋外は横約27 m、屋内は約20 mを映す。ホイールの一段はどちらでも同じ比率で動く。
let indoors = false,
  distant = false
const framing = new Framing()
const scale = () => (indoors ? [24, 32, 40] : distant ? [16, 20, 24] : [20, 24, 32])[zoom]!
// 倍率や向きを変えた時刻。直前の画面を短く溶かして切り替える。
const fadeTime = 260
let cutAt = -Infinity
const camera = () => projection(angle, scale())
// 入力は最後に表示した画面上で解決する。次の描画までに回転や倍率変更が入る場合がある。
let shown = camera()
function cancelAction() {
  closeOnShift = undefined
  line = undefined
  attack = undefined
  guard = push = wake = false
  held = -1
}
function reset(crossing = false) {
  // 次の固定更新より先に階段を使っても、直前の旋回と倍率を取り消さない。
  if (!crossing) {
    nextAngle = angle
    nextZoom = zoom
  }
  keys.clear()
  brake = undefined
  cancelAction()
  last = performance.now()
  timebase.reset(last)
  motion.clear()
  budget.reset(settings.low)
}
function close() {
  write('danger', '')
  menu.replaceChildren()
  menu.className = ''
  pane = ''
  box = null
  traders = []
  risk = undefined
  refreshPanel = undefined
  moving = undefined
  building = undefined
  cancelAction()
}
// 生成・読込の完了待ちに別の窓へ移ると、まだゲームがなくblur時には停止できない。
const canPlay = () => !!view && !!scene && !needsFrame && !document.hidden && document.hasFocus()
function resume() {
  if (!game || !canPlay()) return
  backdrop.hidden = true
  hud.hidden = false
  if (game.player.hp <= 0) {
    defeat(game)
    return
  }
  if (game.ending && !game.ending.seen) {
    conclude(game)
    return
  }
  unlock()
  reset()
  close()
  if (savePending) savePending.stopped = false
  paused = false
}
function walkKeys() {
  const names = ['KeyW', 'KeyA', 'KeyS', 'KeyD'].map(keyName)
  if (names.every((k) => k.endsWith('矢印'))) return '矢印キー'
  return names.join(names.every((k) => k.length === 1) ? '' : '・')
}
// 書込先を失った世界でも、退避と取消を選べる。ほかのタブの枠には触れない。
function leaveUnsaved(g: Game) {
  if (savePending) return
  const d = panel('保存せずタイトルに戻りますか', pause, 'abandon')
  const actions = element('div', '', 'choices')
  d.append(
    element('p', area(g.player)),
    element(
      'p',
      'この画面での未保存の変更は失われます。残したい場合は「書き出す」でファイルを保存してください。',
      'red',
    ),
    actions,
  )
  // 前画面の「保存せずタイトルへ」と同じ位置に確定ボタンを置かない。
  actions.append(
    button(
      '保存せずに戻る',
      () => {
        if (game !== g || savePending) return
        game = undefined
        showTitle()
      },
      'red',
    ),
    button('書き出す', () => download(g)),
  )
}
function pause() {
  // 終了時の記録を切り取った後、窓の縮小やGPU復旧で再開ボタンを戻さない。
  if (!game || savePending?.exit || (scene && menu.classList.contains('ending'))) return
  reset()
  close()
  paused = true
  fallen = 0
  silence()
  if (!savePending) write('notice', '')
  still(game)
  menu.className = 'pause'
  const g = game,
    ready = !!view && !!gl && !gl.isContextLost() && !needsFrame,
    d = panel('一時停止', ready && scene ? resume : undefined, 'pause-sheet')
  d.append(element('p', area(g.player)))
  if (pausedError) d.append(element('p', pausedError, 'red'))
  const list = element('div', '', 'choices')
  const play = scene ? button('再開', resume, 'gold') : button('描画を再試行', restore, 'gold')
  play.disabled = !ready
  list.append(
    play,
    button('設定', () => options(pause)),
    button('保存', () => void record()),
    button('書き出す', () => download(g)),
    button('保存してタイトルへ', () => void record(true)),
  )
  if (pausedError) list.append(button('保存せずタイトルへ', () => leaveUnsaved(g), 'red'))
  d.append(
    list,
    element(
      'p',
      walkKeys() +
        ' 移動　' +
        keyName('ShiftLeft') +
        ' 走る　' +
        keyName('KeyC') +
        ' しゃがむ　' +
        keyName('KeyQ') +
        '・' +
        keyName('KeyF') +
        ' 回転　ホイール 倍率',
    ),
    element(
      'p',
      keyName('KeyE') +
        ' 調べる　' +
        (settings.toggle ? '操作一覧を表示' : '長押しで操作一覧') +
        '　' +
        keyName('Tab') +
        ' 持ち物　' +
        keyName('KeyB') +
        ' 建築　' +
        keyName('KeyM') +
        ' 地図　' +
        keyName('KeyV') +
        '\u00a0戸や窓から覗く',
    ),
    element(
      'p',
      '左 攻撃　右 防御・照準　' + keyName('Space') + ' 押し返す　' + keyName('KeyR') + ' 持ち替え',
    ),
  )
}
async function record(exit = false, keep = false) {
  if (!game) return
  const g = game
  // 遺体を映している間と次の人を選ぶ画面には、保存の文字を重ねない。
  const quiet = g.player.hp <= 0 && !exit && !menu.querySelector('.pause-sheet')
  if (exit) menu.replaceChildren(element('h2', '保存中…', 'busy'))
  const automatic = !paused && !exit && !keep
  if (!automatic) write('autosave', '')
  write(automatic ? 'autosave' : 'notice', exit || quiet ? '' : '保存中…')
  // 同じ停止画面での連打をまとめる。先行する自動保存の途中で死亡・
  // 再出発しても、新しい記録はその場で切り取り、ストア側で順に書く。
  if (savePending?.stopped) {
    savePending.exit ||= exit
    return
  }
  const pending = { stopped: paused, exit, automatic }
  savePending = pending
  try {
    await save(slot, g, false, keep)
    if (savePending !== pending) return
    pausedError = ''
    elapsed = 0
    // 渇き、足音、消火などで起きた理由を直後の自動保存で消さない。
    if (automatic) write('autosave', quiet ? '' : '保存しました')
    else if (!quiet) {
      notify(g, keep ? '書き留めた。この灯の時まで戻れる' : '保存しました')
      write('notice', g.notice)
    }
    if (pending.exit) {
      game = undefined
      showTitle()
    } else if (paused && menu.querySelector('.pause-sheet')) pause()
  } catch (e) {
    if (savePending !== pending) return
    savePending = undefined
    // 容量不足などが続いても、再開直後の保存でまた停止させない。
    // 警告は保存成功まで残し、手動保存と休息後の保存はいつでも試せる。
    elapsed = 0
    pausedError = e instanceof Error ? e.message : String(e)
    pause()
    write('autosave', '')
    write('notice', '保存できませんでした')
  } finally {
    if (savePending === pending) savePending = undefined
  }
}
type Lesson = 'actions' | 'push' | 'build'
let firstUntil = 0,
  hintUntil = 0,
  teaching: Lesson | undefined
function learned(id: Lesson | 'walk' | 'bags') {
  if (teaching === id) hintUntil = 0
  if (!settings.seen.includes(id)) {
    settings.seen.push(id)
    persist()
  }
}
function teach(g: Game, id: Lesson) {
  learned(id)
  teaching = id
  hintUntil = g.tick + 120
}
// 一時停止中に割り当てや長押しを替えても、足元の表示と同じ操作を案内する。
function hint() {
  if (teaching === 'push') return keyName('Space') + '　押し返して距離をとる'
  if (teaching === 'build') return keyName('KeyB') + '　建築'
  return keyName('KeyE') + (settings.toggle ? '　操作一覧' : '　長押しで操作一覧')
}
function enter(g: Game, n: number) {
  firstUntil = 240
  hintUntil = 0
  game = g
  sculptNear(g)
  body.reset(g)
  write('autosave', '')
  hasPicture = false
  slot = n
  cx = g.player.x
  cy = g.player.y
  elapsed = 0
  if (g.tick) forewordUntil = 0
  else narrate(g)
  angle = 30
  zoom = 1
  shown = camera()
  // 最初の固定更新前に保存済みの音を無音で読み、字幕だけを引き継ぐ。
  restoreAudio(g, angle)
  if (import.meta.env.MODE === 'e2e') Object.assign(window, { road: g })
  if (needsFrame) {
    // タイトルや読込の途中で復旧した場合も、初回描画から始める。
    resize()
    pause()
  } else if (canPlay()) resume()
  else pause()
}
function showTitle() {
  pausedError = ''
  write('notice', '')
  close()
  paused = true
  hud.hidden = true
  backdrop.hidden = false
  title(enter, () => (!gl || gl.isContextLost() ? 'WebGL 2 が使えません。' : unavailable), prepare)
}
// タイトル時点でWebGL 2を確認し、風景と断面は地図の生成・読込に合わせて用意する。
// 読込失敗時は保存に進まない。書き出しと設定には描画器を必要としない。
async function prepare() {
  if (!gl || gl.isContextLost() || unavailable) return false
  if (scene) return true
  let timer: number | undefined
  try {
    // 遅れて届いた風景で、別の枠を選択中の画面を切り替えない。
    painter ??= (
      await Promise.race([
        import('./view/scene'),
        new Promise<never>((_, reject) => {
          timer = window.setTimeout(() => reject(new Error('風景の応答待ち')), 60000)
        }),
      ])
    ).createScene
    if (!scene && !gl.isContextLost()) init()
    return !!scene
  } catch {
    unavailable = '風景を読み込めませんでした。接続を確かめてください。'
    return false
  } finally {
    clearTimeout(timer)
  }
}
function init() {
  hasPicture = false
  try {
    if (!gl) return
    if (painter) {
      scene = painter(gl)
      unavailable = ''
    } else if (!supported(gl)) unavailable = tooSmall
    else if (unavailable === tooSmall) unavailable = ''
  } catch (e) {
    console.error(e)
    unavailable = '描画の準備に失敗しました。'
    scene = undefined
  }
}
const lostWarning = '描画の復旧を待っています。保存・書き出しは可能です'
function resize() {
  const small = !view
  const w = Math.round(innerWidth * devicePixelRatio),
    h = Math.round(innerHeight * devicePixelRatio)
  const changed = canvas.width !== w || canvas.height !== h
  if (w && h) {
    if (canvas.width !== w) canvas.width = w
    if (canvas.height !== h) canvas.height = h
  }
  const lost = gl?.isContextLost()
  view =
    w && h && gl && !lost ? viewport(gl.drawingBufferWidth, gl.drawingBufferHeight) : viewport(w, h)
  if (needsFrame && view && !lost) verifyFrame()
  // Canvas の寸法変更は転送先を消す。停止中は最後の640×360をそのまま再転送。
  else if (changed && game && paused && view && !lost && hasPicture) scene?.redisplay()
  write(
    'warning',
    lost
      ? lostWarning
      : !view
        ? '640×360 以上に広げてください'
        : game && !scene
          ? '描画を復旧できません。記録を保存するか書き出してください'
          : '',
  )
  if (game && small !== !view) pause()
}
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  scene = undefined
  needsFrame = false
  pause()
  write('warning', lostWarning)
})
function appearance() {
  return {
    angle,
    k: scale(),
    low: settings.low,
    level: settings.low ? 3 : budget.level,
    blood: settings.blood,
    flash: settings.flash,
    warnings: settings.ranges,
    wider: settings.wider * 20,
    bright: 1 + settings.bright * 0.22,
    now: performance.now() / 1000,
    blend: Math.max(0, 1 - (performance.now() - cutAt) / fadeTime),
  }
}
function verifyFrame() {
  if (!gl || !game || !scene) return
  needsFrame = false
  try {
    shown = camera()
    cx = game.player.x
    cy = game.player.y
    scene(game, { ...appearance(), x: cx, y: cy, alpha: 0 })
    // 復旧直後の一枚だけ調べる。毎フレームのGPU同期は避ける。
    if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) scene = undefined
    else {
      hasPicture = true
      backdrop.hidden = true
    }
  } catch (e) {
    console.error(e)
    scene = undefined
  }
}
function restore() {
  if (!gl || gl.isContextLost()) return
  init()
  needsFrame = !!scene || !game
  resize()
  // 応答待ちの枠を再度選べると、古い応答で進行中の旅を上書きし得る。
  if (game) pause()
  else if (!menu.querySelector('.busy')) showTitle()
}
canvas.addEventListener('webglcontextrestored', restore)
window.addEventListener('blur', () => {
  if (game && !paused) pause()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game && !paused) pause()
})
window.addEventListener('resize', resize)
function inventory(container: Prop | null = null) {
  if (!game) return
  close()
  pane = 'bags'
  box = container
  refreshPanel = bags(game, box, close)
}
function interact(long: boolean) {
  if (!game) return
  const g = game,
    near = reach(g),
    first = near[0],
    river = waterOption(g)
  if (first || river) learned('actions')
  if (
    !long &&
    first &&
    'kind' in first &&
    [
      'door',
      'well',
      'shelf',
      'bag',
      'crate',
      'sign',
      'branch',
      'rock',
      'apple',
      'grain',
      'straw',
      'log',
      'scrap',
    ].includes(first.kind) &&
    first.hp > 0
  ) {
    const drops = pile(near)
    if (drops && drops.length > 1) {
      close()
      pane = 'choices'
      const d = panel('足元の荷', close, 'drops')
      for (const b of drops) {
        const choose = button(
          subject(b),
          () => {
            close()
            if (!reach(g).includes(b)) notify(g, '手が届かない')
            else inventory(b)
          },
          'row',
        )
        choose.prepend(itemIcon(b.items[0]!, g.time))
        d.append(choose)
      }
      return
    }
    const action = choices(g, first, inventory)[0]
    if (action) {
      action.start()
      if (takeRecord(g)) void record(false, true)
      return
    }
  }
  close()
  pane = 'choices'
  refreshPanel = examine(g, near, river, angle, {
    open: inventory,
    close,
    traders,
    highlight: (parts) => {
      risk = parts
    },
    choose(t, a) {
      close()
      const floor = g.player.floor
      a.start()
      if (takeRecord(g)) void record(false, true)
      if (a.move && 'kind' in t) {
        building = a.move
        moving = t
        turn = 0
      }
      if (a.risk && work(g)?.name === a.name) risk = a.risk
      if (floor !== g.player.floor) {
        reset(true)
        cx = g.player.x
        cy = g.player.y
      }
    },
  })
}
function buildMenu() {
  pane = 'build'
  const d = panel('建築', close)
  d.append(element('p', 'ホイールで向きを変える　左で置く　右でやめる'))
  const group = element('div', '', 'choices')
  for (const part of ['floor', 'post', 'wall', 'door', 'roof', 'crate', 'hearth', 'bed'] as const)
    group.append(
      button(plans[part].name + '　' + costText(part), () => {
        close()
        building = part
        turn = 0
      }),
    )
  d.append(group)
}
function back() {
  if (!game) {
    menu.querySelector<HTMLButtonElement>('.top button')?.click()
    return
  }
  if (paused) {
    if (menu.querySelector('.settings,.abandon,.defeat')) pause()
    else if (!savePending) resume()
  } else if (pane || building) close()
  else pause()
}
function point(e: MouseEvent) {
  return pointer(view, canvas.getBoundingClientRect(), e.clientX, e.clientY)
}
function aim(g: Game) {
  const p = g.player
  if (!cursor) return { x: p.x + Math.cos(p.angle), y: p.y + Math.sin(p.angle), floor: p.floor }
  const mode = building || !missile(p) ? 'surface' : guard && !keys.has('AltLeft') ? 'air' : 'floor'
  return pick(g, shown, cx, cy, cursor, mode)
}
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && !e.repeat) {
    back()
    return
  }
  if (
    !game ||
    paused ||
    game.player.hp <= 0 ||
    e.target instanceof HTMLInputElement ||
    e.ctrlKey ||
    e.metaKey
  )
    return
  const k = binding(e.code)
  if (!k) return
  e.preventDefault()
  if (e.repeat) return
  const g = game,
    p = g.player
  keys.add(k)
  if (k === 'Tab' || k === 'KeyB' || k === 'KeyM') {
    // 収納のShift＋クリックを優先し、画面を閉じる割り当てなら単独で離した時だけ閉じる。
    if (box && (e.code === 'ShiftLeft' || e.code === 'ShiftRight')) {
      closeOnShift = e.code
      return
    }
    if (pane || building) {
      close()
      return
    }
    // 移動は続けられるが、押したままのEや次の更新待ちの攻撃は窓の裏へ渡さない。
    cancelAction()
    if (k === 'Tab') {
      learned('bags')
      inventory()
    } else if (k === 'KeyB') {
      learned('build')
      buildMenu()
    } else {
      pane = 'map'
      refreshPanel = map(g, close, () => angle)
    }
    return
  }
  // 地図では紙の北・縮尺・見ている場所を保って、画面奥に進む方角を選べる。
  if ((!pane || pane === 'map') && (k === 'KeyQ' || k === 'KeyF'))
    nextAngle = (nextAngle + (k === 'KeyQ' ? 270 : 90)) % 360
  if (pane) return
  if (k === 'KeyC') p.crouch = !p.crouch
  // 設置中に押した調査キーを、確定や右クリック取消後の開閉に渡さない。
  if (k === 'KeyE' && !building) {
    if (p.rest) wake = true
    else if (settings.toggle) interact(true)
    else held = g.tick
  }
  if (k === 'KeyR') swap(g)
  if (k === 'Space') {
    if (!p.ride) learned('push')
    push = true
    brake = p.ride
  }
  if (k.startsWith('Digit')) useQuick(g, Number(k.slice(-1)) - 1)
})
window.addEventListener('keyup', (e) => {
  const k = binding(e.code)
  if (!k) return
  keys.delete(k)
  if (e.code === closeOnShift) close()
  if (k === 'Space') brake = undefined
  if (k === 'KeyE' && held >= 0 && !paused) {
    held = -1
    interact(false)
  }
})
menu.addEventListener('pointerdown', () => {
  closeOnShift = undefined
})
window.addEventListener('pointerdown', () => unlock(), { once: true })
canvas.addEventListener('pointermove', (e) => {
  cursor = point(e)
})
canvas.addEventListener('pointerleave', () => {
  cursor = null
})
canvas.addEventListener('contextmenu', (e) => e.preventDefault())
// 右で構えたままの左押下も個別に受け取る。pointerdown は最初の一つしか届かない。
canvas.addEventListener('mousedown', (e) => {
  if (!game || paused || game.player.hp <= 0 || !(cursor = point(e))) return
  if (pane) {
    close()
    return
  }
  if (building) {
    if (e.button === 0) construct(game, building, aim(game), turn, moving)
    moving = undefined
    building = undefined
  } else if (e.button === 0) {
    // ポインタだけが先に動いても、直前の照準線と同じ遠近・高さで放つ。
    attack = { at: guard && line ? line : aim(game), guard }
  } else if (e.button === 2) guard = settings.toggle ? !guard : true
})
window.addEventListener('mouseup', (e) => {
  if (e.button === 2 && !settings.toggle) guard = false
})
canvas.addEventListener('wheel', (e) => {
  if (paused || pane) return
  e.preventDefault()
  if (building) turn = (turn + Math.sign(e.deltaY) + 4) % 4
  else nextZoom = Math.min(2, Math.max(0, nextZoom - Math.sign(e.deltaY)))
})
function focus(g: Game, center: { x: number; y: number }) {
  const ranged = guard && !building && !!missile(g.player)
  const shift = lookAhead(shown, ranged ? cursor : null)
  cx = center.x + shift.x + framing.x
  cy = center.y + shift.y + framing.y
  return ranged
}
function tick(g: Game) {
  // step で次の tick に進む前に、これから処理する12 tick目の入力を長押しと決める。
  // 次の固定更新を待つと、ちょうど12 tickで離した場合だけ短押しになる。
  if (held >= 0 && g.tick + 1 - held >= 12) {
    held = -1
    interact(true)
  }
  const axis = (a: string, b: string) => Number(keys.has(a)) - Number(keys.has(b))
  // 視点と入力を同じ固定更新で切り替える。描画だけのコマでは回さない。
  // 既に押した攻撃は、押した時に見ていた画面の照準を保持する。
  const turning = angle !== nextAngle
  const sheltered = closeUp(g)
  const far = framing.update(g).far && !sheltered
  if (turning || zoom !== nextZoom || sheltered !== indoors || far !== distant) {
    distant = far
    angle = nextAngle
    zoom = nextZoom
    indoors = sheltered
    cutAt = performance.now()
    shown = camera()
    focus(g, g.player)
  }
  const vector = shown.unproject(axis('KeyD', 'KeyA'), axis('KeyS', 'KeyW'), 0)
  motion.capture(g)
  if (g.tick % 15 === 0) sculptNear(g)
  const resting = g.player.rest > 0
  step(g, {
    ...vector,
    run: keys.has('ShiftLeft'),
    peek: keys.has('KeyV') && !pane && !building,
    attack: !!attack,
    wake,
    // 徒歩の押し返しと荷車を放す操作は一度だけ。舟の制動は押している間続く。
    push: push || (!!brake && brake === g.player.ride),
    guard: attack?.guard ?? guard,
    aim: attack?.at ?? aim(g),
  })
  // 押しただけで壁に止まった場合や、敵に押された場合には歩行済みにしない。
  if (
    (vector.x || vector.y) &&
    g.player.moving &&
    !g.player.ride &&
    !settings.seen.includes('walk')
  )
    learned('walk')
  attack = undefined
  push = wake = false
  if (brake !== g.player.ride) brake = undefined
  if (
    (box &&
      (gap(g.player, box) > 1.5 || (box.hp <= 0 && box.kind !== 'cart' && box.kind !== 'boat'))) ||
    (pane === 'choices' && (g.player.hit || traders.some((a) => !canTrade(g, a))))
  )
    close()
  // 舟の接岸が変わったフレームから、荷台の受け渡しを確定時と揃える。
  const freight = box?.kind === 'boat' || box?.kind === 'cart'
  const woke = resting && !g.player.rest
  // 起床した tick に8倍速が終わる。地図と荷物欄にも寝具の破損や体調をすぐ反映する。
  if (woke || g.tick % 10 === 0 || (freight && g.player.ride) || (turning && pane === 'map'))
    refreshPanel?.()
  if (g.player.hp <= 0) collapse(g)
  else if (g.ending && !g.ending.seen) conclude(g)
  else if (woke) void record()
}
// 保存直後の死や最初の描画前の停止でも、手前の画面だけを出さない。
// 音や操作案内を消費せず、補間や入力処理を始める前の世界を映す。
function still(g: Game) {
  if (hasPicture || !view || !scene || needsFrame || gl?.isContextLost()) return
  scene(g, { ...appearance(), x: cx, y: cy, alpha: 0 })
  hasPicture = true
  backdrop.hidden = true
}
// 遺体を数秒映してから暗くする。世界の更新は止まっているので、描画の時刻だけを進める。
const vigilTime = 4.6
let fallen = 0
function collapse(g: Game) {
  reset()
  close()
  hud.hidden = true
  fallen = performance.now()
  menu.replaceChildren()
  menu.className = 'death'
  write('notice', '')
  void record()
  hear(g)
}
function defeat(g: Game) {
  fallen = 0
  reset()
  close()
  silence()
  paused = true
  still(g)
  menu.className = 'death'
  const d = panel('次の弔い人', pause, 'defeat')
  const job = chooseJob(d, true)
  d.append(
    button(
      '村へ向かう',
      () => {
        respawn(g, job())
        if (g.player.hp > 0) {
          hintUntil = 0
          cx = g.player.x
          cy = g.player.y
          restoreAudio(g, angle, 'respawn')
          narrate(g)
          resume()
        }
      },
      'gold',
    ),
  )
}
// 選んだ後の文章を読み終えると、同じ場所から生活を続ける。
function conclude(g: Game) {
  reset()
  close()
  silence()
  paused = true
  still(g)
  hud.hidden = true
  showEnding(g, () => {
    resume()
    void record()
  })
}
function narrate(g: Game) {
  const lines = foreword(g).map((text) => element('p', text))
  document.querySelector<HTMLElement>('#foreword')!.replaceChildren(...lines)
  forewordUntil = g.tick + 330
}
function hear(g: Game) {
  return listen(g, angle, settings.effects / 100, settings.ambient / 100, !!pane)
}
function draw(g: Game, alpha: number) {
  const p = g.player
  const near = p.rest ? [] : reach(g),
    selected = near[0],
    drops = pile(near),
    target = selected && 'kind' in selected ? selected : null
  const ranged = focus(g, motion.sample(p, alpha))
  const at = aim(g)
  line = ranged && p.guard ? at : undefined
  const plan = building ? preview(g, building, at, turn, moving) : null
  if (!pane && !work(g)) risk = undefined
  const shake =
    settings.shake && !building && !ranged && p.hit
      ? shown.unproject(p.hit % 2 ? 1 : -1, 0, 0)
      : { x: 0, y: 0 }
  scene!(g, {
    x: cx + shake.x,
    y: cy + shake.y,
    motion,
    ...appearance(),
    alpha,
    aim: at,
    // 負荷の測定では、暗がりや物陰の敵も描いて上限に近い条件にする。
    ...(import.meta.env.MODE === 'measure' ? { reveal: true } : {}),
    ...(target && !pane ? { focus: target } : {}),
    ...(risk ? { risk } : {}),
    ...(plan ? { preview: { ...plan.b, open: !plan.error } } : {}),
  })
  hasPicture = true
  const subtitle = hear(g)
  const room = inside(g, p)
  // 地名は、その地域に入ったときだけ短く見せる。
  const here = area(p)
  if (here !== region) {
    region = here
    regionUntil = g.tick + 135
  }
  document.querySelector<HTMLElement>('#foreword')!.hidden =
    g.tick >= forewordUntil || !!pane || !!building
  write('place', g.tick < regionUntil ? here : '')
  // 画面には出さず、読み上げにはいつでも今の場所を渡す。
  const where = room ? here + '　' + (room.tavern ? '酒場' : room.name) : here
  if (canvas.ariaLabel !== where) canvas.ariaLabel = where
  write('caption', !pane && settings.captions ? subtitle : '')
  write('danger', pane && settings.captions ? subtitle : '')
  const manual = savePending && !savePending.automatic
  const action = work(g)
  // 作業の名前は進み具合の欄だけに出す。
  const noted = g.tick < g.until && g.notice !== action?.name
  if (manual || g.tick >= g.until || !inscription(g, angle))
    write('notice', manual ? '保存中…' : noted ? g.notice.replace('Space', keyName('Space')) : '')
  write('progress', action ? action.name : restTime(p.rest))
  const bar = document.getElementById('progress')!
  bar.classList.toggle('working', !!action)
  if (action) bar.style.setProperty('--done', String(1 - action.left / action.total))
  // 世界が進む操作パネルでも、傷を負ったらすぐ気付けるようにする。
  const injured = p.hp < 85 || p.bleeding
  write('state', pane ? (injured ? ailments(p)[0]! : '') : body.update(g).join('\n'))
  if (!pane && !building && settings.hints && !p.rest) {
    // タイトルでの再表示も、実際に世界へ戻ったところから8秒を数える。
    if (settings.replay) {
      hintUntil = 0
      firstUntil = g.tick + 240
      settings.replay = false
      persist()
    }
    const pushing = teaching === 'push' && g.tick < hintUntil
    const pushable = !p.ride && (pushing || !settings.seen.includes('push')) && confronted(g)
    // 初回案内の途中で相手が跳躍に入ったり、戸を閉めて離れたりする。
    if (
      (pushing && !pushable) ||
      (teaching === 'actions' && !selected) ||
      (teaching === 'build' && !room)
    )
      hintUntil = 0
    if (pushable && !pushing) {
      teach(g, 'push')
    } else if (g.tick >= hintUntil) {
      if (selected && !settings.seen.includes('actions')) teach(g, 'actions')
      else if (
        room &&
        !settings.seen.includes('build') &&
        !g.actors.some((a) => a.hp > 0 && inside(g, a) === room)
      )
        teach(g, 'build')
    }
  }
  let prompt = ''
  if (p.rest && !pane && !building) prompt = keyName('KeyE') + '　起きる'
  else if (building && plan) prompt = plans[building].name + '　' + (plan.error || plan.hint)
  else if (!pane) {
    const entry = target && buildingPrompt(g, target, settings.toggle)
    const next = target && harvestHint(g, target)
    // 調べた直後の通知と操作欄に同じ時刻を二度出さない。
    const announced = !manual && g.tick < g.until && g.notice === next
    if (selected)
      prompt =
        keyName('KeyE') +
        '　' +
        (target?.kind === 'stone'
          ? stoneHint(target)
          : drops
            ? drops.length > 1
              ? '足元の荷を選ぶ'
              : subject(selected)
            : entry
              ? entry + (canPeek(target) ? '　' + keyName('KeyV') + ' 覗く' : '')
              : target?.kind === 'cart' || target?.kind === 'boat'
                ? cargoPrompt(g, target)
                : target?.kind === 'sign'
                  ? signPrompt(target)
                  : (!announced && next) ||
                    (target && !next && harvestLoad(target)) ||
                    ('kind' in selected ? selected.name : subject(selected)))
    else if (waterEdge(g)) prompt = keyName('KeyE') + '　川の水'
    else if (settings.hints && g.tick < firstUntil && g.tick >= hintUntil && !p.ride) {
      if (!settings.seen.includes('walk')) prompt = walkKeys() + '　歩く'
      else if (!settings.seen.includes('bags')) prompt = keyName('Tab') + '　持ち物'
    }
  }
  write('hint', !p.rest && !pane && !building && settings.hints && g.tick < hintUntil ? hint() : '')
  if (!pane && !building && !p.rest) {
    const resident = atRisk(g, at)
    if (resident)
      prompt = resident === selected ? prompt + '　攻撃すると当たる' : resident.name + 'に当たる'
  }
  write('prompt', prompt)
}
function frame(now: number) {
  requestAnimationFrame(frame)
  if (!game || !scene) return
  if (
    canvas.width !== Math.round(innerWidth * devicePixelRatio) ||
    canvas.height !== Math.round(innerHeight * devicePixelRatio)
  )
    resize()
  if (paused || !view || !scene) return
  const g = game
  if (fallen) {
    const after = (now - fallen) / 1000
    if (after > vigilTime) defeat(g)
    else scene(g, { ...appearance(), x: cx, y: cy, alpha: 1, after: Math.max(0, after) })
    return
  }
  const delta = Math.max(0, now - last)
  budget.measure(delta)
  if (!savePending && elapsed < 3 && elapsed + delta / 1000 >= 3) write('autosave', '')
  elapsed += delta / 1000
  last = Math.max(last, now)
  for (let steps = timebase.advance(now); steps > 0; steps--) {
    if (paused || fallen) break
    const repeat = g.player.rest ? restSpeed : 1
    for (let n = 0; n < repeat; n++) {
      if (import.meta.env.MODE === 'measure') {
        meter.advance()
        meter.start = performance.now()
      }
      tick(g)
      if (import.meta.env.MODE === 'measure') {
        meter.ticks.push(performance.now() - meter.start)
        meter.afterTick()
      }
      if (paused || fallen || !g.player.rest) break
    }
    // 休息中は描画までに最大32 tick進み、途中の鐘が30 tickの履歴から消える。
    // 早送りの一区切りごとに聞き、最後の分は通常どおり描画時に聞く。
    if (!paused && steps > 1 && repeat > 1) hear(g)
  }
  if (!paused && !fallen) {
    if (import.meta.env.MODE === 'measure') {
      meter.begin()
      meter.start = performance.now()
    }
    draw(g, timebase.alpha)
    if (import.meta.env.MODE === 'measure') meter.done(now, budget.level)
    if (elapsed >= 120 && !savePending) void record()
  }
}
persist()
cover(backdrop)
init()
resize()
if (import.meta.env.MODE === 'measure') {
  void Promise.all([prepare(), import('../e2e/measure')]).then(([ok, { measure }]) => {
    if (!ok) throw Error('計測用の画面を準備できません')
    return measure(gl!, enter, pause)
  })
} else showTitle()
requestAnimationFrame(frame)
