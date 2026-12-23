<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Check, Database, Globe, Loader2, Search, Table2, X } from 'lucide-vue-next'
import { useOpenMetadataStore } from '@/stores/openmetadata'
import type { CatalogDomainNode } from '@shared'

const props = defineProps<{
  selectedTables: string[]
  saving?: boolean
}>()

const emit = defineEmits<{
  close: []
  save: [selectedTables: string[]]
}>()

const omStore = useOpenMetadataStore()
const picked = ref<Set<string>>(new Set(props.selectedTables))
const query = ref('')
const domainFilter = ref<string>('')

const flatDomains = computed(() => {
  const out: CatalogDomainNode[] = []
  const walk = (nodes: CatalogDomainNode[]) => {
    for (const n of nodes) {
      out.push(n)
      walk(n.children)
    }
  }
  walk(omStore.domains)
  return out
})

function toggleTable(fqn: string): void {
  const next = new Set(picked.value)
  if (next.has(fqn)) next.delete(fqn)
  else next.add(fqn)
  picked.value = next
}

async function runSearch(): Promise<void> {
  await omStore.searchTables({
    q: query.value.trim() || undefined,
    domain: domainFilter.value || undefined,
    limit: 100,
  })
}

function handleSave(): void {
  emit('save', Array.from(picked.value))
}

onMounted(async () => {
  await omStore.loadConfig()
  if (omStore.config?.configured) {
    await Promise.all([omStore.loadCatalogTree(), runSearch()])
  }
})
</script>

<template>
  <Teleport to="body">
    <div class="modal-backdrop" @mousedown.self="emit('close')">
      <div class="picker-modal panel" role="dialog" aria-modal="true">
        <header class="picker-head">
          <div>
            <p class="eyebrow">OpenMetadata Catalog Scope</p>
            <h2>Select Tables &amp; Views Across Domains</h2>
          </div>
          <button type="button" class="close-btn" @click="emit('close')">
            <X :size="16" />
          </button>
        </header>

        <div class="picker-toolbar">
          <div class="search-wrap">
            <Search :size="14" />
            <input
              v-model="query"
              placeholder="Search tables or views by name or FQN…"
              @keydown.enter.prevent="runSearch"
            />
          </div>
          <select v-model="domainFilter" class="domain-select" @change="runSearch">
            <option value="">All Domains (Cross-Domain)</option>
            <option v-for="d in flatDomains" :key="d.id" :value="d.fullyQualifiedName">
              {{ d.fullyQualifiedName }}
            </option>
          </select>
          <button type="button" class="btn-secondary" @click="runSearch">Filter</button>
        </div>

        <div class="picker-body">
          <div v-if="!omStore.config?.configured" class="picker-state">
            <Database :size="20" />
            <p>Configure your OpenMetadata connection in the OpenMetadata tab first.</p>
          </div>
          <div v-else-if="omStore.tablesLoading" class="picker-state">
            <Loader2 :size="18" class="spin" />
            <p>Loading catalog assets…</p>
          </div>
          <div v-else-if="omStore.tables.length === 0" class="picker-state">
            <p>No tables match your filter.</p>
          </div>
          <label
            v-for="tbl in omStore.tables"
            :key="tbl.fullyQualifiedName"
            class="table-opt"
            :class="{ 'is-checked': picked.has(tbl.fullyQualifiedName) }"
          >
            <input
              type="checkbox"
              :checked="picked.has(tbl.fullyQualifiedName)"
              @change="toggleTable(tbl.fullyQualifiedName)"
            />
            <div class="table-opt__info">
              <div class="table-opt__top">
                <Table2 :size="13" />
                <strong>{{ tbl.name }}</strong>
                <span class="pill">{{ tbl.tableType }}</span>
                <span v-if="tbl.domainName" class="pill pill--domain">
                  <Globe :size="10" /> {{ tbl.domainName }}
                </span>
              </div>
              <code>{{ tbl.fullyQualifiedName }}</code>
              <p v-if="tbl.description" class="table-opt__desc">{{ tbl.description }}</p>
            </div>
          </label>
        </div>

        <footer class="picker-foot">
          <span class="picked-summary">
            {{ picked.size }} table(s) selected
            <strong v-if="picked.size > 25" class="cluster-hint">
              (&gt;25 tables: AI Copilot will cluster automatically)
            </strong>
          </span>
          <div class="foot-actions">
            <button type="button" class="btn-secondary" @click="emit('close')">Cancel</button>
            <button type="button" class="btn-primary" :disabled="saving" @click="handleSave">
              <Check :size="14" />
              Save Scope ({{ picked.size }})
            </button>
          </div>
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(15, 23, 42, 0.48);
  backdrop-filter: blur(4px);
}

.picker-modal {
  width: min(760px, 100%);
  max-height: 82vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.picker-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 14px 18px;
  border-bottom: 1px solid var(--border);
}

.picker-head h2 {
  font-size: 16px;
  font-weight: 700;
}

.close-btn {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 7px;
  background: transparent;
}

.picker-toolbar {
  display: flex;
  gap: 8px;
  padding: 10px 18px;
  border-bottom: 1px solid var(--border);
  background: var(--surface-soft);
}

.search-wrap {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 10px;
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  background: #fff;
}

.search-wrap input {
  flex: 1;
  height: 32px;
  border: none;
  outline: none;
  font-size: 12.5px;
}

.domain-select {
  height: 34px;
  padding: 0 10px;
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  background: #fff;
  font-size: 12.5px;
}

.btn-secondary {
  height: 34px;
  padding: 0 12px;
  border: 1px solid var(--border-strong);
  border-radius: 9px;
  background: #fff;
  font-size: 12.5px;
  font-weight: 600;
}

.picker-body {
  flex: 1;
  overflow-y: auto;
  padding: 12px 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.picker-state {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 36px;
  color: var(--text-muted);
}

.table-opt {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 9px 11px;
  border: 1px solid var(--border);
  border-radius: 10px;
  cursor: pointer;
}

.table-opt.is-checked {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.table-opt__info {
  flex: 1;
  min-width: 0;
}

.table-opt__top {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.table-opt__info code {
  display: block;
  margin-top: 2px;
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--text-muted);
}

.table-opt__desc {
  margin-top: 3px;
  font-size: 11.5px;
  color: var(--text-secondary);
}

.pill {
  padding: 1px 6px;
  border-radius: var(--radius-pill);
  background: var(--surface-muted);
  font-size: 10.5px;
  font-weight: 600;
}

.pill--domain {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  background: #eef2ff;
  color: #4338ca;
}

.picker-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 18px;
  border-top: 1px solid var(--border);
  background: var(--surface-soft);
}

.picked-summary {
  font-size: 12.5px;
  color: var(--text-secondary);
}

.cluster-hint {
  margin-left: 6px;
  color: var(--accent-strong);
}

.foot-actions {
  display: flex;
  gap: 8px;
}
</style>
