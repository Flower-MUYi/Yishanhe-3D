<script setup lang="ts">
import { computed, watch, ref, nextTick, onMounted } from 'vue'
import type { Session } from '../game/session'
const { s, slim = false } = defineProps<{ s: Session; slim?: boolean }>()
const { currentLine, ui, count, inRoom } = s
const list = ref<HTMLElement>()
const rows = computed(() => {
  const entries = currentLine.value
  const off = entries[0].pos.turn === 'b' ? 1 : 0
  return Array.from({ length: Math.ceil((entries.length - 1 + off) / 2) }, (_, i) => [
    i * 2 + 1 - off,
    i * 2 + 2 - off,
  ])
})
function adjust() {
  nextTick(() => {
    const el = list.value,
      selected = el?.querySelector('.here') as HTMLElement
    if (el && selected) el.scrollTop = selected.offsetTop - el.clientHeight * 0.5 + 16
  })
}
watch(count, adjust)
onMounted(adjust)
function show(index: number) {
  s.dismiss()
  if (ui.replay) s.jump(index)
  else s.replay(index)
}
</script>
<template>
  <div v-if="currentLine.length <= 1" class="empty">
    <svg viewBox="0 0 200 48" width="180" fill="none" stroke="currentColor" stroke-width="1.1">
      <path
        d="M2 38 23 32 32 34 50 25 58 27 71 19 80 22 104 6 111 12 117 11 137 26 143 23 154 31 166 27 197 39 M11 40H179M49 44h87M24 36l25-3 17-6 11 4 27-25-9 22 14-12 6 7 5-4 16 14 14 2 M71 38l18-5 8-6 4 6 12-4 11 6 13 3"
      />
      <path d="m43 13 5 2 5-4m12-3 3 2 4-2m55-1 5 2 7-4" />
      <circle cx="155" cy="15" r="5" fill="currentColor" opacity=".37" stroke="none" />
    </svg>
    <span>静候落子</span>
  </div>
  <div v-else ref="list" class="ledger" :class="{ slim }">
    <div v-for="(r, i) in rows" :key="i" class="ledger-row">
      <small>{{ String(i + 1).padStart(2, '0') }}</small>
      <template v-for="n in r" :key="n">
        <button
          v-if="n > 0 && currentLine[n]"
          :class="[
            n === count ? 'here' : '',
            currentLine[n].pos.turn === 'b' ? 'red' : '',
            { branch: ui.replay && ui.branch >= 0 && ui.branch < n },
          ]"
          :disabled="inRoom"
          @click="show(n)"
        >
          {{ currentLine[n].word }}
          <sup>{{ currentLine[n].reveal || (currentLine[n].check ? '将' : '') }}</sup>
        </button>
        <span v-else></span>
      </template>
    </div>
  </div>
</template>
