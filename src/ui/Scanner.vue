<script setup lang="ts">
import { ref, onBeforeUnmount } from 'vue'
import { Camera, Image, RefreshCw } from '@lucide/vue'
import jsQR from 'jsqr'
import type { Session } from '../game/session'
const { s } = defineProps<{ s: Session }>()
const raw = ref(''),
  camera = ref<HTMLVideoElement>(),
  active = ref(false),
  status = ref('支持房号、邀请链接、棋谱链接或 FEN')
let stream: MediaStream | undefined,
  timer = 0,
  front = Boolean(false),
  version = 0
const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
function flip() {
  front = !front
  void startCamera()
}
function stop() {
  version++
  clearTimeout(timer)
  stream?.getTracks().forEach((t) => t.stop())
  stream = undefined
  active.value = false
  if (camera.value) camera.value.srcObject = null
}
function scan(source: CanvasImageSource, w: number, h: number) {
  if (!w || !h) return
  const scale = Math.min(1, 1700 / Math.max(w, h))
  const x = (c.canvas.width = Math.round(w * scale)),
    y = (c.canvas.height = Math.round(h * scale))
  c.drawImage(source, 0, 0, x, y)
  const code = jsQR(c.getImageData(0, 0, x, y).data, x, y, { inversionAttempts: 'attemptBoth' })
  if (!code) return
  stop()
  raw.value = code.data
  s.loadInvite(code.data)
  return true
}
async function startCamera() {
  stop()
  status.value = '正在请求相机权限…'
  const id = version
  try {
    const res = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: front ? 'user' : 'environment' },
      audio: false,
    })
    if (version !== id || !camera.value) {
      res.getTracks().forEach((t) => t.stop())
      return
    }
    stream = res
    camera.value.srcObject = stream
    active.value = true
    await camera.value.play()
    if (version !== id) return
    status.value = '将二维码放进取景框'
    const loop = () => {
      const video = camera.value
      if (version !== id || !video) return
      if (!scan(video, video.videoWidth, video.videoHeight)) timer = window.setTimeout(loop, 220)
    }
    loop()
  } catch {
    if (version === id) {
      stop()
      status.value = '相机无法使用，请选择相册图片或粘贴链接'
    }
  }
}
async function file(e: Event) {
  stop()
  const el = e.target as HTMLInputElement,
    f = el.files?.[0]
  if (!f) return
  try {
    const image = await createImageBitmap(f)
    if (!scan(image, image.width, image.height)) status.value = '没有识别到二维码，请换一张清晰的图片'
    image.close()
  } catch {
    status.value = '图片无法读取'
  }
  el.value = ''
}
onBeforeUnmount(stop)
function importText() {
  stop()
  s.loadInvite(raw.value)
}
</script>
<template>
  <video ref="camera" v-show="active" muted playsinline></video>
  <p>{{ status }}</p>
  <div class="actions">
    <button class="secondary" v-if="active" @click="flip">
      <RefreshCw />
      切换镜头
    </button>
    <button class="secondary" v-else @click="startCamera">
      <Camera />
      开启相机
    </button>
    <label class="download">
      <Image />
      相册选图
      <input type="file" accept="image/*" hidden @change="file" />
    </label>
  </div>
  <form @submit.prevent="importText">
    <input v-model="raw" placeholder="在此粘贴链接、房号或 FEN" aria-label="导入棋局" required />
    <button class="primary">识别</button>
  </form>
</template>
