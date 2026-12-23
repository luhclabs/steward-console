<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  AlertCircle,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Code2,
  Database,
  GitBranch,
  History,
  Layers,
  Loader2,
  Play,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-vue-next'
import { studioApi } from '@/api/studioApi'
import { useOntologyStore } from '@/stores/ontology'
import type { SandboxMode, SandboxTrace } from '@shared'

const ontologyStore = useOntologyStore()

const selectedWorkspaceId = ref('')
const mode = ref<SandboxMode>('draft')
const question = ref('')
const running = ref(false)
const error = ref<string | null>(null)
const history = ref<SandboxTrace[]>([])
const activeTrace = ref<SandboxTrace | null>(null)

const selectedWorkspace = computed(
  () => ontologyStore.workspaces.find((w) => w.id === selectedWorkspaceId.value) ?? null,
)

const sampleQuestions = [
  'Show total principal of delinquent loans grouped by customer',
  'List all active loans with their borrower customer details',
  'Count delinquent loans over 30 days overdue',
]

async function loadHistory(): Promise<void> {
  if (!selectedWorkspaceId.value) {
    history.value = []
    return
  }
  try {
    history.value = await studioApi.listSandboxHistory(selectedWorkspaceId.value)
    if (!activeTrace.value && history.value.length > 0) {
      activeTrace.value = history.value[0]
    }
  } catch {
    history.value = []
  }
}

async function runQuery(): Promise<void> {
  if (!selectedWorkspaceId.value || !question.value.trim() || running.value) return
  running.value = true
  error.value = null
  try {
    const trace = await studioApi.runSandboxQuery({
      workspaceId: selectedWorkspaceId.value,
      mode: mode.value,
      question: question.value.trim(),
    })
    activeTrace.value = trace
    history.value = [trace, ...history.value]
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Failed to run NL2SQL verification.'
  } finally {
    running.value = false
  }
}

watch(selectedWorkspaceId, () => {
  activeTrace.value = null
  void loadHistory()
})

onMounted(async () => {
  if (!ontologyStore.workspacesLoaded) {
    await ontologyStore.loadWorkspaces()
  }
  if (!selectedWorkspaceId.value && ontologyStore.workspaces.length > 0) {
    selectedWorkspaceId.value = ontologyStore.workspaces[0].id
  }
})
</script>

<template>
  <section class="sandbox-view">
    <header class="sandbox-head panel">
      <div class="head-left">
        <span class="head-icon"><Bot :size="20" /></span>
        <div>
          <p class="eyebrow">NL2SQL Verification Sandbox</p>
          <h1>Agents Evaluation Workbench</h1>
          <p class="head-sub">
            Test natural-language business questions against Studio Draft (pre-publish dry-run) or
            live Published OpenMetadata contracts with 4-stage AST verification.
          </p>
        </div>
      </div>

      <div class="head-controls">
        <label class="ws-picker">
          <span>Ontology Workspace</span>
          <select v-model="selectedWorkspaceId">
            <option v-if="ontologyStore.workspaces.length === 0" value="">
              No workspaces available
            </option>
            <option v-for="ws in ontologyStore.workspaces" :key="ws.id" :value="ws.id">
              {{ ws.name }} {{ ws.activeVersionNumber ? `(v${ws.activeVersionNumber})` : '(Draft)' }}
            </option>
          </select>
        </label>

        <div class="mode-switch" role="radiogroup" aria-label="Evaluation mode">
          <button
            type="button"
            class="mode-btn"
            :class="{ 'is-active': mode === 'draft' }"
            @click="mode = 'draft'"
          >
            <Sparkles :size="13" />
            Studio Draft
          </button>
          <button
            type="button"
            class="mode-btn"
            :class="{ 'is-active': mode === 'published' }"
            @click="mode = 'published'"
          >
            <Database :size="13" />
            OpenMetadata Published
          </button>
        </div>
      </div>
    </header>

    <div class="sandbox-grid">
      <!-- Left: Recent Runs History -->
      <aside class="panel history-pane" aria-label="Sandbox run history">
        <header class="pane-head">
          <h3><History :size="14" /> Verification Runs ({{ history.length }})</h3>
        </header>
        <div class="history-list">
          <p v-if="history.length === 0" class="empty-hint">
            Ask a natural-language question to inspect the 4-stage NL2SQL trace.
          </p>
          <button
            v-for="run in history"
            :key="run.id"
            type="button"
            class="run-row"
            :class="{ 'is-selected': activeTrace?.id === run.id }"
            @click="activeTrace = run"
          >
            <div class="run-row__top">
              <span class="mode-pill" :class="`mode-pill--${run.mode}`">
                {{ run.mode === 'published' ? 'OM Published' : 'Studio Draft' }}
              </span>
              <span
                class="status-pill"
                :class="run.stage4Validation.valid ? 'status-pill--ok' : 'status-pill--err'"
              >
                {{ run.stage4Validation.valid ? 'AST Valid' : 'Issues' }}
              </span>
            </div>
            <p class="run-q">{{ run.question }}</p>
          </button>
        </div>
      </aside>

      <!-- Main: Question Composer + 4-Stage Trace -->
      <div class="trace-pane">
        <form class="composer panel" @submit.prevent="runQuery">
          <div class="composer-row">
            <input
              v-model="question"
              class="composer-input"
              placeholder="Ask a business question (e.g. Show total principal of delinquent loans by customer)…"
              :disabled="!selectedWorkspaceId || running"
            />
            <button
              type="submit"
              class="btn-primary run-btn"
              :disabled="!selectedWorkspaceId || !question.trim() || running"
            >
              <Loader2 v-if="running" :size="14" class="spin" />
              <Play v-else :size="14" />
              Verify NL2SQL
            </button>
          </div>

          <div class="sample-row">
            <span class="sample-label">Try:</span>
            <button
              v-for="q in sampleQuestions"
              :key="q"
              type="button"
              class="sample-chip"
              @click="question = q"
            >
              {{ q }}
            </button>
          </div>

          <p v-if="error" class="err-banner" role="alert">
            <AlertCircle :size="14" /> {{ error }}
          </p>
        </form>

        <div v-if="!activeTrace" class="panel empty-trace">
          <Bot :size="28" class="empty-trace__icon" />
          <h3>Ready to Verify {{ selectedWorkspace?.name || 'Your Ontology' }}</h3>
          <p>
            Mode:
            <strong>
              {{
                mode === 'published'
                  ? 'OpenMetadata Published (live retrieval from OpenMetadata APIs)'
                  : 'Studio Draft (pre-publish dry-run against local Draft)'
              }}
            </strong>
          </p>
        </div>

        <div v-else class="trace-stages">
          <div class="trace-meta">
            <span class="mode-pill" :class="`mode-pill--${activeTrace.mode}`">
              {{ activeTrace.retrievalSource }}
            </span>
            <span class="gen-pill">
              Generator:
              {{
                activeTrace.stage3Generator === 'dataagent_nl2sql'
                  ? 'DataAgent NL2SQL'
                  : 'Semantic SQL Synthesizer'
              }}
            </span>
          </div>

          <section
            v-if="activeTrace.agentTrace && activeTrace.agentTrace.toolCalls.length > 0"
            class="stage-card panel"
          >
            <header class="stage-head">
              <span class="stage-num">DA</span>
              <h3>
                <Bot :size="14" /> DataAgent Execution Steps ({{
                  activeTrace.agentTrace.toolCalls.length
                }})
              </h3>
            </header>
            <div class="recalled-grid">
              <div
                v-for="tc in activeTrace.agentTrace.toolCalls"
                :key="tc.id"
                class="recalled-pill"
              >
                <span class="kind-tag">{{ tc.kind }}</span>
                <strong>{{ tc.name }}</strong>
                <span class="score-tag">{{ tc.status }}</span>
              </div>
            </div>
          </section>

          <!-- Stage 1 -->
          <section class="stage-card panel">
            <header class="stage-head">
              <span class="stage-num">1</span>
              <h3><Layers :size="14" /> Recalled Ontology Elements ({{ activeTrace.stage1Recalled.length }})</h3>
            </header>
            <div class="recalled-grid">
              <div
                v-for="el in activeTrace.stage1Recalled"
                :key="`${el.kind}-${el.apiName}`"
                class="recalled-pill"
              >
                <span class="kind-tag">{{ el.kind }}</span>
                <strong>{{ el.name }}</strong>
                <code>{{ el.apiName }}</code>
                <span class="score-tag">{{ Math.round(el.score * 100) }}%</span>
              </div>
              <p v-if="activeTrace.stage1Recalled.length === 0" class="empty-hint">
                No elements recalled.
              </p>
            </div>
          </section>

          <!-- Stage 2 -->
          <section class="stage-card panel">
            <header class="stage-head">
              <span class="stage-num">2</span>
              <h3><GitBranch :size="14" /> Resolved Physical Tables, Columns, Filters &amp; JOIN Paths</h3>
            </header>
            <div class="bindings-grid">
              <div class="bind-box">
                <h4>Tables &amp; Columns</h4>
                <div v-for="tbl in activeTrace.stage2Bindings.tables" :key="tbl.alias" class="bind-line">
                  <strong>{{ tbl.objectName }}</strong>
                  <code>{{ tbl.tableFqn }} AS {{ tbl.alias }}</code>
                  <span v-if="tbl.rowFilterSql" class="filter-tag">WHERE {{ tbl.rowFilterSql }}</span>
                </div>
              </div>
              <div class="bind-box">
                <h4>JOIN ON Paths &amp; Business Filters</h4>
                <div
                  v-for="jp in activeTrace.stage2Bindings.joinPaths"
                  :key="jp.linkName"
                  class="bind-line"
                >
                  <strong>{{ jp.linkName }} ({{ jp.cardinality }})</strong>
                  <code>{{ jp.joinSql }}</code>
                </div>
                <div
                  v-for="w in activeTrace.stage2Bindings.wherePredicates"
                  :key="w"
                  class="bind-line"
                >
                  <span class="filter-tag">WHERE {{ w }}</span>
                </div>
                <p
                  v-if="
                    activeTrace.stage2Bindings.joinPaths.length === 0 &&
                    activeTrace.stage2Bindings.wherePredicates.length === 0
                  "
                  class="empty-hint"
                >
                  Single-table scan with no extra join paths or filters.
                </p>
              </div>
            </div>
          </section>

          <!-- Stage 3 -->
          <section class="stage-card panel">
            <header class="stage-head">
              <span class="stage-num">3</span>
              <h3><Code2 :size="14" /> Generated Executable SQL Query</h3>
            </header>
            <pre class="sql-block">{{ activeTrace.stage3Sql }}</pre>
          </section>

          <!-- Stage 4 -->
          <section class="stage-card panel">
            <header class="stage-head">
              <span class="stage-num">4</span>
              <h3>
                <component
                  :is="activeTrace.stage4Validation.valid ? ShieldCheck : ShieldAlert"
                  :size="14"
                />
                Static SQL AST &amp; OpenMetadata Schema Validation
              </h3>
              <span
                class="status-pill"
                :class="
                  activeTrace.stage4Validation.valid ? 'status-pill--ok' : 'status-pill--err'
                "
              >
                {{
                  activeTrace.stage4Validation.valid
                    ? 'PASSED — All tables, columns & joins verified'
                    : 'DIAGNOSTICS FOUND'
                }}
              </span>
            </header>

            <div class="val-meta">
              <span>Tables: {{ activeTrace.stage4Validation.referencedTables.join(', ') || '—' }}</span>
              <span>Columns: {{ activeTrace.stage4Validation.referencedColumns.join(', ') || '—' }}</span>
            </div>

            <div v-if="activeTrace.stage4Validation.diagnostics.length > 0" class="diag-list">
              <div
                v-for="(d, idx) in activeTrace.stage4Validation.diagnostics"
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
              <CheckCircle2 :size="14" /> AST parsed cleanly; every table, column, and join key matches
              live OpenMetadata metadata.
            </p>

            <div
              v-if="activeTrace.stage4Validation.piiSafeSamplesChecked.length > 0"
              class="sample-verify"
            >
              <h4>PII-Safe Sample Value Verification</h4>
              <div class="sample-verify-list">
                <div
                  v-for="sv in activeTrace.stage4Validation.piiSafeSamplesChecked"
                  :key="`${sv.tableFqn}.${sv.column}`"
                  class="sv-pill"
                >
                  <code>{{ sv.column }}</code>
                  <span v-if="sv.piiMasked" class="pii-tag">PII Masked</span>
                  <span v-else>{{ sv.sampleValues.slice(0, 5).join(', ') }}</span>
                </div>
              </div>
            </div>

            <p v-if="activeTrace.stage4Validation.readOnlyExecution" class="exec-note">
              {{ activeTrace.stage4Validation.readOnlyExecution.note }}
            </p>
          </section>
        </div>
      </div>
    </div>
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

.sandbox-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 16px;
  flex-wrap: wrap;
  flex-shrink: 0;
}

.head-left {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.head-icon {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%);
  color: #fff;
  flex-shrink: 0;
}

.head-left h1 {
  font-size: 18px;
  font-weight: 700;
}

.head-sub {
  margin-top: 2px;
  font-size: 12px;
  color: var(--text-muted);
}

.head-controls {
  display: flex;
  align-items: flex-end;
  gap: 12px;
  flex-wrap: wrap;
}

.ws-picker {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.ws-picker span {
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
  color: var(--text-muted);
}

.ws-picker select {
  height: 34px;
  padding: 0 10px;
  border: 1px solid var(--border-strong);
  border-radius: 9px;
  background: #fff;
  font-size: 12.5px;
  font-weight: 600;
}

.mode-switch {
  display: inline-flex;
  padding: 3px;
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  background: var(--surface-soft);
}

.mode-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 11px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: var(--text-muted);
  font-size: 12px;
  font-weight: 600;
}

.mode-btn.is-active {
  background: #fff;
  color: var(--accent-strong);
  box-shadow: var(--shadow-xs);
}

.sandbox-grid {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 270px minmax(0, 1fr);
  gap: 12px;
}

.history-pane {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}

.pane-head {
  padding: 10px 12px;
  border-bottom: 1px solid var(--border);
  background: var(--surface-soft);
}

.pane-head h3 {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 700;
}

.history-list {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.run-row {
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: 9px;
  background: #fff;
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.run-row.is-selected {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.run-row__top {
  display: flex;
  justify-content: space-between;
  gap: 4px;
}

.run-q {
  font-size: 12px;
  font-weight: 550;
  color: var(--text);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.trace-pane {
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow-y: auto;
}

.composer {
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex-shrink: 0;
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
}

.run-btn {
  height: 38px;
  padding: 0 16px;
  font-size: 13px;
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
  padding: 3px 9px;
  border: 1px solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--surface-soft);
  font-size: 11px;
  color: var(--text-secondary);
}

.sample-chip:hover {
  border-color: #a5b4fc;
  color: var(--accent-strong);
}

.empty-trace {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 32px;
  color: var(--text-muted);
}

.empty-trace__icon {
  color: var(--accent);
}

.trace-stages {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-bottom: 12px;
}

.trace-meta {
  display: flex;
  gap: 8px;
  align-items: center;
}

.mode-pill {
  padding: 2px 8px;
  border-radius: var(--radius-pill);
  font-size: 10.5px;
  font-weight: 700;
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
  font-size: 10.5px;
  font-weight: 700;
  margin-left: auto;
}

.status-pill--ok {
  background: var(--success-soft);
  color: var(--success);
}

.status-pill--err {
  background: var(--danger-soft);
  color: var(--danger);
}

.stage-card {
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.stage-head {
  display: flex;
  align-items: center;
  gap: 8px;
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
}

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
}

.filter-tag {
  font-family: var(--font-mono);
  font-size: 11px;
  color: #b45309;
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

.val-meta {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
  font-size: 11.5px;
  color: var(--text-muted);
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

.exec-note {
  font-size: 11px;
  color: var(--text-subtle);
}

.err-banner {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 7px 10px;
  border-radius: 8px;
  background: var(--danger-soft);
  color: var(--danger);
  font-size: 12px;
}

.empty-hint {
  font-size: 12px;
  color: var(--text-subtle);
}

@media (max-width: 1080px) {
  .sandbox-grid,
  .bindings-grid {
    grid-template-columns: 1fr;
  }
}
</style>
