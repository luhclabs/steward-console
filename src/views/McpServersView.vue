<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Globe,
  Loader2,
  RotateCw,
  Search,
  Server,
  Wrench,
} from 'lucide-vue-next'
import { useConsoleStore } from '@/stores/console'
import type { McpServer, McpServerTransport } from '@/types'

type TransportFilter = 'all' | McpServerTransport
type StatusFilter = 'all' | 'published' | 'draft'

const store = useConsoleStore()

const searchQuery = ref('')
const transportFilter = ref<TransportFilter>('all')
const statusFilter = ref<StatusFilter>('all')
const copiedKey = ref<string | null>(null)
const toast = ref<{ message: string; tone: 'success' | 'error' } | null>(null)

let copyTimer: number | undefined
let toastTimer: number | undefined

const showSkeleton = computed(() => store.mcpServersLoading && !store.mcpServersLoaded)
const showError = computed(() => !store.mcpServersLoaded && Boolean(store.mcpServersError))

const stats = computed(() => {
  const total = store.mcpServers.length
  const published = store.mcpServers.filter((server) => server.published).length
  const APIs = store.mcpServers.reduce((sum, server) => sum + server.tools.length, 0)
  return { total, published, unpublished: total - published, APIs }
})

const filteredServers = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()
  return store.mcpServers.filter((server) => {
    if (transportFilter.value !== 'all' && server.transport !== transportFilter.value) return false
    if (statusFilter.value === 'published' && !server.published) return false
    if (statusFilter.value === 'draft' && server.published) return false
    if (!query) return true
    return (
      server.name.toLowerCase().includes(query) ||
      server.id.toLowerCase().includes(query) ||
      server.description.toLowerCase().includes(query) ||
      server.tools.some(
        (tool) =>
          tool.name.toLowerCase().includes(query) || tool.path.toLowerCase().includes(query),
      )
    )
  })
})

const hasActiveFilters = computed(
  () =>
    searchQuery.value.trim() !== '' ||
    transportFilter.value !== 'all' ||
    statusFilter.value !== 'all',
)

function transportLabel(transport: McpServerTransport): string {
  if (transport === 'http') return 'Streamable HTTP'
  if (transport === 'sse') return 'SSE'
  return 'Stdio'
}

function formatDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function showToast(message: string, tone: 'success' | 'error' = 'success'): void {
  toast.value = { message, tone }
  if (toastTimer) window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    toast.value = null
  }, 3000)
}

function resetFilters(): void {
  searchQuery.value = ''
  transportFilter.value = 'all'
  statusFilter.value = 'all'
}

async function copyText(key: string, value: string, label: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(value)
    copiedKey.value = key
    if (copyTimer) window.clearTimeout(copyTimer)
    copyTimer = window.setTimeout(() => {
      copiedKey.value = null
    }, 1600)
    showToast(`${label} copied.`)
  } catch {
    showToast(`Unable to copy ${label.toLowerCase()}.`, 'error')
  }
}

async function handleTogglePublished(server: McpServer): Promise<void> {
  try {
    const updated = await store.setMcpServerPublished(server.id, !server.published)
    showToast(
      updated.published
        ? `"${updated.name}" is now available to agents.`
        : `"${updated.name}" has been unpublished.`,
    )
  } catch (error) {
    showToast(error instanceof Error ? error.message : 'Failed to update publish status.', 'error')
  }
}

function retryLoad(): void {
  void store.ensureMcpServers(true)
}

onMounted(() => {
  void store.ensureMcpServers()
})

onBeforeUnmount(() => {
  if (copyTimer) window.clearTimeout(copyTimer)
  if (toastTimer) window.clearTimeout(toastTimer)
})
</script>

<template>
  <div class="mcp-view">
    <header class="page-head">
      <div class="page-head__title-group">
        <span class="page-head__icon" aria-hidden="true">
          <Server :size="21" />
        </span>
        <div>
          <p class="eyebrow">Agent Extensions</p>
          <h1>MCP Server</h1>
          <p class="page-head__subtitle">
            Register Model Context Protocol servers that expose internal systems and APIs to
            agents. Published servers let agents call approved tools — such as creating a Spark
            job — without custom point-to-point integrations.
          </p>
        </div>
      </div>
      <span class="registry-pill">
        <Server :size="13" />
        Internal registry
      </span>
    </header>

    <div class="stat-row">
      <div class="stat-card panel">
        <span class="stat-card__icon stat-card__icon--indigo" aria-hidden="true">
          <Server :size="18" />
        </span>
        <div>
          <p class="stat-card__label">Total servers</p>
          <p class="stat-card__value">{{ stats.total }}</p>
        </div>
      </div>
      <div class="stat-card panel">
        <span class="stat-card__icon stat-card__icon--green" aria-hidden="true">
          <CheckCircle2 :size="18" />
        </span>
        <div>
          <p class="stat-card__label">Published to agents</p>
          <p class="stat-card__value">{{ stats.published }}</p>
        </div>
      </div>
      <div class="stat-card panel">
        <span class="stat-card__icon stat-card__icon--cyan" aria-hidden="true">
          <Wrench :size="18" />
        </span>
        <div>
          <p class="stat-card__label">Exposed APIs</p>
          <p class="stat-card__value">{{ stats.APIs }}</p>
        </div>
      </div>
    </div>

    <section class="catalog-panel panel" aria-label="MCP server list">
      <div class="catalog-toolbar">
        <div class="search-box">
          <Search :size="15" aria-hidden="true" />
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Search by server name, ID, or API..."
            aria-label="Search MCP servers"
          />
        </div>
        <div class="filters">
          <label class="filter-select">
            <span class="sr-only">Filter by transport</span>
            <select v-model="transportFilter">
              <option value="all">All transports</option>
              <option value="http">Streamable HTTP</option>
              <option value="sse">SSE</option>
              <option value="stdio">Stdio</option>
            </select>
            <ChevronDown :size="14" class="filter-select__icon" aria-hidden="true" />
          </label>
          <label class="filter-select">
            <span class="sr-only">Filter by publish status</span>
            <select v-model="statusFilter">
              <option value="all">All statuses</option>
              <option value="published">Published</option>
              <option value="draft">Unpublished</option>
            </select>
            <ChevronDown :size="14" class="filter-select__icon" aria-hidden="true" />
          </label>
        </div>
      </div>

      <div v-if="showSkeleton" class="card-skeleton-grid" aria-busy="true" aria-label="Loading MCP servers">
        <div v-for="card in 4" :key="card" class="card-skeleton">
          <span class="skeleton card-skeleton__title"></span>
          <span class="skeleton card-skeleton__line"></span>
          <span class="skeleton card-skeleton__line card-skeleton__line--short"></span>
          <span class="skeleton card-skeleton__block"></span>
        </div>
      </div>

      <div v-else-if="showError" class="catalog-state" role="alert">
        <span class="catalog-state__icon catalog-state__icon--error" aria-hidden="true">
          <AlertCircle :size="21" />
        </span>
        <p class="catalog-state__title">Unable to load MCP servers</p>
        <p class="catalog-state__text">{{ store.mcpServersError }}</p>
        <button type="button" class="catalog-state__btn" @click="retryLoad">
          <RotateCw :size="14" />
          Retry
        </button>
      </div>

      <div v-else-if="filteredServers.length === 0" class="catalog-state">
        <span class="catalog-state__icon" aria-hidden="true">
          <Search :size="20" />
        </span>
        <p class="catalog-state__title">
          {{ hasActiveFilters ? 'No matching MCP servers' : 'No MCP servers registered yet' }}
        </p>
        <p class="catalog-state__text">
          {{
            hasActiveFilters
              ? 'Try a different search term or clear the active filters.'
              : 'Register an MCP server to let agents invoke internal systems and APIs.'
          }}
        </p>
        <button v-if="hasActiveFilters" type="button" class="catalog-state__btn" @click="resetFilters">
          Clear filters
        </button>
      </div>

      <div v-else class="server-grid">
        <article
          v-for="server in filteredServers"
          :key="server.id"
          class="server-card"
          :class="{ 'is-unpublished': !server.published }"
        >
          <header class="server-card__head">
            <span class="server-card__icon" aria-hidden="true">
              <Server :size="18" />
            </span>
            <div class="server-card__heading">
              <div class="server-card__title-row">
                <h2>{{ server.name }}</h2>
                <span class="version-badge">v{{ server.version }}</span>
              </div>
              <span class="server-id">
                <code>{{ server.id }}</code>
                <button
                  type="button"
                  class="copy-btn"
                  :title="copiedKey === `id-${server.id}` ? 'Copied' : 'Copy server ID'"
                  :aria-label="
                    copiedKey === `id-${server.id}`
                      ? 'Server ID copied'
                      : `Copy server ID ${server.id}`
                  "
                  @click="copyText(`id-${server.id}`, server.id, 'Server ID')"
                >
                  <Check v-if="copiedKey === `id-${server.id}`" :size="13" />
                  <Copy v-else :size="13" />
                </button>
              </span>
            </div>
            <div class="server-card__status">
              <button
                type="button"
                role="switch"
                class="switch"
                :class="{ 'is-on': server.published }"
                :aria-checked="server.published"
                :aria-label="`${server.published ? 'Unpublish' : 'Publish'} ${server.name}`"
                :title="server.published ? 'Available to agents — click to unpublish' : 'Hidden from agents — click to publish'"
                :disabled="Boolean(store.mcpServerUpdatingIds[server.id])"
                @click="handleTogglePublished(server)"
              >
                <span class="switch__thumb">
                  <Loader2
                    v-if="store.mcpServerUpdatingIds[server.id]"
                    :size="10"
                    class="spin"
                  />
                </span>
              </button>
              <span class="status-label" :class="{ 'is-on': server.published }">
                {{ server.published ? 'Published' : 'Unpublished' }}
              </span>
            </div>
          </header>

          <p class="server-card__desc">{{ server.description }}</p>

          <div class="server-card__connection">
            <span class="transport-badge" :class="`transport-badge--${server.transport}`">
              <Globe :size="12" />
              {{ transportLabel(server.transport) }}
            </span>
            <span class="endpoint">
              <code>{{ server.endpoint }}</code>
              <button
                type="button"
                class="copy-btn"
                :title="copiedKey === `ep-${server.id}` ? 'Copied' : 'Copy endpoint'"
                :aria-label="
                  copiedKey === `ep-${server.id}`
                    ? 'Endpoint copied'
                    : `Copy endpoint for ${server.name}`
                "
                @click="copyText(`ep-${server.id}`, server.endpoint, 'Endpoint')"
              >
                <Check v-if="copiedKey === `ep-${server.id}`" :size="13" />
                <Copy v-else :size="13" />
              </button>
            </span>
          </div>

          <div class="api-section">
            <div class="api-section__head">
              <Wrench :size="13" />
              <span>Exposed APIs</span>
              <span class="api-count">{{ server.tools.length }}</span>
            </div>
            <ul class="api-list">
              <li v-for="tool in server.tools" :key="tool.name" class="api-row">
                <span class="api-method" :class="`api-method--${tool.method.toLowerCase()}`">
                  {{ tool.method }}
                </span>
                <div class="api-body">
                  <div class="api-body__head">
                    <code class="api-name">{{ tool.name }}</code>
                    <code class="api-path">{{ tool.path }}</code>
                  </div>
                  <p class="api-desc">{{ tool.description }}</p>
                </div>
              </li>
            </ul>
          </div>

          <footer class="server-card__foot">
            <span class="owner">{{ server.owner }}</span>
            <span class="updated">Updated {{ formatDate(server.updatedAt) }}</span>
          </footer>
        </article>
      </div>

      <footer v-if="store.mcpServersLoaded && !showError" class="catalog-footer">
        Showing {{ filteredServers.length }} of {{ store.mcpServers.length }} servers ·
        {{ stats.APIs }} exposed APIs
      </footer>
    </section>

    <Transition name="toast">
      <div
        v-if="toast"
        class="toast"
        :class="`toast--${toast.tone}`"
        role="status"
        aria-live="polite"
      >
        <component :is="toast.tone === 'success' ? CheckCircle2 : AlertCircle" :size="16" />
        <span>{{ toast.message }}</span>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.mcp-view {
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 0 4px 4px 0;
}

/* Page header */
.page-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
}

.page-head__title-group {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  max-width: 820px;
}

.page-head__icon {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 13px;
  background: linear-gradient(135deg, #059669 0%, #0891b2 100%);
  color: #fff;
  flex-shrink: 0;
  box-shadow: 0 8px 18px -8px rgba(5, 150, 105, 0.5);
}

.page-head h1 {
  margin-top: 2px;
  font-size: 22px;
  font-weight: 700;
  letter-spacing: -0.025em;
  color: var(--text);
}

.page-head__subtitle {
  margin-top: 4px;
  max-width: 760px;
  font-size: 13px;
  line-height: 1.55;
  color: var(--text-muted);
}

.registry-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 27px;
  padding: 0 10px;
  border-radius: var(--radius-pill);
  border: 1px solid #cdeee0;
  background: rgba(255, 255, 255, 0.78);
  color: #047857;
  font-size: 11.5px;
  font-weight: 650;
  white-space: nowrap;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
}

/* Stat cards */
.stat-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.stat-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 13px;
  border-radius: 14px;
  transition:
    transform 0.16s ease,
    box-shadow 0.16s ease;
}

.stat-card:hover {
  transform: translateY(-1px);
  box-shadow: var(--shadow-md);
}

.stat-card__icon {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 9px;
  flex-shrink: 0;
}

.stat-card__icon--indigo {
  background: var(--accent-soft);
  color: var(--accent);
}

.stat-card__icon--green {
  background: var(--success-soft);
  color: var(--success);
}

.stat-card__icon--cyan {
  background: #ecfeff;
  color: #0891b2;
}

.stat-card__label {
  font-size: 11.5px;
  color: var(--text-muted);
}

.stat-card__value {
  font-size: 18px;
  font-weight: 700;
  line-height: 1.2;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}

/* Catalog panel */
.catalog-panel {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.catalog-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  padding: 11px 14px;
  border-bottom: 1px solid var(--border);
}

.search-box {
  position: relative;
  flex: 1 1 260px;
  max-width: 400px;
  display: flex;
  align-items: center;
}

.search-box svg {
  position: absolute;
  left: 12px;
  color: var(--text-subtle);
  pointer-events: none;
}

.search-box input {
  width: 100%;
  height: 34px;
  padding: 0 11px 0 34px;
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  background: var(--surface);
  font-size: 13px;
  color: var(--text);
  outline: none;
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease;
}

.search-box input:focus {
  border-color: var(--accent);
  box-shadow: 0 0 0 4px var(--accent-ring);
}

.search-box input::placeholder {
  color: var(--text-subtle);
}

.filters {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-left: auto;
  flex-wrap: wrap;
}

.filter-select {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.filter-select select {
  appearance: none;
  -webkit-appearance: none;
  height: 34px;
  padding: 0 28px 0 10px;
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  background: var(--surface);
  font-size: 12.5px;
  font-weight: 550;
  color: var(--text-secondary);
  cursor: pointer;
  outline: none;
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease;
}

.filter-select select:focus {
  border-color: var(--accent);
  box-shadow: 0 0 0 4px var(--accent-ring);
}

.filter-select__icon {
  position: absolute;
  right: 10px;
  color: var(--text-subtle);
  pointer-events: none;
}

/* Card grid */
.server-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(390px, 1fr));
  gap: 12px;
  padding: 12px;
}

.server-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border: 1px solid var(--border);
  border-radius: 15px;
  background: var(--surface);
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease,
    transform 0.16s ease;
}

.server-card:hover {
  border-color: #c7d2fe;
  box-shadow: 0 14px 30px -22px rgba(79, 70, 229, 0.5);
  transform: translateY(-1px);
}

.server-card.is-unpublished {
  background: linear-gradient(180deg, #fcfdff 0%, #fbfbfd 100%);
}

.server-card__head {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.server-card__icon {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: linear-gradient(135deg, #ecfdf5 0%, #e0f2fe 100%);
  color: #047857;
  border: 1px solid #d1fae5;
  flex-shrink: 0;
}

.server-card__heading {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.server-card__title-row {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}

.server-card__title-row h2 {
  font-size: 14.5px;
  font-weight: 700;
  letter-spacing: -0.015em;
  color: var(--text);
}

.version-badge {
  padding: 2px 6px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface-muted);
  color: var(--text-subtle);
  font-size: 10.5px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}

.server-id {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  align-self: flex-start;
}

.server-id code,
.endpoint code {
  font-family: var(--font-mono);
  font-size: 11.5px;
  color: var(--text-secondary);
}

.server-id code {
  padding: 2px 6px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface-muted);
}

.server-card__status {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  flex-shrink: 0;
}

.status-label {
  font-size: 10.5px;
  font-weight: 650;
  color: var(--text-subtle);
}

.status-label.is-on {
  color: var(--success);
}

.server-card__desc {
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--text-secondary);
}

.server-card__connection {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--surface-soft);
}

.transport-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 7px;
  border-radius: var(--radius-pill);
  border: 1px solid;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}

.transport-badge--http {
  background: #eef2ff;
  border-color: #c7d2fe;
  color: #4338ca;
}

.transport-badge--sse {
  background: #ecfeff;
  border-color: #bae6fd;
  color: #0369a1;
}

.transport-badge--stdio {
  background: #f5f3ff;
  border-color: #ddd6fe;
  color: #6d28d9;
}

.endpoint {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  flex: 1 1 auto;
}

.endpoint code {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.copy-btn {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border: 1px solid transparent;
  border-radius: 7px;
  background: transparent;
  color: var(--text-subtle);
  flex-shrink: 0;
  transition:
    background 0.15s ease,
    color 0.15s ease;
}

.copy-btn:hover {
  background: var(--accent-soft);
  color: var(--accent-strong);
}

/* API list */
.api-section {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 9px 10px;
  border: 1px solid var(--border);
  border-radius: 11px;
  background: var(--surface-soft);
}

.api-section__head {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: #8b95a7;
}

.api-count {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 18px;
  padding: 0 6px;
  border-radius: var(--radius-pill);
  background: #eef2f8;
  color: #6b7689;
  font-size: 10.5px;
  letter-spacing: 0;
}

.api-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}

.api-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 7px 0;
  border-top: 1px solid var(--border);
}

.api-row:first-child {
  border-top: none;
}

.api-method {
  flex-shrink: 0;
  min-width: 40px;
  padding: 2px 5px;
  border-radius: 5px;
  font-family: var(--font-mono);
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.03em;
  text-align: center;
}

.api-method--get {
  background: #e0f2fe;
  color: #0369a1;
}

.api-method--post {
  background: #dcfce7;
  color: #15803d;
}

.api-method--put {
  background: #fef3c7;
  color: #b45309;
}

.api-method--delete {
  background: #fee2e2;
  color: #b91c1c;
}

.api-body {
  min-width: 0;
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.api-body__head {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}

.api-name {
  font-family: var(--font-mono);
  font-size: 11.5px;
  font-weight: 650;
  color: var(--text);
}

.api-path {
  font-family: var(--font-mono);
  font-size: 10.5px;
  color: var(--text-subtle);
  overflow-wrap: anywhere;
}

.api-desc {
  font-size: 11.5px;
  line-height: 1.45;
  color: var(--text-muted);
}

.server-card__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-top: 8px;
  border-top: 1px solid var(--border);
  font-size: 11px;
  color: var(--text-subtle);
}

.owner {
  font-weight: 600;
  color: var(--text-muted);
}

.catalog-footer {
  padding: 9px 14px;
  border-top: 1px solid var(--border);
  background: var(--surface-soft);
  font-size: 11.5px;
  color: var(--text-muted);
}

/* Skeleton & states */
.card-skeleton-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(390px, 1fr));
  gap: 12px;
  padding: 12px;
}

.card-skeleton {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px;
  border: 1px solid var(--border);
  border-radius: 15px;
}

.card-skeleton__title {
  width: 44%;
  height: 20px;
  border-radius: 7px;
}

.card-skeleton__line {
  width: 100%;
  height: 12px;
  border-radius: 6px;
}

.card-skeleton__line--short {
  width: 72%;
}

.card-skeleton__block {
  height: 92px;
  border-radius: 11px;
}

.catalog-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 34px 20px;
  text-align: center;
  font-size: 13px;
  color: var(--text-muted);
}

.catalog-state__icon {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--accent-soft);
  color: var(--accent);
}

.catalog-state__icon--error {
  background: var(--danger-soft);
  color: var(--danger);
}

.catalog-state__title {
  font-size: 15px;
  font-weight: 650;
  color: var(--text);
}

.catalog-state__text {
  max-width: 380px;
  line-height: 1.6;
}

.catalog-state__btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 36px;
  padding: 0 14px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-pill);
  background: var(--surface);
  color: var(--text-secondary);
  font-size: 12.5px;
  font-weight: 600;
  transition:
    background 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease;
}

.catalog-state__btn:hover {
  border-color: #c7d2fe;
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.toast {
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 60;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 9px 13px;
  border-radius: 12px;
  background: #0f172a;
  color: #fff;
  font-size: 13px;
  font-weight: 550;
  box-shadow: 0 14px 34px rgba(15, 23, 42, 0.28);
}

.toast--success svg {
  color: #34d399;
}

.toast--error svg {
  color: #f87171;
}

.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(8px);
}

@media (max-width: 1024px) {
  .mcp-view {
    overflow: visible;
    padding-right: 0;
  }
}

@media (max-width: 900px) {
  .stat-row {
    grid-template-columns: 1fr;
  }

  .search-box {
    max-width: none;
  }

  .filters {
    width: 100%;
    margin-left: 0;
  }

  .server-grid,
  .card-skeleton-grid {
    grid-template-columns: 1fr;
  }
}
</style>
