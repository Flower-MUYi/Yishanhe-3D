import { computed, nextTick, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import {
  R,
  START,
  checked,
  diagnose,
  fen,
  glyph,
  kingsOk,
  legal,
  make,
  other,
  parseFen,
  sideName,
  sides,
  start,
  team,
  variants,
  type Game,
  type Move,
  type Position,
  type Side,
} from './rules'
import { finish, line, removed, step, tail, threats, type Frame, type Line, type Outcome } from './match'
import { classify, studies, studyPosition, filmCatalogue, type Study } from './studies'
import { levels, think, type Analysis } from './think'
import { sharedWithOriginal } from './variants'
import { publicClient, readInvite, shareURL } from './codec'
import { offerNames, Room, type Offer } from './online'
import { Stage, type View } from '../world/stage'
import { Sound } from '../audio'
import { scenes, type SceneKey } from '../world/art'
import { exercisePosition, exercises, type Exercise } from './exercises'
import { openingLine, type Opening } from './openings'
import { staticSite } from './runtime'
import {
  clearCheckpoint,
  readCheckpoint,
  restoreCheckpoint,
  saveCheckpoint,
  type Checkpoint,
} from './checkpoint'

export type Panel =
  | 'setup'
  | 'settings'
  | 'online'
  | 'drills'
  | 'lesson'
  | 'collection'
  | 'openings'
  | 'share'
  | 'scan'
  | 'scene'
  | 'tools'
  | 'end'
  | 'record'
  | 'help'
  | 'camera'
  | 'books'
  | 'analysis'
  | ''
type Opponent = 'ai' | 'pvp'
type Question = {
  title: string
  body: string
  action: string
  cancel?: string
  answer: (ok: boolean) => void
  remote?: boolean
}
const defaults = {
  scene: 'dawn' as SceneKey,
  audio: true,
  power: matchMedia('(pointer:coarse)').matches,
  moves: true,
  tactics: false,
  loot: true,
  films: true,
  autoHint: true,
  book: true,
  time: 6000,
  level: 3,
  localLink: false,
  remember: true,
}
function prefs() {
  const safe = { ...defaults }
  try {
    const data = JSON.parse(localStorage.getItem('ysh.prefs') || '{}')
    for (const key of Object.keys(safe) as (keyof typeof safe)[]) {
      if (typeof safe[key] === 'boolean' && typeof data?.[key] === 'boolean')
        Object.assign(safe, { [key]: data[key] })
    }
    if (typeof data?.scene === 'string' && Object.hasOwn(scenes, data.scene)) safe.scene = data.scene
    if (Number.isInteger(data?.level) && levels[data.level]) safe.level = data.level
    if ([2500, 6000, 15000, 30000, 60000].includes(data?.time)) safe.time = data.time
  } catch {}
  return safe
}
export function useSession() {
  const pref = reactive(prefs()),
    audio = new Sound()
  audio.enabled = pref.audio
  audio.setTimbre(pref.scene)
  const ui = reactive({
    ready: false,
    failure: '',
    panel: '' as Panel,
    opponent: 'ai' as Opponent,
    human: 'r' as Side,
    view: 'front' as View,
    flip: false,
    customView: false,
    animating: false,
    film: false,
    previewing: false,
    filmPaused: false,
    gallery: false,
    playAll: false,
    thinking: '' as '' | 'ai' | 'hint',
    toast: '',
    call: '',
    warning: '',
    selected: -1,
    replay: false,
    demo: '',
    playing: false,
    cursor: 0,
    branch: -1,
    trialSide: 'r' as Side,
    miniature: false,
    editor: false,
    erase: false,
    tool: make('r', R, 0),
    custom: false,
    drill: -1,
    code: '',
    connected: false,
    network: '',
    host: false,
    role: 'r' as Side,
    pending: null as Offer | null,
    shareReplay: false,
    autoRate: 1,
    showAnswer: false,
    fullscreen: false,
  })
  const setup = reactive({
    game: 'xiangqi' as Game,
    opponent: 'ai' as Opponent,
    level: pref.level,
    human: 'r' as Side,
  })
  const question = shallowRef<Question>()
  const filmStudy = shallowRef<Study>()
  const live = shallowRef<Line>(line(start()))
  const trial = shallowRef<Line>([])
  let originalLine: Line = []
  const draft = shallowRef<Position>(start())
  const hint = shallowRef<Move>(),
    analysis = shallowRef<Analysis>()
  const currentLine = computed(() => (ui.replay ? trial.value : live.value))
  const shown = computed(() => (ui.replay ? trial.value.slice(0, ui.cursor + 1) : live.value))
  const frame = computed<Frame>(() =>
    ui.editor ? { pos: draft.value, check: false, key: '' } : tail(shown.value)
  )
  const pos = computed(() => frame.value.pos)
  const study = computed(() => (ui.code || ui.demo ? undefined : (studies[ui.drill] as Study | undefined)))
  const count = computed(() => shown.value.length - 1)
  const inRoom = computed(() => !!ui.code)
  const saved = shallowRef<Checkpoint | undefined>(pref.remember ? readCheckpoint() : undefined)
  let activeSave: string | undefined
  let storageWarned = false
  const milestones = reactive<Record<string, 'solved' | 'assisted'>>({})
  let assisted = false
  try {
    const grades = JSON.parse(localStorage.getItem('ysh.training.v1') || '{}')
    for (const { id } of studies) if (['solved', 'assisted'].includes(grades?.[id])) milestones[id] = grades[id]
  } catch {}
  function recordDrill(source: 'human' | 'remote' | 'hint' | 'ai') {
    const s = study.value
    if (
      !s ||
      count.value !== 1 ||
      frame.value.end?.winner !== 'r' ||
      inRoom.value ||
      ui.replay ||
      source === 'remote' ||
      source === 'ai' ||
      milestones[s.id] === 'solved'
    )
      return
    milestones[s.id] = assisted || ui.showAnswer || source === 'hint' ? 'assisted' : 'solved'
    try {
      localStorage.setItem('ysh.training.v1', JSON.stringify(milestones))
    } catch {}
  }
  function checkpoint() {
    if (!pref.remember || ui.drill >= 0 || inRoom.value || room || ui.editor || ui.replay) return
    try {
      if (live.value.length < 2 || tail(live.value).end) {
        if (activeSave) clearCheckpoint(activeSave)
        activeSave = undefined
      } else {
        activeSave = saveCheckpoint(live.value, ui.custom, ui.human, ui.opponent, pref.level)
      }
      saved.value = undefined
    } catch {
      if (!storageWarned) warn('浏览器无法保存续局，仍可正常对弈')
      storageWarned = true
    }
  }
  function continueGame() {
    const candidate = saved.value
    if (!candidate || inRoom.value || !pref.remember) return
    replace('继续上次的对局？', () => {
      let list: Line
      try {
        list = restoreCheckpoint(candidate)
      } catch {
        try {
          clearCheckpoint(candidate.text)
        } catch {}
        saved.value = undefined
        warn('无法恢复这份续局，当前棋盘不变')
        return
      }
      ui.opponent = candidate.opponent
      ui.human = candidate.human
      pref.level = candidate.level
      install(list, candidate.board.isCustom)
      activeSave = candidate.text
      saved.value = undefined
      say('已恢复上次的对局')
    })
  }
  const side = computed(() => (ui.replay ? ui.trialSide : ui.human))
  const aiTurn = computed(
    () =>
      !inRoom.value &&
      !ui.editor &&
      !frame.value.end &&
      ui.opponent === 'ai' &&
      (!ui.replay || (ui.branch >= 0 && ui.cursor === trial.value.length - 1 && ui.cursor > ui.branch)) &&
      pos.value.turn !== side.value
  )
  const canHint = computed(
    () => !inRoom.value && !ui.editor && !ui.animating && !ui.film && !frame.value.end && !aiTurn.value
  )
  const endStudy = computed(() =>
    ['mate', 'stale'].includes(frame.value.end?.kind || '') ? classify(frame.value) : undefined
  )
  const outcome = computed(() => {
    const e = frame.value.end
    return !e ? '' : e.winner === 'draw' ? '和棋' : sideName(e.winner) + '胜'
  })
  const training = computed(() => {
    if (inRoom.value || !ui.custom || ui.drill >= 0 || live.value[0].pos.game !== 'xiangqi') return
    const base = live.value[0].pos
    const initial = fen(base)
    return exercises.find((e) => fen(exercisePosition(e, base.turn === 'b')) === initial)
  })
  const mode = computed(() =>
    ui.editor
      ? '残局工坊'
      : ui.replay
        ? ui.demo || '局谱复盘'
        : inRoom.value
          ? '好友联机'
          : study.value
            ? '绝杀演武'
            : ui.custom
              ? training.value?.[0] || '自定残局'
              : variants[pos.value.game].title
  )
  const result = computed(() => endStudy.value?.name || frame.value.end?.title || '')
  const status = computed(() =>
    ui.editor
      ? '自由布阵'
      : outcome.value ||
        (ui.thinking === 'hint'
          ? '推演中'
          : ui.thinking === 'ai'
            ? '对手思考中'
            : inRoom.value && !ui.connected
              ? '等待连接'
              : sideName(pos.value.turn) + (frame.value.check ? '应将' : '行棋'))
  )
  const players = computed(() =>
    sides.map((s) => ({
      side: s,
      top: (s === 'b') !== ui.flip,
      name: inRoom.value
        ? s === ui.role
          ? '我方'
          : '好友'
        : ui.opponent === 'pvp'
          ? s === 'r'
            ? '红方棋手'
            : '黑方棋手'
          : s === side.value
            ? '我方'
            : levels[pref.level].name + ' AI',
      loot: removed(shown.value, s),
    }))
  )
  let stage: Stage | undefined, room: Room | undefined
  let restoreDesk: (() => void) | undefined
  function rememberDesk() {
    if (ui.replay || ui.editor || !stage) return
    const { view, flip, customView } = ui,
      restore = stage.rememberView(customView)
    const prevHint = hint.value,
      prevInfo = ui.thinking ? undefined : analysis.value
    const { human, opponent } = ui
    const level = pref.level
    restoreDesk = () => {
      analysis.value = prevInfo
      hint.value = prevHint
      Object.assign(ui, { human, opponent })
      pref.level = level
      Object.assign(ui, { view, flip, customView })
      restore()
    }
  }
  let epoch = 0,
    controller: AbortController | undefined,
    autoTimer = 0,
    toastTimer = 0,
    warnTimer = 0,
    callTimer = 0,
    hintTimer = 0,
    retryTimer = 0
  const valid = (id: number) => id === epoch
  function say(text: string) {
    clearTimeout(toastTimer)
    ui.toast = text
    toastTimer = window.setTimeout(() => (ui.toast = ''), 2600)
  }
  function warn(text: string) {
    audio.illegal()
    clearTimeout(warnTimer)
    ui.warning = text
    warnTimer = window.setTimeout(() => (ui.warning = ''), 2950)
  }
  function call(text: string) {
    clearTimeout(callTimer)
    ui.call = text
    callTimer = window.setTimeout(() => (ui.call = ''), 1050)
  }
  function mark() {
    if (!stage) return
    const p = pos.value,
      z = ui.selected
    const enabled = pref.tactics && !ui.editor && !ui.animating && !ui.film
    stage.mark({
      selected: z,
      hint: hint.value,
      showMoves: pref.moves,
      danger: enabled ? [...threats(p, other(p.turn)).keys()] : [],
      safe: enabled ? [...threats(p, p.turn, z).keys()] : [],
    })
  }
  function render() {
    stage?.show(frame.value)
    mark()
  }
  function camera(v: View, flip = ui.flip, instant = false) {
    ui.view = v
    ui.flip = flip
    ui.customView = false
    stage?.setView(v, flip, instant)
  }
  function stopAuto() {
    clearTimeout(autoTimer)
    ui.playing = false
  }
  let deferredReply: (() => void) | undefined
  function cancelAI() {
    deferredReply = undefined
    controller?.abort()
    controller = undefined
    clearTimeout(hintTimer)
    clearTimeout(retryTimer)
    ui.thinking = ''
    hint.value = undefined
  }
  function halt() {
    epoch++
    cancelAI()
    stopAuto()
    stage?.cancel()
    audio.clear()
    ui.animating = false
    ui.film = false
    ui.selected = -1
    ui.call = ''
    ui.warning = ''
  }
  function dismiss() {
    ui.panel = ''
  }
  function ask(title: string, body: string, action: string, yes: () => void, cancel = '取消') {
    question.value = {
      title,
      body,
      action,
      cancel,
      answer: (ok) => {
        if (ok) yes()
      },
    }
  }
  function answer(ok: boolean) {
    const q = question.value
    question.value = undefined
    q?.answer(ok)
  }
  function replace(title: string, run: () => void) {
    if (inRoom.value) {
      say('请先退出房间')
      return
    }
    if (
      (live.value.length > 1 && !tail(live.value).end) ||
      ui.editor ||
      ui.replay ||
      (ui.custom && ui.drill < 0)
    ) {
      ask(
        title,
        ui.editor
          ? '未开局的布阵将被舍弃。'
          : ui.replay
            ? '将退出复盘，结束当前对局。'
            : '这会结束当前对局。你可以先保存棋谱。',
        '确认切换',
        run,
        '留在本局'
      )
    } else run()
  }
  function open(panel: Panel) {
    if (ui.film) return
    if (panel) stopAuto()
    if (panel && hint.value && ui.thinking === 'hint') {
      clearTimeout(hintTimer)
      ui.thinking = ''
    }
    if (panel === 'online' && !sharedWithOriginal(pos.value.game)) {
      say('该玩法仅支持本机对局')
      return
    }
    if (['setup', 'drills', 'books', 'collection', 'openings'].includes(panel) && inRoom.value) {
      ui.panel = 'online'
      return
    }
    if (panel === 'setup' || panel === 'books') {
      const stored = pref.remember ? readCheckpoint() : undefined
      saved.value = stored?.text === activeSave ? undefined : stored
    }
    if (panel === 'setup')
      Object.assign(setup, { game: pos.value.game, opponent: ui.opponent, level: pref.level, human: ui.human })
    if (panel === 'share') ui.shareReplay = ui.replay
    ui.panel = panel
  }
  function mount(canvas: HTMLCanvasElement, area: HTMLElement) {
    try {
      stage = new Stage(
        canvas,
        area,
        {
          hit,
          view() {
            ui.customView = true
          },
        },
        pref.power,
        pref.scene
      )
      render()
      ui.ready = true
      const url = new URL(location.href)
      if (['room', 'fen', 'replay'].some((k) => url.searchParams.has(k))) {
        loadInvite(url.href, true)
        history.replaceState(null, '', location.pathname)
      } else if (saved.value) say('有未完对局，可在「新对局」续下')
    } catch (e) {
      ui.failure = '无法启动 3D 棋桌，请启用浏览器硬件加速后刷新。'
      console.error(e)
    }
  }
  function install(list: Line, custom = false, drill = -1) {
    halt()
    dismiss()
    ui.replay = false
    ui.editor = false
    ui.branch = -1
    ui.miniature = false
    ui.cursor = 0
    restoreDesk = undefined
    ui.demo = ''
    originalLine = []
    ui.drill = drill
    activeSave = undefined
    assisted = false
    ui.custom = custom
    ui.showAnswer = false
    live.value = list
    trial.value = []
    analysis.value = undefined
    camera('front', inRoom.value ? ui.role === 'b' : ui.opponent === 'ai' && ui.human === 'b', true)
    render()
    if (frame.value.end) ui.panel = 'end'
    else resume()
  }
  function resume() {
    if (ui.panel || question.value || ui.animating || ui.film || ui.playing || !aiTurn.value) return
    if (deferredReply) {
      const apply = deferredReply
      deferredReply = undefined
      apply()
    } else if (!ui.thinking) void calculate(false)
  }
  // Decisions always refer to the board shown when the dialog was opened.
  // A ready reply waits for dismissal and is invalidated by halt() on change.
  watch(
    () => Boolean(ui.panel || question.value),
    (blocked) => {
      if (!blocked) resume()
      else if (hint.value && ui.thinking === 'hint') {
        clearTimeout(hintTimer)
        ui.thinking = ''
      }
    }
  )
  function startGame(fresh: boolean) {
    const apply = () => {
      const changed = ui.opponent !== setup.opponent || pref.level !== setup.level || ui.human !== setup.human
      ui.opponent = setup.opponent
      pref.level = setup.level
      ui.human = setup.human
      if (fresh || setup.game !== pos.value.game) {
        install(line(start(setup.game)))
        return
      }
      dismiss()
      if (!changed) return
      halt()
      analysis.value = undefined
      camera(ui.view, ui.opponent === 'ai' && ui.human === 'b')
      render()
      if (activeSave) checkpoint()
      resume()
    }
    if (fresh || setup.game !== pos.value.game) replace('开启新对局？', apply)
    else apply()
  }
  function rematch() {
    if (room) {
      room.request('rematch')
      dismiss()
      return
    }
    const restart = () =>
      install(ui.custom ? line(live.value[0].pos) : line(start(live.value[0].pos.game)), ui.custom, ui.drill)
    if (!tail(live.value).end && live.value.length > 1)
      ask('重新开始？', '当前进度将被重置。', '重新开始', restart)
    else restart()
  }
  function beginOpening(item: Opening, black: boolean, play: boolean) {
    if (inRoom.value) return
    const moves = openingLine(item)
    if (!play) {
      demo(item[0], moves, black)
      return
    }
    replace('从「' + item[0] + '」接着下？', () => {
      ui.opponent = 'ai'
      ui.human = black ? 'b' : 'r'
      install(moves)
    })
  }
  function practice(item: Exercise, reverse: boolean, play: boolean) {
    if (inRoom.value) return
    const p = exercisePosition(item, reverse)
    const run = () => {
      if (play) {
        ui.opponent = 'ai'
        ui.human = p.turn
        pref.level = 4
        install(line(p), true)
      } else {
        if (!ui.editor) editor()
        dismiss()
        draft.value = p
        ui.erase = false
        ui.miniature = false
        camera('front', reverse, true)
        render()
      }
    }
    const original = tail(live.value).pos
    const changed = ui.editor && draft.value.board.some((u, i) => u !== original.board[i])
    if (changed || (ui.editor && draft.value.turn !== original.turn))
      ask(
        '载入「' + item[0] + '」？',
        play ? '将替换当前布阵和实战棋局。' : '将替换当前布阵，实战棋局会保留。',
        play ? '开始练习' : '载入工坊',
        run
      )
    else if (play && ((live.value.length > 1 && !tail(live.value).end) || ui.replay))
      ask('挑战「' + item[0] + '」？', '原对局会结束，宗师将执防守方。', '开启练习', run)
    else run()
  }
  function drill(s: Study) {
    replace('换到「' + s.name + '」？', () => {
      ui.opponent = 'pvp'
      ui.human = 'r'
      install(line(studyPosition(s)), true, s.index)
    })
  }
  async function calculate(isHint: boolean) {
    if (isHint && (!canHint.value || ui.thinking)) return
    stopAuto()
    cancelAI()
    ui.selected = -1
    ui.thinking = isHint ? 'hint' : 'ai'
    analysis.value = undefined
    mark()
    const id = epoch,
      f = frame.value
    const ctrl = (controller = new AbortController())
    const alive = () => !ctrl.signal.aborted && valid(id) && frame.value === f
    const started = performance.now()
    try {
      const report = await think(
        shown.value,
        isHint ? 4 : pref.level,
        pref.time,
        ctrl.signal,
        (x) => {
          if (alive()) analysis.value = { ...x, side: f.pos.turn }
        },
        isHint && count.value === 0 ? study.value?.move : undefined,
        pref.book
      )
      if (!alive()) return
      const delay = Math.max(0, 420 - (performance.now() - started))
      if (delay) await new Promise((r) => setTimeout(r, delay))
      if (!alive()) return
      analysis.value = { ...report.info, side: f.pos.turn, root: report.info.path?.length ? f.pos : undefined }
      if (isHint) {
        if (study.value && !ui.replay) assisted = true
        hint.value = report.move
        audio.hint()
        mark()
        if (pref.autoHint && !ui.panel && !question.value) {
          hintTimer = window.setTimeout(() => {
            if (!alive()) return
            ui.thinking = ''
            if (!ui.panel && !question.value) void commit(report.move, 'hint')
          }, 1150)
        } else ui.thinking = ''
      } else {
        const apply = () => {
          if (!alive()) return
          ui.thinking = ''
          if (aiTurn.value) void commit(report.move, 'ai')
        }
        if (ui.panel || question.value) deferredReply = apply
        else apply()
      }
    } catch (e) {
      if (alive()) {
        ui.thinking = ''
        say('推演中断，请重试')
        if (!isHint)
          retryTimer = window.setTimeout(() => {
            if (alive()) resume()
          }, 1800)
        console.error(e)
      }
    }
  }
  function hintAction() {
    if (ui.thinking === 'hint') {
      cancelAI()
      mark()
      return
    }
    if (hint.value) {
      void commit(hint.value, 'hint')
      return
    }
    void calculate(true)
  }
  function hit(i: number) {
    if (ui.panel || question.value || ui.animating || ui.film) return
    if (ui.editor) {
      if (i >= 0) paint(i)
      return
    }
    if (ui.playing) stopAuto()
    const p = pos.value
    if (inRoom.value && (!ui.connected || ui.role !== p.turn || ui.pending)) {
      say(ui.connected ? '等待对方回应' : '等待好友连接')
      return
    }
    if (frame.value.end) {
      if (!ui.replay) open('end')
      return
    }
    if (aiTurn.value) return
    if (ui.thinking === 'hint' || hint.value) cancelAI()
    if (i < 0 || i === ui.selected) {
      ui.selected = -1
      mark()
      return
    }
    ui.warning = ''
    if (p.board[i] && team(p.board[i]) === p.turn) {
      ui.selected = i
      audio.pick()
      mark()
      return
    }
    if (ui.selected === -1) {
      if (p.board[i]) warn('现在轮到' + sideName(p.turn))
      return
    }
    const m = { from: ui.selected, to: i }
    if (!legal(p, m)) {
      warn(diagnose(p, m))
      return
    }
    void commit(m, 'human')
  }
  async function commit(m: Move, source: 'human' | 'remote' | 'hint' | 'ai') {
    if ((ui.animating && source !== 'remote') || frame.value.end || !legal(pos.value, m)) return
    const before = frame.value,
      list = step(shown.value, m),
      after = tail(list)
    halt()
    const id = epoch
    if (room && source !== 'remote') room.play(m)
    if (ui.replay) {
      if (ui.branch === -1 || ui.cursor < ui.branch) {
        ui.branch = ui.cursor
        ui.trialSide = before.pos.turn
      }
      trial.value = list
      ui.cursor = list.length - 1
    } else {
      live.value = list
      recordDrill(source)
      checkpoint()
    }
    ui.animating = true
    audio.lift()
    await stage?.travel(before, after, () => audio.land(before.pos.turn, !!after.captured))
    if (!valid(id)) return
    ui.animating = false
    mark()
    if (after.end) {
      if (!ui.replay) await celebrate(false)
      else call(outcome.value)
      return
    }
    if (after.check) {
      audio.check()
      call('将军')
    } else if (after.reveal) call('揭 · ' + after.reveal)
    else if (after.captured) call('吃' + glyph(after.captured))
    if (study.value && !ui.replay && !after.end && count.value === 1) say('对方尚有应手，可以悔棋再试')
    resume()
  }
  // Film playback is a view, not an action on either the live game or a replay.
  // The gallery gets a legal last-move frame for each camera cut; never install
  // a preview as a live position, and keep editor drafts and replay branches intact.
  let filmReturn: Panel = ''
  let filmSelection = -1
  let filmHint: Move | undefined
  async function celebrate(manual: boolean) {
    const s = endStudy.value
    if (!s || !stage || (!pref.films && !manual)) {
      if (!ui.replay) open('end')
      return
    }
    await playFilm(s, false)
  }
  async function playFilm(s: Study, preview = true, playAll = false) {
    if (!stage || (preview && inRoom.value) || question.value) return
    if (!ui.film) {
      filmReturn = preview ? 'drills' : ui.replay ? '' : 'end'
      filmSelection = ui.selected
      filmHint = hint.value
    }
    halt()
    const id = epoch
    dismiss()
    filmStudy.value = s
    ui.film = true
    ui.previewing = preview
    ui.playAll = playAll
    ui.filmPaused = false
    await nextTick()
    if (!valid(id)) return
    try {
      if (preview) stage.show(tail(step(line(studyPosition(s)), s.move)))
      await stage.finale(s, (phase, score, family) => audio.resolve(phase, score, family))
      if (!valid(id)) return
      if (playAll && s.index + 1 < filmCatalogue.length) {
        await playFilm(filmCatalogue[s.index + 1], true, true)
        return
      }
    } catch (error) {
      if (!valid(id)) return
      console.warn('棋局保留，演出已中止', error)
      say('动画未能完成，已返回棋桌')
    }
    if (valid(id)) skip()
  }
  function nextFilm(delta: number) {
    if (!ui.film || !ui.previewing || !filmStudy.value) return
    const i = (filmStudy.value.index + delta + filmCatalogue.length) % filmCatalogue.length
    void playFilm(filmCatalogue[i], true, ui.playAll)
  }
  function pauseFilm(paused = !ui.filmPaused) {
    if (!ui.film || !stage) return
    ui.filmPaused = paused
    if (paused) audio.clear()
    stage.setFilmPaused(paused)
  }
  function seekFilm(t: number) {
    if (!ui.film || !stage || !Number.isFinite(t)) return
    audio.clear()
    stage.seekFilm(Math.max(0, Math.min(1, t)))
  }
  function skip() {
    if (!ui.film) return
    halt()
    ui.selected = filmSelection
    hint.value = filmHint
    filmHint = undefined
    filmStudy.value = undefined
    ui.previewing = false
    ui.filmPaused = false
    ui.playAll = false
    render()
    open(filmReturn)
  }
  function undo(approved = false) {
    if (ui.editor || ui.film) return
    if (room && !approved) {
      room.request('undo')
      return
    }
    if (ui.replay) {
      if (ui.branch >= 0 && ui.cursor > ui.branch) {
        const n =
          ui.cursor -
          (ui.opponent === 'ai' && pos.value.turn === ui.trialSide && ui.cursor - ui.branch > 1 ? 2 : 1)
        if (n <= ui.branch) {
          original()
          return
        }
        trial.value = trial.value.slice(0, n + 1)
        jump(n)
      } else jump(ui.cursor - 1)
      return
    }
    if (!count.value) return
    const n = ui.opponent === 'ai' && pos.value.turn === ui.human && count.value > 1 ? 2 : 1
    halt()
    dismiss()
    live.value = live.value.slice(0, -n)
    checkpoint()
    analysis.value = undefined
    render()
    resume()
  }
  function demonstrate(path?: Move[]) {
    const report = analysis.value
    if (!report?.root || !report.path?.length || ui.editor || ui.replay || inRoom.value) return
    let l = line(report.root)
    for (const move of path ?? report.path) {
      const f = tail(l)
      if (f.end || !legal(f.pos, move)) break
      l = step(l, move)
    }
    if (l.length > 1) demo(path ? '应手演示' : '着法演示', l, ui.flip)
  }
  function demo(title: string, example: Line, flip: boolean) {
    if (ui.editor || ui.replay || inRoom.value) return
    rememberDesk()
    halt()
    dismiss()
    ui.replay = true
    ui.opponent = 'pvp'
    ui.miniature = false
    ui.demo = title
    ui.branch = -1
    originalLine = example
    trial.value = example
    camera('front', flip, true)
    jump(0)
    void nextTick(() => {
      if (ui.replay && ui.demo === title) autoplay()
    })
  }
  function replay(at = 0) {
    if (inRoom.value) {
      say('对局期间请留在联机棋桌')
      return
    }
    if (ui.editor) {
      say('请先结束布阵')
      return
    }
    if (live.value.length < 2) {
      open('books')
      return
    }
    rememberDesk()
    halt()
    dismiss()
    ui.replay = true
    ui.demo = ''
    originalLine = live.value
    ui.miniature = false
    ui.branch = -1
    trial.value = live.value.slice()
    jump(at)
  }
  function back() {
    halt()
    analysis.value = undefined
    restoreDesk?.()
    restoreDesk = undefined
    ui.demo = ''
    originalLine = []
    ui.editor = false
    ui.replay = false
    ui.branch = -1
    ui.miniature = false
    dismiss()
    render()
    resume()
  }
  function original() {
    const index = Math.max(0, ui.branch)
    trial.value = originalLine.slice()
    ui.branch = -1
    jump(index)
  }
  function jump(n: number) {
    if (!ui.replay) return
    halt()
    analysis.value = undefined
    ui.cursor = Math.min(Math.max(0, n), trial.value.length - 1)
    render()
    resume()
  }
  async function forward(auto = false) {
    if (!ui.replay || ui.animating || ui.cursor >= trial.value.length - 1) {
      stopAuto()
      return
    }
    cancelAI()
    ui.selected = -1
    const id = ++epoch,
      f = frame.value
    ui.animating = true
    ui.cursor++
    const dest = frame.value
    await stage?.travel(f, dest, () => audio.land(f.pos.turn, !!dest.captured), ui.autoRate > 1)
    if (!valid(id)) return
    ui.animating = false
    mark()
    if (auto && ui.playing && ui.cursor < trial.value.length - 1)
      autoTimer = window.setTimeout(() => void forward(true), 760 / ui.autoRate)
    else {
      stopAuto()
      resume()
    }
  }
  function autoplay() {
    if (ui.playing) {
      stopAuto()
      return
    }
    if (ui.cursor === trial.value.length - 1) jump(0)
    ui.playing = true
    void forward(true)
  }
  function editor() {
    if (inRoom.value) {
      open('online')
      return
    }
    const base = pos.value
    rememberDesk()
    halt()
    dismiss()
    ui.replay = false
    ui.branch = -1
    ui.cursor = 0
    trial.value = []
    draft.value = { ...base, board: base.board.slice() }
    ui.editor = true
    ui.miniature = false
    render()
  }
  function paint(i: number) {
    const b = pos.value.board.slice()
    b[i] = ui.erase ? 0 : make(team(ui.tool), ui.tool & 7, i)
    draft.value = { ...pos.value, board: b }
    audio.pick()
    render()
  }
  function edit(action: 'turn' | 'clear' | 'default' | 'fen', text = '') {
    try {
      if (action === 'fen') draft.value = parseFen(text)
      else if (action === 'default') draft.value = start(pos.value.game)
      else if (action === 'turn') draft.value = { ...pos.value, turn: other(pos.value.turn) }
      else draft.value = { ...pos.value, board: Array(90).fill(0) }
      render()
      return true
    } catch (e) {
      warn((e as Error).message)
      return false
    }
  }
  function launchDraft() {
    if (!kingsOk(pos.value.board)) {
      warn('请保留且仅保留一帥一將')
      return
    }
    if (checked(pos.value, other(pos.value.turn))) {
      warn('非行棋方正在被将军，请调整布局或先手')
      return
    }
    const run = () => install(line(draft.value), true)
    if (live.value.length > 1 && !tail(live.value).end)
      ask('从这盘残局开始？', '当前实战将被替换。', '开局', run)
    else run()
  }
  const linkBase = computed(() =>
    staticSite || pref.localLink || !sharedWithOriginal(pos.value.game)
      ? location.origin + location.pathname
      : publicClient
  )
  const inviteLink = computed(() => linkBase.value + '?room=' + ui.code)
  const share = computed(() => {
    if (ui.editor && !kingsOk(draft.value.board)) return ''
    const data = ui.editor ? line(draft.value) : ui.shareReplay ? currentLine.value : shown.value
    return shareURL(
      data,
      ui.shareReplay,
      ui.opponent === 'pvp' ? 'pvp' : pref.level <= 1 ? 'easy' : pref.level === 4 ? 'inferno' : 'hard',
      linkBase.value
    )
  })
  function loadInvite(text: string, initial = false) {
    try {
      const decoded = readInvite(text)
      if ('room' in decoded) {
        if (!initial || !inRoom.value) connect('r', decoded.room)
        return
      }
      const { list, mode, replay: review } = decoded
      replace('打开分享棋局？', () => {
        ui.opponent = mode === 'pvp' || review ? 'pvp' : 'ai'
        ui.human = 'r'
        if (ui.opponent === 'ai') pref.level = mode === 'inferno' ? 4 : mode === 'easy' ? 0 : 2
        install(list, fen(list[0].pos) !== START && list[0].pos.game === 'xiangqi')
        if (review) replay()
      })
    } catch (e) {
      warn((e as Error).message || '未识别的分享内容')
    }
  }
  function endOnline(end: Outcome) {
    halt()
    live.value = finish(live.value, end)
    render()
    open('end')
  }
  function connect(role: Side, code?: string) {
    if (inRoom.value) {
      say('已在房间内')
      return
    }
    if (!code && !sharedWithOriginal(pos.value.game)) {
      say('该玩法仅支持本机对局')
      return
    }
    if (code && !/^[A-Za-z0-9]{6}$/.test(code)) {
      warn('请输入六位房号')
      return
    }
    const run = () => {
      halt()
      ui.replay = false
      ui.editor = false
      ui.opponent = 'pvp'
      ui.panel = 'online'
      ui.demo = ''
      originalLine = []
      restoreDesk = undefined
      analysis.value = undefined
      room = new Room(
        {
          read: () => ({ line: live.value, custom: ui.custom }),
          sync: (l, custom, role) => {
            ui.role = role
            install(l, custom)
          },
          status: (s, ready) => {
            ui.network = s
            ui.connected = ready
            if (ready) {
              if (ui.panel === 'online') dismiss()
              say('已连接 · 你执' + sideName(ui.role))
            } else if (s.includes('断线')) open('online')
          },
          move: (m) => {
            if (ui.panel !== 'share') dismiss()
            void commit(m, 'remote')
          },
          notify: say,
          pending: (k) => (ui.pending = k),
          ask: (k, respond) => {
            question.value = {
              title: '好友请求' + offerNames[k],
              body:
                k === 'undo'
                  ? '同意后将撤回最后一步。'
                  : k === 'draw'
                    ? '同意后将以和棋结束对局。'
                    : '双方确认后会从起点重新开始。',
              action: '同意',
              cancel: '拒绝',
              answer: respond,
              remote: true,
            }
          },
          closePrompt: () => {
            if (question.value?.remote) question.value = undefined
          },
          undo: () => undo(true),
          reset: () =>
            install(
              ui.custom ? line(live.value[0].pos) : line(start(live.value[0].pos.game)),
              ui.custom,
              ui.drill
            ),
          draw: () => endOnline({ kind: 'draw', winner: 'draw', title: '双方议和' }),
          resign: (s) => endOnline({ kind: 'resign', winner: other(s), title: sideName(s) + '认输' }),
        },
        role,
        code?.toUpperCase()
      )
      ui.role = role
      ui.code = room.code
      ui.host = room.host
      camera('front', role === 'b')
      render()
      void room.connect().catch(() => (ui.network = '联机失败，请退出后重试'))
    }
    if (code) replace('加入房间？', run)
    else if (ui.editor || ui.replay) ask('返回实战并创建房间？', '以当前实战棋局为起点。', '创建房间', run)
    else if (frame.value.end)
      ask('开新局并创建房间？', '将从当前棋局的起点重新开始。', '创建房间', () => {
        ui.opponent = 'pvp'
        install(line(live.value[0].pos), ui.custom)
        run()
      })
    else run()
  }
  function leave() {
    const r = room
    ask('退出房间？', '双方连接将断开，当前棋局会保留在本机。', '退出房间', () => {
      if (r !== room) return
      r?.close()
      room = undefined
      ui.code = ''
      ui.connected = false
      ui.host = false
      ui.network = ''
      dismiss()
    })
  }
  function reconnect() {
    if (!room || room.ready) return
    void room.connect().catch(() => {
      ui.network = '联机失败，请重试'
    })
  }
  function request(k: 'draw' | 'resign') {
    ask(
      k === 'draw' ? '向好友求和？' : '确认认输？',
      k === 'draw' ? '对方接受后将以和棋结束。' : '本局将判对方获胜。',
      '确认',
      () => {
        dismiss()
        if (k === 'resign') room?.resign()
        else room?.request('draw')
      }
    )
  }
  const records = ref<{ name: string; url: string }[]>([])
  try {
    const books = JSON.parse(localStorage.getItem('ysh.books') || '[]')
    if (Array.isArray(books))
      records.value = books
        .filter((b) => typeof b?.name === 'string' && typeof b?.url === 'string')
        .slice(0, 60)
  } catch {}
  function save() {
    const data = currentLine.value,
      url = shareURL(data, true, 'pvp', linkBase.value)
    if (data.length < 2) {
      say('请先走一步棋')
      return
    }
    const name =
      (ui.demo || study.value?.name || training.value?.[0] || variants[pos.value.game].title) +
      ' · ' +
      (data.length - 1) +
      ' 着 · ' +
      new Date().toLocaleString('zh-CN', { hour12: false })
    records.value = [{ name, url }, ...records.value.filter((r) => r.url !== url)].slice(0, 60)
    try {
      localStorage.setItem('ysh.books', JSON.stringify(records.value))
      say('棋谱已存至本机')
    } catch {
      warn('浏览器存储空间不足')
    }
  }
  function removeBook(index: number) {
    ask('删除这份棋谱？', records.value[index].name, '删除', () => {
      const updated = records.value.filter((_, i) => i !== index)
      try {
        localStorage.setItem('ysh.books', JSON.stringify(updated))
        records.value = updated
      } catch {
        warn('浏览器无法更新收藏')
      }
    })
  }
  watch(pref, () => {
    try {
      // A trial branch has a private opponent and strength; never overwrite
      // the live player's next-game preference when experimenting in replay.
      const level = ui.replay ? prefs().level : pref.level
      localStorage.setItem('ysh.prefs', JSON.stringify({ ...pref, level }))
    } catch {}
  })
  watch(
    () => ui.showAnswer,
    (shown) => {
      if (shown && study.value && !ui.replay) assisted = true
    }
  )
  watch(
    () => pref.remember,
    (enabled) => {
      if (enabled) checkpoint()
      else {
        saved.value = undefined
        activeSave = undefined
        try {
          clearCheckpoint()
        } catch {
          warn('浏览器拒绝清除续局')
        }
      }
    }
  )
  watch(
    () => pref.audio,
    (v) => audio.toggle(v)
  )
  watch(
    () => pref.scene,
    (k) => {
      stage?.switchScene(k)
      audio.scene(k)
      mark()
    }
  )
  watch(
    () => pref.power,
    (v) => {
      stage?.setPower(v)
      mark()
    }
  )
  watch(
    () => [pref.moves, pref.tactics],
    () => mark()
  )
  watch(
    () => ui.miniature,
    () => nextTick(() => stage?.resize())
  )
  onBeforeUnmount(() => {
    halt()
    room?.close()
    stage?.dispose()
    audio.dispose()
  })
  return {
    ui,
    setup,
    pref,
    question,
    currentLine,
    shown,
    frame,
    pos,
    study,
    count,
    aiTurn,
    canHint,
    result,
    endStudy,
    filmStudy,
    playFilm,
    pauseFilm,
    seekFilm,
    nextFilm,
    filmProgress: () => stage?.filmProgress ?? 0,
    outcome,
    mode,
    status,
    players,
    inRoom,
    linkBase,
    inviteLink,
    share,
    records,
    saved,
    continueGame,
    milestones,
    analysis,
    hint,
    audio,
    mount,
    say,
    warn,
    answer,
    open,
    dismiss,
    camera,
    install,
    startGame,
    rematch,
    drill,
    practice,
    beginOpening,
    demonstrate,
    training,
    preview: (p: Position, flip?: boolean) => stage?.preview(p, flip),
    hintAction,
    hit,
    undo,
    replay,
    back,
    original,
    jump,
    forward,
    autoplay,
    editor,
    edit,
    launchDraft,
    celebrate,
    skip,
    loadInvite,
    connect,
    reconnect,
    leave,
    request,
    save,
    removeBook,
    project: (i: number) => stage?.project(i),
  }
}
export type Session = ReturnType<typeof useSession>
