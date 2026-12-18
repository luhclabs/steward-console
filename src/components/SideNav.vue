<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ChevronDown,
  FileSearch,
  FileText,
  LayoutTemplate,
  ListChecks,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Plug,
  Plus,
  Server,
  Users,
} from 'lucide-vue-next'
import ExpertFormModal from '@/components/ExpertFormModal.vue'
import TaskFormModal from '@/components/TaskFormModal.vue'
import { useConsoleStore } from '@/stores/console'
import type { CreateExpertInput, CreateTaskInput } from '@/types'

const STORAGE_KEY = 'steward-console:sidebar-collapsed'

const route = useRoute()
const router = useRouter()
const store = useConsoleStore()

function readInitialCollapsed(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

const collapsed = ref(readInitialCollapsed())
const tasksCollapsed = ref(false)
const expertsCollapsed = ref(false)

function toggleTasksSection(): void {
  tasksCollapsed.value = !tasksCollapsed.value
}

function toggleExpertsSection(): void {
  expertsCollapsed.value = !expertsCollapsed.value
}

watch(collapsed, (value) => {
  try {
    window.localStorage.setItem(STORAGE_KEY, value ? '1' : '0')
  } catch {
    // Ignore storage failures (private browsing or full quota).
  }
})

const loading = computed(() => !store.initialized && !store.initError)

function toggleCollapsed(): void {
  collapsed.value = !collapsed.value
}

function isTaskActive(taskId: string): boolean {
  return route.name === 'task' && route.params.taskId === taskId
}

function isExpertActive(expertId: string): boolean {
  return route.name === 'expert' && route.params.expertId === expertId
}

const isTaskTemplatesActive = computed(() => route.name === 'task-templates')
const isConnectorsActive = computed(() => route.name === 'connectors')
const isMcpServersActive = computed(() => route.name === 'mcp-servers')

const showAddTaskModal = ref(false)
const savingTask = ref(false)
const taskFormError = ref<string | null>(null)

function openAddTaskModal(): void {
  if (collapsed.value) return
  taskFormError.value = null
  showAddTaskModal.value = true
}

function closeAddTaskModal(): void {
  if (savingTask.value) return
  showAddTaskModal.value = false
}

async function handleCreateTask(input: CreateTaskInput): Promise<void> {
  if (savingTask.value) return
  savingTask.value = true
  taskFormError.value = null
  try {
    const result = await store.createTask(input)
    showAddTaskModal.value = false
    await router.push({ name: 'task', params: { taskId: result.task.id } })
  } catch (error) {
    taskFormError.value = error instanceof Error ? error.message : 'Failed to create task.'
  } finally {
    savingTask.value = false
  }
}

const showAddExpertModal = ref(false)
const savingExpert = ref(false)
const expertFormError = ref<string | null>(null)

function openAddExpertModal(): void {
  if (collapsed.value) return
  expertFormError.value = null
  showAddExpertModal.value = true
}

function closeAddExpertModal(): void {
  if (savingExpert.value) return
  showAddExpertModal.value = false
}

async function handleCreateExpert(input: CreateExpertInput): Promise<void> {
  if (savingExpert.value) return
  savingExpert.value = true
  expertFormError.value = null
  try {
    const created = await store.addExpert(input)
    showAddExpertModal.value = false
    await router.push({ name: 'expert', params: { expertId: created.id } })
  } catch (error) {
    expertFormError.value = error instanceof Error ? error.message : 'Failed to create expert.'
  } finally {
    savingExpert.value = false
  }
}
</script>

<template>
  <aside class="side-nav" :class="{ 'is-collapsed': collapsed }" aria-label="Sidebar">
    <div class="side-nav__top">
      <span v-if="!collapsed" class="side-nav__eyebrow">Workspace</span>
      <button
        type="button"
        class="collapse-btn"
        :aria-label="collapsed ? 'Expand sidebar' : 'Collapse sidebar'"
        :aria-expanded="!collapsed"
        aria-controls="side-nav-sections"
        :title="collapsed ? 'Expand sidebar' : 'Collapse sidebar'"
        @click="toggleCollapsed"
      >
        <PanelLeftOpen v-if="collapsed" :size="17" />
        <PanelLeftClose v-else :size="17" />
      </button>
    </div>

    <div id="side-nav-sections" class="side-nav__sections">
      <section class="nav-section" aria-labelledby="nav-tasks-label">
        <div
          id="nav-tasks-label"
          class="nav-section__header"
          :title="collapsed ? 'Tasks' : undefined"
        >
          <button
            type="button"
            class="nav-section__toggle"
            :aria-expanded="!tasksCollapsed"
            aria-controls="nav-tasks-list"
            @click="toggleTasksSection"
          >
            <ListChecks :size="15" class="nav-section__icon" />
            <span class="nav-section__label">Tasks</span>
            <ChevronDown
              :size="13"
              class="nav-section__chevron"
              :class="{ 'is-collapsed': tasksCollapsed }"
              aria-hidden="true"
            />
          </button>
          <span class="nav-section__meta">
            <span v-if="!loading" class="nav-section__count">{{ store.tasks.length }}</span>
            <button
              v-if="!collapsed"
              type="button"
              class="nav-section__add"
              aria-label="Add task"
              title="Add task"
              @click="openAddTaskModal"
            >
              <Plus :size="14" :stroke-width="2.4" />
            </button>
          </span>
        </div>
        <nav v-show="!tasksCollapsed" id="nav-tasks-list" class="nav-list" aria-label="Tasks">
          <template v-if="loading">
            <span class="nav-skeleton skeleton"></span>
            <span class="nav-skeleton skeleton"></span>
          </template>
          <template v-else>
            <RouterLink
              v-for="task in store.tasks"
              :key="task.id"
              :to="`/tasks/${task.id}`"
              class="nav-item"
              :class="{
                'is-active': isTaskActive(task.id),
                'is-briefing': task.kind === 'briefing',
              }"
              :aria-current="isTaskActive(task.id) ? 'page' : undefined"
              :aria-label="collapsed ? task.title : undefined"
              :title="collapsed ? task.title : undefined"
            >
              <span
                class="nav-item__icon"
                :class="{ 'nav-item__icon--briefing': task.kind === 'briefing' }"
                aria-hidden="true"
              >
                <FileSearch
                  v-if="task.kind === 'schema-infering'"
                  :size="17"
                  :stroke-width="2"
                />
                <FileText
                  v-else-if="task.kind === 'briefing'"
                  :size="17"
                  :stroke-width="2"
                />
                <MessageSquare v-else :size="17" :stroke-width="2" />
              </span>
              <span class="nav-item__label">{{ task.title }}</span>
            </RouterLink>
            <p v-if="store.tasks.length === 0" class="nav-empty">No tasks yet</p>
          </template>
        </nav>
      </section>

      <section class="nav-section" aria-labelledby="nav-experts-label">
        <div
          id="nav-experts-label"
          class="nav-section__header"
          :title="collapsed ? 'Domain Experts' : undefined"
        >
          <button
            type="button"
            class="nav-section__toggle"
            :aria-expanded="!expertsCollapsed"
            aria-controls="nav-experts-list"
            @click="toggleExpertsSection"
          >
            <Users :size="15" class="nav-section__icon" />
            <span class="nav-section__label">Domain Experts</span>
            <ChevronDown
              :size="13"
              class="nav-section__chevron"
              :class="{ 'is-collapsed': expertsCollapsed }"
              aria-hidden="true"
            />
          </button>
          <span class="nav-section__meta">
            <span v-if="!loading" class="nav-section__count">{{ store.experts.length }}</span>
            <button
              v-if="!collapsed"
              type="button"
              class="nav-section__add"
              aria-label="Add domain expert"
              title="Add domain expert"
              @click="openAddExpertModal"
            >
              <Plus :size="14" :stroke-width="2.4" />
            </button>
          </span>
        </div>
        <nav v-show="!expertsCollapsed" id="nav-experts-list" class="nav-list" aria-label="Domain Experts">
          <template v-if="loading">
            <span class="nav-skeleton skeleton"></span>
            <span class="nav-skeleton skeleton"></span>
          </template>
          <template v-else>
            <RouterLink
              v-for="expert in store.experts"
              :key="expert.id"
              :to="`/experts/${expert.id}`"
              class="nav-item"
              :class="{ 'is-active': isExpertActive(expert.id) }"
              :aria-current="isExpertActive(expert.id) ? 'page' : undefined"
              :aria-label="collapsed ? expert.name : undefined"
              :title="collapsed ? expert.name : undefined"
            >
              <span class="nav-item__icon nav-item__icon--expert" aria-hidden="true">
                {{ expert.name.charAt(0).toUpperCase() }}
              </span>
              <span class="nav-item__label">{{ expert.name }}</span>
            </RouterLink>
            <p v-if="store.experts.length === 0" class="nav-empty">No experts available</p>
          </template>
        </nav>
      </section>

      <div class="nav-tab-wrap">
        <RouterLink
          to="/connectors"
          class="nav-item nav-item--connectors"
          :class="{ 'is-active': isConnectorsActive }"
          :aria-current="isConnectorsActive ? 'page' : undefined"
          :aria-label="collapsed ? 'Connector Metadata' : undefined"
          :title="collapsed ? 'Connector Metadata' : undefined"
        >
          <span class="nav-item__icon nav-item__icon--connector" aria-hidden="true">
            <Plug :size="17" :stroke-width="2" />
          </span>
          <span class="nav-item__label">Connector Metadata</span>
        </RouterLink>
        <RouterLink
          to="/mcp-servers"
          class="nav-item nav-item--mcp"
          :class="{ 'is-active': isMcpServersActive }"
          :aria-current="isMcpServersActive ? 'page' : undefined"
          :aria-label="collapsed ? 'MCP Server' : undefined"
          :title="collapsed ? 'MCP Server' : undefined"
        >
          <span class="nav-item__icon nav-item__icon--mcp" aria-hidden="true">
            <Server :size="17" :stroke-width="2" />
          </span>
          <span class="nav-item__label">MCP Server</span>
        </RouterLink>
        <RouterLink
          to="/task-templates"
          class="nav-item nav-item--templates"
          :class="{ 'is-active': isTaskTemplatesActive }"
          :aria-current="isTaskTemplatesActive ? 'page' : undefined"
          :aria-label="collapsed ? 'Task Templates' : undefined"
          :title="collapsed ? 'Task Templates' : undefined"
        >
          <span class="nav-item__icon nav-item__icon--template" aria-hidden="true">
            <LayoutTemplate :size="17" :stroke-width="2" />
          </span>
          <span class="nav-item__label">Task Templates</span>
        </RouterLink>
      </div>
    </div>

    <TaskFormModal
      v-if="showAddTaskModal"
      :experts="store.experts"
      :saving="savingTask"
      :error="taskFormError"
      @close="closeAddTaskModal"
      @submit="handleCreateTask"
    />

    <ExpertFormModal
      v-if="showAddExpertModal"
      :saving="savingExpert"
      :error="expertFormError"
      @close="closeAddExpertModal"
      @submit="handleCreateExpert"
    />
  </aside>
</template>

<style scoped>
.side-nav {
  --sidebar-expanded: 240px;
  --sidebar-collapsed: 68px;
  width: var(--sidebar-expanded);
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  padding: 12px 10px 16px;
  background: linear-gradient(180deg, #ffffff 0%, #fbfcfe 100%);
  border-right: 1px solid var(--border);
  overflow-y: auto;
  overflow-x: hidden;
  transition:
    width 0.24s cubic-bezier(0.4, 0, 0.2, 1),
    padding 0.24s cubic-bezier(0.4, 0, 0.2, 1);
}

.side-nav.is-collapsed {
  width: var(--sidebar-collapsed);
  padding-left: 10px;
  padding-right: 10px;
}

.side-nav__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 30px;
  padding: 0 6px;
  margin-bottom: 10px;
  flex-shrink: 0;
}

.side-nav.is-collapsed .side-nav__top {
  justify-content: center;
  padding: 0;
}

.side-nav__eyebrow {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  color: var(--text-subtle);
  white-space: nowrap;
}

.collapse-btn {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 1px solid transparent;
  border-radius: 9px;
  background: transparent;
  color: var(--text-muted);
  flex-shrink: 0;
  transition:
    background 0.16s ease,
    color 0.16s ease,
    transform 0.16s ease;
}

.collapse-btn:hover {
  background: var(--surface-muted);
  color: var(--text);
}

.collapse-btn:active {
  transform: scale(0.94);
}

.side-nav__sections {
  display: flex;
  flex-direction: column;
  gap: 14px;
  flex: 1;
}

.nav-section {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.nav-tab-wrap {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-top: auto;
  padding-top: 12px;
}

.side-nav.is-collapsed .nav-tab-wrap {
  border-top: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
  padding: 10px 0;
  margin: auto 0 -2px;
}

.nav-section__header {
  display: flex;
  align-items: center;
  gap: 5px;
  height: 24px;
  padding: 0 8px;
  margin-bottom: 2px;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: #8b95a7;
  white-space: nowrap;
}

.nav-section__toggle {
  display: flex;
  align-items: center;
  gap: 5px;
  flex: 0 1 auto;
  min-width: 0;
  height: 100%;
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  font: inherit;
  letter-spacing: inherit;
  text-transform: inherit;
  text-align: left;
  cursor: pointer;
  transition: color 0.15s ease;
}

.nav-section__toggle:hover {
  color: #5b667a;
}

.nav-section__icon {
  flex-shrink: 0;
}

.nav-section__label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.nav-section__chevron {
  flex-shrink: 0;
  color: #a3adbd;
  transition: transform 0.18s ease;
}

.nav-section__chevron.is-collapsed {
  transform: rotate(-90deg);
}

.nav-section__count {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 21px;
  height: 19px;
  padding: 0 7px;
  border-radius: var(--radius-pill);
  background: #f0f3f8;
  color: #7a8599;
  font-size: 10.5px;
  font-weight: 650;
  letter-spacing: 0;
}

.nav-section__meta {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.nav-section__meta .nav-section__count {
  margin-left: 0;
}

.nav-section__add {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border: 1px solid transparent;
  border-radius: 7px;
  background: transparent;
  color: var(--text-subtle);
  flex-shrink: 0;
  transition:
    background 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;
}

.nav-section__add:hover {
  background: var(--accent-soft);
  border-color: #c7d2fe;
  color: var(--accent-strong);
}

.side-nav.is-collapsed .nav-section__header {
  justify-content: center;
  padding: 0;
}

.side-nav.is-collapsed .nav-section__label,
.side-nav.is-collapsed .nav-section__count,
.side-nav.is-collapsed .nav-section__meta,
.side-nav.is-collapsed .nav-section__chevron {
  display: none;
}

.side-nav.is-collapsed .nav-section__toggle {
  justify-content: center;
}

.nav-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.nav-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 9px;
  height: 37px;
  padding: 0 9px;
  border-radius: 11px;
  color: #4b576a;
  font-size: 13.5px;
  font-weight: 560;
  white-space: nowrap;
  transition:
    background 0.16s ease,
    color 0.16s ease,
    box-shadow 0.16s ease,
    gap 0.24s ease;
}

.nav-item:hover {
  background: #f4f6fb;
  color: var(--text);
}

.nav-item.is-active {
  background: linear-gradient(135deg, #eef2ff 0%, #f5f3ff 100%);
  color: var(--accent-strong);
  font-weight: 650;
  box-shadow:
    inset 0 0 0 1px #dfe5ff,
    0 6px 14px -10px rgba(79, 70, 229, 0.45);
}

.nav-item.is-active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 11px;
  bottom: 11px;
  width: 3px;
  border-radius: 0 4px 4px 0;
  background: linear-gradient(180deg, #6366f1, #8b5cf6);
}

.nav-item__icon {
  display: grid;
  place-items: center;
  width: 25px;
  height: 25px;
  border-radius: 8px;
  flex-shrink: 0;
  color: var(--text-muted);
  transition:
    color 0.16s ease,
    background 0.16s ease,
    box-shadow 0.16s ease;
}

.nav-item:hover .nav-item__icon {
  color: var(--text-secondary);
}

.nav-item.is-active .nav-item__icon {
  color: var(--accent);
}

.nav-item__icon--briefing {
  color: var(--accent);
  background: rgba(79, 70, 229, 0.08);
}

.nav-item.is-active .nav-item__icon--briefing {
  background: #ffffff;
  box-shadow: 0 2px 6px rgba(79, 70, 229, 0.18);
}

.nav-item__icon--expert {
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-size: 11px;
  font-weight: 700;
}

.nav-item.is-active .nav-item__icon--expert {
  background: var(--accent);
  color: #ffffff;
  box-shadow: 0 4px 10px rgba(79, 70, 229, 0.28);
}

.nav-item__icon--template {
  background: #fff7ed;
  color: #d97706;
}

.nav-item:hover .nav-item__icon--template {
  color: #b45309;
}

.nav-item.is-active .nav-item__icon--template {
  background: #ffffff;
  color: #d97706;
  box-shadow: 0 2px 6px rgba(79, 70, 229, 0.18);
}

.nav-item__icon--connector {
  background: #ecfeff;
  color: #0891b2;
}

.nav-item:hover .nav-item__icon--connector {
  color: #0e7490;
}

.nav-item.is-active .nav-item__icon--connector {
  background: #ffffff;
  color: #0891b2;
  box-shadow: 0 2px 6px rgba(79, 70, 229, 0.18);
}

.nav-item__icon--mcp {
  background: #ecfdf5;
  color: #059669;
}

.nav-item:hover .nav-item__icon--mcp {
  color: #047857;
}

.nav-item.is-active .nav-item__icon--mcp {
  background: #ffffff;
  color: #059669;
  box-shadow: 0 2px 6px rgba(79, 70, 229, 0.18);
}

.nav-item__label {
  flex: 1 1 auto;
  min-width: 0;
  max-width: 176px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  opacity: 1;
  transition:
    opacity 0.14s ease,
    max-width 0.24s cubic-bezier(0.4, 0, 0.2, 1);
}

.side-nav.is-collapsed .nav-item {
  justify-content: center;
  padding: 0;
  height: 38px;
  gap: 0;
}

.side-nav.is-collapsed .nav-item.is-active::before {
  display: none;
}

.side-nav.is-collapsed .nav-item__label {
  max-width: 0;
  opacity: 0;
  pointer-events: none;
}

.nav-skeleton {
  height: 42px;
  border-radius: 12px;
}

.side-nav.is-collapsed .nav-skeleton {
  width: 44px;
  height: 44px;
  margin: 0 auto;
  border-radius: 12px;
}

.nav-empty {
  padding: 4px 8px;
  font-size: 12.5px;
  color: var(--text-subtle);
}

@media (max-width: 1024px) {
  .side-nav,
  .side-nav.is-collapsed {
    width: 100%;
    flex-direction: row;
    flex-wrap: wrap;
    gap: 14px 24px;
    padding: 14px 16px;
    border-right: none;
    border-bottom: 1px solid var(--border);
    overflow: visible;
    transition: none;
  }

  .side-nav__top {
    display: none;
  }

  .side-nav__sections {
    flex-direction: row;
    flex-wrap: wrap;
    gap: 12px 24px;
  }

  .nav-section {
    flex: 1 1 230px;
  }

  .nav-tab-wrap {
    flex: 0 0 auto;
    margin-top: 0;
    padding-top: 32px;
  }

  .side-nav.is-collapsed .nav-tab-wrap {
    border-top: none;
    border-bottom: none;
    padding: 32px 0 0;
    margin: 0;
  }

  .nav-section__header,
  .side-nav.is-collapsed .nav-section__header {
    justify-content: flex-start;
    padding: 0 8px;
    margin-bottom: 6px;
  }

  .side-nav.is-collapsed .nav-section__label {
    display: inline;
  }

  .side-nav.is-collapsed .nav-section__count {
    display: inline-flex;
  }

  .side-nav.is-collapsed .nav-section__chevron {
    display: block;
  }

  .side-nav.is-collapsed .nav-section__toggle {
    justify-content: flex-start;
  }

  .nav-list {
    flex-direction: row;
    flex-wrap: wrap;
    gap: 6px;
  }

  .side-nav.is-collapsed .nav-item {
    justify-content: flex-start;
    width: auto;
    height: 38px;
    padding: 0 12px;
    gap: 8px;
  }

  .side-nav.is-collapsed .nav-item.is-active::before {
    display: block;
  }

  .side-nav.is-collapsed .nav-item__label {
    max-width: 176px;
    opacity: 1;
  }

  .nav-skeleton,
  .side-nav.is-collapsed .nav-skeleton {
    width: 112px;
    height: 38px;
    margin: 0;
    border-radius: 10px;
  }
}
</style>
