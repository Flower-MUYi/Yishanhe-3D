<script setup lang="ts">
import { computed, ref, watch, defineAsyncComponent, nextTick } from 'vue'
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  Check,
  ChevronRight,
  Copy,
  Eye,
  Flag,
  FlipHorizontal2,
  Focus,
  Grid3X3,
  Handshake,
  History,
  Info,
  Link as LinkIcon,
  LogOut,
  Maximize,
  Play,
  LibraryBig,
  Mountain,
  GraduationCap,
  Rotate3D,
  RotateCcw,
  ScanLine,
  Settings2,
  Sparkles,
  Swords,
  Trash2,
  Users,
  Wifi,
  X,
} from '@lucide/vue'
import { type Session, type Panel } from '../game/session'
import { levels } from '../game/think'
import { publicAsset, staticSite } from '../game/runtime'
import { scenes } from '../world/art'
import { genericFinish, studies } from '../game/studies'
import { variants, sideName, sides, notation } from '../game/rules'
import Ledger from './Ledger.vue'
import ProofViewer from './ProofViewer.vue'
import Collection from './Collection.vue'
import QRCode from 'qrcode'
import { copy } from './share'
const ShareCard = defineAsyncComponent(() => import('./ShareCard.vue'))
const Scanner = defineAsyncComponent(() => import('./Scanner.vue'))
const { s, fullscreen } = defineProps<{ s: Session; fullscreen: () => void }>()
const {
  ui,
  pref,
  setup,
  pos,
  count,
  frame,
  study,
  endStudy,
  result,
  outcome,
  analysis,
  inRoom,
  inviteLink,
  records,
  saved,
  continueGame,
  milestones,
  open,
  dismiss,
  say,
  camera,
  startGame,
  rematch,
  drill,
  replay,
  editor,
  loadInvite,
  connect,
  leave,
  request,
  save,
  removeBook,
} = s
const currentLineLength = () => s.currentLine.value.length > 1 && !ui.editor
const independentCount = computed(() => studies.filter((item) => milestones[item.id] === 'solved').length)
const assistedCount = computed(() => studies.filter((item) => milestones[item.id] === 'assisted').length)
const title: Record<Panel, string> = {
  '': '',
  setup: '对局设置',
  settings: '棋桌设置',
  online: '好友联机',
  drills: '绝杀演武',
  lesson: '杀法讲解',
  collection: '残局库',
  openings: '开局研习',
  share: '分享棋局',
  scan: '扫码识局',
  scene: '棋桌场景',
  tools: '棋桌工具',
  end: '终局',
  record: '本局棋谱',
  help: '行棋指南',
  camera: '棋盘视角',
  books: '我的棋谱',
  analysis: '局势推演',
}
const options = [
  ['audio', '音效', '落子、吃子与绝杀演出'],
  ['moves', '落点提示', '选中后显示可行位置'],
  ['tactics', '攻守提示', '青色可得子，红色受威胁'],
  ['loot', '战果', '在棋手旁显示吃子记录'],
  ['films', '绝杀动画', '终局后播放三维演出'],
  ['remember', '记住未完对局', '仅保存在此浏览器，含揭棋暗子。关闭会清除续局，不影响收藏'],
  ['autoHint', '支招后自动走棋', '关闭后仅显示建议与箭头'],
  ['book', '使用开局库', '大师、宗师与支招可优先使用预先推演的着法'],
  ['power', '省电模式', '降低像素密度与空闲帧率'],
  ['localLink', '分享本机链接', '仅限本机，关闭时使用原站兼容链接'],
] as const
const actions = [
  {
    group: '对弈',
    list: [
      ['setup', '对局设置', Settings2],
      ['online', '好友联机', Users],
      ['rematch', '重新开始', RotateCcw],
      ['flip', '翻转棋盘', FlipHorizontal2],
    ],
  },
  {
    group: '研习',
    list: [
      ['openings', '开局研习', GraduationCap],
      ['drills', '绝杀演武', Swords],
      ['collection', '残局库', LibraryBig],
      ['editor', '残局工坊', Grid3X3],
    ],
  },
  {
    group: '棋谱',
    list: [
      ['replay', '局谱复盘', History],
      ['books', '我的棋谱', BookOpen],
      ['save', '收藏本局', Bookmark],
      ['scan', '扫码识局', ScanLine],
    ],
  },
  {
    group: '棋桌',
    list: [
      ['camera', '棋盘视角', Rotate3D],
      ['scene', '棋桌场景', Mountain],
      ['settings', '棋桌设置', Settings2],
      ['help', '行棋指南', Info],
    ],
  },
] as const
const tools = computed(() => actions.filter((group) => group.group !== '研习' || !inRoom.value))
function previewBranch(moves: import('../game/rules').Move[]) {
  const report = analysis.value
  if (report?.exact?.losing && report.path?.[0]) s.demonstrate([report.path[0], ...moves])
  else s.demonstrate(moves)
}
const angles = [
  ['front', '正视', Eye],
  ['top', '俯视', Grid3X3],
  ['orbit', '环绕', Rotate3D],
  ['immersive', '沉浸', Mountain],
] as const
const role = ref<'r' | 'b'>('r'),
  join = ref(''),
  image = ref(''),
  dialog = ref<HTMLElement>()
const nextStudy = computed(() => studies[((study.value?.index ?? 0) + 1) % studies.length])
const compatible = computed(() => setup.game === pos.value.game && !ui.editor)
const summary = computed(() => {
  if (!analysis.value) return ''
  const a = analysis.value
  if (a.exact?.losing)
    return (
      (a.side === 'r' ? '黑方' : '红方') +
      '在 ' +
      a.exact.plies +
      ' 步内可强制获胜。建议着法可将败局推迟到最晚。'
    )
  if (a.proof) return '所有应手均已验证，' + (a.side ? sideName(a.side) : '') + a.proof + ' 步内可胜'
  if (a.mate) return a.mate > 0 ? '引擎预计有杀棋' : '引擎预计对手有杀棋'
  const advantage = Math.abs(a.score)
  return (
    (a.score > 0 ? '+' : '') +
    (a.score / 100).toFixed(2) +
    ' · ' +
    (advantage < 55 ? '均势' : a.score > 0 ? '推演方占优' : '对方占优')
  )
})
async function copyText(t: string) {
  try {
    await copy(t)
    say('已复制')
  } catch {
    say('请长按或选中内容复制')
  }
}
function select(id: string) {
  if (id === 'replay') replay()
  else if (id === 'editor') editor()
  else if (id === 'save') {
    save()
    dismiss()
  } else if (id === 'rematch') rematch()
  else if (id === 'flip') {
    camera(ui.view, !ui.flip)
    dismiss()
  } else open(id as Panel)
}
function key(e: KeyboardEvent) {
  if (e.key !== 'Tab' || !dialog.value || s.question.value) return
  const focusables = dialog.value.querySelectorAll<HTMLElement>(
    'button:not([disabled]),input,select,textarea,[tabindex="0"]'
  )
  const i = Array.from(focusables).indexOf(document.activeElement as HTMLElement)
  if (i === -1 || (!e.shiftKey && i === focusables.length - 1) || (e.shiftKey && i === 0)) {
    e.preventDefault()
    focusables[e.shiftKey ? focusables.length - 1 : 0]?.focus()
  }
}
watch(
  () => ui.panel,
  (n) => {
    if (n)
      nextTick(() => {
        dialog.value?.focus()
        if (dialog.value) dialog.value.scrollTop = 0
      })
  }
)
watch(inviteLink, async (link) => {
  if (ui.code) image.value = await QRCode.toDataURL(link, { width: 280, margin: 3, color: { dark: '#173831' } })
})
function selectScene(scene: keyof typeof scenes) {
  pref.scene = scene
  dismiss()
}
function selectView(view: typeof ui.view, flip = ui.flip) {
  camera(view, flip)
  dismiss()
}
</script>
<template>
  <Transition name="fade">
    <div v-if="ui.panel" class="scrim" @click.self="dismiss" :inert="!!s.question.value" @keydown="key">
      <section
        ref="dialog"
        role="dialog"
        tabindex="-1"
        aria-modal="true"
        :aria-label="title[ui.panel]"
        :class="['dialog', 'paper', 'modal-' + ui.panel]"
      >
        <div class="dialog-head">
          <h2>{{ title[ui.panel] }}</h2>
          <button class="icon" title="关闭" @click="dismiss"><X /></button>
        </div>

        <button
          v-if="(ui.panel === 'setup' || ui.panel === 'books') && saved"
          class="resume-last secondary full"
          aria-label="续下上局"
          @click="continueGame"
        >
          <History />
          <span>
            续下上局
            <small>
              {{ variants[saved.board.variant].short }} ·
              {{ saved.opponent === 'ai' ? levels[saved.level].name + ' AI' : '同屏双人' }} ·
              {{ saved.plies }} 着
            </small>
          </span>
          <ArrowRight />
        </button>
        <template v-if="ui.panel === 'setup'">
          <h3>棋制</h3>
          <div class="choices">
            <button
              v-for="(v, k) in variants"
              :key="k"
              :class="{ chosen: setup.game === k }"
              @click="setup.game = k"
            >
              <span class="abstract" aria-hidden="true">{{ v.covered ? '暗' : '帥' }}</span>
              <b>{{ v.title }}</b>
              <Check v-if="setup.game === k" :size="16" />
            </button>
          </div>
          <p class="explain">{{ variants[setup.game].desc }}</p>
          <h3>对手</h3>
          <div class="switch">
            <button :class="{ chosen: setup.opponent === 'ai' }" @click="setup.opponent = 'ai'">
              <Sparkles />
              人机对弈
            </button>
            <button :class="{ chosen: setup.opponent === 'pvp' }" @click="setup.opponent = 'pvp'">
              <Users />
              同屏双人
            </button>
          </div>
          <template v-if="setup.opponent === 'ai'">
            <h3>棋力</h3>
            <div class="levels">
              <button
                v-for="(l, i) in levels"
                :key="i"
                :class="{ chosen: i === setup.level }"
                @click="setup.level = i"
              >
                <span><i v-for="j in i + 1" :key="j" :style="{ height: 3 * j + 2 + 'px' }"></i></span>
                {{ l.name }}
              </button>
            </div>
            <p class="explain">
              {{ variants[setup.game].covered ? '根据已知信息抽样推演暗子。' : levels[setup.level].desc }}
              <template v-if="setup.level === 4">· 每着最多 {{ pref.time / 1000 }} 秒</template>
            </p>
            <h3>我方执子</h3>
            <div class="switch">
              <button
                v-for="side in sides"
                :key="side"
                :class="{ chosen: setup.human === side }"
                @click="setup.human = side"
              >
                <span :class="['dot', side]"></span>
                {{ sideName(side) }}{{ side === 'r' ? '先行' : '后行' }}
              </button>
            </div>
          </template>
          <div class="actions">
            <button v-if="compatible" class="secondary" @click="startGame(false)">应用到本局</button>
            <button class="primary" @click="startGame(true)">
              开始新局
              <ArrowRight />
            </button>
          </div>
        </template>

        <Collection
          v-else-if="ui.panel === 'collection' || ui.panel === 'openings'"
          :s="s"
          :opening="ui.panel === 'openings'"
        />
        <template v-else-if="ui.panel === 'drills'">
          <div class="switch" role="group" aria-label="演武方式">
            <button :class="{ chosen: !ui.gallery }" :aria-pressed="!ui.gallery" @click="ui.gallery = false">
              <Swords />
              实战解题
            </button>
            <button :class="{ chosen: ui.gallery }" :aria-pressed="ui.gallery" @click="ui.gallery = true">
              <Play />
              观赏动画
            </button>
          </div>
          <p v-if="ui.gallery">只看演出，不改变棋局。拖动进度条定格，空格继续，Esc 返回。</p>
          <p v-else>
            红方先行，一着制胜。独立解出 {{ independentCount }}/{{ studies.length }}
            <template v-if="assistedCount">，借助提示 {{ assistedCount }} 式</template>
            。
          </p>
          <div class="studies">
            <button
              v-for="d in studies"
              :key="d.id"
              :class="{ chosen: ui.drill === d.index }"
              @click="ui.gallery ? s.playFilm(d) : drill(d)"
            >
              <small>{{ String(d.index + 1).padStart(2, '0') }}</small>
              <b>{{ d.name }}</b>
              <Play v-if="ui.gallery" :size="15" />
              <Check
                v-else-if="milestones[d.id] === 'solved'"
                aria-label="独立解出"
                class="mastered"
                :size="15"
              />
              <Eye v-else-if="milestones[d.id] === 'assisted'" aria-label="借助提示" :size="15" />
              <ChevronRight v-else :size="15" />
            </button>
          </div>
          <div class="actions" v-if="ui.gallery">
            <button class="secondary" @click="s.playFilm(genericFinish)">
              <Play />
              一着定局
            </button>
            <button class="primary" @click="s.playFilm(studies[0], true, true)">
              <Play />
              连播全部
            </button>
          </div>
        </template>

        <template v-else-if="ui.panel === 'lesson' && study">
          <h3>{{ study.name }}</h3>
          <blockquote>{{ study.poem }}</blockquote>
          <p>{{ study.lesson }}</p>
          <button class="secondary full" @click="ui.showAnswer = !ui.showAnswer">
            <Eye />
            {{ ui.showAnswer ? notation(s.currentLine.value[0].pos, study.move) : '查看解法' }}
          </button>
          <div class="actions">
            <button class="secondary" @click="rematch">重置残局</button>
            <button class="primary" @click="dismiss">继续演武</button>
          </div>
        </template>

        <template v-else-if="ui.panel === 'scene'">
          <div class="scenes">
            <button
              v-for="(art, key) in scenes"
              :key="key"
              :class="{ chosen: pref.scene === key }"
              @click="selectScene(key)"
            >
              <img :src="publicAsset(key + '.png')" :alt="art.title" />
              <span>
                <b>{{ art.title }}</b>
                <small>{{ art.sub }}</small>
              </span>
              <Check v-if="key === pref.scene" />
            </button>
          </div>
        </template>

        <template v-else-if="ui.panel === 'camera'">
          <div class="angles">
            <button
              v-for="[id, label, icon] in angles"
              :key="id"
              :class="{ chosen: ui.view === id && !ui.customView }"
              @click="selectView(id)"
            >
              <component :is="icon" />
              {{ label }}
            </button>
          </div>
          <p>拖动棋桌自由环绕，滚轮或双指缩放。「沉浸」可进入湖心棋台。</p>
          <div class="actions">
            <button class="secondary" @click="selectView(ui.view, !ui.flip)">
              <FlipHorizontal2 />
              翻转棋盘
            </button>
            <button class="primary" @click="selectView('front')">
              <Focus />
              回正
            </button>
          </div>
        </template>

        <template v-else-if="ui.panel === 'settings'">
          <div class="settings">
            <button
              v-for="[k, label, desc] in options.filter(([key]) => !staticSite || key !== 'localLink')"
              :key="k"
              class="setting"
              role="switch"
              :aria-checked="pref[k]"
              @click="pref[k] = !pref[k]"
            >
              <span>
                {{ label }}
                <small>{{ desc }}</small>
              </span>
              <i :class="{ enabled: pref[k] }"></i>
            </button>
            <div class="setting">
              <span>
                宗师与支招
                <small>单步推演时间上限</small>
              </span>
              <select v-model.number="pref.time">
                <option v-for="ms in [2500, 6000, 15000, 30000, 60000]" :key="ms" :value="ms">
                  {{ ms / 1000 }} 秒
                </option>
              </select>
            </div>
          </div>
          <div class="actions">
            <button class="secondary" @click="fullscreen">
              <Maximize />
              切换全屏
            </button>
            <button class="primary" @click="dismiss">完成</button>
          </div>
        </template>

        <template v-else-if="ui.panel === 'tools'">
          <button v-if="analysis && !inRoom" class="secondary full" @click="open('analysis')">
            <Sparkles />
            局势推演 · {{ analysis.proof ? '已验证 ' + analysis.proof + ' 步制胜' : analysis.source }}
          </button>
          <template v-for="group in tools" :key="group.group">
            <h3>{{ group.group }}</h3>
            <div class="tools">
              <button v-for="[id, label, icon] in group.list" :key="id" @click="select(id)">
                <component :is="icon" />
                {{ label }}
              </button>
            </div>
          </template>
        </template>

        <template v-else-if="ui.panel === 'online'">
          <template v-if="!inRoom">
            <h3>以当前棋局创建房间</h3>
            <div class="switch">
              <button v-for="side in sides" :key="side" :class="{ chosen: role === side }" @click="role = side">
                <span :class="['dot', side]"></span>
                执{{ sideName(side) }}
              </button>
            </div>
            <button class="primary full" @click="connect(role)">
              <Wifi />
              创建房间
            </button>
            <h3>加入好友的房间</h3>
            <form @submit.prevent="loadInvite(join)">
              <input
                v-model.trim="join"
                type="text"
                placeholder="六位房号或邀请链接"
                aria-label="房号"
                required
              />
              <button class="primary">加入</button>
            </form>
            <button class="secondary full" @click="open('scan')">
              <ScanLine />
              扫码加入
            </button>
            <p class="explain">本机通过 PeerJS 连接好友，兼容原站房间。联机时暂停支招和试走。</p>
          </template>
          <template v-else>
            <div class="network">
              <p>{{ ui.network }} · 你执{{ sideName(ui.role) }}</p>
              <button class="code" @click="copyText(ui.code)">
                {{ ui.code }}
                <Copy :size="16" />
              </button>
              <img v-if="image" :src="image" alt="加入房间的二维码" />
              <small>
                {{
                  staticSite
                    ? '好友可扫码或在弈山河输入房号加入'
                    : pref.localLink
                      ? '仅限本机，其他设备请使用房号'
                      : '好友可在原站扫码加入，或在重制版输入房号'
                }}
              </small>
              <button class="text" @click="copyText(inviteLink)">
                <LinkIcon />
                复制邀请链接
              </button>
            </div>
            <p v-if="ui.pending">正在等待好友回应…</p>
            <div class="actions" v-if="ui.connected">
              <button class="secondary" :disabled="!!ui.pending" @click="rematch">
                <RotateCcw />
                重开
              </button>
              <template v-if="!frame.end">
                <button class="secondary" :disabled="!!ui.pending" @click="request('draw')">
                  <Handshake />
                  求和
                </button>
                <button class="secondary red" @click="request('resign')">
                  <Flag />
                  认输
                </button>
              </template>
            </div>
            <button
              class="secondary full"
              v-if="!ui.connected && /超时|断线|重试|找不到/.test(ui.network)"
              @click="s.reconnect"
            >
              <RotateCcw />
              重新连接
            </button>
            <button class="primary full" @click="leave">
              <LogOut />
              退出房间
            </button>
          </template>
        </template>

        <template v-else-if="ui.panel === 'end'">
          <div class="verdict">
            <img src="/seal.svg" width="40" alt="" />
            <h1>{{ result }}</h1>
            <b>{{ outcome }} · {{ count }} 着</b>
          </div>
          <template v-if="endStudy">
            <blockquote>{{ endStudy.poem }}</blockquote>
            <p>{{ endStudy.lesson }}</p>
          </template>
          <div class="actions">
            <button class="secondary" @click="dismiss">
              <Eye />
              终局盘面
            </button>
            <button class="secondary" :disabled="!count || inRoom" @click="replay()">
              <History />
              局谱复盘
            </button>
          </div>
          <div class="actions">
            <button v-if="endStudy" class="secondary" @click="s.celebrate(true)">
              <Play />
              重播绝杀
            </button>
            <button class="primary" @click="rematch">
              <RotateCcw />
              再来一局
            </button>
          </div>
          <button v-if="study && !inRoom" class="text full" @click="drill(nextStudy)">
            下一式 · {{ nextStudy.name }}
            <ArrowRight />
          </button>
          <button v-else-if="inRoom" class="text full" @click="open('online')">返回房间</button>
        </template>

        <template v-else-if="ui.panel === 'record'">
          <Ledger :s="s" />
          <div class="actions">
            <button class="secondary" :disabled="!count" @click="save">
              <Bookmark />
              收藏
            </button>
            <button class="primary" :disabled="inRoom || !count" @click="replay()">
              <History />
              复盘
            </button>
          </div>
        </template>
        <template v-else-if="ui.panel === 'books'">
          <button v-if="currentLineLength()" class="primary full" :disabled="inRoom" @click="replay()">
            复盘本局
            <History />
          </button>
          <p v-if="!records.length">还没有收藏。走棋后，在「更多」中选择「收藏本局」。</p>
          <div v-for="(r, i) in records" :key="r.url" class="book">
            <button @click="loadInvite(r.url)">{{ r.name }}</button>
            <button title="删除棋谱" @click="removeBook(i)"><Trash2 :size="16" /></button>
          </div>
          <div class="actions">
            <button class="secondary" @click="open('scan')">
              <ScanLine />
              导入棋谱
            </button>
            <button class="primary" :disabled="!currentLineLength()" @click="save">
              <Bookmark />
              收藏本局
            </button>
          </div>
        </template>

        <template v-else-if="ui.panel === 'analysis' && analysis && !inRoom">
          <h3>{{ analysis.source }} · {{ analysis.exact ? '已验证全部应手' : analysis.depth + ' 层' }}</h3>
          <p>{{ summary }}</p>
          <p v-if="analysis.covered" class="explain">
            逐一核对了走动暗子的所有可能身份{{
              analysis.covered.defenses ? '，以及 ' + analysis.covered.defenses + ' 种应手和翻明结果' : ''
            }}。为保护暗子信息，只展示第一着。
          </p>
          <p>
            {{
              analysis.exact
                ? '同类残局已核对局面数'
                : analysis.source === '浏览器应手核验'
                  ? '验证着法数'
                  : '搜索节点'
            }}
            {{ analysis.nodes.toLocaleString() }}
            <span v-if="analysis.samples">· {{ analysis.samples }} 次抽样</span>
          </p>
          <h3>{{ analysis.exact ? '双方最佳走法 · 最多展示 12 步' : '最近一次推演的主变化' }}</h3>
          <div class="pv">
            <span v-for="(word, i) in analysis.pv" :key="i">{{ word }}</span>
          </div>
          <p v-if="analysis.book" class="explain">
            开局库在 {{ analysis.book.depth }} 层时建议
            {{ analysis.book.suggestion }}。本次延长了搜索时间，以上方建议为准。
          </p>
          <p v-if="analysis.source === 'Pikafish 开局库'" class="explain">
            来自预先计算的开局库。可在棋桌设置关闭开局库，逐着重新推演。
          </p>
          <button
            v-if="analysis.root && analysis.path?.length"
            class="secondary full demo-line"
            @click="s.demonstrate()"
          >
            <Play />
            在棋盘演示 {{ analysis.path.length }} 步
          </button>
          <p v-if="analysis.exact?.losing && analysis.certificate">
            以下显示推演方按建议走棋后，对方的制胜路线。
          </p>
          <ProofViewer v-if="analysis.certificate" v-bind="analysis.certificate" @preview="previewBranch" />
          <p class="explain">
            一步指一方走一着。分值以推演时的行棋方为准。估分随深度变化，仅在核对所有应手后标记「已验证」。
          </p>
        </template>
        <p v-else-if="ui.panel === 'analysis'">{{ ui.thinking ? '正在推演下一步…' : '暂无推演结果' }}</p>

        <template v-else-if="ui.panel === 'help'">
          <h3>行棋</h3>
          <p>
            点选己方棋子，再点交叉点落子。将帅不得照面，马有蹩腿，象有塞眼，炮吃子须隔一子。没有可走的棋即负，包括未被将军的困毙。
          </p>
          <h3>揭棋</h3>
          <p>{{ variants.jieqi.desc }} 暗子被吃后不会在战果中显示真身。复盘和链接保留同一副暗棋。</p>
          <h3>复盘与工坊</h3>
          <p>
            在棋谱中点任一着回到该步，可以直接试走。点「原谱」回到分支起点。工坊选子后点棋盘布阵，可切换先手，象棋支持
            FEN 导入。
          </p>
          <h3>推演</h3>
          <p>
            宗师与支招共用开局库、残局库和搜索时间设置。标准象棋中，已求解的少子局面可逐步查看所有应手。
            {{
              staticSite
                ? '网页端其余局面由浏览器在本地搜索，不需要连接棋力服务器。'
                : '其余局面优先使用本机 Pikafish 搜索。'
            }}揭棋只用明子与候选暗子推演。限时搜索不能保证每局不败。
          </p>
        </template>
        <ShareCard v-else-if="ui.panel === 'share'" :s="s" />
        <Scanner v-else-if="ui.panel === 'scan'" :s="s" />
      </section>
    </div>
  </Transition>
</template>
