<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Download, Link as LinkIcon } from '@lucide/vue'
import { copy, poster } from './share'
import { sideName, variants } from '../game/rules'
import { sharedWithOriginal } from '../game/variants'
import { staticSite } from '../game/runtime'
import type { Session } from '../game/session'
import { tail } from '../game/match'
const { s } = defineProps<{ s: Session }>()
const { ui, share, pos, currentLine, pref, say, warn } = s
const image = ref(''),
  ghost = ref(false),
  hasQR = ref(true),
  wechat = ref(false)
const active = computed(() => ui.shareReplay && currentLine.value.length > 1 && !ui.editor)
const caption = computed(() => (active.value ? '棋局复盘' : '残局战帖'))
const message = computed(() => '【弈山河 · ' + caption.value + '】' + share.value)
let generation = 0
watch(
  [share, ghost, active],
  async () => {
    const n = ++generation
    image.value = ''
    if (!share.value) return
    const f = tail(currentLine.value)
    const p = active.value ? f.pos : pos.value
    const text = active.value
      ? '共 ' +
        (currentLine.value.length - 1) +
        ' 着 · ' +
        (f.end ? (f.end.winner === 'draw' ? '和棋' : sideName(f.end.winner) + '胜') : '对局中')
      : '待君应战'
    try {
      const out = await poster(
        p,
        share.value,
        variants[p.game].short + ' · ' + caption.value,
        text,
        ghost.value
      )
      if (n === generation) {
        image.value = out.src
        hasQR.value = out.qr
      }
    } catch {
      if (n === generation) hasQR.value = false
    }
  },
  { immediate: true }
)
async function text(t: string) {
  try {
    await copy(t)
    say('已复制')
  } catch {
    say('请手动选中链接复制')
  }
}
async function transfer(native = false) {
  try {
    const blob = await fetch(image.value).then((r) => r.blob())
    if (native) {
      const data = {
        title: caption.value,
        text: message.value,
        files: [new File([blob], 'yishanhe.png', { type: 'image/png' })],
      }
      if (navigator.canShare?.(data)) {
        await navigator.share(data)
        return
      }
      if (navigator.share) {
        await navigator.share({ title: data.title, text: data.text })
        return
      }
    }
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
    say(native ? '已复制海报，可粘贴分享' : '已复制图片')
  } catch (e) {
    if ((e as Error).name !== 'AbortError') warn('浏览器不支持该操作，请保存海报后分享')
  }
}
const social = computed(() => {
  const url = encodeURIComponent(share.value),
    title = encodeURIComponent('弈山河 · ' + caption.value)
  return {
    qq: 'https://connect.qq.com/widget/shareqq/index.html?url=' + url + '&title=' + title,
    weibo: 'https://service.weibo.com/share/share.php?url=' + url + '&title=' + title,
  }
})
</script>
<template>
  <div class="switch" v-if="!ui.editor && currentLine.length > 1">
    <button :class="{ chosen: !active }" @click="ui.shareReplay = false">当前盘面</button>
    <button :class="{ chosen: active }" @click="ui.shareReplay = true">整局棋谱</button>
  </div>
  <p v-if="!share">请先在编辑器放好一帥一將。</p>
  <template v-else>
    <img class="poster" v-if="image" :src="image" :alt="caption" />
    <p v-if="!hasQR">棋谱暂时无法生成二维码，请复制完整链接。</p>
    <label class="checkbox" v-if="variants[pos.game].covered">
      <input type="checkbox" v-model="ghost" />
      仅在海报上半透明显示暗子真身
    </label>
    <p class="explain">
      {{
        staticSite
          ? '扫码或打开链接，在当前弈山河棋桌载入。'
          : pref.localLink || !sharedWithOriginal(pos.game)
            ? '当前为本机链接，其他设备无法访问。'
            : '扫码在原站打开。也可在重制版「扫码识局」导入。'
      }}{{ variants[pos.game].covered ? '链接含完整暗子信息，请只分享给可信好友。' : '' }}
    </p>
    <input
      readonly
      class="url"
      :value="share"
      @focus="($event.target as HTMLInputElement).select()"
      aria-label="棋局分享链接"
    />
    <div class="actions">
      <button class="primary" @click="text(share)">
        <LinkIcon />
        复制链接
      </button>
      <a class="download" v-if="image" :href="image" download="弈山河.png">
        <Download />
        保存海报
      </a>
    </div>
    <div class="social">
      <button v-if="image" @click="transfer(true)">系统分享</button>
      <button v-if="image" @click="transfer(false)">复制图</button>
      <button @click="wechat = !wechat">微信</button>
      <a :href="social.qq" target="_blank" rel="noreferrer">QQ</a>
      <a :href="social.weibo" target="_blank" rel="noreferrer">微博</a>
    </div>
    <div v-if="wechat" class="network">
      <p>可在微信扫一扫，或复制口令发送给好友。</p>
      <div class="social">
        <button @click="text(message)">复制微信口令</button>
        <a href="weixin://">打开微信</a>
      </div>
    </div>
  </template>
</template>
