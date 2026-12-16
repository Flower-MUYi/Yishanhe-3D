<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ArrowRight, ChevronLeft, ChevronRight, Play } from '@lucide/vue'
import { advance, checked, notation, sideName, type Position, type Move } from '../game/rules'
import type { Proof } from '../game/proof'

const { tree, start } = defineProps<{ tree: Proof; start: Position }>()
const emit = defineEmits<{ preview: [moves: Move[]] }>()
const path = ref<number[]>([])
function explore(i: number) {
  const row = display.value.rows[i]
  if (row.follow) path.value.push(i)
  else emit('preview', [...display.value.path, row.reply, row.move])
}
watch(
  () => tree,
  () => {
    path.value = []
  }
)
const display = computed(() => {
  let p = start,
    t = tree
  const sequence = [notation(p, t.win)],
    branch = [t.win]
  for (const i of path.value) {
    const pair = t.branches[i]
    if (!pair) break
    const next = advance(p, t.win)
    p = advance(next, pair.reply)
    t = pair.proof
    sequence.push(notation(next, pair.reply), notation(p, t.win))
    branch.push(pair.reply, t.win)
  }
  const q = advance(p, t.win)
  const rows = t.branches.map(({ reply, proof }) => {
    const next = advance(q, reply)
    return {
      reply,
      move: proof.win,
      defense: notation(q, reply),
      winning: notation(next, proof.win),
      follow: proof.branches.length,
      kind: checked(advance(next, proof.win)) ? '将死' : '困毙',
    }
  })
  return { sequence, path: branch, rows, side: sideName(q.turn) }
})
</script>
<template>
  <section class="certificate">
    <h3>
      逐着验证
      <button v-if="path.length" class="text" @click="emit('preview', display.path)">
        <Play :size="14" />
        演示分支
      </button>
      <button v-if="path.length" class="text" @click="path.pop()">
        <ChevronLeft :size="14" />
        上层
      </button>
    </h3>
    <div class="path">
      <span v-for="(text, i) in display.sequence" :key="i">{{ text }}</span>
    </div>
    <p>{{ display.side }}有 {{ display.rows.length }} 种合法应手，以下列出每种应手的制胜回应。</p>
    <ul>
      <li v-for="(r, i) in display.rows" :key="i">
        <button @click="explore(i)">
          <span>{{ r.defense }}</span>
          <ArrowRight :size="15" />
          <b>{{ r.winning }}</b>
          <small v-if="r.follow">
            {{ r.follow }} 种应手
            <ChevronRight :size="14" />
          </small>
          <small v-else>
            {{ r.kind }}
            <Play :size="12" />
          </small>
        </button>
      </li>
    </ul>
  </section>
</template>
<style scoped>
.certificate h3 {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.path {
  font:
    17px/1.65 Kai,
    KaiTi,
    serif;
  color: #902e21;
}
.path span {
  display: inline-block;
  margin-right: 0.7em;
}
.certificate p {
  font-size: 13px;
}
ul {
  list-style: none;
  margin: 0;
  padding: 0;
  border: 1px solid var(--line);
  border-radius: 9px;
  overflow: hidden;
}
li + li {
  border-top: 1px solid var(--line);
}
li button {
  font:
    16px Kai,
    KaiTi,
    serif;
  display: grid;
  align-items: center;
  text-align: left;
  grid-template-columns: 1fr 0.43fr 1fr auto;
  width: 100%;
  padding: 10px;
  background: #fff8;
  opacity: 1;
}
li button:not(:disabled):hover {
  background: #b18e3522;
}
li button small {
  min-width: 46px;
  text-align: right;
  font: 12px system-ui;
  color: #8c4b29;
  display: flex;
  align-items: center;
  justify-content: flex-end;
}
li b {
  color: #17664e;
}
</style>
