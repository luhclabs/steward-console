<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check, CheckCheck, ChevronDown, ChevronUp, Pencil, Sparkles, X, XCircle } from 'lucide-vue-next'
import type { OntologyProposalBatch, ProposalItem } from '@shared'

const props = defineProps<{
  batch: OntologyProposalBatch
  saving?: boolean
}>()

const emit = defineEmits<{
  acceptItem: [itemId: string]
  rejectItem: [itemId: string]
  editItem: [payload: { itemId: string; after: Record<string, unknown> }]
  acceptAll: []
  rejectAll: []
}>()

const expanded = ref(true)
const editingItemId = ref<string | null>(null)
const editJsonText = ref('')
const editError = ref<string | null>(null)

const pendingItems = computed(() => props.batch.items.filter((i) => i.status === 'pending'))

function openEdit(item: ProposalItem): void {
  editingItemId.value = item.id
  editJsonText.value = JSON.stringify(item.after ?? {}, null, 2)
  editError.value = null
}

function saveEdit(itemId: string): void {
  try {
    const parsed = JSON.parse(editJsonText.value) as Record<string, unknown>
    emit('editItem', { itemId, after: parsed })
    editingItemId.value = null
    editError.value = null
  } catch (err) {
    editError.value = err instanceof Error ? err.message : 'Invalid JSON'
  }
}
</script>

<template>
  <section v-if="pendingItems.length > 0" class="proposal-bar panel" aria-label="Pending AI proposals">
    <header class="proposal-head">
      <button type="button" class="head-toggle" @click="expanded = !expanded">
        <Sparkles :size="15" class="spark-icon" />
        <strong>{{ pendingItems.length }} Pending AI Proposal(s)</strong>
        <span class="summary-text">{{ batch.summary }}</span>
        <component :is="expanded ? ChevronUp : ChevronDown" :size="14" />
      </button>

      <div class="bulk-actions">
        <button
          type="button"
          class="btn-accept-all"
          :disabled="saving"
          @click="emit('acceptAll')"
        >
          <CheckCheck :size="14" />
          Accept All
        </button>
        <button
          type="button"
          class="btn-reject-all"
          :disabled="saving"
          @click="emit('rejectAll')"
        >
          <XCircle :size="14" />
          Reject All
        </button>
      </div>
    </header>

    <div v-if="expanded" class="proposal-list">
      <article
        v-for="item in pendingItems"
        :key="item.id"
        class="proposal-item"
        :class="`proposal-item--${item.changeType}`"
      >
        <div class="item-top">
          <div class="item-meta">
            <span class="change-pill" :class="`change-pill--${item.changeType}`">
              {{ item.changeType.toUpperCase() }}
            </span>
            <span class="entity-pill">{{ item.entityType }}</span>
            <strong>{{ item.title }}</strong>
            <span v-if="item.rationale" class="rationale">— {{ item.rationale }}</span>
          </div>
          <div class="item-actions">
            <button
              v-if="item.after && item.changeType !== 'delete'"
              type="button"
              class="mini-btn"
              title="Edit before accepting"
              @click="openEdit(item)"
            >
              <Pencil :size="12" /> Edit
            </button>
            <button
              type="button"
              class="mini-btn mini-btn--ok"
              :disabled="saving"
              @click="emit('acceptItem', item.id)"
            >
              <Check :size="12" /> Accept
            </button>
            <button
              type="button"
              class="mini-btn mini-btn--no"
              :disabled="saving"
              @click="emit('rejectItem', item.id)"
            >
              <X :size="12" /> Reject
            </button>
          </div>
        </div>

        <div v-if="editingItemId === item.id" class="edit-box">
          <textarea v-model="editJsonText" rows="6" class="json-editor"></textarea>
          <p v-if="editError" class="edit-error">{{ editError }}</p>
          <div class="edit-actions">
            <button type="button" class="mini-btn" @click="editingItemId = null">Cancel</button>
            <button type="button" class="mini-btn mini-btn--ok" @click="saveEdit(item.id)">
              Save Tweak
            </button>
          </div>
        </div>

        <div v-else class="diff-grid">
          <div v-if="item.before" class="diff-col diff-col--before">
            <span class="diff-label">Before</span>
            <pre>{{ JSON.stringify(item.before, null, 2) }}</pre>
          </div>
          <div v-if="item.after" class="diff-col diff-col--after">
            <span class="diff-label">Proposed After</span>
            <pre>{{ JSON.stringify(item.after, null, 2) }}</pre>
          </div>
        </div>
      </article>
    </div>
  </section>
</template>

<style scoped>
.proposal-bar {
  border-color: #a5b4fc;
  background: linear-gradient(180deg, #f8faff 0%, #ffffff 100%);
  flex-shrink: 0;
  overflow: hidden;
}

.proposal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 14px;
  border-bottom: 1px solid var(--border);
  flex-wrap: wrap;
}

.head-toggle {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  border: none;
  background: transparent;
  font-size: 12.5px;
  color: var(--text);
}

.spark-icon {
  color: var(--accent);
}

.summary-text {
  color: var(--text-muted);
  font-weight: 450;
}

.bulk-actions {
  display: flex;
  gap: 6px;
}

.btn-accept-all {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 11px;
  border: none;
  border-radius: 8px;
  background: #059669;
  color: #fff;
  font-size: 12px;
  font-weight: 650;
}

.btn-reject-all {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 11px;
  border: 1px solid #fecaca;
  border-radius: 8px;
  background: #fef2f2;
  color: #b91c1c;
  font-size: 12px;
  font-weight: 650;
}

.proposal-list {
  max-height: 240px;
  overflow-y: auto;
  padding: 10px 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.proposal-item {
  padding: 9px 11px;
  border: 1px solid var(--border);
  border-radius: 9px;
  background: #fff;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.proposal-item--add {
  border-left: 3px solid #10b981;
}

.proposal-item--modify {
  border-left: 3px solid #f59e0b;
}

.proposal-item--delete {
  border-left: 3px solid #ef4444;
}

.item-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.item-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  font-size: 12px;
}

.change-pill {
  padding: 1px 6px;
  border-radius: 5px;
  font-size: 10px;
  font-weight: 750;
}

.change-pill--add {
  background: #d1fae5;
  color: #065f46;
}

.change-pill--modify {
  background: #fef3c7;
  color: #92400e;
}

.change-pill--delete {
  background: #fee2e2;
  color: #991b1b;
}

.entity-pill {
  padding: 1px 6px;
  border-radius: 5px;
  background: var(--surface-muted);
  font-family: var(--font-mono);
  font-size: 10.5px;
}

.rationale {
  color: var(--text-muted);
}

.item-actions {
  display: flex;
  gap: 4px;
}

.mini-btn {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 24px;
  padding: 0 8px;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  background: #fff;
  font-size: 11px;
  font-weight: 600;
}

.mini-btn--ok {
  border-color: #a7f3d0;
  background: #ecfdf5;
  color: #047857;
}

.mini-btn--no {
  border-color: #fecaca;
  background: #fef2f2;
  color: #b91c1c;
}

.diff-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 8px;
}

.diff-col {
  padding: 6px 8px;
  border-radius: 7px;
  font-size: 11px;
}

.diff-col--before {
  background: #fef2f2;
}

.diff-col--after {
  background: #f0fdf4;
}

.diff-label {
  display: block;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  margin-bottom: 3px;
}

.diff-col pre {
  margin: 0;
  max-height: 110px;
  overflow: auto;
  font-family: var(--font-mono);
  font-size: 10.5px;
}

.edit-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.json-editor {
  width: 100%;
  font-family: var(--font-mono);
  font-size: 11.5px;
  padding: 8px;
  border: 1px solid var(--accent);
  border-radius: 7px;
}

.edit-error {
  color: var(--danger);
  font-size: 11.5px;
}

.edit-actions {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
}
</style>
