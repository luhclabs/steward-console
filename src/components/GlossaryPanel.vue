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
        No glossary entries yet. This ontology is a clean slate.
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
  gap: 8px;
  padding: 13px 16px;
  border-bottom: 1px solid var(--border);
}

.glossary-panel__icon {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  background: var(--accent-soft);
  color: var(--accent);
  flex-shrink: 0;
}

.glossary-panel__title {
  font-size: 13.5px;
  font-weight: 700;
  letter-spacing: -0.01em;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.glossary-panel__body {
  flex: 1;
  min-height: 0;
  padding: 13px 16px;
  overflow-y: auto;
}

.glossary-mean {
  padding: 13px;
  border-radius: 12px;
  border: 1px solid #e4e8f5;
  background: linear-gradient(180deg, #fbfcff 0%, #f7f8ff 100%);
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.02);
  animation: meaning-in 0.24s ease both;
}

.glossary-mean__term {
  margin-top: 3px;
  font-size: 15.5px;
  font-weight: 700;
  letter-spacing: -0.015em;
  color: var(--text);
}

.glossary-mean__text {
  margin-top: 7px;
  font-size: 13px;
  line-height: 1.62;
  color: var(--text-secondary);
}

.glossary-panel__empty {
  padding: 12px 11px;
  border-radius: 11px;
  border: 1px dashed var(--border-strong);
  background: var(--surface-soft);
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-muted);
  text-align: center;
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
