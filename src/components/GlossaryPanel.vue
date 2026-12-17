<script setup lang="ts">
import { computed } from 'vue'
import { BookOpen } from 'lucide-vue-next'
import type { ExpertDetail } from '@/types'

const props = defineProps<{
  expert: ExpertDetail
  conceptId: string
}>()

const selected = computed(() => {
  return (
    props.expert.glossary.find((entry) => entry.conceptId === props.conceptId) ??
    props.expert.glossary[0] ??
    null
  )
})

const headerLabel = computed(() => {
  if (!selected.value) return `Glossary: ${props.expert.name}`
  return `Glossary: ${selected.value.term.split(' (')[0]}`
})
</script>

<template>
  <div class="glossary-panel panel">
    <header class="glossary-panel__header">
      <span class="glossary-panel__icon" aria-hidden="true">
        <BookOpen :size="16" />
      </span>
      <h2 class="glossary-panel__title">{{ headerLabel }}</h2>
    </header>

    <div class="glossary-panel__body">
      <div v-if="selected" class="glossary-mean">
        <p class="eyebrow">Meaning</p>
        <h3 class="glossary-mean__term">{{ selected.term }}</h3>
        <p class="glossary-mean__text">{{ selected.meaning }}</p>
      </div>
      <p v-else-if="expert.glossary.length === 0" class="glossary-panel__empty">
        No glossary entries yet. This expert is a clean slate.
      </p>
      <p v-else class="glossary-panel__empty">Select a concept to view its definition.</p>
    </div>
  </div>
</template>

<style scoped>
.glossary-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  overflow: hidden;
}

.glossary-panel__header {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 17px 20px;
  border-bottom: 1px solid var(--border);
}

.glossary-panel__icon {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 9px;
  background: var(--accent-soft);
  color: var(--accent);
  flex-shrink: 0;
}

.glossary-panel__title {
  font-size: 14px;
  font-weight: 650;
  letter-spacing: -0.005em;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.glossary-panel__body {
  flex: 1;
  min-height: 0;
  padding: 18px 20px;
  overflow-y: auto;
}

.glossary-mean {
  padding: 16px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border);
  background: var(--surface-soft);
  animation: meaning-in 0.24s ease both;
}

.glossary-mean__term {
  margin-top: 4px;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--text);
}

.glossary-mean__text {
  margin-top: 9px;
  font-size: 13.5px;
  line-height: 1.68;
  color: var(--text-secondary);
}

.glossary-panel__empty {
  font-size: 13px;
  color: var(--text-muted);
}

@keyframes meaning-in {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (max-width: 1024px) {
  .glossary-panel {
    height: auto;
  }

  .glossary-panel__body {
    overflow: visible;
  }
}
</style>
