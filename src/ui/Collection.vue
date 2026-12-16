<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowLeftRight, ChevronRight, Grid3X3, Play, Swords } from '@lucide/vue'
import { chapters, exercises, exercisePosition } from '../game/exercises'
import type { Session } from '../game/session'
import { openings, openingLine, openingGroups } from '../game/openings'
import { levels } from '../game/think'

const { s, opening } = defineProps<{ s: Session; opening: boolean }>()
const selected = ref(Math.max(0, opening ? 0 : exercises.findIndex((e) => e === s.training.value)))
const chapter = computed(() => Math.floor(selected.value / 4))
const catalogue = opening ? openings : exercises
const cards = computed(() => catalogue.slice(4 * chapter.value, 4 * chapter.value + 4))
const reverse = ref(
  opening ? s.ui.human === 'b' : (s.training.value && s.currentLine.value[0].pos.turn === 'b') || false
)
const exercise = computed(() => catalogue[selected.value])
const image = computed(() => {
  const pos = opening
    ? openingLine(openings[selected.value]).at(-1)!.pos
    : exercisePosition(exercises[selected.value], reverse.value)
  return s.preview(pos, reverse.value)
})
function choose(play: boolean) {
  if (opening) s.beginOpening(openings[selected.value], reverse.value, play)
  else s.practice(exercises[selected.value], reverse.value, play)
}
</script>
<template>
  <section class="collection">
    <div class="switch">
      <button
        v-for="(ch, i) in opening ? openingGroups : chapters"
        :key="ch"
        :class="{ chosen: i === chapter }"
        @click="selected = 4 * i"
      >
        {{ ch }}
      </button>
    </div>
    <div class="cases">
      <div class="cases-list">
        <button
          v-for="(caseItem, i) in cards"
          :key="caseItem[0]"
          :class="{ picked: caseItem === exercise }"
          @click="selected = 4 * chapter + i"
        >
          <small>{{ String(4 * chapter + i + 1).padStart(2, '0') }}</small>
          <span>
            <b>{{ caseItem[0] }}</b>
            <em>{{ opening ? caseItem[2].split(' ').length / 2 + ' 回合' : caseItem[3] + ' 步内胜' }}</em>
          </span>
          <ChevronRight v-if="caseItem === exercise" :size="15" />
        </button>
      </div>
      <div class="case-figure">
        <img v-if="image" :src="image" :alt="exercise[0] + '三维局面'" />
        <button class="text" @click="reverse = !reverse">
          <span :class="['dot', reverse ? 'b' : 'r']"></span>
          {{ opening ? '执' + (reverse ? '黑' : '红') : reverse ? '黑方先行' : '红方先行' }}
          <ArrowLeftRight />
          换边
        </button>
      </div>
    </div>
    <p class="lesson-tip">{{ exercise[1] }}</p>
    <div class="actions">
      <button class="secondary" @click="choose(false)">
        <Play v-if="opening" />
        <Grid3X3 v-else />
        {{ opening ? '演示棋谱' : '载入工坊' }}
      </button>
      <button class="primary" @click="choose(true)">
        <Swords />
        {{ opening ? '接着下' : '挑战宗师' }}
      </button>
    </div>
    <p class="explain" v-if="opening">
      点「演示棋谱」逐步看棋，可暂停试走。点「接着下」从图中局面与{{
        levels[s.pref.level].name
      }}对弈，红方轮走。
    </p>
    <p class="explain" v-else>
      你执先，宗师防守。步数按双方最佳走法计算，每走一着计一步。点「支招」可查看制胜路线。
    </p>
  </section>
</template>
<style scoped>
:global(.dialog.modal-openings),
:global(.dialog.modal-collection) {
  width: min(560px, 100%);
}
.cases {
  display: grid;
  grid-template-columns: 1fr 1.25fr;
  gap: 23px;
  align-items: stretch;
  margin-top: 19px;
}
.cases-list {
  display: grid;
  grid-template-rows: repeat(4, 1fr);
  gap: 6px;
}
.cases-list button {
  border: 1px solid var(--line);
  background: #fffdf440;
  border-radius: 9px;
  min-width: 0;
  padding: 10px 14px;
  justify-content: flex-start;
  gap: 10px;
  text-align: left;
}
.cases-list button.picked {
  color: var(--jade);
  border-color: #63836c;
  background: #d8eadb80;
  box-shadow: inset 0 0 0 3px #eff3e8;
}
.cases-list b {
  font: 600 16px var(--serif);
  letter-spacing: 0.04em;
}
.cases-list small {
  font:
    16px Kai,
    KaiTi,
    serif;
  color: #96682e;
}
.cases-list em {
  display: block;
  color: var(--muted);
  font: 12px system-ui;
  margin-top: 5px;
}
.cases-list svg {
  margin-left: auto;
  width: 16px;
}
.case-figure {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 9px;
}
.case-figure img {
  width: 100%;
  aspect-ratio: 484/534;
  filter: drop-shadow(1px 5px 4px #45200c38);
}
.case-figure button {
  gap: 9px;
  font-size: 13px;
}
.collection .lesson-tip {
  padding: 9px 13px;
  border-left: 3px solid #bd944d;
  color: var(--ink);
  background: #b89c6214;
  margin: 19px 0;
}
.collection p.explain {
  font-size: 12px;
  margin-bottom: 0;
}
@media (max-width: 530px) {
  .cases {
    gap: 10px;
    grid-template-columns: 1fr 1.2fr;
  }
  .cases-list button {
    padding: 6px 8px;
    gap: 8px;
  }
  .cases-list b {
    font-size: 14px;
    letter-spacing: 0;
  }
  .cases-list small {
    font-size: 13px;
  }
  .cases-list svg {
    display: none;
  }
  .cases-list em {
    margin-top: 2px;
  }
  .collection .switch button {
    font-size: 13px;
    letter-spacing: 0;
    padding: 0 5px;
  }
  .case-figure button {
    font-size: 12px;
    gap: 5px;
  }
  .collection .actions button {
    padding: 0 5px;
    font-size: 14px;
  }
}
@media (max-width: 400px) {
  .cases-list small {
    display: none;
  }
}
</style>
