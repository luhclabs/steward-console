<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Database,
  GitBranch,
  Layers,
  Loader2,
  MessageSquare,
  MessageSquarePlus,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  Table2,
  Trash2,
} from 'lucide-vue-next'
import { studioApi } from '@/api/studioApi'
import {
  ensureWorkflowTrace,
  getDemoPresetsForWorkspace,
  type DemoPromptPreset,
} from '@/api/mock/sandboxFixtures'
import { streamTraceWorkflowEvents } from '@/api/mock/sandboxEngine'
import NewSessionModal, {
  type NewSessionSelection,
} from '@/components/sandbox/NewSessionModal.vue'
import WorkflowPipelineStepper from '@/components/sandbox/WorkflowPipelineStepper.vue'
import { useOntologyStore } from '@/stores/ontology'
import type {
  RecalledElement,
  ResolvedBindingSummary,
  SandboxDryRun,
  SandboxLoopIteration,
  SandboxMode,
  SandboxProcessLogEntry,
  SandboxQueryAnalysis,
  SandboxSecurityGuardrail,
  SandboxSession,
  SandboxStreamEvent,
  SandboxTrace,
  SandboxWorkflowStage,
  SandboxWorkflowStageId,
  SandboxWorkflowTrace,
  SqlValidationResult,
} from '@shared'

interface LiveExecutionState {
  traceId: string
  question: string
  mode: SandboxMode
  retrievalSource: string
  stages: SandboxWorkflowStage[]
  logs: SandboxProcessLogEntry[]
  queryAnalysis: SandboxQueryAnalysis | null
  recalled: RecalledElement[]
  bindings: ResolvedBindingSummary | null
  loopIterations: SandboxLoopIteration[]
  currentSql: string
  sqlDialect: string
  guardrail: SandboxSecurityGuardrail | null
  validation: SqlValidationResult | null
  dryRun: SandboxDryRun | null
  isReplay: boolean
}

function createInitialStages(): SandboxWorkflowStage[] {
  return [
    { id: 'queries', label: 'Queries', status: 'pending', durationMs: 0, summary: 'Waiting…', attempt: 1 },
    { id: 'semantic_fetch', label: 'Semantic Fetch', status: 'pending', durationMs: 0, summary: 'Waiting…', attempt: 1 },
    { id: 'loop', label: 'Loop', status: 'pending', durationMs: 0, summary: 'Waiting…', attempt: 1 },
    { id: 'generate_sql', label: 'Generate SQL', status: 'pending', durationMs: 0, summary: 'Waiting…', attempt: 1 },
    { id: 'security_guardrail', label: 'Security Guardrail', status: 'pending', durationMs: 0, summary: 'Waiting…', attempt: 1 },
    { id: 'sql_validation', label: 'SQL Validation', status: 'pending', durationMs: 0, summary: 'Waiting…', attempt: 1 },
    { id: 'dry_run', label: 'Dry Run', status: 'pending', durationMs: 0, summary: 'Waiting…', attempt: 1 },
  ]
}

const ontologyStore = useOntologyStore()

const selectedWorkspaceId = ref('')
const mode = ref<SandboxMode>('draft')
const question = ref('')
const running = ref(false)
const error = ref<string | null>(null)
const sessions = ref<SandboxSession[]>([])
const activeSessionId = ref<string | null>(null)
const activeTraceId = ref<string | null>(null)
const activeStageId = ref<SandboxWorkflowStageId | null>(null)
const selectedAttempt = ref<number>(1)
const copiedSql = ref(false)
const showExplain = ref(false)
const showNewSessionModal = ref(false)
const creatingSession = ref(false)
const liveState = ref<LiveExecutionState | null>(null)
const composerInputRef = ref<HTMLInputElement | null>(null)

function createCollapsedStages(): Record<SandboxWorkflowStageId, boolean> {
  return {
    queries: false,
    semantic_fetch: false,
    loop: false,
    generate_sql: false,
    security_guardrail: false,
    sql_validation: false,
    dry_run: false,
  }
}

const expandedStages = ref<Record<SandboxWorkflowStageId, boolean>>(createCollapsedStages())

function toggleStage(stageId: SandboxWorkflowStageId): void {
  expandedStages.value = {
    ...expandedStages.value,
    [stageId]: !expandedStages.value[stageId],
  }
}

function collapseAllStages(): void {
  expandedStages.value = createCollapsedStages()
}

function workspaceNameById(wsId: string): string {
  return ontologyStore.workspaces.find((w) => w.id === wsId)?.name ?? wsId
}

function sessionVersionLabel(session: SandboxSession): string {
  if (session.versionLabel) return session.versionLabel
  if (session.mode === 'published') {
    const ws = ontologyStore.workspaces.find((w) => w.id === session.workspaceId)
    if (ws?.activeVersionNumber) return `v${ws.activeVersionNumber}`
    return 'Published'
  }
  return 'Draft'
}

let activeAbort: AbortController | null = null

const demoPresets = computed(() => getDemoPresetsForWorkspace(selectedWorkspaceId.value))

const activeSession = computed(
  () => sessions.value.find((s) => s.id === activeSessionId.value) ?? null,
)

const activeTrace = computed<SandboxTrace | null>(() => {
  const sess = activeSession.value
  if (!sess || sess.traces.length === 0) return null
  if (activeTraceId.value) {
    const found = sess.traces.find((t) => t.id === activeTraceId.value)
    if (found) return found
  }
  return sess.traces[sess.traces.length - 1]
})

const resolvedWorkflow = computed<SandboxWorkflowTrace | null>(() => {
  if (!activeTrace.value) return null
  return ensureWorkflowTrace(activeTrace.value)
})

// Unified view state: renders live streaming execution while running/replaying, or the selected completed trace
const displayStages = computed<SandboxWorkflowStage[]>(() => {
  if (liveState.value) return liveState.value.stages
  return resolvedWorkflow.value?.stages ?? createInitialStages()
})

const displayLogs = computed<SandboxProcessLogEntry[]>(() => {
  if (liveState.value) return liveState.value.logs
  return resolvedWorkflow.value?.processLogs ?? []
})

const displayQuestion = computed(() => {
  if (liveState.value) return liveState.value.question
  return activeTrace.value?.question ?? ''
})

const displayRetrievalSource = computed(() => {
  if (liveState.value) return liveState.value.retrievalSource
  return activeTrace.value?.retrievalSource ?? ''
})

const displayMode = computed<SandboxMode>(() => {
  if (liveState.value) return liveState.value.mode
  return activeTrace.value?.mode ?? mode.value
})

const displayQueryAnalysis = computed(() => {
  if (liveState.value) return liveState.value.queryAnalysis
  return resolvedWorkflow.value?.queryAnalysis ?? null
})

const displayRecalled = computed(() => {
  if (liveState.value) return liveState.value.recalled
  return activeTrace.value?.stage1Recalled ?? []
})

const displayBindings = computed(() => {
  if (liveState.value) return liveState.value.bindings
  return activeTrace.value?.stage2Bindings ?? null
})

const displayIterations = computed(() => {
  if (liveState.value) return liveState.value.loopIterations
  return resolvedWorkflow.value?.loopIterations ?? []
})

const displayMaxIterations = computed(() => resolvedWorkflow.value?.maxIterations ?? 3)

const displaySqlDialect = computed(() => {
  if (liveState.value) return liveState.value.sqlDialect
  return resolvedWorkflow.value?.sqlDialect ?? 'PostgreSQL'
})

const displaySql = computed(() => {
  if (liveState.value) return liveState.value.currentSql
  const iters = displayIterations.value
  const matched = iters.find((i) => i.iteration === selectedAttempt.value)
  if (matched) return matched.candidateSql
  return activeTrace.value?.stage3Sql ?? ''
})

const displayGuardrail = computed(() => {
  if (liveState.value) return liveState.value.guardrail
  return resolvedWorkflow.value?.securityGuardrail ?? null
})

const displayValidation = computed(() => {
  if (liveState.value) return liveState.value.validation
  return activeTrace.value?.stage4Validation ?? null
})

const displayDryRun = computed(() => {
  if (liveState.value) return liveState.value.dryRun
  return resolvedWorkflow.value?.dryRun ?? null
})

const displayTotalDuration = computed(() => {
  if (liveState.value) {
    return liveState.value.stages.reduce((sum, s) => sum + s.durationMs, 0)
  }
  return resolvedWorkflow.value?.totalDurationMs ?? 0
})

const showWorkflowView = computed(() => Boolean(liveState.value || activeTrace.value))

const isMissingPublishedReleaseError = computed(() =>
  Boolean(error.value && /No SYNCED OpenMetadata release exists/i.test(error.value)),
)

function cancelActiveRun(): void {
  if (activeAbort) {
    activeAbort.abort()
    activeAbort = null
  }
  running.value = false
  liveState.value = null
}

function selectSession(session: SandboxSession): void {
  if (running.value) cancelActiveRun()
  activeSessionId.value = session.id
  selectedWorkspaceId.value = session.workspaceId
  mode.value = session.mode
  error.value = null
  collapseAllStages()
  if (session.traces.length > 0) {
    const latest = session.traces[session.traces.length - 1]
    activeTraceId.value = latest.id
    const wf = ensureWorkflowTrace(latest)
    selectedAttempt.value = Math.max(1, wf.loopIterations.length)
  } else {
    activeTraceId.value = null
    selectedAttempt.value = 1
  }
}

function selectTurn(trace: SandboxTrace): void {
  if (running.value) cancelActiveRun()
  activeTraceId.value = trace.id
  collapseAllStages()
  const wf = ensureWorkflowTrace(trace)
  selectedAttempt.value = Math.max(1, wf.loopIterations.length)
}

async function loadSessions(preserveSessionId?: string | null): Promise<void> {
  const wsIds = ontologyStore.workspaces.map((w) => w.id)
  if (wsIds.length === 0) {
    sessions.value = []
    activeSessionId.value = null
    activeTraceId.value = null
    return
  }
  try {
    const lists = await Promise.all(
      wsIds.map((id) => studioApi.listSandboxSessions(id).catch(() => [] as SandboxSession[])),
    )
    const merged = lists
      .flat()
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    sessions.value = merged
    if (preserveSessionId && merged.some((s) => s.id === preserveSessionId)) {
      const target = merged.find((s) => s.id === preserveSessionId)!
      activeSessionId.value = target.id
      selectedWorkspaceId.value = target.workspaceId
      mode.value = target.mode
      if (target.traces.length > 0) {
        const latest = target.traces[target.traces.length - 1]
        activeTraceId.value = latest.id
        selectedAttempt.value = Math.max(1, ensureWorkflowTrace(latest).loopIterations.length)
      } else {
        activeTraceId.value = null
      }
    } else if (merged.length > 0) {
      const preferred =
        (selectedWorkspaceId.value
          ? merged.find((s) => s.workspaceId === selectedWorkspaceId.value)
          : null) ?? merged[0]
      selectSession(preferred)
    } else {
      activeSessionId.value = null
      activeTraceId.value = null
    }
  } catch {
    sessions.value = []
    activeSessionId.value = null
    activeTraceId.value = null
  }
}

function openNewSessionModal(): void {
  if (ontologyStore.workspaces.length === 0) return
  if (!ontologyStore.workspaces.some((w) => w.id === selectedWorkspaceId.value)) {
    selectedWorkspaceId.value = ontologyStore.workspaces[0].id
  }
  error.value = null
  showNewSessionModal.value = true
  void ontologyStore.loadWorkspaces()
}

async function handleCreateNewSession(selection: NewSessionSelection): Promise<void> {
  if (running.value) cancelActiveRun()
  creatingSession.value = true
  error.value = null
  try {
    const created = await studioApi.createSandboxSession({
      workspaceId: selection.workspaceId,
      mode: selection.mode,
      versionId: selection.versionId,
      versionLabel: selection.versionLabel,
    })
    showNewSessionModal.value = false
    sessions.value = [created, ...sessions.value]
    activeSessionId.value = created.id
    selectedWorkspaceId.value = created.workspaceId
    mode.value = created.mode
    activeTraceId.value = null
    question.value = ''
    selectedAttempt.value = 1
    await nextTick()
    composerInputRef.value?.focus()
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Failed to create a new evaluation session.'
  } finally {
    creatingSession.value = false
  }
}

async function deleteSession(session: SandboxSession): Promise<void> {
  if (running.value && activeSessionId.value === session.id) cancelActiveRun()
  try {
    await studioApi.deleteSandboxSession(session.workspaceId, session.id)
    sessions.value = sessions.value.filter((s) => s.id !== session.id)
    if (activeSessionId.value === session.id) {
      if (sessions.value.length > 0) {
        selectSession(sessions.value[0])
      } else {
        activeSessionId.value = null
        activeTraceId.value = null
      }
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Failed to delete session.'
  }
}

function handleStreamEvent(ev: SandboxStreamEvent): void {
  if (!liveState.value) return
  const live = liveState.value

  switch (ev.type) {
    case 'run_started':
      live.traceId = ev.traceId
      live.retrievalSource = ev.retrievalSource
      break
    case 'stage_update': {
      const idx = live.stages.findIndex((s) => s.id === ev.stage.id)
      if (idx >= 0) {
        live.stages.splice(idx, 1, { ...ev.stage })
      }
      if (ev.stage.status === 'running' || ev.stage.status === 'retrying') {
        activeStageId.value = ev.stage.id
      }
      break
    }
    case 'log_entry':
      if (!live.logs.some((l) => l.id === ev.entry.id)) {
        live.logs.push(ev.entry)
      }
      break
    case 'query_analyzed':
      live.queryAnalysis = ev.queryAnalysis
      break
    case 'semantic_fetched':
      live.recalled = ev.recalled
      live.bindings = ev.bindings
      break
    case 'iteration_update': {
      const idx = live.loopIterations.findIndex((i) => i.iteration === ev.iteration.iteration)
      if (idx >= 0) live.loopIterations.splice(idx, 1, ev.iteration)
      else live.loopIterations.push(ev.iteration)
      selectedAttempt.value = ev.iteration.iteration
      break
    }
    case 'sql_generated':
      live.currentSql = ev.sql
      live.sqlDialect = ev.dialect
      selectedAttempt.value = ev.attempt
      break
    case 'guardrail_evaluated':
      live.guardrail = ev.guardrail
      break
    case 'sql_validated':
      live.validation = ev.validation
      break
    case 'dry_run_completed':
      live.dryRun = ev.dryRun
      break
    case 'error':
      error.value = ev.message
      break
    case 'run_completed':
      break
  }
}

async function runQuery(overrideQuestion?: string, overrideMode?: SandboxMode): Promise<void> {
  const promptText = (overrideQuestion ?? question.value).trim()
  if (!selectedWorkspaceId.value || !promptText || running.value) return

  if (overrideMode) mode.value = overrideMode
  if (overrideQuestion !== undefined) question.value = overrideQuestion

  error.value = null
  collapseAllStages()

  // Ensure there is an active session before running
  if (!activeSessionId.value) {
    const created = await studioApi.createSandboxSession({
      workspaceId: selectedWorkspaceId.value,
      mode: mode.value,
    })
    sessions.value = [created, ...sessions.value]
    activeSessionId.value = created.id
  }

  const targetWorkspaceId = activeSession.value?.workspaceId || selectedWorkspaceId.value
  const targetSessionId = activeSessionId.value!
  const targetVersionId = activeSession.value?.versionId ?? null
  const ctrl = new AbortController()
  activeAbort = ctrl
  running.value = true

  liveState.value = {
    traceId: 'pending',
    question: promptText,
    mode: mode.value,
    retrievalSource:
      mode.value === 'published'
        ? `OpenMetadata Published (${activeSession.value ? sessionVersionLabel(activeSession.value) : 'Published'})`
        : `Studio Draft (${workspaceNameById(targetWorkspaceId)})`,
    stages: createInitialStages(),
    logs: [],
    queryAnalysis: null,
    recalled: [],
    bindings: null,
    loopIterations: [],
    currentSql: '',
    sqlDialect: 'PostgreSQL',
    guardrail: null,
    validation: null,
    dryRun: null,
    isReplay: false,
  }

  try {
    const completed = await studioApi.streamSandboxQuery(
      {
        workspaceId: targetWorkspaceId,
        sessionId: targetSessionId,
        mode: mode.value,
        versionId: targetVersionId,
        question: promptText,
      },
      handleStreamEvent,
      ctrl.signal,
    )

    if (completed) {
      question.value = ''
      await loadSessions(targetSessionId)
      activeTraceId.value = completed.id
      const wf = ensureWorkflowTrace(completed)
      selectedAttempt.value = Math.max(1, wf.loopIterations.length)
    }
  } catch (err) {
    if ((err as Error)?.name !== 'AbortError') {
      error.value = err instanceof Error ? err.message : 'Failed to run NL2SQL verification.'
    }
  } finally {
    if (activeAbort === ctrl) activeAbort = null
    running.value = false
    liveState.value = null
  }
}

async function replayActiveTrace(): Promise<void> {
  const trace = activeTrace.value
  if (!trace || running.value) return

  error.value = null
  const ctrl = new AbortController()
  activeAbort = ctrl
  running.value = true

  const hydratedTrace: SandboxTrace = {
    ...trace,
    workflow: ensureWorkflowTrace(trace),
  }

  liveState.value = {
    traceId: trace.id,
    question: trace.question,
    mode: trace.mode,
    retrievalSource: trace.retrievalSource,
    stages: createInitialStages(),
    logs: [],
    queryAnalysis: null,
    recalled: [],
    bindings: null,
    loopIterations: [],
    currentSql: '',
    sqlDialect: hydratedTrace.workflow!.sqlDialect,
    guardrail: null,
    validation: null,
    dryRun: null,
    isReplay: true,
  }

  const wait = (ms: number, sig?: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
      if (sig?.aborted) {
        reject(new DOMException('Aborted', 'AbortError'))
        return
      }
      const timer = setTimeout(resolve, ms)
      sig?.addEventListener(
        'abort',
        () => {
          clearTimeout(timer)
          reject(new DOMException('Aborted', 'AbortError'))
        },
        { once: true },
      )
    })

  try {
    await streamTraceWorkflowEvents(hydratedTrace, handleStreamEvent, wait, ctrl.signal, 1)
  } catch (err) {
    if ((err as Error)?.name !== 'AbortError') {
      error.value = err instanceof Error ? err.message : 'Replay interrupted.'
    }
  } finally {
    if (activeAbort === ctrl) activeAbort = null
    running.value = false
    liveState.value = null
  }
}

function runDemoPreset(preset: DemoPromptPreset): void {
  void runQuery(preset.question, activeSession.value?.mode ?? preset.recommendedMode)
}

function switchToDraftAndRetry(): void {
  mode.value = 'draft'
  error.value = null
  if (question.value.trim()) {
    void runQuery(question.value.trim(), 'draft')
  }
}

function scrollToStage(stageId: SandboxWorkflowStageId): void {
  activeStageId.value = stageId
  expandedStages.value = {
    ...expandedStages.value,
    [stageId]: true,
  }
  void nextTick(() => {
    const el = document.getElementById(`stage-${stageId}`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  })
}

async function copySql(): Promise<void> {
  if (!displaySql.value) return
  try {
    await navigator.clipboard.writeText(displaySql.value)
    copiedSql.value = true
    setTimeout(() => {
      copiedSql.value = false
    }, 1600)
  } catch {
    // ignore clipboard restrictions in headless tests
  }
}

function sessionStatusBadge(session: SandboxSession): { label: string; cls: string } {
  if (session.traces.length === 0) return { label: 'New', cls: 'status-pill--neutral' }
  const latest = session.traces[session.traces.length - 1]
  const wf = ensureWorkflowTrace(latest)
  if (wf.securityGuardrail.verdict === 'blocked') {
    return { label: 'Blocked', cls: 'status-pill--err' }
  }
  if (wf.loopIterations.length > 1 && latest.stage4Validation.valid) {
    return { label: 'Auto-Repaired', cls: 'status-pill--warn' }
  }
  if (latest.stage4Validation.valid) {
    return { label: 'Verified', cls: 'status-pill--ok' }
  }
  return { label: 'Issues', cls: 'status-pill--err' }
}

function formatCellValue(colName: string, val: unknown): string {
  if (val === null || val === undefined) return '—'
  if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE'
  if (typeof val === 'number') {
    const lower = colName.toLowerCase()
    if (
      lower.includes('usd') ||
      lower.includes('principal') ||
      lower.includes('amount') ||
      lower.includes('paid') ||
      lower.includes('volume')
    ) {
      return `$${val.toLocaleString('en-US', { maximumFractionDigits: 2 })}`
    }
    if (lower.includes('pct') || lower.includes('rate')) return `${val}%`
    return val.toLocaleString('en-US')
  }
  return String(val)
}

onMounted(async () => {
  await ontologyStore.loadWorkspaces()
  const preferredId = ontologyStore.activeWorkspace?.id
  const validPreferred =
    preferredId && ontologyStore.workspaces.some((w) => w.id === preferredId)
      ? preferredId
      : null
  if (!selectedWorkspaceId.value || !ontologyStore.workspaces.some((w) => w.id === selectedWorkspaceId.value)) {
    selectedWorkspaceId.value = validPreferred ?? ontologyStore.workspaces[0]?.id ?? ''
  }
  await loadSessions()
})

onBeforeUnmount(() => {
  cancelActiveRun()
})
</script>

<template>
  <section class="sandbox-view">
    <div class="sandbox-grid">
      <!-- Left Sidebar: Evaluation Sessions -->
      <aside class="panel sessions-pane" aria-label="Evaluation sessions">
        <header class="pane-head">
          <div class="pane-head__title">
            <MessageSquare :size="14" />
            <h3>Sessions ({{ sessions.length }})</h3>
          </div>
          <button
            type="button"
            class="new-session-btn"
            :disabled="ontologyStore.workspaces.length === 0"
            @click="openNewSessionModal"
          >
            <Plus :size="13" />
            New Session
          </button>
        </header>

        <div class="sessions-list">
          <div v-if="sessions.length === 0" class="empty-sessions">
            <MessageSquarePlus :size="20" class="empty-sessions__icon" />
            <p class="empty-hint">No sessions yet.</p>
          </div>

          <div
            v-for="sess in sessions"
            :key="sess.id"
            class="session-row"
            :class="{ 'is-selected': activeSessionId === sess.id }"
            role="button"
            tabindex="0"
            @click="selectSession(sess)"
            @keydown.enter.prevent="selectSession(sess)"
          >
            <div class="session-row__top">
              <span class="ws-pill" :title="workspaceNameById(sess.workspaceId)">
                <Layers :size="10" />
                {{ workspaceNameById(sess.workspaceId) }}
              </span>
              <span
                class="ver-pill"
                :class="sess.mode === 'published' ? 'ver-pill--published' : 'ver-pill--draft'"
              >
                {{ sessionVersionLabel(sess) }}
              </span>
              <span class="status-pill" :class="sessionStatusBadge(sess).cls">
                {{ sessionStatusBadge(sess).label }}
              </span>
              <button
                type="button"
                class="session-del-btn"
                title="Delete session"
                aria-label="Delete session"
                @click.stop="deleteSession(sess)"
              >
                <Trash2 :size="12" />
              </button>
            </div>

            <p class="session-title">{{ sess.title }}</p>

            <div class="session-row__meta">
              <span class="turn-count">
                {{ sess.traces.length }} {{ sess.traces.length === 1 ? 'turn' : 'turns' }}
              </span>
              <span v-for="tag in sess.tags.slice(0, 2)" :key="tag" class="session-tag">
                {{ tag }}
              </span>
            </div>
          </div>
        </div>
      </aside>

      <!-- Right Main Workbench -->
      <div class="trace-pane">
        <!-- Minimal empty state before user starts a session -->
        <div v-if="!activeSession" class="no-session-empty panel">
          <MessageSquarePlus :size="24" class="no-session-empty__icon" />
          <p class="no-session-empty__title">Start asking data</p>
          <p class="no-session-empty__sub">
            Click New Session to choose a workspace and version.
          </p>
          <button
            type="button"
            class="btn-primary no-session-empty__btn"
            :disabled="ontologyStore.workspaces.length === 0"
            @click="openNewSessionModal"
          >
            <Plus :size="14" />
            New Session
          </button>
        </div>

        <!-- Composer & Session Turn Bar -->
        <form v-else class="composer panel" @submit.prevent="runQuery()">
          <div v-if="activeSession" class="session-bar">
            <div class="session-bar__left">
              <strong class="session-bar__title">{{ activeSession.title }}</strong>
              <span class="ws-pill">
                <Layers :size="11" />
                {{ workspaceNameById(activeSession.workspaceId) }}
              </span>
              <span
                class="ver-pill"
                :class="activeSession.mode === 'published' ? 'ver-pill--published' : 'ver-pill--draft'"
              >
                {{ sessionVersionLabel(activeSession) }}
              </span>
              <span class="session-bar__count">
                {{ activeSession.traces.length }}
                {{ activeSession.traces.length === 1 ? 'query' : 'queries' }}
              </span>
            </div>

            <div class="session-bar__right">
              <div v-if="activeSession.traces.length > 1" class="turn-tabs" role="tablist">
                <button
                  v-for="(tr, idx) in activeSession.traces"
                  :key="tr.id"
                  type="button"
                  role="tab"
                  class="turn-tab"
                  :class="{ 'is-active': activeTrace?.id === tr.id }"
                  @click="selectTurn(tr)"
                >
                  <span
                    class="turn-dot"
                    :class="
                      ensureWorkflowTrace(tr).securityGuardrail.verdict === 'blocked'
                        ? 'is-blocked'
                        : tr.stage4Validation.valid
                          ? 'is-ok'
                          : 'is-err'
                    "
                  />
                  Turn {{ idx + 1 }}
                </button>
              </div>

              <button
                v-if="activeTrace && !running"
                type="button"
                class="replay-btn"
                @click="replayActiveTrace"
              >
                <RotateCcw :size="12" />
                Replay Process
              </button>
            </div>
          </div>

          <div class="composer-row">
            <input
              ref="composerInputRef"
              v-model="question"
              class="composer-input"
              placeholder="Ask a natural-language business question or follow up in this session…"
              :disabled="!selectedWorkspaceId || running"
            />
            <button
              v-if="running"
              type="button"
              class="stop-btn"
              @click="cancelActiveRun"
            >
              <Square :size="13" />
              Stop
            </button>
            <button
              v-else
              type="submit"
              class="btn-primary run-btn"
              :disabled="!selectedWorkspaceId || !question.trim()"
            >
              <Play :size="14" />
              Verify NL2SQL
            </button>
          </div>

          <div class="sample-row">
            <span class="sample-label">Demo Scenarios:</span>
            <button
              v-for="preset in demoPresets"
              :key="preset.id"
              type="button"
              class="sample-chip"
              :class="`sample-chip--${preset.tone}`"
              :disabled="running"
              @click="runDemoPreset(preset)"
            >
              <span class="chip-badge">{{ preset.badge }}</span>
              {{ preset.label }}
            </button>
          </div>

          <div v-if="error" class="err-banner" role="alert">
            <AlertCircle :size="14" />
            <span>{{ error }}</span>
            <button
              v-if="isMissingPublishedReleaseError"
              type="button"
              class="err-action-btn"
              @click="switchToDraftAndRetry"
            >
              Switch to Studio Draft
            </button>
          </div>
        </form>

        <!-- Active 7-Stage Workflow View -->
        <div v-if="showWorkflowView" class="trace-stages">
          <!-- Trace Summary Banner -->
          <div class="trace-banner panel">
            <div class="trace-banner__q">
              <span class="q-tag">QUERY</span>
              <p>{{ displayQuestion }}</p>
            </div>
            <div class="trace-meta">
              <span class="mode-pill" :class="`mode-pill--${displayMode}`">
                {{ displayRetrievalSource }}
              </span>
              <span class="gen-pill">Engine: DataAgent NL2SQL</span>
              <span v-if="liveState?.isReplay" class="replay-pill">
                <Loader2 :size="11" class="spin" /> Replaying Process…
              </span>
            </div>
          </div>

          <!-- Interactive 7-Stage Workflow Stepper + Live Timeline -->
          <WorkflowPipelineStepper
            :stages="displayStages"
            :logs="displayLogs"
            :active-stage-id="activeStageId"
            :running="running"
            :loop-count="displayIterations.length"
            :max-iterations="displayMaxIterations"
            :total-duration-ms="displayTotalDuration"
            @select-stage="scrollToStage"
          />

          <!-- STAGE 1: Queries -->
          <section
            id="stage-queries"
            class="stage-card panel"
            :class="{
              'is-focused': activeStageId === 'queries',
              'is-collapsed': !expandedStages.queries,
            }"
          >
            <header
              class="stage-head stage-head--toggle"
              role="button"
              tabindex="0"
              :aria-expanded="expandedStages.queries"
              @click="toggleStage('queries')"
              @keydown.enter.prevent="toggleStage('queries')"
              @keydown.space.prevent="toggleStage('queries')"
            >
              <component
                :is="expandedStages.queries ? ChevronDown : ChevronRight"
                :size="14"
                class="stage-chevron"
              />
              <span class="stage-num">1</span>
              <h3><MessageSquare :size="14" /> Queries — Intent &amp; Constraint Decomposition</h3>
              <span v-if="displayQueryAnalysis" class="meta-badge">
                {{ displayQueryAnalysis.intent.replace(/_/g, ' ') }}
              </span>
              <span v-if="displayQueryAnalysis" class="meta-badge meta-badge--soft">
                {{ displayQueryAnalysis.complexity }} complexity
              </span>
            </header>

            <div v-if="expandedStages.queries" class="stage-body">
              <div v-if="displayQueryAnalysis" class="query-analysis-body">
                <p class="normalized-q">{{ displayQueryAnalysis.normalizedQuery }}</p>
                <p v-if="displayQueryAnalysis.followUpContext" class="context-banner">
                  <Sparkles :size="12" /> {{ displayQueryAnalysis.followUpContext }}
                </p>
                <div class="analysis-chips">
                  <div v-if="displayQueryAnalysis.extractedEntities.length > 0" class="chip-group">
                    <span class="group-label">Entities</span>
                    <span v-for="ent in displayQueryAnalysis.extractedEntities" :key="ent" class="entity-chip">
                      {{ ent }}
                    </span>
                  </div>
                  <div v-if="displayQueryAnalysis.extractedMetrics.length > 0" class="chip-group">
                    <span class="group-label">Metrics</span>
                    <span v-for="m in displayQueryAnalysis.extractedMetrics" :key="m" class="metric-chip">
                      {{ m }}
                    </span>
                  </div>
                  <div v-if="displayQueryAnalysis.extractedFilters.length > 0" class="chip-group">
                    <span class="group-label">Filters</span>
                    <span v-for="f in displayQueryAnalysis.extractedFilters" :key="f" class="filter-chip">
                      {{ f }}
                    </span>
                  </div>
                </div>
              </div>
              <p v-else class="empty-hint">Analyzing natural-language query…</p>
            </div>
          </section>

          <!-- STAGE 2: Semantic Fetch -->
          <section
            id="stage-semantic_fetch"
            class="stage-card panel"
            :class="{
              'is-focused': activeStageId === 'semantic_fetch',
              'is-collapsed': !expandedStages.semantic_fetch,
            }"
          >
            <header
              class="stage-head stage-head--toggle"
              role="button"
              tabindex="0"
              :aria-expanded="expandedStages.semantic_fetch"
              @click="toggleStage('semantic_fetch')"
              @keydown.enter.prevent="toggleStage('semantic_fetch')"
              @keydown.space.prevent="toggleStage('semantic_fetch')"
            >
              <component
                :is="expandedStages.semantic_fetch ? ChevronDown : ChevronRight"
                :size="14"
                class="stage-chevron"
              />
              <span class="stage-num">2</span>
              <h3>
                <Layers :size="14" /> Semantic Fetch — Ontology Recall &amp; Physical Bindings ({{
                  displayRecalled.length
                }})
              </h3>
            </header>

            <div v-if="expandedStages.semantic_fetch" class="stage-body">
              <div class="recalled-grid">
                <div
                  v-for="el in displayRecalled"
                  :key="`${el.kind}-${el.apiName}`"
                  class="recalled-pill"
                >
                  <span class="kind-tag">{{ el.kind }}</span>
                  <strong>{{ el.name }}</strong>
                  <code>{{ el.apiName }}</code>
                  <span class="score-tag">{{ Math.round(el.score * 100) }}%</span>
                </div>
                <p v-if="displayRecalled.length === 0" class="empty-hint">
                  {{ running ? 'Fetching semantic elements from ontology…' : 'No elements recalled.' }}
                </p>
              </div>

              <div v-if="displayBindings" class="bindings-grid">
                <div class="bind-box">
                  <h4><Database :size="11" /> Bound Physical Tables</h4>
                  <div v-for="tbl in displayBindings.tables" :key="tbl.alias" class="bind-line">
                    <strong>{{ tbl.objectName }}</strong>
                    <code>{{ tbl.tableFqn }} AS {{ tbl.alias }}</code>
                    <span v-if="tbl.rowFilterSql" class="filter-tag">WHERE {{ tbl.rowFilterSql }}</span>
                  </div>
                </div>
                <div class="bind-box">
                  <h4><GitBranch :size="11" /> JOIN ON Paths &amp; Business Filters</h4>
                  <div
                    v-for="jp in displayBindings.joinPaths"
                    :key="jp.linkName"
                    class="bind-line"
                  >
                    <strong>{{ jp.linkName }} ({{ jp.cardinality }} · {{ jp.mode }})</strong>
                    <code>{{ jp.joinSql }}</code>
                  </div>
                  <div
                    v-for="w in displayBindings.wherePredicates"
                    :key="w"
                    class="bind-line"
                  >
                    <span class="filter-tag">WHERE {{ w }}</span>
                  </div>
                  <p
                    v-if="
                      displayBindings.joinPaths.length === 0 &&
                      displayBindings.wherePredicates.length === 0
                    "
                    class="empty-hint"
                  >
                    Single-table scan with no extra join paths or business filters.
                  </p>
                </div>
              </div>
            </div>
          </section>

          <!-- STAGE 3: Loop (Agent Reasoning & Self-Correction) -->
          <section
            id="stage-loop"
            class="stage-card panel"
            :class="{
              'is-focused': activeStageId === 'loop',
              'is-collapsed': !expandedStages.loop,
            }"
          >
            <header
              class="stage-head stage-head--toggle"
              role="button"
              tabindex="0"
              :aria-expanded="expandedStages.loop"
              @click="toggleStage('loop')"
              @keydown.enter.prevent="toggleStage('loop')"
              @keydown.space.prevent="toggleStage('loop')"
            >
              <component
                :is="expandedStages.loop ? ChevronDown : ChevronRight"
                :size="14"
                class="stage-chevron"
              />
              <span class="stage-num">3</span>
              <h3><RefreshCw :size="14" /> Loop — Iterative Reasoning &amp; Self-Correction</h3>
              <span
                class="status-pill"
                :class="
                  displayIterations.some((i) => i.status === 'blocked')
                    ? 'status-pill--err'
                    : displayIterations.length > 1
                      ? 'status-pill--warn'
                      : 'status-pill--ok'
                "
              >
                {{
                  displayIterations.some((i) => i.status === 'blocked')
                    ? 'HALTED BY GUARDRAIL'
                    : displayIterations.length > 1
                      ? `${displayIterations.length} ITERATIONS · AUTO-REPAIRED`
                      : `ITERATION ${Math.max(1, displayIterations.length)} / ${displayMaxIterations}`
                }}
              </span>
            </header>

            <div v-if="expandedStages.loop" class="stage-body">
              <div v-if="displayIterations.length > 0" class="loop-cards">
                <div
                  v-for="iter in displayIterations"
                  :key="iter.iteration"
                  class="loop-iter-card"
                  :class="[
                    `loop-iter-card--${iter.status}`,
                    { 'is-active': selectedAttempt === iter.iteration },
                  ]"
                  @click="selectedAttempt = iter.iteration"
                >
                  <div class="loop-iter-head">
                    <span class="iter-badge">Iteration #{{ iter.iteration }}</span>
                    <span class="iter-status" :class="`iter-status--${iter.status}`">
                      {{
                        iter.status === 'retrying'
                          ? 'Diagnostic Found -> Retry'
                          : iter.status === 'blocked'
                            ? 'Blocked'
                            : iter.status === 'succeeded'
                              ? 'Converged'
                              : 'Failed'
                      }}
                    </span>
                    <span class="iter-dur">{{ iter.durationMs }}ms</span>
                  </div>
                  <p class="iter-plan">{{ iter.plan }}</p>
                  <div v-if="iter.feedback" class="iter-callout iter-callout--warn">
                    <AlertTriangle :size="12" />
                    <span><strong>Loop Feedback:</strong> {{ iter.feedback }}</span>
                  </div>
                  <div v-if="iter.correctionApplied" class="iter-callout iter-callout--ok">
                    <CheckCircle2 :size="12" />
                    <span><strong>Self-Correction Applied:</strong> {{ iter.correctionApplied }}</span>
                  </div>
                </div>
              </div>
              <p v-else class="empty-hint">Waiting for Agent Loop to start…</p>
            </div>
          </section>

          <!-- STAGE 4: Generate SQL -->
          <section
            id="stage-generate_sql"
            class="stage-card panel"
            :class="{
              'is-focused': activeStageId === 'generate_sql',
              'is-collapsed': !expandedStages.generate_sql,
            }"
          >
            <header
              class="stage-head stage-head--toggle"
              role="button"
              tabindex="0"
              :aria-expanded="expandedStages.generate_sql"
              @click="toggleStage('generate_sql')"
              @keydown.enter.prevent="toggleStage('generate_sql')"
              @keydown.space.prevent="toggleStage('generate_sql')"
            >
              <component
                :is="expandedStages.generate_sql ? ChevronDown : ChevronRight"
                :size="14"
                class="stage-chevron"
              />
              <span class="stage-num">4</span>
              <h3><Code2 :size="14" /> Generate SQL — Executable Query Synthesis</h3>
              <span class="meta-badge meta-badge--soft">{{ displaySqlDialect }}</span>

              <div v-if="displayIterations.length > 1 && !running" class="attempt-switch" @click.stop>
                <button
                  v-for="iter in displayIterations"
                  :key="iter.iteration"
                  type="button"
                  class="attempt-btn"
                  :class="{ 'is-active': selectedAttempt === iter.iteration }"
                  @click="selectedAttempt = iter.iteration"
                >
                  Attempt #{{ iter.iteration }}
                  {{ iter.status === 'retrying' ? '(Draft)' : '(Repaired)' }}
                </button>
              </div>

              <button
                v-if="displaySql"
                type="button"
                class="copy-btn"
                @click.stop="copySql"
              >
                <Check v-if="copiedSql" :size="12" />
                <Copy v-else :size="12" />
                {{ copiedSql ? 'Copied' : 'Copy SQL' }}
              </button>
            </header>

            <div v-if="expandedStages.generate_sql" class="stage-body">
              <pre v-if="displaySql" class="sql-block">{{ displaySql }}</pre>
              <p v-else class="empty-hint">Synthesizing SQL query…</p>
            </div>
          </section>

          <!-- STAGE 5: Security Guardrail -->
          <section
            id="stage-security_guardrail"
            class="stage-card panel"
            :class="{
              'is-focused': activeStageId === 'security_guardrail',
              'is-collapsed': !expandedStages.security_guardrail,
            }"
          >
            <header
              class="stage-head stage-head--toggle"
              role="button"
              tabindex="0"
              :aria-expanded="expandedStages.security_guardrail"
              @click="toggleStage('security_guardrail')"
              @keydown.enter.prevent="toggleStage('security_guardrail')"
              @keydown.space.prevent="toggleStage('security_guardrail')"
            >
              <component
                :is="expandedStages.security_guardrail ? ChevronDown : ChevronRight"
                :size="14"
                class="stage-chevron"
              />
              <span class="stage-num">5</span>
              <h3>
                <component
                  :is="displayGuardrail?.verdict === 'blocked' ? ShieldAlert : ShieldCheck"
                  :size="14"
                />
                Security Guardrail — Governance, Read-Only &amp; PII Enforcement
              </h3>
              <span
                v-if="displayGuardrail"
                class="status-pill"
                :class="
                  displayGuardrail.verdict === 'blocked'
                    ? 'status-pill--err'
                    : displayGuardrail.verdict === 'masked'
                      ? 'status-pill--warn'
                      : 'status-pill--ok'
                "
              >
                {{
                  displayGuardrail.verdict === 'blocked'
                    ? `BLOCKED · RISK ${displayGuardrail.riskScore}/100`
                    : displayGuardrail.verdict === 'masked'
                      ? `PASSED WITH PII MASKING · RISK ${displayGuardrail.riskScore}/100`
                      : `PASSED · RISK ${displayGuardrail.riskScore}/100`
                }}
              </span>
            </header>

            <div v-if="expandedStages.security_guardrail" class="stage-body">
              <template v-if="displayGuardrail">
                <div class="guardrail-meta">
                  <span>Policy Profile: <strong>{{ displayGuardrail.policyProfile }}</strong></span>
                  <div class="risk-meter">
                    <span>Risk Score</span>
                    <div class="risk-bar">
                      <div
                        class="risk-bar__fill"
                        :class="`risk-${displayGuardrail.verdict}`"
                        :style="{ width: `${Math.max(6, displayGuardrail.riskScore)}%` }"
                      />
                    </div>
                    <strong>{{ displayGuardrail.riskScore }}/100</strong>
                  </div>
                </div>

                <div v-if="displayGuardrail.blockedReason" class="guardrail-block-alert">
                  <ShieldAlert :size="15" />
                  <div>
                    <strong>Execution Halted by Security Guardrail</strong>
                    <p>{{ displayGuardrail.blockedReason }}</p>
                  </div>
                </div>

                <div class="guardrail-rules">
                  <div
                    v-for="rule in displayGuardrail.rules"
                    :key="rule.id"
                    class="rule-row"
                    :class="`rule-row--${rule.status}`"
                  >
                    <span class="rule-badge">{{ rule.status.toUpperCase() }}</span>
                    <div class="rule-body">
                      <strong>{{ rule.ruleName }}</strong>
                      <p>{{ rule.detail }}</p>
                      <div v-if="rule.affectedColumns.length > 0" class="rule-cols">
                        <code v-for="c in rule.affectedColumns" :key="c">{{ c }}</code>
                      </div>
                    </div>
                  </div>
                </div>
              </template>
              <p v-else class="empty-hint">Pending Security Guardrail policy evaluation…</p>
            </div>
          </section>

          <!-- STAGE 6: SQL Validation -->
          <section
            id="stage-sql_validation"
            class="stage-card panel"
            :class="{
              'is-focused': activeStageId === 'sql_validation',
              'is-collapsed': !expandedStages.sql_validation,
            }"
          >
            <header
              class="stage-head stage-head--toggle"
              role="button"
              tabindex="0"
              :aria-expanded="expandedStages.sql_validation"
              @click="toggleStage('sql_validation')"
              @keydown.enter.prevent="toggleStage('sql_validation')"
              @keydown.space.prevent="toggleStage('sql_validation')"
            >
              <component
                :is="expandedStages.sql_validation ? ChevronDown : ChevronRight"
                :size="14"
                class="stage-chevron"
              />
              <span class="stage-num">6</span>
              <h3>
                <component
                  :is="displayValidation?.valid ? ShieldCheck : ShieldAlert"
                  :size="14"
                />
                SQL Validation — Static AST &amp; OpenMetadata Schema Verification
              </h3>
              <span
                v-if="displayValidation"
                class="status-pill"
                :class="displayValidation.valid ? 'status-pill--ok' : 'status-pill--err'"
              >
                {{
                  displayValidation.valid
                    ? 'PASSED — Tables, Columns & Joins Verified'
                    : 'DIAGNOSTICS FOUND'
                }}
              </span>
            </header>

            <div v-if="expandedStages.sql_validation" class="stage-body">
              <template v-if="displayValidation">
                <div class="val-meta">
                  <span>Tables: <code>{{ displayValidation.referencedTables.join(', ') || '—' }}</code></span>
                  <span>Columns: <code>{{ displayValidation.referencedColumns.join(', ') || '—' }}</code></span>
                </div>

                <div v-if="displayValidation.diagnostics.length > 0" class="diag-list">
                  <div
                    v-for="(d, idx) in displayValidation.diagnostics"
                    :key="idx"
                    class="diag-row"
                    :class="`diag-row--${d.severity}`"
                  >
                    <component :is="d.severity === 'error' ? AlertCircle : AlertTriangle" :size="14" />
                    <div>
                      <strong>{{ d.code }}</strong> — {{ d.message }}
                      <p v-if="d.suggestion" class="diag-suggestion">{{ d.suggestion }}</p>
                    </div>
                  </div>
                </div>
                <p v-else class="val-ok">
                  <CheckCircle2 :size="14" /> AST parsed cleanly; every table, column, enum literal, and
                  join key matches OpenMetadata metadata.
                </p>

                <div
                  v-if="displayValidation.piiSafeSamplesChecked.length > 0"
                  class="sample-verify"
                >
                  <h4>PII-Safe Sample Value Verification</h4>
                  <div class="sample-verify-list">
                    <div
                      v-for="sv in displayValidation.piiSafeSamplesChecked"
                      :key="`${sv.tableFqn}.${sv.column}`"
                      class="sv-pill"
                    >
                      <code>{{ sv.column }}</code>
                      <span v-if="sv.piiMasked" class="pii-tag">PII Masked</span>
                      <span v-else>{{ sv.sampleValues.slice(0, 5).join(', ') }}</span>
                    </div>
                  </div>
                </div>
              </template>
              <p v-else class="empty-hint">Pending static AST &amp; OpenMetadata schema check…</p>
            </div>
          </section>

          <!-- STAGE 7: Dry Run -->
          <section
            id="stage-dry_run"
            class="stage-card panel"
            :class="{
              'is-focused': activeStageId === 'dry_run',
              'is-collapsed': !expandedStages.dry_run,
            }"
          >
            <header
              class="stage-head stage-head--toggle"
              role="button"
              tabindex="0"
              :aria-expanded="expandedStages.dry_run"
              @click="toggleStage('dry_run')"
              @keydown.enter.prevent="toggleStage('dry_run')"
              @keydown.space.prevent="toggleStage('dry_run')"
            >
              <component
                :is="expandedStages.dry_run ? ChevronDown : ChevronRight"
                :size="14"
                class="stage-chevron"
              />
              <span class="stage-num">7</span>
              <h3><Table2 :size="14" /> Dry Run — EXPLAIN Plan &amp; Read-Only Preview</h3>
              <span
                v-if="displayDryRun"
                class="status-pill"
                :class="
                  displayDryRun.status === 'executed'
                    ? 'status-pill--ok'
                    : displayDryRun.status === 'skipped_guardrail'
                      ? 'status-pill--err'
                      : 'status-pill--neutral'
                "
              >
                {{
                  displayDryRun.status === 'executed'
                    ? `EXECUTED · ${displayDryRun.returnedRows} ROWS`
                    : displayDryRun.status === 'skipped_guardrail'
                      ? 'SKIPPED — GUARDRAIL BLOCKED'
                      : 'SKIPPED'
                }}
              </span>
            </header>

            <div v-if="expandedStages.dry_run" class="stage-body">
              <template v-if="displayDryRun">
                <div v-if="displayDryRun.status === 'executed'" class="dry-run-body">
                  <div class="dry-metrics-strip">
                    <div class="dry-kpi">
                      <span>Engine</span>
                      <strong>{{ displayDryRun.engine }}</strong>
                    </div>
                    <div class="dry-kpi">
                      <span>Query Latency</span>
                      <strong>{{ displayDryRun.executionTimeMs }}ms</strong>
                    </div>
                    <div class="dry-kpi">
                      <span>Estimated Cost</span>
                      <strong>{{ displayDryRun.estimatedCost }}</strong>
                    </div>
                    <div class="dry-kpi">
                      <span>Rows Scanned</span>
                      <strong>{{ displayDryRun.scannedRows.toLocaleString('en-US') }}</strong>
                    </div>
                    <div class="dry-kpi">
                      <span>Preview Limit</span>
                      <strong>{{ displayDryRun.returnedRows }} / {{ displayDryRun.rowLimit }}</strong>
                    </div>
                  </div>

                  <div v-if="displayDryRun.maskedColumns.length > 0" class="masked-note">
                    <ShieldCheck :size="13" />
                    <span>
                      Dynamic PII protection active on:
                      <code>{{ displayDryRun.maskedColumns.join(', ') }}</code>
                    </span>
                  </div>

                  <div v-if="displayDryRun.previewRows.length > 0" class="preview-table-wrap">
                    <table class="preview-table">
                      <thead>
                        <tr>
                          <th v-for="col in displayDryRun.columns" :key="col">{{ col }}</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr v-for="(row, rIdx) in displayDryRun.previewRows" :key="rIdx">
                          <td v-for="col in displayDryRun.columns" :key="col">
                            {{ formatCellValue(col, row[col]) }}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div v-if="displayDryRun.explainSteps.length > 0" class="explain-box">
                    <button type="button" class="explain-toggle" @click="showExplain = !showExplain">
                      <span>Query EXPLAIN Plan ({{ displayDryRun.explainSteps.length }} steps)</span>
                      <span>{{ showExplain ? 'Hide' : 'Show' }}</span>
                    </button>
                    <pre v-if="showExplain" class="explain-pre">{{ displayDryRun.explainSteps.join('\n') }}</pre>
                  </div>

                  <p class="exec-note">{{ displayDryRun.note }}</p>
                </div>

                <div v-else class="dry-skipped-box">
                  <ShieldAlert :size="16" />
                  <div>
                    <strong>Dry Run Not Executed</strong>
                    <p>{{ displayDryRun.note }}</p>
                  </div>
                </div>
              </template>
              <p v-else class="empty-hint">Waiting for Dry Run execution…</p>
            </div>
          </section>
        </div>
      </div>
    </div>

    <NewSessionModal
      v-if="showNewSessionModal"
      :workspaces="ontologyStore.workspaces"
      :initial-workspace-id="selectedWorkspaceId"
      :creating="creatingSession"
      @close="showNewSessionModal = false"
      @confirm="handleCreateNewSession"
    />
  </section>
</template>

<style scoped>
.sandbox-view {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow: hidden;
}

/* Main two-column workbench */
.sandbox-grid {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 292px minmax(0, 1fr);
  gap: 12px;
}

.sessions-pane {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}

.pane-head {
  padding: 10px 12px;
  border-bottom: 1px solid var(--border);
  background: var(--surface-soft);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-shrink: 0;
}

.pane-head__title {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.pane-head h3 {
  font-size: 12.5px;
  font-weight: 700;
  white-space: nowrap;
}

.new-session-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 10px;
  border: 1px solid #c7d2fe;
  border-radius: var(--radius-pill);
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-size: 11.5px;
  font-weight: 700;
  white-space: nowrap;
  transition: background 0.15s ease, border-color 0.15s ease;
}

.new-session-btn:hover:not(:disabled) {
  background: var(--accent);
  border-color: var(--accent);
  color: #fff;
}

.sessions-list {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.empty-sessions {
  padding: 28px 14px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  text-align: center;
}

.empty-sessions__icon {
  color: var(--accent);
}

.no-session-empty {
  flex: 1;
  min-height: 260px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 32px 24px;
  text-align: center;
}

.no-session-empty__icon {
  color: var(--accent);
}

.no-session-empty__title {
  font-size: 14px;
  font-weight: 700;
  color: var(--text);
}

.no-session-empty__sub {
  font-size: 12.5px;
  color: var(--text-muted);
  margin-bottom: 6px;
}

.no-session-empty__btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.session-row {
  padding: 9px 10px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: #fff;
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 6px;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease;
}

.session-row:hover {
  border-color: #c7d2fe;
}

.session-row.is-selected {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.session-row__top {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}

.ws-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 150px;
  padding: 2px 7px;
  border-radius: var(--radius-pill);
  background: var(--surface-muted);
  color: var(--text-secondary);
  font-size: 10px;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ver-pill {
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  border-radius: var(--radius-pill);
  font-size: 10px;
  font-weight: 700;
  white-space: nowrap;
}

.ver-pill--published {
  background: #ecfeff;
  color: #0e7490;
}

.ver-pill--draft {
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.session-del-btn {
  opacity: 0;
  border: none;
  background: transparent;
  color: var(--text-subtle);
  padding: 2px;
  border-radius: 5px;
  display: inline-grid;
  place-items: center;
  transition: opacity 0.15s ease, color 0.15s ease;
}

.session-row:hover .session-del-btn,
.session-row.is-selected .session-del-btn {
  opacity: 1;
}

.session-del-btn:hover {
  color: var(--danger);
  background: var(--danger-soft);
}

.session-title {
  font-size: 12.5px;
  font-weight: 650;
  color: var(--text);
  line-height: 1.35;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.session-row__meta {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}

.turn-count {
  font-size: 10.5px;
  font-weight: 600;
  color: var(--text-muted);
}

.session-tag {
  padding: 1px 6px;
  border-radius: 5px;
  background: var(--surface-muted);
  color: var(--text-secondary);
  font-size: 10px;
  font-weight: 600;
}

/* Right main pane */
.trace-pane {
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow-y: auto;
  padding-right: 2px;
}

.composer {
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 9px;
  flex-shrink: 0;
}

.session-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--border);
}

.session-bar__left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.session-bar__title {
  font-size: 13px;
  font-weight: 700;
  color: var(--text);
}

.session-bar__count {
  font-size: 11px;
  color: var(--text-muted);
  padding: 1px 7px;
  border-radius: var(--radius-pill);
  background: var(--surface-muted);
}

.session-bar__right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.turn-tabs {
  display: inline-flex;
  gap: 4px;
  padding: 2px;
  border-radius: 8px;
  background: var(--surface-soft);
  border: 1px solid var(--border);
}

.turn-tab {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border: none;
  border-radius: 6px;
  background: transparent;
  font-size: 11px;
  font-weight: 650;
  color: var(--text-muted);
}

.turn-tab.is-active {
  background: #fff;
  color: var(--accent-strong);
  box-shadow: var(--shadow-xs);
}

.turn-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.turn-dot.is-ok {
  background: var(--success);
}

.turn-dot.is-blocked,
.turn-dot.is-err {
  background: var(--danger);
}

.replay-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-pill);
  background: #fff;
  color: var(--text-secondary);
  font-size: 11.5px;
  font-weight: 650;
}

.replay-btn:hover {
  border-color: var(--accent);
  color: var(--accent-strong);
  background: var(--accent-soft);
}

.composer-row {
  display: flex;
  gap: 8px;
}

.composer-input {
  flex: 1;
  height: 38px;
  padding: 0 12px;
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  font-size: 13px;
  background: #fff;
}

.run-btn {
  height: 38px;
  padding: 0 16px;
  font-size: 13px;
}

.stop-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 38px;
  padding: 0 16px;
  border: 1px solid #fca5a5;
  border-radius: var(--radius-pill);
  background: var(--danger-soft);
  color: var(--danger);
  font-size: 13px;
  font-weight: 650;
}

.sample-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.sample-label {
  font-size: 11px;
  font-weight: 700;
  color: var(--text-muted);
}

.sample-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px 3px 4px;
  border: 1px solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--surface-soft);
  font-size: 11px;
  font-weight: 600;
  color: var(--text-secondary);
}

.sample-chip:hover:not(:disabled) {
  border-color: #a5b4fc;
  color: var(--accent-strong);
  background: #fff;
}

.chip-badge {
  padding: 1px 6px;
  border-radius: var(--radius-pill);
  font-size: 9.5px;
  font-weight: 700;
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.sample-chip--loop .chip-badge {
  background: #fef3c7;
  color: #b45309;
}

.sample-chip--guardrail .chip-badge {
  background: var(--danger-soft);
  color: var(--danger);
}

.sample-chip--pii .chip-badge {
  background: #ecfeff;
  color: #0e7490;
}

/* Trace View */
.trace-stages {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-bottom: 16px;
}

.trace-banner {
  padding: 10px 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.trace-banner__q {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.trace-banner__q p {
  font-size: 13px;
  font-weight: 650;
  color: var(--text);
}

.q-tag {
  padding: 2px 7px;
  border-radius: 5px;
  background: var(--accent);
  color: #fff;
  font-size: 9.5px;
  font-weight: 800;
  letter-spacing: 0.05em;
  flex-shrink: 0;
}

.trace-meta {
  display: flex;
  gap: 6px;
  align-items: center;
  flex-wrap: wrap;
}

.replay-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: var(--radius-pill);
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-size: 10.5px;
  font-weight: 700;
}

.mode-pill {
  padding: 2px 8px;
  border-radius: var(--radius-pill);
  font-size: 10.5px;
  font-weight: 700;
  white-space: nowrap;
}

.mode-pill--draft {
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.mode-pill--published {
  background: #ecfeff;
  color: #0e7490;
}

.gen-pill {
  padding: 2px 8px;
  border-radius: var(--radius-pill);
  background: var(--surface-muted);
  font-size: 10.5px;
  color: var(--text-muted);
}

.status-pill {
  padding: 2px 8px;
  border-radius: var(--radius-pill);
  font-size: 10px;
  font-weight: 700;
  margin-left: auto;
  white-space: nowrap;
}

.status-pill--ok {
  background: var(--success-soft);
  color: var(--success);
}

.status-pill--warn {
  background: #fef3c7;
  color: #b45309;
}

.status-pill--err {
  background: var(--danger-soft);
  color: var(--danger);
}

.status-pill--neutral {
  background: var(--surface-muted);
  color: var(--text-muted);
}

/* Stage Cards */
.stage-card {
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 9px;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.stage-card.is-collapsed {
  gap: 0;
}

.stage-card.is-focused {
  border-color: var(--accent);
  box-shadow: 0 0 0 2px var(--accent-ring);
}

.stage-head--toggle {
  cursor: pointer;
  user-select: none;
  border-radius: 6px;
}

.stage-head--toggle:hover h3 {
  color: var(--accent-strong);
}

.stage-chevron {
  color: var(--text-muted);
  flex-shrink: 0;
}

.stage-body {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding-top: 8px;
  border-top: 1px solid var(--border);
}

.stage-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.stage-head h3 {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 700;
}

.stage-num {
  display: inline-grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--accent);
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  flex-shrink: 0;
}

.meta-badge {
  padding: 2px 8px;
  border-radius: var(--radius-pill);
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-size: 10.5px;
  font-weight: 700;
  text-transform: capitalize;
}

.meta-badge--soft {
  background: var(--surface-muted);
  color: var(--text-secondary);
}

/* Stage 1: Queries */
.query-analysis-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.normalized-q {
  font-size: 12.5px;
  color: var(--text-secondary);
}

.context-banner {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 8px;
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-size: 11.5px;
  font-weight: 600;
}

.analysis-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.chip-group {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}

.group-label {
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
  color: var(--text-subtle);
}

.entity-chip,
.metric-chip,
.filter-chip {
  padding: 2px 8px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
}

.entity-chip {
  background: #eef2ff;
  color: #3730a3;
}

.metric-chip {
  background: #ecfdf5;
  color: #065f46;
}

.filter-chip {
  background: #fffbeb;
  color: #92400e;
  font-family: var(--font-mono);
}

/* Stage 2: Semantic Fetch */
.recalled-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.recalled-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 9px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--surface-soft);
  font-size: 12px;
}

.kind-tag {
  padding: 1px 5px;
  border-radius: 4px;
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-size: 10px;
  font-weight: 700;
}

.score-tag {
  font-size: 10.5px;
  color: var(--text-muted);
}

.bindings-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.bind-box {
  padding: 9px 11px;
  border-radius: 9px;
  border: 1px solid var(--border);
  background: var(--surface-soft);
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.bind-box h4 {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  text-transform: uppercase;
  color: var(--text-muted);
}

.bind-line {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 12px;
}

.bind-line code {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--accent-strong);
  word-break: break-word;
}

.filter-tag {
  font-family: var(--font-mono);
  font-size: 11px;
  color: #b45309;
}

/* Stage 3: Loop */
.loop-cards {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.loop-iter-card {
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: var(--surface-soft);
  display: flex;
  flex-direction: column;
  gap: 6px;
  cursor: pointer;
}

.loop-iter-card.is-active {
  border-color: var(--accent);
  background: #fff;
  box-shadow: var(--shadow-xs);
}

.loop-iter-card--retrying {
  border-left: 3px solid #f59e0b;
}

.loop-iter-card--succeeded {
  border-left: 3px solid var(--success);
}

.loop-iter-card--blocked,
.loop-iter-card--failed {
  border-left: 3px solid var(--danger);
}

.loop-iter-head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.iter-badge {
  font-size: 11px;
  font-weight: 700;
  font-family: var(--font-mono);
  color: var(--text);
}

.iter-status {
  padding: 1px 7px;
  border-radius: var(--radius-pill);
  font-size: 10px;
  font-weight: 700;
}

.iter-status--succeeded {
  background: var(--success-soft);
  color: var(--success);
}

.iter-status--retrying {
  background: #fef3c7;
  color: #b45309;
}

.iter-status--blocked,
.iter-status--failed {
  background: var(--danger-soft);
  color: var(--danger);
}

.iter-dur {
  margin-left: auto;
  font-size: 10.5px;
  font-family: var(--font-mono);
  color: var(--text-subtle);
}

.iter-plan {
  font-size: 12px;
  color: var(--text-secondary);
}

.iter-callout {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 6px 9px;
  border-radius: 7px;
  font-size: 11.5px;
}

.iter-callout--warn {
  background: #fffbeb;
  color: #92400e;
}

.iter-callout--ok {
  background: var(--success-soft);
  color: #065f46;
}

/* Stage 4: SQL */
.attempt-switch {
  display: inline-flex;
  gap: 4px;
  margin-left: auto;
}

.attempt-btn {
  padding: 3px 8px;
  border: 1px solid var(--border);
  border-radius: 7px;
  background: var(--surface-soft);
  font-size: 11px;
  font-weight: 600;
  color: var(--text-secondary);
}

.attempt-btn.is-active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.copy-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 9px;
  border: 1px solid var(--border);
  border-radius: 7px;
  background: #fff;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-secondary);
}

.copy-btn:hover {
  border-color: var(--accent);
  color: var(--accent-strong);
}

.sql-block {
  margin: 0;
  padding: 12px 14px;
  border-radius: 10px;
  background: #0f172a;
  color: #e2e8f0;
  font-family: var(--font-mono);
  font-size: 12.5px;
  line-height: 1.55;
  overflow-x: auto;
  white-space: pre-wrap;
}

/* Stage 5: Security Guardrail */
.guardrail-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  font-size: 12px;
  color: var(--text-secondary);
}

.risk-meter {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 11.5px;
}

.risk-bar {
  width: 96px;
  height: 7px;
  border-radius: var(--radius-pill);
  background: var(--surface-muted);
  overflow: hidden;
}

.risk-bar__fill {
  height: 100%;
  border-radius: var(--radius-pill);
}

.risk-passed {
  background: var(--success);
}

.risk-masked {
  background: #f59e0b;
}

.risk-blocked {
  background: var(--danger);
}

.guardrail-block-alert {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 10px 12px;
  border-radius: 9px;
  border: 1px solid #fca5a5;
  background: var(--danger-soft);
  color: #991b1b;
  font-size: 12px;
}

.guardrail-rules {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.rule-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 9px;
  border: 1px solid var(--border);
  background: var(--surface-soft);
  font-size: 11.5px;
}

.rule-row--blocked {
  border-color: #fca5a5;
  background: #fef2f2;
}

.rule-row--masked,
.rule-row--warning {
  border-color: #fcd34d;
  background: #fffbeb;
}

.rule-badge {
  padding: 2px 6px;
  border-radius: 5px;
  font-size: 9.5px;
  font-weight: 800;
  background: var(--success-soft);
  color: var(--success);
  flex-shrink: 0;
}

.rule-row--blocked .rule-badge {
  background: var(--danger);
  color: #fff;
}

.rule-row--masked .rule-badge,
.rule-row--warning .rule-badge {
  background: #f59e0b;
  color: #fff;
}

.rule-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.rule-body p {
  color: var(--text-secondary);
}

.rule-cols {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 3px;
}

.rule-cols code {
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(15, 23, 42, 0.06);
  font-family: var(--font-mono);
  font-size: 10.5px;
}

/* Stage 6: SQL Validation */
.val-meta {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
  font-size: 11.5px;
  color: var(--text-muted);
}

.val-meta code {
  font-family: var(--font-mono);
  color: var(--text-secondary);
}

.val-ok {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--success);
  font-size: 12px;
  font-weight: 600;
}

.diag-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.diag-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  font-size: 12px;
}

.diag-row--error {
  background: var(--danger-soft);
  color: #991b1b;
}

.diag-row--warning {
  background: #fffbeb;
  color: #92400e;
}

.diag-suggestion {
  margin-top: 2px;
  font-size: 11px;
  opacity: 0.9;
}

.sample-verify h4 {
  font-size: 11px;
  text-transform: uppercase;
  color: var(--text-muted);
  margin-bottom: 5px;
}

.sample-verify-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.sv-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 8px;
  border: 1px solid var(--border);
  border-radius: 7px;
  font-size: 11px;
}

.pii-tag {
  padding: 1px 6px;
  border-radius: 5px;
  background: var(--danger-soft);
  color: var(--danger);
  font-weight: 700;
}

/* Stage 7: Dry Run */
.dry-run-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.dry-metrics-strip {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
}

.dry-kpi {
  padding: 8px 10px;
  border-radius: 9px;
  border: 1px solid var(--border);
  background: var(--surface-soft);
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.dry-kpi span {
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  color: var(--text-subtle);
}

.dry-kpi strong {
  font-size: 12px;
  font-weight: 700;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.masked-note {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 8px;
  background: #fffbeb;
  color: #92400e;
  font-size: 11.5px;
}

.masked-note code {
  font-family: var(--font-mono);
  font-weight: 700;
}

.preview-table-wrap {
  border: 1px solid var(--border);
  border-radius: 10px;
  overflow-x: auto;
}

.preview-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}

.preview-table th {
  text-align: left;
  padding: 7px 10px;
  background: var(--surface-soft);
  border-bottom: 1px solid var(--border);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
  color: var(--text-secondary);
  white-space: nowrap;
}

.preview-table td {
  padding: 7px 10px;
  border-bottom: 1px solid var(--border);
  color: var(--text);
  white-space: nowrap;
}

.preview-table tbody tr:last-child td {
  border-bottom: none;
}

.preview-table tbody tr:hover {
  background: var(--surface-soft);
}

.explain-box {
  border: 1px solid var(--border);
  border-radius: 9px;
  overflow: hidden;
}

.explain-toggle {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 10px;
  border: none;
  background: var(--surface-soft);
  font-size: 11px;
  font-weight: 700;
  color: var(--text-secondary);
}

.explain-pre {
  margin: 0;
  padding: 9px 11px;
  background: #f8fafc;
  border-top: 1px solid var(--border);
  font-family: var(--font-mono);
  font-size: 11px;
  color: #334155;
  overflow-x: auto;
}

.dry-skipped-box {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 10px 12px;
  border-radius: 9px;
  border: 1px solid var(--border);
  background: var(--surface-soft);
  color: var(--text-secondary);
  font-size: 12px;
}

.exec-note {
  font-size: 11px;
  color: var(--text-subtle);
}

.err-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--danger-soft);
  color: var(--danger);
  font-size: 12px;
  flex-wrap: wrap;
}

.err-action-btn {
  margin-left: auto;
  padding: 3px 10px;
  border: 1px solid #fca5a5;
  border-radius: var(--radius-pill);
  background: #fff;
  color: var(--danger);
  font-size: 11px;
  font-weight: 700;
}

.err-action-btn:hover {
  background: var(--danger);
  color: #fff;
}

.empty-hint {
  font-size: 12px;
  color: var(--text-subtle);
}

@media (max-width: 1180px) {
  .dry-metrics-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .guardrail-rules {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 1080px) {
  .sandbox-grid,
  .bindings-grid {
    grid-template-columns: 1fr;
  }
}
</style>
