<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  GitCompare,
  History,
  Loader2,
  RotateCcw,
  UploadCloud,
} from 'lucide-vue-next'
import type { OntologyVersionRecord, VersionDiffResult } from '@shared'

const props = defineProps<{
  versions: OntologyVersionRecord[]
  loading: boolean
  syncingVersionId?: string | null
  loadDiffFn: (fromRef: string, toRef: string) => Promise<VersionDiffResult | null>
}>()

const emit = defineEmits<{
  syncVersion: [versionId: string]
  rollbackVersion: [versionId: string]
}>()

const fromRef = ref('active')
const toRef = ref('draft')
const diffResult = ref<VersionDiffResult | null>(null)
const diffLoading = ref(false)

async function refreshDiff(): Promise<void> {
  diffLoading.value = true
  try {
    diffResult.value = await props.loadDiffFn(fromRef.value, toRef.value)
  } finally {
    diffLoading.value = false
  }
}

watch([fromRef, toRef, () => props.versions.length], () => {
  void refreshDiff()
})

onMounted(() => {
  void refreshDiff()
})
</script>

<template>
  <section class="versions-panel panel" aria-label="Version history and semantic diff">
    <div class="versions-grid">
      <!-- Left: Sealed Version History -->
      <div class="history-col">
        <header class="col-head">
          <h3><History :size="14" /> Sealed Version Snapshots ({{ versions.length }})</h3>
        </header>

        <div class="history-list">
          <p v-if="versions.length === 0" class="empty-hint">
            No versions published yet. Click "Publish Version" to freeze v1.
          </p>

          <article
            v-for="ver in versions"
            :key="ver.id"
            class="ver-card"
            :class="{ 'is-active': ver.isActive }"
          >
            <div class="ver-card__top">
              <div class="ver-badges">
                <strong>v{{ ver.versionNumber }}</strong>
                <span v-if="ver.isActive" class="pill pill--active">Active</span>
                <span class="pill" :class="`pill--${ver.syncStatus.toLowerCase()}`">
                  {{ ver.syncStatus }}
                </span>
              </div>
              <span class="ver-meta">{{ ver.operatorName }}</span>
            </div>

            <p v-if="ver.releaseNotes" class="ver-notes">{{ ver.releaseNotes }}</p>
            <p class="ver-counts">
              {{ ver.snapshot.objects.length }} objects · {{ ver.snapshot.links.length }} links ·
              {{ ver.snapshot.metrics.length }} metrics · {{ ver.snapshot.businessFilters.length }}
              filters
            </p>

            <p
              v-if="ver.syncStatus === 'IN_REVIEW' && ver.syncDetails?.pendingApprovalItems.length"
              class="review-note"
            >
              <Clock :size="12" /> Pending OpenMetadata reviewer approval:
              {{ ver.syncDetails.pendingApprovalItems.join(', ') }}
            </p>

            <p v-if="ver.syncStatus === 'SYNC_FAILED' && ver.syncDetails?.errorMessage" class="err-note">
              <AlertCircle :size="12" /> {{ ver.syncDetails.errorMessage }}
            </p>

            <div class="ver-actions">
              <button
                v-if="ver.isActive && ver.syncStatus !== 'SYNCED'"
                type="button"
                class="mini-btn mini-btn--primary"
                :disabled="syncingVersionId === ver.id"
                @click="emit('syncVersion', ver.id)"
              >
                <Loader2 v-if="syncingVersionId === ver.id" :size="11" class="spin" />
                <UploadCloud v-else :size="11" />
                {{ ver.syncStatus === 'SYNC_FAILED' ? 'Retry Sync' : 'Sync to OpenMetadata' }}
              </button>

              <button
                v-if="!ver.isActive"
                type="button"
                class="mini-btn"
                :disabled="syncingVersionId === ver.id"
                @click="emit('rollbackVersion', ver.id)"
              >
                <Loader2 v-if="syncingVersionId === ver.id" :size="11" class="spin" />
                <RotateCcw v-else :size="11" />
                Rollback to v{{ ver.versionNumber }}
              </button>
            </div>
          </article>
        </div>
      </div>

      <!-- Right: Semantic + Binding Diff Viewer -->
      <div class="diff-col">
        <header class="col-head diff-head">
          <h3><GitCompare :size="14" /> Semantic &amp; Binding Diff</h3>
          <div class="diff-selectors">
            <select v-model="fromRef">
              <option value="active">Active Release</option>
              <option v-for="v in versions" :key="`from-${v.id}`" :value="v.id">
                v{{ v.versionNumber }}
              </option>
            </select>
            <span>→</span>
            <select v-model="toRef">
              <option value="draft">Current Draft</option>
              <option v-for="v in versions" :key="`to-${v.id}`" :value="v.id">
                v{{ v.versionNumber }}
              </option>
            </select>
          </div>
        </header>

        <div class="diff-body">
          <div v-if="diffLoading" class="empty-hint">
            <Loader2 :size="14" class="spin" /> Calculating diff…
          </div>
          <template v-else-if="diffResult">
            <div class="diff-summary">
              <span>{{ diffResult.fromLabel }} → {{ diffResult.toLabel }}</span>
              <span class="sum-pill sum-pill--add">+{{ diffResult.summary.added }} added</span>
              <span class="sum-pill sum-pill--mod">~{{ diffResult.summary.modified }} modified</span>
              <span class="sum-pill sum-pill--rem">−{{ diffResult.summary.removed }} removed</span>
            </div>

            <div v-if="diffResult.entries.length === 0" class="empty-ok">
              <CheckCircle2 :size="15" /> No semantic or physical binding differences.
            </div>

            <article
              v-for="entry in diffResult.entries"
              :key="`${entry.entityKind}-${entry.entityId}-${entry.changeType}`"
              class="diff-entry"
              :class="`diff-entry--${entry.changeType}`"
            >
              <div class="diff-entry__head">
                <span class="pill" :class="`pill--${entry.changeType}`">
                  {{ entry.changeType.toUpperCase() }}
                </span>
                <span class="kind-pill">{{ entry.entityKind }}</span>
                <strong>{{ entry.name }}</strong>
                <span v-if="entry.changedFields.length > 0" class="fields-changed">
                  Changed: {{ entry.changedFields.join(', ') }}
                </span>
              </div>
              <div class="diff-json-grid">
                <pre v-if="entry.before" class="json-before">{{ JSON.stringify(entry.before, null, 2) }}</pre>
                <pre v-if="entry.after" class="json-after">{{ JSON.stringify(entry.after, null, 2) }}</pre>
              </div>
            </article>
          </template>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.versions-panel {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  display: flex;
}

.versions-grid {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 360px minmax(0, 1fr);
}

.history-col {
  border-right: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.diff-col {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.col-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--border);
  background: var(--surface-soft);
}

.col-head h3 {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 700;
}

.diff-selectors {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.diff-selectors select {
  height: 28px;
  padding: 0 8px;
  border: 1px solid var(--border-strong);
  border-radius: 7px;
  background: #fff;
  font-size: 12px;
}

.history-list,
.diff-body {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ver-card {
  padding: 10px 12px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: #fff;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.ver-card.is-active {
  border-color: var(--accent);
  background: #f8faff;
}

.ver-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.ver-badges {
  display: flex;
  align-items: center;
  gap: 5px;
}

.ver-meta {
  font-size: 11px;
  color: var(--text-muted);
}

.ver-notes {
  font-size: 12px;
  color: var(--text-secondary);
}

.ver-counts {
  font-size: 11px;
  color: var(--text-muted);
}

.review-note {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 5px 7px;
  border-radius: 6px;
  background: #fffbeb;
  color: #92400e;
  font-size: 11px;
}

.err-note {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 5px 7px;
  border-radius: 6px;
  background: var(--danger-soft);
  color: var(--danger);
  font-size: 11px;
}

.ver-actions {
  display: flex;
  gap: 6px;
  margin-top: 3px;
}

.mini-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 26px;
  padding: 0 9px;
  border: 1px solid var(--border-strong);
  border-radius: 7px;
  background: #fff;
  font-size: 11px;
  font-weight: 600;
}

.mini-btn--primary {
  border: none;
  background: var(--accent);
  color: #fff;
}

.pill {
  padding: 1px 6px;
  border-radius: var(--radius-pill);
  font-size: 10px;
  font-weight: 700;
  background: var(--surface-muted);
}

.pill--active {
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.pill--synced {
  background: var(--success-soft);
  color: var(--success);
}

.pill--sync_failed {
  background: var(--danger-soft);
  color: var(--danger);
}

.pill--in_review {
  background: #fffbeb;
  color: #b45309;
}

.pill--added {
  background: #d1fae5;
  color: #065f46;
}

.pill--modified {
  background: #fef3c7;
  color: #92400e;
}

.pill--removed {
  background: #fee2e2;
  color: #991b1b;
}

.diff-summary {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 12px;
  font-weight: 600;
}

.sum-pill {
  padding: 2px 7px;
  border-radius: 6px;
  font-size: 11px;
}

.sum-pill--add {
  background: #ecfdf5;
  color: #047857;
}

.sum-pill--mod {
  background: #fffbeb;
  color: #b45309;
}

.sum-pill--rem {
  background: #fef2f2;
  color: #b91c1c;
}

.diff-entry {
  padding: 9px 10px;
  border: 1px solid var(--border);
  border-radius: 9px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.diff-entry__head {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  font-size: 12px;
}

.kind-pill {
  padding: 1px 6px;
  border-radius: 5px;
  background: var(--surface-muted);
  font-family: var(--font-mono);
  font-size: 10.5px;
}

.fields-changed {
  font-size: 11px;
  color: var(--text-muted);
}

.diff-json-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 6px;
}

.json-before,
.json-after {
  margin: 0;
  max-height: 120px;
  overflow: auto;
  padding: 6px 8px;
  border-radius: 7px;
  font-family: var(--font-mono);
  font-size: 10.5px;
}

.json-before {
  background: #fef2f2;
}

.json-after {
  background: #f0fdf4;
}

.empty-hint,
.empty-ok {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-muted);
  padding: 12px;
}

.empty-ok {
  color: var(--success);
}
</style>
