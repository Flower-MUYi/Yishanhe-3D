<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  Bookmark,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ChevronUp,
  Eye,
  Focus,
  Handshake,
  Lightbulb,
  Maximize,
  Minimize,
  Minus,
  MoreHorizontal,
  Mountain,
  Pause,
  Play,
  Plus,
  Rotate3D,
  RotateCcw,
  RotateCw,
  ScrollText,
  Settings2,
  Share2,
  Sparkles,
  Swords,
  Undo2,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from '@lucide/vue'
import { useSession, type Panel } from './game/session'
import { sides, sideName, chars, make, fen, notation } from './game/rules'
import { levels } from './game/think'
import { publicAsset } from './game/runtime'
import Dialogs from './ui/Dialogs.vue'
import FilmPlayer from './ui/FilmPlayer.vue'
import Ledger from './ui/Ledger.vue'
const session = useSession()
const {
  ui,
  pref,
  question,
  frame,
  pos,
  count,
  currentLine,
  study,
  canHint,
  endStudy,
  status,
  mode,
  players,
  inRoom,
  analysis,
  hint,
  audio,
  say,
  answer,
  open,
  dismiss,
  camera,
  rematch,
  hintAction,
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
  skip,
  request,
  save,
} = session
const canvas = ref<HTMLCanvasElement>(),
  field = ref<HTMLDivElement>()
const top = [
  { key: 'table', label: '对弈' },
  { key: 'drills', label: '绝杀演武' },
  { key: 'editor', label: '残局工坊' },
  { key: 'record', label: '棋谱' },
]
const tab = computed(() => (ui.editor ? 'editor' : ui.replay ? 'record' : study.value ? 'drills' : 'table'))
const compact = ref(false),
  mobile = ref(false),
  fenInput = ref(''),
  editingFen = ref(false)
const dismissedCycle = ref(false)
watch(frame, () => {
  dismissedCycle.value = false
})
const panelOpen = computed(() => !!ui.panel || !!question.value)
const controls = computed(() =>
  [
    { key: 'undo', label: '悔棋', icon: Undo2, disabled: !count.value || !!ui.pending },
    {
      key: 'hint',
      label: ui.thinking === 'hint' ? '停止' : hint.value ? '落子' : '支招',
      icon: Lightbulb,
      disabled: !canHint.value,
      hide: inRoom.value,
    },
    { key: 'view', label: '视角', icon: Rotate3D },
    { key: 'scene', label: '场景', icon: Mountain },
    { key: 'share', label: '分享', icon: Share2 },
    { key: 'tools', label: '更多', icon: MoreHorizontal },
  ].filter((i) => !i.hide)
)
function action(key: string) {
  if (key === 'undo') undo()
  else if (key === 'hint') hintAction()
  else if (key === 'view') open('camera')
  else open(key as Panel)
}
function nav(k: string) {
  if (k === 'table') {
    if (ui.editor || ui.replay) back()
    else open('setup')
  }
  if (k === 'drills') open('drills')
  if (k === 'editor') {
    if (!ui.editor) editor()
  }
  if (k === 'record') {
    if (ui.replay) open('books')
    else if (count.value && !ui.editor && !inRoom.value) replay()
    else open('books')
  }
}
function screenState() {
  ui.fullscreen = !!document.fullscreenElement
}
async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    say('当前浏览器未提供全屏功能')
  }
}
function resize() {
  compact.value = innerHeight < 535 && innerWidth > innerHeight
  mobile.value = innerWidth <= 850 || innerWidth / innerHeight < 1.18
}
function key(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    if (question.value) answer(false)
    else if (ui.panel) dismiss()
    else if (ui.film) skip()
    else if (ui.editor || ui.replay) back()
    else session.hit(-1)
    return
  }
  if (
    panelOpen.value ||
    ui.film ||
    event.target instanceof HTMLInputElement ||
    event.target instanceof HTMLTextAreaElement
  )
    return
  if (ui.replay) {
    if (event.key === 'ArrowLeft') jump(ui.cursor - 1)
    if (event.key === 'ArrowRight') void forward()
    if (event.key === ' ' && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault()
      autoplay()
    }
  }
  if (event.key.toLowerCase() === 'z' && (event.ctrlKey || event.metaKey)) {
    event.preventDefault()
    undo()
  }
}
function unlock() {
  audio.unlock()
}
onMounted(async () => {
  resize()
  window.addEventListener('resize', resize)
  window.addEventListener('keydown', key)
  window.addEventListener('pointerdown', unlock)
  document.addEventListener('fullscreenchange', screenState)
  await Promise.allSettled([document.fonts.load('32px Brush'), document.fonts.load('32px Kai')])
  await nextTick()
  session.mount(canvas.value!, field.value!)
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', resize)
  window.removeEventListener('keydown', key)
  window.removeEventListener('pointerdown', unlock)
  document.removeEventListener('fullscreenchange', screenState)
})
watch(
  () => ui.editor,
  () => (editingFen.value = false)
)
function cycleView() {
  camera(
    ui.customView
      ? 'front'
      : ui.view === 'front'
        ? 'top'
        : ui.view === 'top'
          ? 'orbit'
          : ui.view === 'orbit'
            ? 'immersive'
            : 'front'
  )
}
function openCollection() {
  editingFen.value = false
  open('collection')
}
function writeFen() {
  fenInput.value = fen(pos.value)
  editingFen.value = !editingFen.value
}
function importFen() {
  if (edit('fen', fenInput.value)) editingFen.value = false
}
function choosePiece(side: (typeof sides)[number], kind: number) {
  ui.tool = make(side, kind, 0)
  ui.erase = false
}
function closeNotice() {
  ui.toast = ''
  ui.warning = ''
}
</script>
<template>
  <main
    :class="[
      'room',
      pref.scene,
      {
        mobile,
        compact,
        immersive: ui.view === 'immersive',
        film: ui.film,
        studyMode: ui.editor || ui.replay,
        folded: ui.miniature,
      },
    ]"
    :data-ready="ui.ready"
    :data-ply="count"
    :data-turn="pos.turn"
    :data-game="pos.game"
  >
    <div class="wall" :style="{ backgroundImage: 'url(' + publicAsset(pref.scene + '.png') + ')' }"></div>
    <canvas
      ref="canvas"
      class="stage"
      role="img"
      aria-label="三维中国象棋棋盘，点击选子，再点交叉点落子，拖动环绕，滚轮或双指缩放"
    ></canvas>
    <div id="field" ref="field"></div>
    <div v-if="!ui.ready" class="boot">
      <span>弈山河</span>
      {{ ui.failure || '正在布置棋桌' }}
    </div>

    <div class="interface" :inert="panelOpen || ui.film">
      <header>
        <button class="brand" title="中国象棋 · 对局设置" @click="open('setup')">
          <img src="/seal.svg" alt="" />
          <span>弈山河</span>
          <small>中国象棋</small>
        </button>
        <nav>
          <button v-for="t in top" :key="t.key" :class="{ active: tab === t.key }" @click="nav(t.key)">
            {{ t.label }}
          </button>
        </nav>
        <div class="utility">
          <button class="icon" :title="pref.audio ? '关闭音效' : '开启音效'" @click="pref.audio = !pref.audio">
            <Volume2 v-if="pref.audio" />
            <VolumeX v-else />
          </button>
          <button class="icon wide" :title="ui.fullscreen ? '退出全屏' : '全屏'" @click="fullscreen">
            <Minimize v-if="ui.fullscreen" />
            <Maximize v-else />
          </button>
          <button class="icon" title="棋桌设置" @click="open('settings')"><Settings2 /></button>
        </div>
      </header>

      <div
        v-if="!ui.editor"
        v-for="p in players"
        :key="p.side"
        :class="['player', p.top ? 'upper' : 'lower', p.side, { turn: pos.turn === p.side && !frame.end }]"
      >
        <button class="plaque" @click="open(inRoom ? 'online' : 'setup')">
          <span class="portrait">{{ p.side === 'r' ? '帥' : '將' }}</span>
          <span class="identity">
            <strong>{{ p.name }}</strong>
            <small>
              {{ sideName(p.side) }}
              <span class="player-sep">·</span>
              {{ p.side === currentLine[0].pos.turn ? '先手' : '后手' }}
            </small>
          </span>
          <span v-if="ui.thinking === 'ai' && p.side === pos.turn" class="calculating">
            <i></i>
            <i></i>
            <i></i>
          </span>
          <ChevronDown v-else :size="14" />
        </button>
        <div class="loot" v-if="pref.loot && p.loot.length">
          <span v-for="item in p.loot" :key="item[0]">
            {{ item[0] }}
            <sup v-if="item[1] > 1">{{ item[1] }}</sup>
          </span>
        </div>
      </div>

      <section class="side paper" v-if="!ui.editor && !ui.replay">
        <div class="goldline"></div>
        <div class="meta">
          <button @click="open(study ? 'drills' : inRoom ? 'online' : 'setup')">
            {{ mode }}
            <ChevronDown :size="15" />
          </button>
          <small v-if="!study">
            第 {{ Math.floor((count + Number(currentLine[0].pos.turn === 'b')) / 2) + 1 }} 回合
          </small>
          <small v-else>{{ study.index + 1 }} / 17</small>
        </div>
        <button class="status" @click="frame.end ? open('end') : open(inRoom ? 'online' : 'setup')">
          <span :class="['dot', pos.turn, { pulsing: ui.thinking }]" aria-hidden="true"></span>
          {{ status }}
        </button>
        <div class="scrolldiv"><b></b></div>
        <template v-if="study">
          <div class="study-note">
            <p class="brush">{{ study.name }}</p>
            <div>{{ study.lesson }}</div>
            <button class="text" @click="ui.showAnswer = !ui.showAnswer">
              <Eye :size="16" />
              {{ ui.showAnswer ? notation(currentLine[0].pos, study.move) : '查看解法' }}
            </button>
          </div>
        </template>
        <template v-else>
          <div class="ledgerTitle">
            <span>
              <ScrollText :size="17" />
              棋谱
            </span>
            <button title="打开复盘" @click="inRoom ? open('record') : replay()">
              {{ count }} 着
              <ChevronRight :size="14" />
            </button>
          </div>
          <Ledger :s="session" slim />
        </template>
        <button v-if="analysis && !study && !inRoom" class="brief" @click="open('analysis')">
          <Sparkles :size="14" />
          {{
            analysis.exact?.losing
              ? (analysis.side === 'r' ? '黑方' : '红方') + ' ' + analysis.exact.plies + ' 步内可胜'
              : analysis.proof
                ? '已验证 · ' + analysis.proof + ' 步制胜'
                : analysis.samples
                  ? '已采样 ' + analysis.samples + ' 局'
                  : analysis.source + ' · ' + analysis.depth + ' 层'
          }}
          <ChevronRight :size="14" />
        </button>
        <div class="side-actions">
          <button v-if="frame.end" class="primary" @click="open('end')">
            <ScrollText />
            查看终局
          </button>
          <button v-else-if="inRoom" class="primary" @click="open('online')">
            <Wifi />
            房间 {{ ui.code }}
          </button>
          <button v-else-if="study || ui.custom" class="primary" @click="rematch">
            <RotateCcw />
            重置残局
          </button>
          <button v-else class="primary" @click="open('setup')">
            <Plus />
            新对局
          </button>
          <button
            v-if="inRoom && !frame.end"
            class="secondary"
            :disabled="!ui.connected"
            @click="request('draw')"
          >
            <Handshake />
            求和
          </button>
          <button v-else-if="study" class="secondary" @click="open('drills')">
            <Swords />
            选择杀法
          </button>
          <button v-else class="secondary" @click="open('online')">
            <Users />
            好友联机
          </button>
        </div>
      </section>
      <div class="compact-info" v-if="!ui.editor && !ui.replay">
        <button @click="open(study ? 'drills' : inRoom ? 'online' : 'setup')">
          {{ study?.name || mode }}
          <ChevronDown :size="13" />
        </button>
        <button @click="frame.end ? open('end') : open('record')">
          <span :class="['dot', pos.turn]"></span>
          {{ status }}
          <ScrollText :size="15" />
        </button>
      </div>
      <div class="quick" v-if="!ui.editor && !ui.replay">
        <button class="primary" @click="open(inRoom ? 'online' : 'setup')">
          <Plus v-if="!inRoom" />
          <Wifi v-else />
          {{ inRoom ? ui.code : '新对局' }}
        </button>
        <button v-if="study" class="secondary" @click="open('lesson')">
          <Eye />
          杀法讲解
        </button>
        <button v-else-if="!inRoom" class="secondary" @click="open('online')">
          <Users />
          联机
        </button>
      </div>
      <button v-if="ui.customView" class="recenter paper" @click="camera('front')">
        <Focus :size="16" />
        回正
      </button>
      <section v-if="!ui.editor && !ui.replay" class="dock paper">
        <button
          v-for="b in controls"
          :key="b.key"
          :disabled="b.disabled"
          :class="{ tinted: b.key === 'hint' && ui.thinking === 'hint' }"
          @click="action(b.key)"
        >
          <component :is="b.icon" :size="21" />
          <span>{{ b.label }}</span>
        </button>
      </section>

      <section class="study-panel paper" v-if="ui.editor || ui.replay">
        <div class="study-head">
          <strong>{{ mode }}</strong>
          <small v-if="ui.replay">{{ ui.cursor }} / {{ currentLine.length - 1 }} 着</small>
          <button class="icon" @click="open('share')" title="分享"><Share2 /></button>
          <button class="icon" @click="ui.miniature = !ui.miniature" :title="ui.miniature ? '展开' : '收起'">
            <ChevronUp v-if="ui.miniature" />
            <Minus v-else />
          </button>
          <button class="icon" title="返回实战" @click="back"><X /></button>
        </div>
        <template v-if="ui.editor && !ui.miniature">
          <div class="editor-pieces" v-for="s in sides" :key="s">
            <button
              v-for="(c, i) of [...chars[s]]"
              :key="i"
              :class="[s, { chosen: !ui.erase && ui.tool === make(s, i, 0) }]"
              @click="choosePiece(s, i)"
            >
              {{ c }}
            </button>
          </div>
          <div class="edit-tools">
            <button :class="{ tinted: ui.erase }" @click="ui.erase = !ui.erase">擦除</button>
            <button @click="edit('clear')">清空</button>
            <button @click="edit('default')">初始</button>
            <button @click="writeFen" :disabled="pos.game !== 'xiangqi'">FEN</button>
            <button class="catalog" @click="openCollection">残局库</button>
          </div>
          <div v-if="editingFen" class="fen">
            <textarea
              v-model="fenInput"
              aria-label="棋局 FEN"
              @focus="($event.target as HTMLTextAreaElement).select()"
            ></textarea>
            <button @click="importFen">导入</button>
          </div>
          <div class="edit-actions">
            <button class="secondary" @click="edit('turn')">
              {{ sideName(pos.turn) }}先行
              <RotateCw :size="14" />
            </button>
            <button class="primary" @click="launchDraft">
              <Play />
              开局
            </button>
          </div>
        </template>
        <template v-if="ui.replay && !ui.miniature">
          <div class="trial">
            <button @click="open('setup')">
              {{ ui.branch >= 0 ? '试走分支' : '可试走' }} ·
              {{ ui.opponent === 'ai' ? levels[pref.level].name : '双人' }}
              <ChevronDown :size="13" />
            </button>
            <button v-if="ui.branch >= 0" class="text" @click="original">原谱</button>
            <button v-else class="text" @click="save">
              <Bookmark :size="14" />
              收藏
            </button>
          </div>
          <Ledger :s="session" />
          <input
            class="slider"
            type="range"
            min="0"
            :max="currentLine.length - 1"
            :value="ui.cursor"
            @input="jump(+($event.target as HTMLInputElement).value)"
            aria-label="复盘进度"
          />
          <div class="transport">
            <button title="初局" @click="jump(0)"><ChevronsLeft /></button>
            <button title="上步" @click="jump(ui.cursor - 1)"><ChevronLeft /></button>
            <button class="primary" :title="ui.playing ? '暂停' : '演示'" @click="autoplay">
              <Pause v-if="ui.playing" />
              <Play v-else />
            </button>
            <button title="下步" @click="forward()"><ChevronRight /></button>
            <button title="终局" @click="jump(currentLine.length - 1)"><ChevronsRight /></button>
          </div>
          <div class="edit-tools">
            <button @click="undo()">悔棋</button>
            <button v-if="endStudy" @click="session.celebrate(true)">重播绝杀</button>
            <button v-else @click="hintAction" :disabled="!canHint">
              {{ ui.thinking === 'hint' ? '停止' : hint ? '落子' : '支招' }}
            </button>
            <button @click="ui.autoRate = ui.autoRate === 1 ? 2 : ui.autoRate === 2 ? 0.5 : 1">
              {{ ui.autoRate }}×
            </button>
            <button @click="cycleView">视角</button>
          </div>
        </template>
      </section>
      <button
        class="condition"
        title="关闭本步循环提示"
        v-if="frame.cycle && !frame.end && !dismissedCycle"
        @click="dismissedCycle = true"
      >
        <b>红方{{ frame.cycle.red }} · 黑方{{ frame.cycle.black }}</b>
        再重复 {{ frame.cycle.remaining }} 着，{{
          frame.cycle.loser ? sideName(frame.cycle.loser) + '判负' : '判和'
        }}
        <X :size="14" />
      </button>
      <div class="callout" v-if="ui.call">
        <span>{{ ui.call }}</span>
      </div>
      <button class="hintbox" v-if="hint" @click="hintAction">
        <Lightbulb />
        {{ notation(pos, hint) }} · {{ ui.thinking === 'hint' ? '点击取消' : '点击落子' }}
      </button>
      <div class="thinking" v-else-if="ui.thinking === 'hint'">
        <Sparkles />
        正在推演{{ analysis?.depth ? ' · ' + analysis.depth + ' 层' : '' }}
      </div>
    </div>
    <FilmPlayer v-if="ui.film" :s="session" />
    <Dialogs :s="session" :fullscreen="fullscreen" />
    <div v-if="question" class="scrim confirm">
      <section role="alertdialog" class="dialog paper">
        <h2>{{ question.title }}</h2>
        <p>{{ question.body }}</p>
        <div class="actions">
          <button class="secondary" @click="answer(false)">{{ question.cancel || '取消' }}</button>
          <button class="primary" @click="answer(true)">{{ question.action }}</button>
        </div>
      </section>
    </div>
    <button
      class="toast"
      role="status"
      v-if="ui.toast || ui.warning"
      :class="{ warn: ui.warning }"
      @click="closeNotice"
    >
      {{ ui.warning || ui.toast }}
    </button>
  </main>
</template>
