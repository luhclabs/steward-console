<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Layers,
  Loader2,
  Pencil,
  Plug,
  Plus,
  RotateCw,
  Search,
  Table2,
} from 'lucide-vue-next'
import ConnectorFormModal from '@/components/ConnectorFormModal.vue'
import { useConsoleStore } from '@/stores/console'
import type {
  ConnectorMetadata,
  ConnectorMetadataInput,
  ConnectorType,
  ConnectorVisibleLayer,
} from '@/types'

type TypeFilter = 'all' | ConnectorType
type StatusFilter = 'all' | 'published' | 'draft'

const store = useConsoleStore()

const searchQuery = ref('')
const typeFilter = ref<TypeFilter>('all')
const statusFilter = ref<StatusFilter>('all')
const copiedId = ref<string | null>(null)

const modalOpen = ref(false)
const editingConnector = ref<ConnectorMetadata | null>(null)
const saving = ref(false)
const formError = ref<string | null>(null)

const toast = ref<{ message: string; tone: 'success' | 'error' } | null>(null)

let copyTimer: number | undefined
let toastTimer: number | undefined

const showSkeleton = computed(() => store.connectorsLoading && !store.connectorsLoaded)
const showError = computed(() => !store.connectorsLoaded && Boolean(store.connectorsError))

const stats = computed(() => {
  const total = store.connectors.length
  const published = store.connectors.filter((connector) => connector.published).length
  return { total, published, unpublished: total - published }
})

const filteredConnectors = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()
  return store.connectors.filter((connector) => {
    if (typeFilter.value !== 'all' && connector.type !== typeFilter.value) return false
    if (statusFilter.value === 'published' && !connector.published) return false
    if (statusFilter.value === 'draft' && connector.published) return false
    if (!query) return true
    return (
      connector.name.toLowerCase().includes(query) || connector.id.toLowerCase().includes(query)
    )
  })
})

const hasActiveFilters = computed(
  () =>
    searchQuery.value.trim() !== '' ||
    typeFilter.value !== 'all' ||
    statusFilter.value !== 'all',
)

function connectorTypeLabel(type: ConnectorType): string {
  if (type === 'collibra') return 'Collibra'
  if (type === 'mariadb') return 'MariaDB'
  return 'PostgreSQL'
}

function layerLabel(layer: ConnectorVisibleLayer): string {
  return layer === 'schema' ? 'Schema' : 'Data'
}

function layerDescription(layer: ConnectorVisibleLayer): string {
  return layer === 'schema'
    ? 'Schema layer: metadata and structure only'
    : 'Data layer: access to business data'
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
  typeFilter.value = 'all'
  statusFilter.value = 'all'
}

async function copyConnectorId(id: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(id)
    copiedId.value = id
    if (copyTimer) window.clearTimeout(copyTimer)
    copyTimer = window.setTimeout(() => {
      copiedId.value = null
    }, 1600)
  } catch {
    showToast('Unable to copy connector ID.', 'error')
  }
}

async function handleTogglePublished(connector: ConnectorMetadata): Promise<void> {
  try {
    const updated = await store.setConnectorPublished(connector.id, !connector.published)
    showToast(
      updated.published
        ? `"${updated.name}" is now published and available in chat references.`
        : `"${updated.name}" has been unpublished.`,
    )
  } catch (error) {
    showToast(error instanceof Error ? error.message : 'Failed to update publish status.', 'error')
  }
}

function openCreateModal(): void {
  editingConnector.value = null
  formError.value = null
  modalOpen.value = true
}

function openEditModal(connector: ConnectorMetadata): void {
  editingConnector.value = connector
  formError.value = null
  modalOpen.value = true
}

function closeModal(): void {
  if (saving.value) return
  modalOpen.value = false
}

async function handleSubmit(input: ConnectorMetadataInput): Promise<void> {
  saving.value = true
  formError.value = null
  try {
    if (editingConnector.value) {
      const updated = await store.editConnector(editingConnector.value.id, input)
      showToast(`"${updated.name}" was updated.`)
    } else {
      const created = await store.addConnector(input)
      resetFilters()
      showToast(`"${created.name}" was added.`)
    }
    modalOpen.value = false
  } catch (error) {
    formError.value = error instanceof Error ? error.message : 'Failed to save connector.'
  } finally {
    saving.value = false
  }
}

function retryLoad(): void {
  void store.ensureConnectors(true)
}

onMounted(() => {
  void store.ensureConnectors()
})

onBeforeUnmount(() => {
  if (copyTimer) window.clearTimeout(copyTimer)
  if (toastTimer) window.clearTimeout(toastTimer)
})
</script>

<template>
  <div class="connectors-view">
    <header class="page-head">
      <div class="page-head__title-group">
        <span class="page-head__icon" aria-hidden="true">
          <Plug :size="21" />
        </span>
        <div>
          <p class="eyebrow">Data Channels</p>
          <h1>Connector Metadata</h1>
          <p class="page-head__subtitle">
            Configure the company’s supported data source connectors. Published connectors can be
            referenced by name or ID in task conversations, so the agent can identify the right
            data channel with less back-and-forth.
          </p>
        </div>
      </div>
      <button type="button" class="btn-primary" @click="openCreateModal">
        <Plus :size="16" />
        Add Connector
      </button>
    </header>

    <div class="stat-row">
      <div class="stat-card panel">
        <span class="stat-card__icon stat-card__icon--indigo" aria-hidden="true">
          <Plug :size="18" />
        </span>
        <div>
          <p class="stat-card__label">Total connectors</p>
          <p class="stat-card__value">{{ stats.total }}</p>
        </div>
      </div>
      <div class="stat-card panel">
        <span class="stat-card__icon stat-card__icon--green" aria-hidden="true">
          <CheckCircle2 :size="18" />
        </span>
        <div>
          <p class="stat-card__label">Published</p>
          <p class="stat-card__value">{{ stats.published }}</p>
        </div>
      </div>
      <div class="stat-card panel">
        <span class="stat-card__icon stat-card__icon--amber" aria-hidden="true">
          <AlertCircle :size="18" />
        </span>
        <div>
          <p class="stat-card__label">Unpublished</p>
          <p class="stat-card__value">{{ stats.unpublished }}</p>
        </div>
      </div>
    </div>

    <section class="table-panel panel" aria-label="Connector metadata list">
      <div class="table-toolbar">
        <div class="search-box">
          <Search :size="15" aria-hidden="true" />
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Search by connector name or ID..."
            aria-label="Search connectors"
          />
        </div>
        <div class="filters">
          <label class="filter-select">
            <span class="sr-only">Filter by connector type</span>
            <select v-model="typeFilter">
              <option value="all">All types</option>
              <option value="collibra">Collibra</option>
              <option value="mariadb">MariaDB</option>
              <option value="postgresql">PostgreSQL</option>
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

      <div v-if="showSkeleton" class="table-skeleton" aria-busy="true" aria-label="Loading connectors">
        <span v-for="row in 5" :key="row" class="skeleton table-skeleton__row"></span>
      </div>

      <div v-else-if="showError" class="table-state" role="alert">
        <span class="table-state__icon table-state__icon--error" aria-hidden="true">
          <AlertCircle :size="21" />
        </span>
        <p class="table-state__title">Unable to load connectors</p>
        <p class="table-state__text">{{ store.connectorsError }}</p>
        <button type="button" class="table-state__btn" @click="retryLoad">
          <RotateCw :size="14" />
          Retry
        </button>
      </div>

      <div v-else-if="filteredConnectors.length === 0" class="table-state">
        <span class="table-state__icon" aria-hidden="true">
          <Search :size="20" />
        </span>
        <p class="table-state__title">
          {{ hasActiveFilters ? 'No matching connectors' : 'No connectors configured yet' }}
        </p>
        <p class="table-state__text">
          {{
            hasActiveFilters
              ? 'Try a different search term or clear the active filters.'
              : 'Add your first connector metadata so users can reference it in task conversations.'
          }}
        </p>
        <button v-if="hasActiveFilters" type="button" class="table-state__btn" @click="resetFilters">
          Clear filters
        </button>
      </div>

      <div v-else class="table-wrap">
        <table class="connector-table">
          <thead>
            <tr>
              <th>Connector Name</th>
              <th>Connector ID</th>
              <th>Connector Type</th>
              <th>Visible Layer</th>
              <th>Published</th>
              <th class="col-actions"><span class="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="connector in filteredConnectors" :key="connector.id">
              <td>
                <div class="name-cell">
                  <span
                    class="name-cell__avatar"
                    :class="`avatar--${connector.type}`"
                    aria-hidden="true"
                  >
                    {{ connector.name.charAt(0).toUpperCase() }}
                  </span>
                  <span class="name-cell__text">{{ connector.name }}</span>
                </div>
              </td>
              <td>
                <span class="id-cell">
                  <code>{{ connector.id }}</code>
                  <button
                    type="button"
                    class="copy-btn"
                    :title="copiedId === connector.id ? 'Copied' : 'Copy connector ID'"
                    :aria-label="
                      copiedId === connector.id
                        ? 'Connector ID copied'
                        : `Copy connector ID ${connector.id}`
                    "
                    @click="copyConnectorId(connector.id)"
                  >
                    <Check v-if="copiedId === connector.id" :size="13" />
                    <Copy v-else :size="13" />
                  </button>
                </span>
              </td>
              <td>
                <span class="type-badge" :class="`type-badge--${connector.type}`">
                  <span class="type-badge__dot" aria-hidden="true"></span>
                  {{ connectorTypeLabel(connector.type) }}
                </span>
              </td>
              <td>
                <span
                  class="layer-badge"
                  :class="`layer-badge--${connector.visibleLayer}`"
                  :title="layerDescription(connector.visibleLayer)"
                >
                  <component
                    :is="connector.visibleLayer === 'schema' ? Layers : Table2"
                    :size="13"
                  />
                  {{ layerLabel(connector.visibleLayer) }}
                </span>
              </td>
              <td>
                <div class="publish-cell">
                  <button
                    type="button"
                    role="switch"
                    class="switch"
                    :class="{ 'is-on': connector.published }"
                    :aria-checked="connector.published"
                    :aria-label="`${connector.published ? 'Unpublish' : 'Publish'} ${connector.name}`"
                    :title="
                      connector.published
                        ? 'Published — click to unpublish'
                        : 'Not published — click to publish'
                    "
                    :disabled="Boolean(store.connectorUpdatingIds[connector.id])"
                    @click="handleTogglePublished(connector)"
                  >
                    <span class="switch__thumb">
                      <Loader2
                        v-if="store.connectorUpdatingIds[connector.id]"
                        :size="10"
                        class="spin"
                      />
                    </span>
                  </button>
                  <span class="publish-label" :class="{ 'is-on': connector.published }">
                    {{ connector.published ? 'Yes' : 'No' }}
                  </span>
                </div>
              </td>
              <td class="col-actions">
                <button
                  type="button"
                  class="icon-btn"
                  title="Edit connector"
                  :aria-label="`Edit ${connector.name}`"
                  @click="openEditModal(connector)"
                >
                  <Pencil :size="15" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <footer v-if="store.connectorsLoaded && !showError" class="table-footer">
        Showing {{ filteredConnectors.length }} of {{ store.connectors.length }} connectors
      </footer>
    </section>

    <ConnectorFormModal
      v-if="modalOpen"
      :connector="editingConnector"
      :saving="saving"
      :error="formError"
      @close="closeModal"
      @submit="handleSubmit"
    />

    <Transition name="toast">
      <div
        v-if="toast"
        class="toast"
        :class="`toast--${toast.tone}`"
        role="status"
        aria-live="polite"
      >
        <component
          :is="toast.tone === 'success' ? CheckCircle2 : AlertCircle"
          :size="16"
        />
        <span>{{ toast.message }}</span>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.connectors-view {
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
  max-width: 780px;
}

.page-head__icon {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 13px;
  background: linear-gradient(135deg, #0891b2 0%, #4f46e5 100%);
  color: #fff;
  flex-shrink: 0;
  box-shadow: 0 8px 18px -8px rgba(8, 145, 178, 0.5);
}

.page-head h1 {
  margin-top: 2px;
  font-size: 22px;
  font-weight: 700;
  letter-spacing: -0.025em;
}

.page-head__subtitle {
  margin-top: 4px;
  max-width: 740px;
  font-size: 13px;
  line-height: 1.55;
  color: var(--text-muted);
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

.stat-card__icon--amber {
  background: #fffbeb;
  color: #d97706;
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

/* Table panel */
.table-panel {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.table-toolbar {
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
  max-width: 380px;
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

.table-wrap {
  overflow-x: auto;
}

.connector-table {
  width: 100%;
  min-width: 820px;
  border-collapse: collapse;
}

.connector-table th {
  padding: 9px 14px;
  text-align: left;
  background: var(--surface-soft);
  border-bottom: 1px solid var(--border);
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #8b95a7;
  white-space: nowrap;
}

.connector-table td {
  padding: 10px 14px;
  border-bottom: 1px solid var(--border);
  vertical-align: middle;
  font-size: 13px;
  color: var(--text-secondary);
}

.connector-table tbody tr {
  transition: background 0.14s ease;
}

.connector-table tbody tr:hover {
  background: #fafbff;
}

.connector-table tbody tr:last-child td {
  border-bottom: none;
}

.connector-table th.col-actions,
.connector-table td.col-actions {
  width: 64px;
  text-align: right;
}

.name-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 176px;
}

.name-cell__avatar {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 700;
  flex-shrink: 0;
}

.avatar--collibra {
  background: #f5f3ff;
  color: #7c3aed;
}

.avatar--mariadb {
  background: #e0f2fe;
  color: #0284c7;
}

.avatar--postgresql {
  background: #e0e7ff;
  color: #4338ca;
}

.name-cell__text {
  font-weight: 650;
  color: var(--text);
  white-space: nowrap;
}

.id-cell {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.id-cell code {
  padding: 3px 7px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface-muted);
  color: var(--text-secondary);
  font-family: var(--font-mono);
  font-size: 12px;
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
  transition:
    background 0.15s ease,
    color 0.15s ease;
}

.copy-btn:hover {
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.type-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 8px;
  border-radius: var(--radius-pill);
  border: 1px solid;
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
}

.type-badge__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.type-badge--collibra {
  background: #f5f3ff;
  border-color: #ddd6fe;
  color: #6d28d9;
}

.type-badge--mariadb {
  background: #e0f2fe;
  border-color: #bae6fd;
  color: #0369a1;
}

.type-badge--postgresql {
  background: #e0e7ff;
  border-color: #c7d2fe;
  color: #4338ca;
}

.layer-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 8px;
  border-radius: var(--radius-pill);
  border: 1px solid;
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
}

.layer-badge--schema {
  background: #f8fafc;
  border-color: var(--border-strong);
  color: #475569;
}

.layer-badge--data {
  background: #ecfdf5;
  border-color: #a7f3d0;
  color: #047857;
}

.publish-cell {
  display: flex;
  align-items: center;
  gap: 9px;
}

.publish-label {
  min-width: 24px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-muted);
}

.publish-label.is-on {
  color: var(--success);
}

.icon-btn {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  margin-left: auto;
  border: 1px solid var(--border);
  border-radius: 9px;
  background: var(--surface);
  color: var(--text-muted);
  transition:
    background 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;
}

.icon-btn:hover {
  border-color: #c7d2fe;
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.table-footer {
  padding: 9px 14px;
  border-top: 1px solid var(--border);
  background: var(--surface-soft);
  font-size: 11.5px;
  color: var(--text-muted);
}

.table-skeleton {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
}

.table-skeleton__row {
  height: 40px;
  border-radius: 9px;
}

.table-state {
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

.table-state__icon {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--accent-soft);
  color: var(--accent);
}

.table-state__icon--error {
  background: var(--danger-soft);
  color: var(--danger);
}

.table-state__title {
  font-size: 15px;
  font-weight: 650;
  color: var(--text);
}

.table-state__text {
  max-width: 380px;
  line-height: 1.6;
}

.table-state__btn {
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

.table-state__btn:hover {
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
  .connectors-view {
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
}
</style>
