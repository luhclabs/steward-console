<script setup lang="ts">
import { computed, onMounted, ref, type Component } from 'vue'
import { useRouter } from 'vue-router'
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  FileSpreadsheet,
  Flame,
  GitPullRequest,
  LayoutTemplate,
  Receipt,
  RotateCw,
  ShieldCheck,
  ShoppingCart,
  Workflow,
} from 'lucide-vue-next'
import TaskTemplateModal from '@/components/TaskTemplateModal.vue'
import { useConsoleStore } from '@/stores/console'
import type { TaskTemplate, TemplateRole } from '@/types'

const store = useConsoleStore()
const router = useRouter()

const selectedTemplate = ref<TaskTemplate | null>(null)
const creatingTask = ref(false)
const templateError = ref<string | null>(null)

const showSkeleton = computed(
  () => store.taskTemplatesLoading && !store.taskTemplatesLoaded,
)
const showError = computed(
  () => !store.taskTemplatesLoaded && Boolean(store.taskTemplatesError),
)

const templateIcons: Record<string, Component> = {
  'excel-generator': FileSpreadsheet,
  'invoice-settlement': Receipt,
  'meeting-coordinator': CalendarClock,
  'spark-job-generation': Flame,
  'boilerplate-change-request': GitPullRequest,
  'marketplace-procurement-manifest': ShoppingCart,
}

function iconFor(template: TaskTemplate): Component {
  return templateIcons[template.id] ?? LayoutTemplate
}

function roleLabel(role: TemplateRole): string {
  return role === 'technician' ? 'Technician' : 'Analyst'
}

function openTemplate(template: TaskTemplate): void {
  templateError.value = null
  selectedTemplate.value = template
}

function closeTemplateModal(): void {
  if (creatingTask.value) return
  templateError.value = null
  selectedTemplate.value = null
}

async function handleProceed(): Promise<void> {
  const template = selectedTemplate.value
  if (!template || creatingTask.value) return
  creatingTask.value = true
  templateError.value = null
  try {
    const result = await store.createTask({ templateId: template.id })
    selectedTemplate.value = null
    await router.push({ name: 'task', params: { taskId: result.task.id } })
  } catch (error) {
    templateError.value =
      error instanceof Error ? error.message : 'Failed to create task from template.'
  } finally {
    creatingTask.value = false
  }
}

function retryLoad(): void {
  void store.ensureTaskTemplates(true)
}

onMounted(() => {
  void store.ensureTaskTemplates()
})
</script>

<template>
  <div class="templates-view">
    <header class="page-head">
      <div class="page-head__title-group">
        <span class="page-head__icon" aria-hidden="true">
          <LayoutTemplate :size="21" />
        </span>
        <div>
          <p class="eyebrow">Agent Workflows</p>
          <h1>Task Templates</h1>
          <p class="page-head__subtitle">
            Reusable agent workflows for common company processes. Each template is driven by an
            agent that confirms your expected output and advances step by step, asking for
            deterministic inputs whenever needed.
          </p>
        </div>
      </div>
      <span class="admin-pill">
        <ShieldCheck :size="14" />
        Admin-maintained
      </span>
    </header>

    <div class="templates-banner panel">
      <span class="templates-banner__icon" aria-hidden="true">
        <Workflow :size="18" />
      </span>
      <div>
        <p class="templates-banner__title">How a task template works</p>
        <p class="templates-banner__text">
          A task template packages a proven agent workflow. Unlike a human-operated checklist, the
          agent drives the process: it confirms what you expect to produce, progresses through the
          workflow step by step, and requests deterministic inputs when a decision is required.
          Select a template to review who it is for, which systems you should know, and what it
          delivers.
        </p>
      </div>
    </div>

    <div v-if="showSkeleton" class="template-grid" aria-busy="true" aria-label="Loading task templates">
      <div v-for="item in 6" :key="item" class="template-card template-card--skeleton">
        <span class="skeleton template-skeleton__icon"></span>
        <span class="skeleton template-skeleton__title"></span>
        <span class="skeleton template-skeleton__line"></span>
        <span class="skeleton template-skeleton__line template-skeleton__line--short"></span>
        <span class="skeleton template-skeleton__meta"></span>
      </div>
    </div>

    <div v-else-if="showError" class="state-panel panel" role="alert">
      <span class="state-panel__icon state-panel__icon--error" aria-hidden="true">
        <AlertCircle :size="22" />
      </span>
      <p class="state-panel__title">Unable to load task templates</p>
      <p class="state-panel__text">{{ store.taskTemplatesError }}</p>
      <button type="button" class="state-panel__btn" @click="retryLoad">
        <RotateCw :size="14" />
        Retry
      </button>
    </div>

    <div v-else-if="store.taskTemplates.length === 0" class="state-panel panel">
      <span class="state-panel__icon" aria-hidden="true">
        <LayoutTemplate :size="22" />
      </span>
      <p class="state-panel__title">No task templates available</p>
      <p class="state-panel__text">
        Templates are curated by administrators. Check back once a workflow has been published.
      </p>
    </div>

    <template v-else>
      <div class="template-grid">
        <button
          v-for="(template, index) in store.taskTemplates"
          :key="template.id"
          type="button"
          class="template-card"
          :aria-label="`View ${template.name} template guide`"
          @click="openTemplate(template)"
        >
          <div class="template-card__top">
            <span
              class="template-card__icon"
              :class="`template-card__icon--tone-${(index % 4) + 1}`"
              aria-hidden="true"
            >
              <component :is="iconFor(template)" :size="21" />
            </span>
            <span class="role-badge" :class="`role-badge--${template.role}`">
              {{ roleLabel(template.role) }}
            </span>
          </div>

          <div class="template-card__body">
            <p class="template-card__category">{{ template.category }}</p>
            <h2 class="template-card__name">{{ template.name }}</h2>
            <p class="template-card__tagline">{{ template.tagline }}</p>
          </div>

          <div class="template-card__footer">
            <span class="template-card__meta">
              {{ template.systems.length }} systems · {{ template.deliverables.length }} deliverables
            </span>
            <span class="template-card__action">
              View guide
              <ArrowRight :size="14" />
            </span>
          </div>
        </button>
      </div>

      <p class="templates-footnote">
        {{ store.taskTemplates.length }} templates · Look for the
        <LayoutTemplate :size="13" />
        Task Templates tab in the sidebar to return anytime.
      </p>
    </template>

    <TaskTemplateModal
      v-if="selectedTemplate"
      :template="selectedTemplate"
      :saving="creatingTask"
      :error="templateError"
      @close="closeTemplateModal"
      @proceed="handleProceed"
    />
  </div>
</template>

<style scoped>
.templates-view {
  flex: 1;
  min-width: 0;
  min-height: 0;
  width: 100%;
  padding: 0 4px 6px 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
  overflow-y: auto;
}

.page-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.page-head__title-group {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  min-width: 0;
}

.page-head__icon {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 13px;
  background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%);
  color: #fff;
  flex-shrink: 0;
  box-shadow: 0 8px 18px -8px rgba(79, 70, 229, 0.5);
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
  max-width: 740px;
  font-size: 13px;
  line-height: 1.55;
  color: var(--text-muted);
}

.admin-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 27px;
  padding: 0 10px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--accent-soft-strong);
  background: rgba(255, 255, 255, 0.78);
  color: var(--accent-strong);
  font-size: 11.5px;
  font-weight: 650;
  white-space: nowrap;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
}

.templates-banner {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  border-color: #dde4fb;
  background: linear-gradient(135deg, #f7f9ff 0%, #fcfbff 100%);
}

.templates-banner__icon {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 9px;
  background: #ffffff;
  color: var(--accent);
  border: 1px solid #dfe5ff;
  box-shadow: 0 4px 10px -6px rgba(79, 70, 229, 0.35);
  flex-shrink: 0;
}

.templates-banner__title {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--text);
}

.templates-banner__text {
  margin-top: 3px;
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--text-secondary);
}

.template-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
  gap: 12px;
}

.template-card {
  display: flex;
  flex-direction: column;
  gap: 11px;
  min-height: 194px;
  padding: 15px;
  border: 1px solid var(--border);
  border-radius: 15px;
  background: linear-gradient(180deg, #ffffff 0%, #fdfefe 100%);
  text-align: left;
  box-shadow: var(--shadow-xs);
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease,
    border-color 0.18s ease;
}

.template-card:hover {
  transform: translateY(-2px);
  border-color: #c9d4fb;
  box-shadow: 0 16px 32px -18px rgba(79, 70, 229, 0.35);
}

.template-card:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.template-card__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.template-card__icon {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 11px;
  flex-shrink: 0;
}

.template-card__icon--tone-1 {
  background: #eef2ff;
  color: #4f46e5;
}

.template-card__icon--tone-2 {
  background: #ecfeff;
  color: #0891b2;
}

.template-card__icon--tone-3 {
  background: #f3e8ff;
  color: #9333ea;
}

.template-card__icon--tone-4 {
  background: #ecfdf5;
  color: #059669;
}

.template-card__body {
  flex: 1;
}

.template-card__category {
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: var(--text-subtle);
}

.template-card__name {
  margin-top: 4px;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: -0.015em;
  line-height: 1.32;
  color: var(--text);
}

.template-card__tagline {
  margin-top: 4px;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--text-muted);
}

.template-card__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px dashed var(--border);
}

.template-card__meta {
  font-size: 11px;
  color: var(--text-subtle);
}

.template-card__action {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  font-weight: 650;
  color: var(--accent);
  white-space: nowrap;
}

.template-card:hover .template-card__action svg {
  transform: translateX(2px);
}

.template-card__action svg {
  transition: transform 0.16s ease;
}

.role-badge {
  display: inline-flex;
  align-items: center;
  height: 23px;
  padding: 0 9px;
  border-radius: var(--radius-pill);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.01em;
  white-space: nowrap;
}

.role-badge--technician {
  background: #ecfeff;
  color: #0e7490;
  border: 1px solid #a5f3fc;
}

.role-badge--analyst {
  background: #f3e8ff;
  color: #7e22ce;
  border: 1px solid #d8b4fe;
}

.template-card--skeleton {
  pointer-events: none;
  gap: 12px;
}

.template-skeleton__icon {
  width: 38px;
  height: 38px;
  border-radius: 11px;
}

.template-skeleton__title {
  width: 68%;
  height: 18px;
}

.template-skeleton__line {
  width: 100%;
  height: 12px;
}

.template-skeleton__line--short {
  width: 76%;
}

.template-skeleton__meta {
  width: 45%;
  height: 11px;
  margin-top: auto;
}

.state-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 34px 20px;
  text-align: center;
}

.state-panel__icon {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 14px;
  background: var(--surface-muted);
  color: var(--text-muted);
}

.state-panel__icon--error {
  background: var(--danger-soft);
  color: var(--danger);
}

.state-panel__title {
  margin-top: 6px;
  font-size: 15px;
  font-weight: 700;
  color: var(--text);
}

.state-panel__text {
  max-width: 420px;
  font-size: 13px;
  line-height: 1.55;
  color: var(--text-muted);
}

.state-panel__btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  height: 34px;
  padding: 0 14px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-pill);
  background: var(--surface);
  color: var(--text-secondary);
  font-size: 12.5px;
  font-weight: 600;
}

.state-panel__btn:hover {
  background: var(--surface-muted);
  color: var(--text);
}

.templates-footnote {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  flex-wrap: wrap;
  font-size: 12px;
  color: var(--text-subtle);
}

@media (max-width: 820px) {
  .templates-view {
    padding-right: 0;
    overflow: visible;
  }

  .template-grid {
    grid-template-columns: 1fr;
  }
}
</style>
