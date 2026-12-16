<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, SkipForward } from '@lucide/vue'
import type { Session } from '../game/session'
import { filmCatalogue } from '../game/studies'

const { s } = defineProps<{ s: Session }>()
const { ui, filmStudy, nextFilm, pauseFilm, seekFilm, skip, filmProgress } = s
const player = ref<HTMLElement>()
const progress = ref(0)
let raf = 0
function update() {
  const t = Math.round(filmProgress() * 1000)
  if (progress.value !== t) progress.value = t
  if (!ui.filmPaused) raf = requestAnimationFrame(update)
}
function pause(paused = !ui.filmPaused) {
  pauseFilm(paused)
}
// Next/previous/restart reuse this component. Resume the timeline even when
// the previous shot was paused and there is no outstanding frame callback.
watch([() => ui.filmPaused, filmStudy], () => {
  cancelAnimationFrame(raf)
  update()
})
function scrub(t: number) {
  pause(true)
  seekFilm(t)
  update()
}
function restart() {
  if (filmStudy.value) void s.playFilm(filmStudy.value, ui.previewing, ui.playAll)
}
function keyboard(e: KeyboardEvent) {
  if (e.ctrlKey || e.metaKey || e.altKey || s.question.value || !ui.film) return
  if (e.key === 'Tab') {
    const controls = Array.from(player.value!.querySelectorAll<HTMLElement>('button:not(:disabled), input'))
    const index = controls.indexOf(document.activeElement as HTMLElement)
    if (index < 0 || index === (e.shiftKey ? 0 : controls.length - 1)) {
      controls[e.shiftKey ? controls.length - 1 : 0]?.focus()
      e.preventDefault()
    }
    return
  }
  if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) pause()
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
    scrub(filmProgress() + (e.key === 'ArrowLeft' ? -0.05 : 0.05))
  else if (e.key === 'Home' || e.key === 'End') scrub(e.key === 'Home' ? 0 : 1)
  else if (e.key.toLowerCase() === 'r') restart()
  else if (ui.previewing && ['PageUp', 'PageDown'].includes(e.key)) nextFilm(e.key === 'PageUp' ? -1 : 1)
  else return
  e.preventDefault()
}
onMounted(() => {
  window.addEventListener('keydown', keyboard)
  void nextTick(() => player.value?.focus({ preventScroll: true }))
  update()
})
onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  window.removeEventListener('keydown', keyboard)
})
</script>

<template>
  <div
    ref="player"
    class="film-overlay"
    role="dialog"
    tabindex="-1"
    aria-modal="true"
    aria-label="绝杀动画"
    :data-film="filmStudy?.id"
    :data-paused="ui.filmPaused"
  >
    <div class="caption" aria-live="polite">
      <span>绝 杀</span>
      <strong>{{ filmStudy?.name }}</strong>
      <small v-if="ui.previewing && filmStudy">
        {{ String(filmStudy.index + 1).padStart(2, '0') }} / {{ filmCatalogue.length }}
      </small>
    </div>
    <div class="film-tools" role="group" aria-label="播放控制">
      <button v-if="ui.previewing" @click="nextFilm(-1)" aria-label="上一式" title="上一式（PageUp）">
        <ChevronLeft />
      </button>
      <button
        @click="pause()"
        :aria-label="ui.filmPaused ? '继续播放' : '暂停动画'"
        :title="ui.filmPaused ? '继续播放（空格）' : '暂停动画（空格）'"
      >
        <Play v-if="ui.filmPaused" />
        <Pause v-else />
      </button>
      <button @click="restart" aria-label="重新播放" title="重新播放（R）"><RotateCcw /></button>
      <input
        type="range"
        min="0"
        max="1000"
        step="1"
        :value="progress"
        aria-label="绝杀动画进度"
        :aria-valuetext="Math.round(progress / 10) + '%'"
        title="拖动定格，空格继续"
        @input="scrub(+($event.target as HTMLInputElement).value / 1000)"
      />
      <button v-if="ui.previewing" @click="nextFilm(1)" aria-label="下一式" title="下一式（PageDown）">
        <ChevronRight />
      </button>
      <button class="film-exit" @click="skip" title="退出动画（Esc）">
        跳过
        <SkipForward />
      </button>
    </div>
  </div>
</template>
