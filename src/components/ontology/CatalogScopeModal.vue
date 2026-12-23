<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  Check,
  ChevronDown,
  ChevronRight,
  Database,
  Eye,
  Globe,
  Layers,
  Loader2,
  Search,
  Sparkles,
  Table2,
  X,
} from 'lucide-vue-next'
import { studioApi } from '@/api/studioApi'
import { useOpenMetadataStore } from '@/stores/openmetadata'
import type { CatalogDomainNode, CatalogTableSummary } from '@shared'

const props = withDefaults(
  defineProps<{
    selectedTables: string[]
    saving?: boolean
    mode?: 'scope' | 'ai-draft'
  }>(),
  {
    saving: false,
    mode: 'scope',
  },
)

const emit = defineEmits<{
  close: []
  save: [selectedTables: string[]]
}>()

const omStore = useOpenMetadataStore()
const picked = ref<Set<string>>(new Set(props.selectedTables))
const query = ref('')
const assetTypeFilter = ref<'all' | 'Table' | 'View'>('all')

const selectedDomainFqn = ref<string | null>(null)

const expandedDomains = ref<Set<string>>(new Set())
const allCatalogTables = ref<CatalogTableSummary[]>([])
const catalogIndexLoading = ref(false)

interface FlatDomainRow {
  node: CatalogDomainNode
  depth: number
  hasChildren: boolean
  expanded: boolean
  ancestors: CatalogDomainNode[]
}

const domainByFqn = computed(() => {
  const map = new Map<string, { node: CatalogDomainNode; path: CatalogDomainNode[] }>()
  const walk = (nodes: CatalogDomainNode[], path: CatalogDomainNode[]) => {
    for (const n of nodes) {
      const nextPath = [...path, n]
      map.set(n.fullyQualifiedName, { node: n, path: nextPath })
      walk(n.children, nextPath)
    }
  }
  walk(omStore.domains, [])
  return map
})

const visibleDomainRows = computed<FlatDomainRow[]>(() => {
  const rows: FlatDomainRow[] = []
  const walk = (nodes: CatalogDomainNode[], depth: number, ancestors: CatalogDomainNode[]) => {
    for (const node of nodes) {
      const hasChildren = node.children.length > 0
      const isExpanded = expandedDomains.value.has(node.fullyQualifiedName)
      rows.push({ node, depth, hasChildren, expanded: isExpanded, ancestors })
      if (hasChildren && isExpanded) {
        walk(node.children, depth + 1, [...ancestors, node])
      }
    }
  }
  walk(omStore.domains, 0, [])
  return rows
})

function matchesDomainSubtree(tableDomainFqn: string | null | undefined, domainFqn: string): boolean {
  if (!tableDomainFqn) return false
  const t = tableDomainFqn.toLowerCase()
  const d = domainFqn.toLowerCase()
  return t === d || t.startsWith(`${d}.`)
}

function tablesInDomain(domainFqn: string): CatalogTableSummary[] {
  return allCatalogTables.value.filter((t) => matchesDomainSubtree(t.domainFqn, domainFqn))
}

function domainCounts(domainFqn: string): { total: number; selected: number } {
  const list = tablesInDomain(domainFqn)
  const selected = list.filter((t) => picked.value.has(t.fullyQualifiedName)).length
  return { total: list.length, selected }
}

const activeDomainMeta = computed(() => {
  if (!selectedDomainFqn.value) return null
  return domainByFqn.value.get(selectedDomainFqn.value) ?? null
})

const activeScopeLabel = computed(() => {
  if (activeDomainMeta.value) return activeDomainMeta.value.node.name
  return 'All OpenMetadata Domains'
})

const filteredTables = computed(() => {
  let list = omStore.tables
  if (assetTypeFilter.value !== 'all') {
    list = list.filter((t) => t.tableType === assetTypeFilter.value)
  }
  return list
})

const pickedDomainCount = computed(() => {
  const domains = new Set<string>()
  for (const tbl of allCatalogTables.value) {
    if (picked.value.has(tbl.fullyQualifiedName) && tbl.domainFqn) {
      domains.add(tbl.domainFqn)
    }
  }
  return domains.size
})

function toggleExpandDomain(fqn: string): void {
  const next = new Set(expandedDomains.value)
  if (next.has(fqn)) next.delete(fqn)
  else next.add(fqn)
  expandedDomains.value = next
}

function expandAllDomains(nodes: CatalogDomainNode[]): void {
  const next = new Set(expandedDomains.value)
  const walk = (list: CatalogDomainNode[]) => {
    for (const n of list) {
      if (n.children.length > 0) {
        next.add(n.fullyQualifiedName)
        walk(n.children)
      }
    }
  }
  walk(nodes)
  expandedDomains.value = next
}

function toggleTable(fqn: string): void {
  const next = new Set(picked.value)
  if (next.has(fqn)) next.delete(fqn)
  else next.add(fqn)
  picked.value = next
}

function toggleDomainSelection(domainFqn: string): void {
  const list = tablesInDomain(domainFqn)
  if (list.length === 0) return
  const allSelected = list.every((t) => picked.value.has(t.fullyQualifiedName))
  const next = new Set(picked.value)
  for (const t of list) {
    if (allSelected) next.delete(t.fullyQualifiedName)
    else next.add(t.fullyQualifiedName)
  }
  picked.value = next
}

function selectAllVisible(): void {
  const next = new Set(picked.value)
  for (const tbl of filteredTables.value) next.add(tbl.fullyQualifiedName)
  picked.value = next
}

function clearSelection(): void {
  picked.value = new Set()
}

async function runSearch(): Promise<void> {
  await omStore.searchTables({
    q: query.value.trim() || undefined,
    domain: selectedDomainFqn.value || undefined,
    limit: 200,
  })
}

function clearTreeFilters(): void {
  selectedDomainFqn.value = null
  void runSearch()
}

function pickDomain(domainFqn: string): void {
  selectedDomainFqn.value = domainFqn
  void runSearch()
}

function formatDomainPath(domainFqn: string | null): string {
  if (!domainFqn) return ''
  const entry = domainByFqn.value.get(domainFqn)
  if (entry) {
    return entry.path.map((n) => n.name).join(' › ')
  }
  return domainFqn.replace(/\./g, ' › ')
}

function domainTypeBadgeClass(domainType: string): string {
  const norm = domainType.toLowerCase()
  if (norm.includes('aggregate')) return 'dtype--aggregate'
  if (norm.includes('consumer')) return 'dtype--consumer'
  return 'dtype--source'
}

function handleSave(): void {
  emit('save', Array.from(picked.value))
}

onMounted(async () => {
  await omStore.loadConfig()
  if (omStore.config?.configured) {
    catalogIndexLoading.value = true
    try {
      const [, fullList] = await Promise.all([
        omStore.loadCatalogTree(),
        studioApi.listCatalogTables({ limit: 200 }),
        runSearch(),
      ])
      allCatalogTables.value = fullList.items
      expandAllDomains(omStore.domains)
    } finally {
      catalogIndexLoading.value = false
    }
  }
})
</script>

<template>
  <Teleport to="body">
    <div class="modal-backdrop" @mousedown.self="emit('close')">
      <div class="picker-modal panel" role="dialog" aria-modal="true">
        <header class="picker-head">
          <div>
            <p class="eyebrow">
              {{ mode === 'ai-draft' ? 'Schema Inferring · OpenMetadata Catalog' : 'OpenMetadata Catalog Scope' }}
            </p>
            <h2>
              {{
                mode === 'ai-draft'
                  ? 'Select Datasets for Schema Inferring'
                  : 'Select Tables & Views Across Domains'
              }}
            </h2>
          </div>
          <button type="button" class="close-btn" @click="emit('close')">
            <X :size="16" />
          </button>
        </header>

        <div v-if="!omStore.config?.configured" class="picker-empty-conn">
          <Database :size="24" />
          <p>Configure your OpenMetadata connection in the OpenMetadata tab first.</p>
        </div>

        <div v-else class="picker-split">
          <!-- Left Pane: OpenMetadata Domain Hierarchy Tree -->
          <aside class="picker-tree" aria-label="OpenMetadata Domain Hierarchy">
            <div class="tree-tabs">
              <div class="tree-tab is-active">
                <Globe :size="13" />
                Domains
              </div>
            </div>

            <div class="tree-scroll">
              <button
                type="button"
                class="tree-row tree-row--root"
                :class="{ 'is-active': !selectedDomainFqn }"
                @click="clearTreeFilters"
              >
                <Layers :size="13" class="tree-icon" />
                <span class="tree-name">All Catalog Assets</span>
                <span class="tree-count" :class="{ 'has-picked': picked.size > 0 }">
                  {{ picked.size > 0 ? `${picked.size}/` : '' }}{{ allCatalogTables.length }}
                </span>
              </button>

              <div v-if="omStore.treeLoading && omStore.domains.length === 0" class="tree-loading">
                <Loader2 :size="14" class="spin" />
                Loading domains…
              </div>

              <!-- Multi-level Domain Tree -->
              <template v-else>
                <div
                  v-for="row in visibleDomainRows"
                  :key="row.node.id"
                  class="domain-tree-item"
                  :style="{ '--depth': row.depth }"
                >
                  <div
                    class="tree-row"
                    :class="{
                      'is-active': selectedDomainFqn === row.node.fullyQualifiedName,
                      'is-parent': row.hasChildren,
                    }"
                    :style="{ paddingLeft: `${8 + row.depth * 16}px` }"
                    @click="pickDomain(row.node.fullyQualifiedName)"
                  >
                    <button
                      v-if="row.hasChildren"
                      type="button"
                      class="chevron-btn"
                      :aria-label="row.expanded ? 'Collapse domain' : 'Expand domain'"
                      @click.stop="toggleExpandDomain(row.node.fullyQualifiedName)"
                    >
                      <ChevronDown v-if="row.expanded" :size="13" />
                      <ChevronRight v-else :size="13" />
                    </button>
                    <span v-else class="chevron-spacer"></span>

                    <Globe
                      :size="13"
                      class="tree-icon"
                      :class="row.depth === 0 ? 'tree-icon--root' : 'tree-icon--sub'"
                    />

                    <div class="tree-label-col">
                      <span class="tree-name" :title="row.node.fullyQualifiedName">
                        {{ row.node.name }}
                      </span>
                      <span
                        class="dtype-tag"
                        :class="domainTypeBadgeClass(row.node.domainType)"
                      >
                        {{ row.node.domainType }}
                      </span>
                    </div>

                    <span
                      class="tree-count"
                      :class="{
                        'has-picked': domainCounts(row.node.fullyQualifiedName).selected > 0,
                        'is-all-picked':
                          domainCounts(row.node.fullyQualifiedName).total > 0 &&
                          domainCounts(row.node.fullyQualifiedName).selected ===
                            domainCounts(row.node.fullyQualifiedName).total,
                      }"
                      :title="`${domainCounts(row.node.fullyQualifiedName).selected} of ${domainCounts(row.node.fullyQualifiedName).total} datasets selected`"
                    >
                      {{
                        domainCounts(row.node.fullyQualifiedName).selected > 0
                          ? `${domainCounts(row.node.fullyQualifiedName).selected}/${domainCounts(row.node.fullyQualifiedName).total}`
                          : domainCounts(row.node.fullyQualifiedName).total
                      }}
                    </span>
                  </div>
                </div>
              </template>
            </div>
          </aside>

          <!-- Right Pane: Domain Context Banner + Search + Dataset List -->
          <section class="picker-main">
            <!-- Active Domain Breadcrumb & Hierarchy Context -->
            <div v-if="activeDomainMeta" class="domain-banner">
              <div class="domain-banner__info">
                <nav class="breadcrumb" aria-label="Domain hierarchy breadcrumb">
                  <button type="button" class="crumb-btn" @click="clearTreeFilters">
                    OpenMetadata
                  </button>
                  <template v-for="(seg, idx) in activeDomainMeta.path" :key="seg.id">
                    <ChevronRight :size="12" class="crumb-sep" />
                    <button
                      type="button"
                      class="crumb-btn"
                      :class="{ 'is-current': idx === activeDomainMeta.path.length - 1 }"
                      @click="pickDomain(seg.fullyQualifiedName)"
                    >
                      {{ seg.name }}
                    </button>
                  </template>
                </nav>

                <div class="domain-banner__title-row">
                  <strong>{{ activeDomainMeta.node.name }}</strong>
                  <code class="domain-fqn">{{ activeDomainMeta.node.fullyQualifiedName }}</code>
                  <span
                    class="dtype-tag"
                    :class="domainTypeBadgeClass(activeDomainMeta.node.domainType)"
                  >
                    {{ activeDomainMeta.node.domainType }}
                  </span>
                </div>
                <p v-if="activeDomainMeta.node.description" class="domain-banner__desc">
                  {{ activeDomainMeta.node.description }}
                </p>

                <!-- Quick sub-domain child pills if this is a parent domain -->
                <div v-if="activeDomainMeta.node.children.length > 0" class="subdomain-pills">
                  <span class="subdomain-label">Sub-domains:</span>
                  <button
                    v-for="child in activeDomainMeta.node.children"
                    :key="child.id"
                    type="button"
                    class="subdomain-pill"
                    @click="pickDomain(child.fullyQualifiedName)"
                  >
                    <Globe :size="10" />
                    {{ child.name }}
                    <span class="subdomain-pill__count">
                      ({{ domainCounts(child.fullyQualifiedName).total }})
                    </span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                class="domain-toggle-btn"
                @click="toggleDomainSelection(activeDomainMeta.node.fullyQualifiedName)"
              >
                {{
                  domainCounts(activeDomainMeta.node.fullyQualifiedName).total > 0 &&
                  domainCounts(activeDomainMeta.node.fullyQualifiedName).selected ===
                    domainCounts(activeDomainMeta.node.fullyQualifiedName).total
                    ? 'Deselect Domain'
                    : `Select Domain (${domainCounts(activeDomainMeta.node.fullyQualifiedName).total})`
                }}
              </button>
            </div>

            <!-- Search & Asset Type Toolbar -->
            <div class="picker-toolbar">
              <div class="search-wrap">
                <Search :size="14" />
                <input
                  v-model="query"
                  placeholder="Search datasets by table name, FQN, description, or tag…"
                  @keydown.enter.prevent="runSearch"
                />
              </div>

              <div class="type-filter" role="group" aria-label="Filter asset type">
                <button
                  type="button"
                  class="type-btn"
                  :class="{ 'is-active': assetTypeFilter === 'all' }"
                  @click="assetTypeFilter = 'all'"
                >
                  All
                </button>
                <button
                  type="button"
                  class="type-btn"
                  :class="{ 'is-active': assetTypeFilter === 'Table' }"
                  @click="assetTypeFilter = 'Table'"
                >
                  Tables
                </button>
                <button
                  type="button"
                  class="type-btn"
                  :class="{ 'is-active': assetTypeFilter === 'View' }"
                  @click="assetTypeFilter = 'View'"
                >
                  Views
                </button>
              </div>

              <button type="button" class="btn-secondary" @click="runSearch">Filter</button>
            </div>

            <div class="list-status-bar">
              <span>{{ activeScopeLabel }}</span>
              <span class="scope-count-chip">{{ filteredTables.length }} dataset(s) shown</span>
            </div>

            <!-- Dataset Checklist -->
            <div class="picker-body">
              <div v-if="omStore.tablesLoading && omStore.tables.length === 0" class="picker-state">
                <Loader2 :size="18" class="spin" />
                <p>Loading catalog datasets…</p>
              </div>
              <div v-else-if="filteredTables.length === 0" class="picker-state">
                <p>No datasets match this domain or search filter.</p>
              </div>
              <label
                v-for="tbl in filteredTables"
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
                    <component :is="tbl.tableType === 'View' ? Eye : Table2" :size="13" class="tbl-icon" />
                    <strong>{{ tbl.name }}</strong>
                    <span class="pill">{{ tbl.tableType }}</span>
                    <span class="pill">{{ tbl.columnCount }} cols</span>
                    <span v-if="tbl.domainFqn" class="pill pill--domain">
                      <Globe :size="10" /> {{ formatDomainPath(tbl.domainFqn) }}
                    </span>
                    <span
                      v-for="tag in tbl.tags.slice(0, 2)"
                      :key="tag.tagFQN"
                      class="pill"
                      :class="tag.source === 'Glossary' ? 'pill--glossary' : 'pill--tag'"
                    >
                      {{ tag.tagFQN }}
                    </span>
                  </div>
                  <code>{{ tbl.fullyQualifiedName }}</code>
                  <p v-if="tbl.description" class="table-opt__desc">{{ tbl.description }}</p>
                </div>
              </label>
            </div>
          </section>
        </div>

        <footer class="picker-foot">
          <div class="picked-meta">
            <span class="picked-summary">
              <strong>{{ picked.size }}</strong> dataset(s) selected
              <span v-if="pickedDomainCount > 0" class="domain-coverage">
                across {{ pickedDomainCount }} sub-domain(s)
              </span>
              <strong v-if="picked.size > 25" class="cluster-hint">
                (&gt;25 tables: Modeling Chat will cluster automatically)
              </strong>
            </span>
            <div v-if="filteredTables.length > 0" class="quick-select-actions">
              <button type="button" class="link-action" @click="selectAllVisible">
                Select visible
              </button>
              <button
                v-if="picked.size > 0"
                type="button"
                class="link-action"
                @click="clearSelection"
              >
                Clear all
              </button>
            </div>
          </div>
          <div class="foot-actions">
            <button type="button" class="btn-secondary" @click="emit('close')">Cancel</button>
            <button
              type="button"
              class="btn-primary"
              :disabled="saving || (mode === 'ai-draft' && picked.size === 0)"
              @click="handleSave"
            >
              <Sparkles v-if="mode === 'ai-draft'" :size="14" />
              <Check v-else :size="14" />
              {{
                mode === 'ai-draft'
                  ? `Start Schema Inferring (${picked.size})`
                  : `Save Scope (${picked.size})`
              }}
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
  width: min(980px, 95vw);
  height: min(82vh, 720px);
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
  flex-shrink: 0;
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
  color: var(--text-muted);
}

.close-btn:hover {
  background: var(--surface-muted);
  color: var(--text);
}

.picker-empty-conn {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: var(--text-muted);
  padding: 36px;
}

.picker-split {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 295px minmax(0, 1fr);
}

/* Left Domain & Hierarchy Tree */
.picker-tree {
  display: flex;
  flex-direction: column;
  min-height: 0;
  border-right: 1px solid var(--border);
  background: #f9fafd;
}

.tree-tabs {
  display: flex;
  align-items: center;
  padding: 8px 10px;
  border-bottom: 1px solid var(--border);
  background: var(--surface-soft);
}

.tree-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 10px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--text-muted);
  font-size: 12px;
  font-weight: 650;
}

.tree-tab.is-active {
  background: #fff;
  border-color: var(--border-strong);
  color: var(--accent-strong);
  box-shadow: var(--shadow-xs);
}

.tree-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.tree-loading {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 16px 10px;
  font-size: 12px;
  color: var(--text-muted);
}

.domain-tree-item {
  position: relative;
}

.tree-row {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--text-secondary);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease;
}

.tree-row:hover {
  background: #eef2ff70;
  color: var(--text);
}

.tree-row.is-active {
  background: var(--accent-soft);
  border-color: #c7d2fe;
  color: var(--accent-strong);
}

.tree-row--root {
  margin-bottom: 4px;
  font-weight: 650;
}

.tree-row--svc {
  font-weight: 650;
}

.chevron-btn {
  display: inline-grid;
  place-items: center;
  width: 18px;
  height: 18px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--text-muted);
  flex-shrink: 0;
}

.chevron-btn:hover {
  background: rgba(15, 23, 42, 0.08);
  color: var(--text);
}

.chevron-spacer {
  width: 18px;
  flex-shrink: 0;
}

.tree-icon {
  flex-shrink: 0;
  color: var(--text-muted);
}

.tree-icon--root {
  color: #4f46e5;
}

.tree-icon--sub {
  color: #0891b2;
}

.tree-label-col {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.tree-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
  line-height: 1.25;
}

.dtype-tag {
  display: inline-flex;
  align-self: flex-start;
  padding: 0 5px;
  border-radius: 4px;
  font-size: 9.5px;
  font-weight: 650;
  letter-spacing: 0.01em;
}

.dtype--aggregate {
  background: #ede9fe;
  color: #5b21b6;
}

.dtype--consumer {
  background: #e0f2fe;
  color: #0369a1;
}

.dtype--source {
  background: #fef3c7;
  color: #92400e;
}

.tree-count {
  margin-left: auto;
  padding: 1px 6px;
  border-radius: var(--radius-pill);
  background: var(--surface-muted);
  color: var(--text-muted);
  font-size: 10.5px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
}

.tree-count.has-picked {
  background: #dbeafe;
  color: #1d4ed8;
}

.tree-count.is-all-picked {
  background: #d1fae5;
  color: #047857;
}

.svc-group {
  display: flex;
  flex-direction: column;
  gap: 1px;
  margin-bottom: 4px;
}

.svc-type {
  margin-left: auto;
  font-size: 10px;
  color: var(--text-muted);
  font-weight: 500;
}

/* Right Main Pane */
.picker-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.domain-banner {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 16px;
  border-bottom: 1px solid var(--border);
  background: linear-gradient(180deg, #f5f7ff 0%, #ffffff 100%);
  flex-shrink: 0;
}

.domain-banner__info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.breadcrumb {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 3px;
  font-size: 11px;
}

.crumb-btn {
  padding: 0;
  border: none;
  background: transparent;
  color: var(--text-muted);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.crumb-btn:hover {
  color: var(--accent-strong);
  text-decoration: underline;
}

.crumb-btn.is-current {
  color: var(--accent-strong);
  font-weight: 700;
}

.crumb-sep {
  color: var(--text-subtle);
}

.domain-banner__title-row {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
  font-size: 13.5px;
}

.domain-fqn {
  padding: 1px 6px;
  border-radius: 5px;
  background: var(--surface-muted);
  font-family: var(--font-mono);
  font-size: 10.5px;
  color: var(--text-muted);
}

.domain-banner__desc {
  font-size: 11.5px;
  color: var(--text-secondary);
  line-height: 1.4;
}

.subdomain-pills {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 2px;
}

.subdomain-label {
  font-size: 10.5px;
  font-weight: 700;
  color: var(--text-muted);
}

.subdomain-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  border: 1px solid #c7d2fe;
  border-radius: var(--radius-pill);
  background: #ffffff;
  color: var(--accent-strong);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.subdomain-pill:hover {
  background: var(--accent-soft);
}

.subdomain-pill__count {
  color: var(--text-muted);
  font-weight: 500;
}

.domain-toggle-btn {
  flex-shrink: 0;
  height: 30px;
  padding: 0 10px;
  border: 1px solid #c7d2fe;
  border-radius: 8px;
  background: #ffffff;
  color: var(--accent-strong);
  font-size: 11.5px;
  font-weight: 650;
  white-space: nowrap;
}

.domain-toggle-btn:hover {
  background: var(--accent-soft);
}

.picker-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  border-bottom: 1px solid var(--border);
  background: var(--surface-soft);
  flex-shrink: 0;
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

.type-filter {
  display: inline-flex;
  padding: 2px;
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  background: #fff;
}

.type-btn {
  height: 28px;
  padding: 0 8px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--text-muted);
  font-size: 11.5px;
  font-weight: 600;
}

.type-btn.is-active {
  background: var(--accent-soft);
  color: var(--accent-strong);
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

.list-status-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 16px;
  border-bottom: 1px solid var(--border);
  font-size: 11.5px;
  font-weight: 600;
  color: var(--text-muted);
  flex-shrink: 0;
}

.scope-count-chip {
  padding: 1px 7px;
  border-radius: var(--radius-pill);
  background: var(--surface-muted);
  color: var(--text-secondary);
  font-size: 10.5px;
}

.picker-body {
  flex: 1;
  overflow-y: auto;
  padding: 10px 16px;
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
  background: #fff;
  transition: border-color 0.14s ease, background 0.14s ease;
}

.table-opt:hover {
  border-color: #c7d2fe;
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

.tbl-icon {
  color: var(--accent);
  flex-shrink: 0;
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
  color: var(--text-secondary);
}

.pill--domain {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  background: #eef2ff;
  color: #4338ca;
}

.pill--glossary {
  background: #ecfeff;
  color: #0e7490;
}

.pill--tag {
  background: #f1f5f9;
  color: #475569;
}

.picker-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 18px;
  border-top: 1px solid var(--border);
  background: var(--surface-soft);
  flex-shrink: 0;
}

.picked-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.picked-summary {
  font-size: 12.5px;
  color: var(--text-secondary);
}

.domain-coverage {
  margin-left: 4px;
  color: var(--text-muted);
  font-size: 12px;
}

.quick-select-actions {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.link-action {
  padding: 0;
  border: none;
  background: transparent;
  color: var(--accent-strong);
  font-size: 11.5px;
  font-weight: 650;
  cursor: pointer;
}

.link-action:hover {
  text-decoration: underline;
}

.cluster-hint {
  margin-left: 6px;
  color: var(--accent-strong);
}

.foot-actions {
  display: flex;
  gap: 8px;
}

@media (max-width: 760px) {
  .picker-split {
    grid-template-columns: 1fr;
  }

  .picker-tree {
    max-height: 200px;
    border-right: none;
    border-bottom: 1px solid var(--border);
  }
}
</style>
