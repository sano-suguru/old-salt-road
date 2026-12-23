import type { Game, Prop, Slot, Stack } from '../game/model'
import {
  capacity,
  equip,
  registerQuick,
  quickItem,
  mealPlan,
  label,
  mass,
  recipes,
  slots,
  transfer,
  use,
  work,
  isBulky,
} from '../game/items'
import { liftGrams } from '../game/machinery'
import { cargoError, outfit, transferPlan } from '../game/inventory'
import { cargoLimits, crateSlots, defaultQuick, description, guardCost } from '../game/catalog'
import { button, element, kg, panel, row } from './dom'
import { keyName } from './settings'
import { supplyNote } from './supplies'
import { itemIcon } from './itemIcon'
import { torchState, torchMinutes } from './torch'
import './bags.css'

const where: Record<Slot, string> = {
  hand: '主手',
  off: '副手',
  back: '背',
  head: '頭',
  body: '肌着',
  armor: '胴',
  feet: '足',
  bag: '袋',
}
const order: Slot[] = ['hand', 'off', 'back', 'head', 'body', 'armor', 'feet', 'bag']
function title(s: Stack) {
  return (
    label(s.item) +
    (s.count > 1 ? ' ×' + s.count : '') +
    (s.water !== undefined ? '　' + (s.dirty ? '汚水' : '水') + s.water + '口' : '')
  )
}
function remaining(until: number, time: number, short = false) {
  const min = Math.ceil((until - time) / 60)
  if (short && min >= 60) return Math.floor(min / 60) + '時間'
  return (min >= 60 ? Math.floor(min / 60) + '時間' : '') + (min % 60 ? (min % 60) + '分' : '')
}
function facts(g: Game, s: Stack) {
  const data = description(s.item)
  const lines = [kg(mass([s]))]
  const flame = torchState(s, g.time)
  if (flame === '新品') lines.push('新品　作中1時間・雨で消える・使い切り')
  if (flame === '使用済み') lines.push('使用済み　再点火不可')
  if (flame === '点灯中')
    lines.push(
      '点灯中　残り' +
        torchMinutes(s, g.time) +
        '分' +
        (s.item === 'torch' ? '・消すと再点火不可' : ''),
    )
  if (data.both) lines.push('両手')
  if (s.wear >= 0) lines.push('耐久 ' + s.wear + ' / ' + data.wear)
  if (s.loaded) lines.push('装填済み')
  if (s.expires) {
    const edible = s.expires.filter((t) => t > g.time)
    if (edible.length < s.count) lines.push('傷み ' + (s.count - edible.length))
    if (edible.length) {
      const times = [...new Set(edible.map((t) => remaining(t, g.time)))]
      lines.push(
        '期限まで ' +
          times.slice(0, 2).join('・') +
          (times.length > 2 ? ' ほか' + (times.length - 2) : ''),
      )
    }
  }
  if (data.food)
    lines.push(s.expires?.every((t) => t <= g.time) ? '畑で捨てられる' : '満腹 ＋' + data.food)
  if (s.water && !s.dirty) lines.push('水分 ＋25')
  if (s.item === 'clean') lines.push('止血')
  if (s.item === 'bandage') lines.push('止血・体力 ＋5')
  if (s.item === 'key') lines.push('錠の合う戸で使える')
  if (s.item === 'whetstone') lines.push('手仕事で刃物を研ぐ')
  if (s.item === 'linen') lines.push('着ていなければ布に裂ける')
  return lines.join('　')
}
function protection(g: Game, s: Stack) {
  if (s.wear === 0) return '破損中　手仕事で補修できる'
  const { armor, guard } = description(s.item)
  if (guard)
    return '正面' + guard.arc + '°　通常防御で持久力を' + guardCost(guard, g.player.job) + '消費'
  if (!armor) return ''
  const extra =
    s.item === 'coat'
      ? '冷えにくい'
      : s.item === 'mail'
        ? '足音が響く'
        : s.item === 'leather'
          ? '濡れにくい'
          : ''
  return '直撃を' + armor + '軽減' + (extra ? '　' + extra : '')
}
function destination(s: Stack) {
  if (!s.slot) return '袋'
  return s.slot === 'hand' && description(s.item).both ? '両手' : where[s.slot]
}
// 「装備」「外す」で動く品を試着結果から拾う。選んだ装備自身の重さは変わらない。
function changes(g: Game, s: Stack, after: Stack[]) {
  const target = after.find((i) => i.id === s.id)!
  const moved = after.filter(
    (i) => i !== target && i.slot !== g.player.items.find((old) => old.id === i.id)?.slot,
  )
  const note = [
    s.slot === description(s.item).slot
      ? '外すと' + destination(target) + 'へ'
      : destination(target) + 'に装備',
  ]
  for (const i of moved)
    note.push(i.litUntil ? '松明→袋（再点火不可）' : label(i.item) + '→' + destination(i))
  return element('small', note.join('　'), moved.some((i) => i.litUntil) ? 'red' : 'bag-plan')
}
function burden(items: Stack[]) {
  const grams = mass(items)
  if (grams > 26000) return '重量超過'
  if (grams > 20000 || isBulky(items)) return '歩行のみ'
  if (grams > 12000) return '走ると消耗大'
  return ''
}
function group(head: string, note: string) {
  const section = element('section')
  const heading = element('h3', head)
  heading.append(element('small', note))
  const list = element('div', '', 'bag-list')
  section.append(heading, list)
  return { section, list }
}

export function bags(g: Game, box: Prop | null, close: () => void) {
  const p = g.player
  const d = panel('持ち物', close, 'bags')
  const top = d.querySelector<HTMLElement>('.top')!
  const tabs = row()
  const toggle = button(
    '手仕事',
    () => {
      making = !making
      toggle.textContent = making ? '持ち物' : '手仕事'
      toggle.ariaLabel = toggle.textContent
      pageTitle.textContent = making ? '手仕事' : '持ち物'
      tabs.classList.toggle('making', making)
      refresh()
    },
    'bag-tab',
  )
  const pageTitle = top.querySelector('h2')!
  tabs.append(pageTitle, toggle)
  const weight = element('span', '', 'bag-load')
  top.prepend(tabs, weight)
  const stats = element('div', '', 'bag-stats')
  const lists = element('div', '', 'bag-lists')
  const details = element('div', '', 'bag-details')
  const tools = element('div', '', 'bag-tools')
  d.append(stats, lists, details, tools)
  let making = false,
    selected = '',
    amount = 1
  let previous = ''
  let freshOnly = false,
    nextExpiry = Infinity,
    minute = 0
  const dates: (() => void)[] = []
  const shortcuts: (() => void)[] = []
  let nextTorchMinute = Infinity
  let updateFacts: (() => void) | undefined
  const controls = element('div', '', 'bag-controls')
  const info = element('div', '', 'bag-info')
  const quick = element('div', '', 'bag-quick')
  details.append(info, controls, quick)
  function summary() {
    const condition = [p.bleeding ? '出血' : '', p.cold ? '冷え' : ''].filter(Boolean).join('・')
    const next = [
      '体力 ' + Math.ceil(p.hp),
      '持久 ' + Math.floor(p.stamina),
      '水分 ' + Math.ceil(p.water),
      '満腹 ' + Math.ceil(p.food),
      '濡れ ' + Math.floor(p.wet),
      condition,
    ].join('　')
    if (stats.textContent !== next) stats.textContent = next
  }
  function choose(s: Stack) {
    selected = s.id
    freshOnly = false
    amount = s.count
    lists.querySelector('.chosen')?.classList.remove('chosen')
    for (const node of lists.querySelectorAll<HTMLButtonElement>('button'))
      if (node.dataset.id === s.id) node.classList.add('chosen')
    show()
  }
  function move(s: Stack, to: Prop | null, count?: number, slot?: Slot, fresh = false) {
    // Shift移動では装備を決めない。確認後に作業完了などで置き先が変わった場合も選び直す。
    const plan = transferPlan(g, s.id, to, count, fresh)
    if ((count === undefined && plan.error) || plan.slot !== slot) {
      choose(s)
      return
    }
    transfer(g, s.id, to, count, fresh)
    selected = ''
    refresh()
  }
  function torchNote(b: HTMLButtonElement, s: Stack, shortcut = false) {
    const state = torchState(s, g.time)
    if (!state) return
    const note = element('small', state, state === '使用済み' ? 'red' : 'fresh')
    b.append(note)
    b.ariaDescription = state
    if (state !== '点灯中') return
    const sync = () => {
      const min = torchMinutes(s, g.time)
      // 点火した時刻から分を数える。残り時間の境目で文字だけ差し替える。
      nextTorchMinute = Math.min(nextTorchMinute, s.litUntil! - (min - 1) * 60)
      const left = '残' + min + '分'
      const text = shortcut ? left : '点灯中　' + left
      if (note.textContent === text) return
      note.textContent = text
      b.ariaDescription = '点灯中　残り' + min + '分'
    }
    sync()
    if (shortcut) shortcuts.push(sync)
    else dates.push(sync)
  }
  function pack(s: Stack) {
    const b = button(
      title(s),
      (e) => {
        // 一度しまうと再点火できない松明は、預ける前に消灯の案内を出す。
        if (e.shiftKey && box && !s.litUntil) move(s, box)
        else choose(s)
      },
      s.id === selected ? 'chosen' : '',
    )
    b.dataset.id = s.id
    b.replaceChildren(itemIcon(s, g.time), element('span', label(s.item)))
    torchNote(b, s)
    if (s.slot) b.prepend(element('small', where[s.slot], 'bag-slot'))
    if (s.expires) {
      const i = s.expires.findIndex((t) => t > g.time)
      if (i >= 0) nextExpiry = Math.min(nextExpiry, s.expires[i]!)
      const note = element('small', '', i === 0 ? 'fresh' : 'red')
      b.append(note)
      const sync = () => {
        const expiry =
          i < 0
            ? '全て傷み'
            : (i > 0 ? '傷み' + i + '　' : '') + remaining(s.expires![i]!, g.time, true)
        if (note.textContent === expiry) return
        note.textContent = expiry
        b.ariaDescription = expiry
      }
      sync()
      dates.push(sync)
    }
    const note =
      s.count > 1
        ? '×' + s.count
        : s.water !== undefined
          ? (s.dirty ? '汚水' : '水') + s.water + '口'
          : s.wear >= 0
            ? supplyNote(g, s)
            : ''
    if (note) b.append(element('small', note, s.wear >= 0 && s.wear <= 5 ? 'red' : ''))
    if (s.wear >= 0) b.ariaDescription = '耐久' + s.wear
    return b
  }
  function show() {
    const carried = p.items.find((s) => s.id === selected)
    const s = carried ?? box?.items.find((i) => i.id === selected)
    lists.querySelector('.meal-source')?.remove()
    controls.replaceChildren()
    info.replaceChildren()
    updateFacts = undefined
    quick.replaceChildren()
    shortcuts.length = 0
    if (!s) {
      info.append(
        element(
          'p',
          box
            ? 'Shift＋クリックでひと束移す　／　装備する品は選んで確認'
            : '品を選んで使う、装備する、地面に置く',
        ),
      )
    } else {
      const stale = s.expires?.filter((t) => t <= g.time).length ?? 0
      const limit = freshOnly ? s.count - stale : s.count
      amount = Math.min(amount, limit)
      const heading = element('strong', title(s))
      const name = row(heading)
      if (freshOnly || (stale && stale < s.count)) {
        const keep = element('label', '傷みを残す', 'bag-fresh')
        const input = element('input')
        input.type = 'checkbox'
        input.checked = freshOnly
        input.addEventListener('change', () => {
          freshOnly = input.checked
          amount = freshOnly ? s.count - stale : s.count
          show()
        })
        keep.prepend(input)
        name.append(keep)
      }
      const descriptionLine = element('small', facts(g, s))
      const data = description(s.item)
      const benefit = protection(g, s)
      info.append(name)
      if (benefit) {
        name.append(descriptionLine)
        info.append(element('small', benefit, s.wear ? '' : 'red'))
      } else info.append(descriptionLine)
      const flame = torchState(s, g.time)
      if (s.expires || flame === '点灯中')
        updateFacts = () => {
          descriptionLine.textContent = facts(g, s)
        }
      const plan = transferPlan(g, s.id, box, amount, freshOnly)
      if (!carried && (data.armor || data.guard)) {
        const old = p.items.find((i) => i.slot === data.slot)
        if (old?.slot)
          info.append(
            element(
              'small',
              where[old.slot] +
                '　' +
                label(old.item) +
                '　' +
                (torchState(old, g.time) ?? protection(g, old)),
              'bag-plan',
            ),
          )
      }
      if (carried) {
        const next = data.slot && data.slot !== 'bag' && !data.bulky ? outfit(g, s.id) : undefined
        const meal = mealPlan(g, s)
        let eat = meal ? '食べる' : '傷んでいる'
        if (meal && meal.source !== s) {
          const place = '袋' + (p.items.filter((i) => !i.slot).indexOf(meal.source) + 1)
          eat = place + 'から食べる'
          for (const node of lists.querySelectorAll<HTMLButtonElement>('button'))
            if (node.dataset.id === meal.source.id)
              node.prepend(element('small', place, 'meal-source'))
        }
        const verb = data.food
          ? eat
          : s.item === 'flask'
            ? '飲む'
            : s.item === 'clean' || s.item === 'bandage'
              ? '手当て'
              : flame === '点灯中'
                ? '消す'
                : flame === '新品'
                  ? '点火'
                  : ''
        if (verb) {
          const action = button(
            verb,
            () => {
              use(g, s.id, meal)
              close()
            },
            box ? '' : 'gold',
          )
          action.disabled =
            (!!data.food && !meal) || (flame === '新品' && s.slot !== 'off' && !!next?.error)
          controls.append(action)
        }
        if (next) {
          const action = button(data.slot === s.slot ? '外す' : '装備', () => {
            equip(g, s.id)
            refresh()
          })
          action.disabled = !!next.error
          if (!next.error && next.items) info.append(changes(g, s, next.items))
          else if (next.error && next.error !== plan.error)
            info.append(element('small', next.error, 'red'))
          controls.append(action)
        }
      }
      const count = element('span', amount + '個')
      if (s.count > 1) {
        const adjust = (change: number) => {
          amount += change
          show()
        }
        const less = button('−', () => adjust(-1)),
          more = button('＋', () => adjust(1))
        less.ariaLabel = '一つ減らす'
        more.ariaLabel = '一つ増やす'
        less.disabled = amount <= 1
        more.disabled = amount >= limit
        const stepper = row(less, count, more)
        stepper.classList.add('quantity')
        controls.append(stepper)
      }
      let verb = box ? (carried ? '預ける' : '取る') : '置く'
      if (plan.slot === 'bag' && plan.carrying) {
        const old = p.items.find((i) => i.slot === 'bag')
        verb = old ? '背負い替える' : '背負う'
        const exchange = old ? label(old.item) + 'をここに預ける　' : ''
        info.append(
          element('small', exchange + capacity(p.items) + '枠 → ' + capacity(plan.carrying) + '枠'),
        )
      } else if (plan.slot === 'back') verb = '背に掛ける'
      else if (plan.slot === 'hand') verb = data.both ? '両手で持つ' : '主手に持つ'
      else if (plan.slot === 'off') verb = '副手に持つ'
      const action = button(
        verb,
        () => move(s, box, amount, plan.slot, freshOnly),
        box ? 'gold' : '',
      )
      action.disabled = !!plan.error
      controls.append(action)
      const ground = box && carried ? transferPlan(g, s.id, null, amount, freshOnly) : undefined
      if (ground) {
        const drop = button('置く', () => move(s, null, amount, undefined, freshOnly))
        drop.disabled = !!ground.error
        controls.append(drop)
      }
      if (plan.error) {
        const grams = plan.carrying && mass(plan.carrying)
        const after = grams && grams > 26000 ? '移動後 ' + kg(grams) + '　' : ''
        const alternate =
          ground && !ground.error && ground.carrying ? '　置くと ' + kg(mass(ground.carrying)) : ''
        controls.append(element('small', after + plan.error + alternate, 'red'))
      } else if (plan.carrying) {
        const newLoad = burden(plan.carrying)
        const when = !carried
          ? '移動後 '
          : !ground
            ? '置くと '
            : ground.error
              ? '預けると '
              : '預ける・置くと '
        controls.append(
          element('small', when + kg(mass(plan.carrying)) + (newLoad ? ' ・ ' + newLoad : '')),
        )
      }
    }
    const canRegister =
      carried &&
      torchState(carried, g.time) !== '使用済み' &&
      ((description(carried.item).food && !carried.expires?.every((t) => t <= g.time)) ||
        (description(carried.item).slot &&
          !description(carried.item).bulky &&
          description(carried.item).slot !== 'bag') ||
        ['clean', 'bandage', 'flask'].includes(carried.item))
    quick.append(element('small', canRegister ? '選んだ品を登録' : '登録品'))
    for (let i = 0; i < defaultQuick.length; i++) {
      const item = g.quick[i]
      const name = item ? label(item) : '未登録'
      const key = keyName('Digit' + (i + 1))
      const shortcut = button(
        key + ' ' + name,
        () => {
          if (!canRegister) return
          registerQuick(g, i, carried.id)
          show()
        },
        'minor',
      )
      shortcut.disabled = !canRegister
      shortcut.replaceChildren(element('kbd', key))
      if (!item) {
        shortcut.append(element('span', name))
        quick.append(shortcut)
        continue
      }
      const ref = g.quickRefs?.[i]
      const held = quickItem(g, i)
      shortcut.classList.toggle(
        'registered',
        ref
          ? carried?.id === ref
          : item === 'torch'
            ? !!held && carried === held
            : carried?.item === item,
      )
      shortcut.append(itemIcon(held ?? item, g.time), element('span', name))
      if (!held) shortcut.querySelector('svg')?.setAttribute('opacity', '0.4')
      if (held?.item === 'torch') torchNote(shortcut, held, true)
      else {
        const note = supplyNote(g, held)
        shortcut.classList.toggle(
          'empty',
          !held || note === '傷み' || note === '汚水' || note === '空' || note === '破損',
        )
        if (note) {
          shortcut.append(element('small', note))
          shortcut.ariaDescription = note
        }
      }
      quick.append(shortcut)
    }
  }
  function handwork() {
    const tasks = recipes(g).map((r) => Object.assign(r, r.inspect()))
    tasks.sort((a, b) => Number(!!a.error) - Number(!!b.error))
    const heading = element('p', '手元と足元の材料を使う　／　作れるものを先に表示')
    const entries = element('div', '', 'craft-list')
    for (const task of tasks) {
      const b = button(task.name, () => {
        task.start()
        if (work(g)) close()
        else refresh()
      })
      const line = element('div')
      const output = element('strong', task.title)
      output.append(element('small', task.seconds + '秒'))
      const parts = element('div', '', 'materials')
      const target = task.target
      if (target) {
        // 袋の通し番号は持ち物一覧の上から数える。補修は移し替えても同じ現物を追う。
        const place = target.slot
          ? where[target.slot]
          : '袋' + (p.items.filter((s) => !s.slot).findIndex((s) => s.id === target.id) + 1)
        const note =
          place + '　' + (target.wear ? '耐久 ' : '破損 ') + target.wear + ' → ' + target.after
        parts.append(element('small', note, target.wear ? '' : 'red'))
        b.ariaLabel = task.name + '　' + note
      }
      for (const m of task.materials) {
        const part = element('small', m.name + '×' + m.amount)
        if (m.lack) part.append(element('span', '（あと' + m.lack + '）', 'red'))
        parts.append(part)
      }
      if (task.tool) parts.append(element('small', task.tool))
      line.append(output, parts)
      if (task.error && !task.materials.some((m) => m.lack))
        line.append(element('small', task.error, 'red'))
      b.replaceChildren(itemIcon(task.icon ?? ''), line)
      b.disabled = !!task.error
      entries.append(b)
    }
    tools.replaceChildren(heading, entries)
  }
  function signature() {
    // 移動しながら手仕事を開いた場合は、足元の材料も調べ直す。
    return JSON.stringify([
      p.items,
      box?.items,
      box?.ready,
      // 収納を開いたまま離岸したり、車輪が壊れて手が空いたりしても再判定する。
      p.ride,
      box && cargoError(g, box),
      !!work(g),
      !!p.rest,
      making ? Math.floor(g.time / 60) : null,
      making ? p.x : null,
      making ? p.y : null,
    ])
  }
  function refresh() {
    summary()
    previous = signature()
    weight.textContent = kg(mass(p.items)) + ' / 26 kg　' + burden(p.items)
    stats.hidden = making
    tools.hidden = !making
    lists.hidden = details.hidden = making
    const scroll = Array.from(d.querySelectorAll('.bag-list,.craft-list'), (e) => e.scrollTop)
    nextExpiry = Infinity
    nextTorchMinute = Infinity
    minute = Math.floor(g.time / 60)
    dates.length = 0
    if (making) handwork()
    else {
      const gear = group('装備', p.job)
      for (const slot of order) {
        const s = p.items.find((i) => i.slot === slot)
        if (s) gear.list.append(pack(s))
        else {
          const vacant = element('span', '', 'vacant')
          vacant.append(
            element('small', where[slot], 'bag-slot'),
            element(
              'small',
              slot === 'off' && p.items.some((i) => i.slot === 'hand' && description(i.item).both)
                ? '両手持ち'
                : '—',
            ),
          )
          gear.list.append(vacant)
        }
      }
      const carried = group(
        label(p.items.find((i) => i.slot === 'bag')?.item ?? '荷物'),
        slots(p.items) + ' / ' + capacity(p.items) + ' 枠',
      )
      carried.list.append(...p.items.filter((s) => !s.slot).map(pack))
      if (!slots(p.items)) carried.list.append(element('p', '空'))
      lists.replaceChildren(gear.section, carried.section)
      if (box) {
        const limit = box.kind === 'cart' || box.kind === 'boat' ? cargoLimits[box.kind] : undefined
        const load = kg(mass(box.items))
        const storage = group(
          box.name,
          limit
            ? `${box.items.length} / ${limit.slots} 枠　${load} / ${kg(limit.grams)}`
            : box.kind === 'crate'
              ? `${box.items.length} / ${crateSlots} 枠　${load}`
              : box.kind === 'facility' && box.name === '巻き上げ場'
                ? `${load} / ${kg(liftGrams)}`
                : load,
        )
        storage.list.append(...box.items.map(pack))
        if (!box.items.length) storage.list.append(element('p', '空'))
        lists.append(storage.section)
      }
      show()
    }
    d.querySelectorAll('.bag-list,.craft-list').forEach((e, i) => {
      e.scrollTop = scroll[i] ?? 0
    })
  }
  refresh()
  return () => {
    summary()
    if (g.time >= nextExpiry || previous !== signature()) refresh()
    // 作中で分が変わるたびに全ボタンを作り直すと、押している途中の品が消える。
    else if (minute !== Math.floor(g.time / 60) || g.time >= nextTorchMinute) {
      nextTorchMinute = Infinity
      minute = Math.floor(g.time / 60)
      for (const update of dates) update()
      for (const update of shortcuts) update()
      updateFacts?.()
    }
  }
}
