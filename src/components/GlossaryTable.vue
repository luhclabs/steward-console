<script setup lang="ts">
import { computed } from 'vue'
import { Table2 } from 'lucide-vue-next'
import type { ExpertDetail } from '@/types'

const props = defineProps<{
  expert: ExpertDetail
  selectedId: string
}>()

const emit = defineEmits<{
  select: [conceptId: string]
}>()

const labelById = computed(() => {
  const map = new Map<string, string>()
  for (const node of props.expert.nodes) {
    map.set(node.id, node.label)
  }
  for (const entry of props.expert.glossary) {
    if (!map.has(entry.conceptId)) {
      map.set(entry.conceptId, entry.term.split(' (')[0])
    }
  }
  return map
})

const rows = computed(() => {
  const edges = props.expert.edges
  return props.expert.glossary.map((entry) => {
    const relatedIds = new Set<string>()
    for (const edge of edges) {
      if (edge.source === entry.conceptId) relatedIds.add(edge.target)
      if (edge.target === entry.conceptId) relatedIds.add(edge.source)
    }
    relatedIds.delete(entry.conceptId)
    const related = Array.from(relatedIds).map((id) => ({
      id,
      label: labelById.value.get(id) ?? id,
    }))
    return { entry, related }
  })
})

function selectRow(conceptId: string): void {
  emit('select', conceptId)
}
</script>

<template>
  <div class="glossary-table-wrap">
    <div v-if="expert.glossary.length === 0" class="glossary-table-empty">
      <span class="glossary-table-empty__icon" aria-hidden="true">
        <Table2 :size="20" />
      </span>
      <p class="glossary-table-empty__title">No glossary entries yet</p>
      <p class="glossary-table-empty__text">
        This expert starts with a clean slate. Launch a Briefing or Schema Infering task to build
        its knowledge base.
      </p>
    </div>

    <table v-else class="glossary-table">
      <thead>
        <tr>
          <th class="col-glossary">Glossary</th>
          <th class="col-meaning">Meaning</th>
          <th class="col-related">Relevant glossaries</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="row in rows"
          :key="row.entry.conceptId"
          tabindex="0"
          :class="{ 'is-selected': row.entry.conceptId === selectedId }"
          :aria-selected="row.entry.conceptId === selectedId"
          @click="selectRow(row.entry.conceptId)"
          @keydown.enter.prevent="selectRow(row.entry.conceptId)"
          @keydown.space.prevent="selectRow(row.entry.conceptId)"
        >
          <td class="col-glossary">
            <span class="glossary-term">{{ row.entry.term }}</span>
          </td>
          <td class="col-meaning">{{ row.entry.meaning }}</td>
          <td class="col-related">
            <div v-if="row.related.length > 0" class="related-list">
              <button
                v-for="related in row.related"
                :key="related.id"
                type="button"
                class="related-chip"
                :class="{ 'is-active': related.id === selectedId }"
                @click.stop="selectRow(related.id)"
              >
                {{ related.label }}
              </button>
            </div>
            <span v-else class="related-empty">—</span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.glossary-table-wrap {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 4px 18px 12px;
}

.glossary-table {
  width: 100%;
  min-width: 620px;
  border-collapse: separate;
  border-spacing: 0;
  table-layout: fixed;
}

.glossary-table th {
  position: sticky;
  top: 0;
  z-index: 1;
  padding: 8px 10px;
  text-align: left;
  background: var(--surface-soft);
  border-bottom: 1px solid var(--border);
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #8b95a7;
}

.glossary-table th:first-child {
  border-top-left-radius: 9px;
}

.glossary-table th:last-child {
  border-top-right-radius: 9px;
}

.glossary-table th.col-glossary {
  width: 24%;
}

.glossary-table th.col-meaning {
  width: 44%;
}

.glossary-table th.col-related {
  width: 32%;
}

.glossary-table td {
  padding: 10px;
  border-bottom: 1px solid var(--border);
  vertical-align: top;
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--text-secondary);
  transition: background 0.14s ease;
}

.glossary-table tbody tr {
  cursor: pointer;
  transition:
    background 0.14s ease,
    box-shadow 0.14s ease;
}

.glossary-table tbody tr:hover td {
  background: #fafbff;
}

.glossary-table tbody tr.is-selected td {
  background: #f3f5ff;
  border-bottom-color: #dbe2fb;
}

.glossary-table tbody tr.is-selected td:first-child {
  box-shadow: inset 3px 0 0 var(--accent);
}

.glossary-table tbody tr:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}

.glossary-table tbody tr:last-child td {
  border-bottom: none;
}

.glossary-term {
  font-size: 13px;
  font-weight: 700;
  color: var(--text);
}

.col-meaning {
  color: var(--text-secondary);
}

.related-list {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.related-chip {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border: 1px solid #dfe5ff;
  border-radius: var(--radius-pill);
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.5;
  transition:
    background 0.14s ease,
    border-color 0.14s ease,
    color 0.14s ease;
}

.related-chip:hover {
  background: var(--accent);
  border-color: var(--accent);
  color: #fff;
}

.related-chip.is-active {
  background: var(--accent);
  border-color: var(--accent);
  color: #fff;
}

.related-empty {
  color: var(--text-subtle);
}

.glossary-table-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 40px 20px;
  text-align: center;
}

.glossary-table-empty__icon {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 13px;
  background: var(--accent-soft);
  color: var(--accent);
}

.glossary-table-empty__title {
  font-size: 14px;
  font-weight: 650;
  color: var(--text);
}

.glossary-table-empty__text {
  max-width: 340px;
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--text-muted);
}
</style>
