<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Database,
  Loader2,
  RotateCw,
  Sparkles,
  X,
} from 'lucide-vue-next'
import { useConsoleStore } from '@/stores/console'
import type {
  ExpertDetail,
  SchemaInferingConflict,
  SchemaInferingDecision,
  SchemaInferingInput,
} from '@/types'

const props = defineProps<{
  domainId: string
  domainName: string
}>()

const emit = defineEmits<{
  close: []
  applied: [expert: ExpertDetail]
}>()

interface RowResolution {
  decision: SchemaInferingDecision | 'none'
  userMeaning: string
}

const store = useConsoleStore()

const step = ref<1 | 2>(1)
const selectedIds = ref<string[]>([])
const conflicts = ref<SchemaInferingConflict[]>([])
const resolutions = ref<Record<string, RowResolution>>({})
const loadingConflicts = ref(false)
const applying = ref(false)
const previewError = ref<string | null>(null)
const applyError = ref<string | null>(null)

const connectors = computed(() => store.connectors)
const connectorsLoading = computed(() => store.connectorsLoading)
const connectorsError = computed(() => store.connectorsError)

const resolvedCount = computed(
  () => conflicts.value.filter((conflict) => isResolved(conflict)).length,
)

const allResolved = computed(() =>
  conflicts.value.every((conflict) => isResolved(conflict)),
)

const canConfirm = computed(
  () => conflicts.value.length === 0 || allResolved.value,
)

function isSelected(connectorId: string): boolean {
  return selectedIds.value.includes(connectorId)
}

function toggleConnector(connectorId: string): void {
  if (applying.value || loadingConflicts.value) return
  previewError.value = null
  if (isSelected(connectorId)) {
    selectedIds.value = selectedIds.value.filter((id) => id !== connectorId)
  } else {
    selectedIds.value = [...selectedIds.value, connectorId]
  }
}

function retryConnectors(): void {
  void store.ensureConnectors(true)
}

function initResolutions(list: SchemaInferingConflict[]): void {
  const next: Record<string, RowResolution> = {}
  for (const conflict of list) {
    next[conflict.id] = { decision: 'none', userMeaning: '' }
  }
  resolutions.value = next
}

function isResolved(conflict: SchemaInferingConflict): boolean {
  const resolution = resolutions.value[conflict.id]
  if (!resolution) return false
  if (resolution.decision === 'existing' || resolution.decision === 'new') return true
  return resolution.decision === 'user' && resolution.userMeaning.trim().length > 0
}

function isDimmed(conflict: SchemaInferingConflict, column: 'existing' | 'new' | 'user'): boolean {
  const resolution = resolutions.value[conflict.id]
  if (!resolution || resolution.decision === 'none') return false
  if (resolution.decision === 'existing') return column !== 'existing'
  if (resolution.decision === 'new') return column !== 'new'
  return column !== 'user'
}

function accept(conflictId: string, decision: 'existing' | 'new'): void {
  if (applying.value) return
  const resolution = resolutions.value[conflictId]
  if (!resolution) return
  applyError.value = null
  resolution.decision = decision
  resolution.userMeaning = ''
}

function handleUserInput(conflictId: string, event: Event): void {
  if (applying.value) return
  const resolution = resolutions.value[conflictId]
  if (!resolution) return
  const value = (event.target as HTMLTextAreaElement).value
  applyError.value = null
  resolution.userMeaning = value
  if (value.trim().length > 0) {
    resolution.decision = 'user'
  } else if (resolution.decision === 'user') {
    resolution.decision = 'none'
  }
}

function cancelResolution(conflictId: string): void {
  if (applying.value) return
  const resolution = resolutions.value[conflictId]
  if (!resolution) return
  applyError.value = null
  resolution.decision = 'none'
  resolution.userMeaning = ''
}

async function goReview(): Promise<void> {
  if (selectedIds.value.length === 0 || loadingConflicts.value) return
  loadingConflicts.value = true
  previewError.value = null
  try {
    const result = await store.previewSchemaInfering(props.domainId, [...selectedIds.value])
    conflicts.value = result
    initResolutions(result)
    step.value = 2
  } catch (error) {
    previewError.value =
      error instanceof Error
        ? error.message
        : 'Unable to analyze the selected OpenMetadata entries.'
  } finally {
    loadingConflicts.value = false
  }
}

function goBack(): void {
  if (applying.value) return
  applyError.value = null
  step.value = 1
}

function goToStep(target: 1 | 2): void {
  if (applying.value) return
  if (target === 1) {
    step.value = 1
    applyError.value = null
  }
}

async function handleConfirm(): Promise<void> {
  if (applying.value || !canConfirm.value) return
  applying.value = true
  applyError.value = null
  const input: SchemaInferingInput = {
    connectorIds: [...selectedIds.value],
    resolutions: conflicts.value.map((conflict) => {
      const resolution = resolutions.value[conflict.id]
      return {
        conflictId: conflict.id,
        decision: resolution.decision === 'none' ? 'existing' : resolution.decision,
        userMeaning:
          resolution.decision === 'user' ? resolution.userMeaning.trim() : undefined,
      }
    }),
  }
  try {
    const updated = await store.applySchemaInfering(props.domainId, input)
    emit('applied', updated)
  } catch (error) {
    applyError.value =
      error instanceof Error ? error.message : 'Unable to apply the inferred glossary.'
  } finally {
    applying.value = false
  }
}

function handleClose(): void {
  if (applying.value) return
  emit('close')
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    handleClose()
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
  void store.ensureConnectors()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <Teleport to="body">
    <div class="wizard-overlay" role="presentation" @mousedown.self="handleClose">
      <div
        class="wizard"
        role="dialog"
        aria-modal="true"
        aria-labelledby="schema-wizard-title"
      >
        <header class="wizard__header">
          <div class="wizard__heading">
            <span class="wizard__icon" aria-hidden="true">
              <Sparkles :size="20" />
            </span>
            <div>
              <p class="eyebrow">Schema Infering</p>
              <h2 id="schema-wizard-title" class="wizard__title">
                Schema Infering · {{ domainName }}
              </h2>
              <p class="wizard__subtitle">
                Choose OpenMetadata entries to infer from, then resolve any semantic conflicts
                with the existing {{ domainName }} ontology.
              </p>
            </div>
          </div>
          <button
            type="button"
            class="wizard__close"
            aria-label="Close dialog"
            :disabled="applying"
            @click="handleClose"
          >
            <X :size="18" />
          </button>
        </header>

        <div class="wizard__steps" role="tablist" aria-label="Schema infering steps">
          <button
            type="button"
            role="tab"
            class="wizard-step"
            :class="{ 'is-active': step === 1, 'is-done': step === 2 }"
            :aria-selected="step === 1"
            @click="goToStep(1)"
          >
            <span class="wizard-step__num">
              <Check v-if="step === 2" :size="12" :stroke-width="3" />
              <template v-else>1</template>
            </span>
            OpenMetadata
          </button>
          <span class="wizard-step__line" aria-hidden="true"></span>
          <button
            type="button"
            role="tab"
            class="wizard-step"
            :class="{ 'is-active': step === 2 }"
            :aria-selected="step === 2"
            :disabled="step === 1 || applying"
            @click="step = 2"
          >
            <span class="wizard-step__num">2</span>
            Review conflicts
          </button>
        </div>

        <div class="wizard__body">
          <div v-if="step === 1" class="step-panel">
            <div class="step-intro">
              <h3>Select OpenMetadata</h3>
              <p>
                Pick one or more OpenMetadata entries whose schema metadata should be read to
                infer new glossary knowledge for this ontology.
              </p>
            </div>

            <div v-if="connectorsLoading" class="wizard-state" aria-busy="true">
              <Loader2 :size="20" class="spin" />
              <p class="wizard-state__title">Loading OpenMetadata…</p>
              <p class="wizard-state__text">Fetching available OpenMetadata entries.</p>
            </div>

            <div v-else-if="connectorsError" class="wizard-state" role="alert">
              <span class="wizard-state__icon wizard-state__icon--error" aria-hidden="true">
                <AlertCircle :size="20" />
              </span>
              <p class="wizard-state__title">Unable to load OpenMetadata</p>
              <p class="wizard-state__text">{{ connectorsError }}</p>
              <button type="button" class="wizard-state__btn" @click="retryConnectors">
                <RotateCw :size="14" />
                Retry
              </button>
            </div>

            <div v-else-if="connectors.length === 0" class="wizard-state">
              <span class="wizard-state__icon" aria-hidden="true">
                <Database :size="20" />
              </span>
              <p class="wizard-state__title">No OpenMetadata entries available</p>
              <p class="wizard-state__text">
                Add an entry in OpenMetadata before running schema infering.
              </p>
            </div>

            <div v-else class="connector-grid">
              <button
                v-for="connector in connectors"
                :key="connector.id"
                type="button"
                class="connector-option"
                :class="{ 'is-selected': isSelected(connector.id) }"
                :aria-pressed="isSelected(connector.id)"
                :disabled="loadingConflicts"
                @click="toggleConnector(connector.id)"
              >
                <span class="connector-option__check" aria-hidden="true">
                  <Check v-if="isSelected(connector.id)" :size="13" :stroke-width="3" />
                </span>
                <span class="connector-option__body">
                  <span class="connector-option__head">
                    <span class="connector-option__name">{{ connector.name }}</span>
                    <span class="connector-option__badge connector-option__badge--domain">
                      {{ connector.domain }}
                    </span>
                    <span class="connector-option__badge connector-option__badge--subdomain">
                      {{ connector.subDomain }}
                    </span>
                    <span
                      class="connector-option__badge"
                      :class="
                        connector.published
                          ? 'connector-option__badge--published'
                          : 'connector-option__badge--draft'
                      "
                    >
                      {{ connector.published ? 'Published' : 'Unpublished' }}
                    </span>
                  </span>
                  <code class="connector-option__id">{{ connector.id }}</code>
                  <span class="connector-option__meta">Updated {{ connector.updatedAt }}</span>
                </span>
              </button>
            </div>

            <p v-if="previewError" class="wizard-alert" role="alert">
              <AlertCircle :size="15" />
              {{ previewError }}
            </p>
          </div>

          <div v-else class="step-panel">
            <div class="step-intro step-intro--row">
              <div>
                <h3>Review semantic conflicts</h3>
                <p>
                  Compare the meaning inferred from the selected OpenMetadata entries with the
                  existing {{ domainName }} ontology. Accept one side, or write your own
                  definition.
                </p>
              </div>
              <span class="conflict-progress">
                {{ resolvedCount }} / {{ conflicts.length }} resolved
              </span>
            </div>

            <div v-if="conflicts.length === 0" class="wizard-state wizard-state--empty">
              <span class="wizard-state__icon wizard-state__icon--success" aria-hidden="true">
                <CheckCircle2 :size="20" />
              </span>
              <p class="wizard-state__title">No meaning conflicts detected</p>
              <p class="wizard-state__text">
                The selected OpenMetadata entries align with the existing {{ domainName }}
                ontology. You can confirm to finish.
              </p>
            </div>

            <div v-else class="conflict-table-wrap">
              <table class="conflict-table">
                <thead>
                  <tr>
                    <th class="col-glossary">Glossary</th>
                    <th class="col-meaning">Existing meaning</th>
                    <th class="col-meaning">New meaning</th>
                    <th class="col-user">User define meaning</th>
                    <th class="col-action">Action</th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="conflict in conflicts"
                    :key="conflict.id"
                    :class="{ 'is-resolved': isResolved(conflict) }"
                  >
                    <td class="col-glossary">
                      <span class="conflict-term">{{ conflict.term }}</span>
                    </td>
                    <td
                      class="col-meaning"
                      :class="{
                        'is-dimmed': isDimmed(conflict, 'existing'),
                        'is-accepted': resolutions[conflict.id].decision === 'existing',
                      }"
                    >
                      <span
                        v-if="resolutions[conflict.id].decision === 'existing'"
                        class="accepted-flag"
                      >
                        <CheckCircle2 :size="12" />
                        Accepted
                      </span>
                      <p>{{ conflict.existingMeaning }}</p>
                    </td>
                    <td
                      class="col-meaning"
                      :class="{
                        'is-dimmed': isDimmed(conflict, 'new'),
                        'is-accepted': resolutions[conflict.id].decision === 'new',
                      }"
                    >
                      <span
                        v-if="resolutions[conflict.id].decision === 'new'"
                        class="accepted-flag"
                      >
                        <CheckCircle2 :size="12" />
                        Accepted
                      </span>
                      <p>{{ conflict.newMeaning }}</p>
                    </td>
                    <td
                      class="col-user"
                      :class="{
                        'is-dimmed': isDimmed(conflict, 'user'),
                        'is-accepted': resolutions[conflict.id].decision === 'user',
                      }"
                    >
                      <span
                        v-if="resolutions[conflict.id].decision === 'user'"
                        class="accepted-flag"
                      >
                        <CheckCircle2 :size="12" />
                        Custom meaning
                      </span>
                      <textarea
                        class="user-meaning-input"
                        rows="3"
                        placeholder="Write your own meaning…"
                        :value="resolutions[conflict.id].userMeaning"
                        :disabled="
                          resolutions[conflict.id].decision === 'existing' ||
                          resolutions[conflict.id].decision === 'new'
                        "
                        @input="handleUserInput(conflict.id, $event)"
                      ></textarea>
                    </td>
                    <td class="col-action">
                      <div class="action-stack">
                        <button
                          type="button"
                          class="action-btn"
                          :class="{
                            'is-active': resolutions[conflict.id].decision === 'existing',
                          }"
                          :disabled="applying"
                          @click="accept(conflict.id, 'existing')"
                        >
                          Accept existing
                        </button>
                        <button
                          type="button"
                          class="action-btn"
                          :class="{ 'is-active': resolutions[conflict.id].decision === 'new' }"
                          :disabled="applying"
                          @click="accept(conflict.id, 'new')"
                        >
                          Accept new
                        </button>
                        <button
                          type="button"
                          class="action-btn action-btn--cancel"
                          :disabled="
                            applying ||
                            (resolutions[conflict.id].decision === 'none' &&
                              resolutions[conflict.id].userMeaning.length === 0)
                          "
                          @click="cancelResolution(conflict.id)"
                        >
                          Cancel
                        </button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <p v-if="applyError" class="wizard-alert" role="alert">
              <AlertCircle :size="15" />
              {{ applyError }}
            </p>
          </div>
        </div>

        <footer class="wizard__footer">
          <p class="wizard__footer-hint">
            <template v-if="step === 1">
              {{ selectedIds.length }} OpenMetadata
              {{ selectedIds.length === 1 ? 'entry' : 'entries' }} selected
            </template>
            <template v-else-if="conflicts.length > 0 && !allResolved">
              Resolve all conflicts to confirm
            </template>
            <template v-else-if="conflicts.length > 0">All conflicts resolved</template>
            <template v-else>No conflicts to resolve</template>
          </p>
          <div class="wizard__actions">
            <button
              v-if="step === 2"
              type="button"
              class="btn-ghost wizard__back"
              :disabled="applying"
              @click="goBack"
            >
              <ArrowLeft :size="14" />
              Back
            </button>
            <button
              type="button"
              class="btn-ghost wizard__cancel"
              :disabled="applying"
              @click="handleClose"
            >
              Cancel
            </button>
            <button
              v-if="step === 1"
              type="button"
              class="btn-primary wizard__next"
              :disabled="
                selectedIds.length === 0 || connectorsLoading || loadingConflicts
              "
              @click="goReview"
            >
              <Loader2 v-if="loadingConflicts" :size="15" class="spin" />
              <ArrowRight v-else :size="15" />
              {{ loadingConflicts ? 'Analyzing…' : 'Review conflicts' }}
            </button>
            <button
              v-else
              type="button"
              class="btn-primary wizard__confirm"
              :disabled="!canConfirm || applying"
              @click="handleConfirm"
            >
              <Loader2 v-if="applying" :size="15" class="spin" />
              <Check v-else :size="15" />
              {{ applying ? 'Applying…' : 'Confirm' }}
            </button>
          </div>
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.wizard-overlay {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(15, 23, 42, 0.46);
  backdrop-filter: blur(6px);
  animation: overlay-in 0.16s ease both;
}

.wizard {
  display: flex;
  flex-direction: column;
  width: min(1120px, 100%);
  max-height: calc(100vh - 48px);
  overflow: hidden;
  background: var(--surface);
  border-radius: 22px;
  box-shadow: 0 28px 70px -16px rgba(15, 23, 42, 0.42);
  animation: modal-in 0.2s ease both;
}

.wizard__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  padding: 18px 22px 14px;
  border-bottom: 1px solid var(--border);
}

.wizard__heading {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  min-width: 0;
}

.wizard__icon {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 13px;
  background: linear-gradient(135deg, #4f46e5 0%, #6366f1 56%, #7c3aed 100%);
  color: #fff;
  box-shadow: 0 10px 20px -8px rgba(79, 70, 229, 0.55);
  flex-shrink: 0;
}

.wizard__title {
  margin-top: 1px;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.wizard__subtitle {
  margin-top: 3px;
  color: var(--text-secondary);
  font-size: 12.5px;
  line-height: 1.5;
}

.wizard__close {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 1px solid transparent;
  border-radius: 9px;
  background: transparent;
  color: var(--text-muted);
  transition:
    background 0.15s ease,
    color 0.15s ease;
  flex-shrink: 0;
}

.wizard__close:hover:not(:disabled) {
  background: var(--surface-muted);
  color: var(--text);
}

.wizard__steps {
  display: flex;
  align-items: stretch;
  gap: 8px;
  padding: 0 22px;
  height: 46px;
  border-bottom: 1px solid var(--border);
  background: linear-gradient(180deg, #fbfcff 0%, #ffffff 100%);
  flex-shrink: 0;
}

.wizard-step {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 0 6px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  font-size: 13px;
  font-weight: 600;
  transition: color 0.18s ease;
}

.wizard-step:disabled {
  cursor: default;
  opacity: 0.72;
}

.wizard-step:not(:disabled):hover {
  color: var(--text);
}

.wizard-step__num {
  display: grid;
  place-items: center;
  width: 21px;
  height: 21px;
  border-radius: 50%;
  background: #eef1f7;
  color: #7c8799;
  font-size: 11px;
  font-weight: 700;
  transition:
    background 0.18s ease,
    color 0.18s ease,
    box-shadow 0.18s ease;
}

.wizard-step.is-active {
  color: var(--accent-strong);
}

.wizard-step.is-active .wizard-step__num {
  background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%);
  color: #fff;
  box-shadow: 0 4px 10px -3px rgba(79, 70, 229, 0.55);
}

.wizard-step.is-done {
  color: #4f46e5;
}

.wizard-step.is-done .wizard-step__num {
  background: #e0e7ff;
  color: #4338ca;
}

.wizard-step.is-active::after {
  content: '';
  position: absolute;
  left: 2px;
  right: 2px;
  bottom: 0;
  height: 2.5px;
  border-radius: 3px 3px 0 0;
  background: linear-gradient(90deg, #4f46e5 0%, #7c3aed 100%);
}

.wizard-step__line {
  width: 28px;
  height: 1px;
  align-self: center;
  background: #dfe5ef;
}

.wizard__body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 16px 22px 18px;
}

.step-panel {
  display: flex;
  flex-direction: column;
  gap: 13px;
}

.step-intro h3 {
  font-size: 15px;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.step-intro p {
  margin-top: 4px;
  color: var(--text-secondary);
  font-size: 12.5px;
  line-height: 1.55;
}

.step-intro--row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
}

.conflict-progress {
  flex-shrink: 0;
  padding: 4px 10px;
  border-radius: var(--radius-pill);
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-size: 11.5px;
  font-weight: 650;
  white-space: nowrap;
}

.wizard-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 30px 18px;
  border: 1px dashed var(--border-strong);
  border-radius: 14px;
  background: var(--surface-muted);
  text-align: center;
  color: var(--text-secondary);
}

.wizard-state__icon {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 12px;
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.wizard-state__icon--error {
  background: var(--danger-soft);
  color: var(--danger);
}

.wizard-state__icon--success {
  background: #e8f8ef;
  color: #15803d;
}

.wizard-state__title {
  font-size: 13.5px;
  font-weight: 650;
  color: var(--text);
}

.wizard-state__text {
  max-width: 420px;
  font-size: 12px;
  line-height: 1.5;
}

.wizard-state__btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  margin-top: 3px;
  padding: 0 12px;
  border: 1px solid var(--border-strong);
  border-radius: 9px;
  background: var(--surface);
  color: var(--text);
  font-size: 12px;
  font-weight: 600;
}

.connector-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
}

.connector-option {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  width: 100%;
  padding: 11px 12px;
  border: 1px solid var(--border);
  border-radius: 13px;
  background: var(--surface);
  text-align: left;
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease,
    background 0.16s ease,
    transform 0.16s ease;
}

.connector-option:hover:not(:disabled) {
  border-color: #c7d2fe;
  background: #fbfcff;
  transform: translateY(-1px);
  box-shadow: 0 8px 18px -12px rgba(79, 70, 229, 0.4);
}

.connector-option.is-selected {
  border-color: #818cf8;
  background: linear-gradient(180deg, #f8f9ff 0%, #f1f4ff 100%);
  box-shadow:
    0 0 0 3px rgba(99, 102, 241, 0.1),
    0 8px 18px -12px rgba(79, 70, 229, 0.45);
}

.connector-option:disabled {
  opacity: 0.72;
}

.connector-option__check {
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
  margin-top: 1px;
  border: 1.5px solid #cbd5e1;
  border-radius: 6px;
  background: #fff;
  color: #fff;
  flex-shrink: 0;
  transition:
    background 0.16s ease,
    border-color 0.16s ease;
}

.connector-option.is-selected .connector-option__check {
  border-color: #4f46e5;
  background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%);
}

.connector-option__body {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.connector-option__head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.connector-option__name {
  color: var(--text);
  font-size: 13px;
  font-weight: 650;
}

.connector-option__badge {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 7px;
  border-radius: var(--radius-pill);
  background: var(--surface-muted);
  color: var(--text-secondary);
  font-size: 10.5px;
  font-weight: 600;
  white-space: nowrap;
}

.connector-option__badge--domain {
  background: #eef2ff;
  color: #4338ca;
}

.connector-option__badge--subdomain {
  background: #f0f9ff;
  color: #0369a1;
}

.connector-option__badge--published {
  background: #e8f8ef;
  color: #15803d;
}

.connector-option__badge--draft {
  background: #f1f5f9;
  color: #64748b;
}

.connector-option__id {
  align-self: flex-start;
  padding: 2px 6px;
  border-radius: 6px;
  background: var(--surface-muted);
  color: #475569;
  font-family: 'SFMono-Regular', ui-monospace, Menlo, monospace;
  font-size: 11px;
  overflow-wrap: anywhere;
}

.connector-option__meta {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  color: var(--text-muted);
  font-size: 11px;
}

.conflict-table-wrap {
  overflow-x: auto;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--surface);
}

.conflict-table {
  width: 100%;
  min-width: 960px;
  border-collapse: separate;
  border-spacing: 0;
  table-layout: fixed;
}

.conflict-table th {
  padding: 9px 11px;
  background: #f8faff;
  color: var(--text-secondary);
  font-size: 11px;
  font-weight: 650;
  letter-spacing: 0.02em;
  text-align: left;
  text-transform: uppercase;
  border-bottom: 1px solid var(--border);
}

.conflict-table td {
  padding: 10px 11px;
  vertical-align: top;
  border-bottom: 1px solid var(--border);
  transition:
    background 0.16s ease,
    opacity 0.16s ease;
}

.conflict-table tbody tr:last-child td {
  border-bottom: none;
}

.conflict-table .col-glossary {
  width: 15%;
}

.conflict-table .col-meaning {
  width: 22%;
}

.conflict-table .col-user {
  width: 21%;
}

.conflict-table .col-action {
  width: 20%;
}

.conflict-term {
  display: inline-block;
  color: var(--text);
  font-size: 12.5px;
  font-weight: 650;
  line-height: 1.45;
}

.col-meaning p {
  color: var(--text-secondary);
  font-size: 12px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.conflict-table td.is-dimmed {
  background: #f8f9fb;
}

.conflict-table td.is-dimmed p,
.conflict-table td.is-dimmed .user-meaning-input {
  opacity: 0.42;
  filter: grayscale(0.45);
}

.conflict-table td.is-accepted {
  background: #f5f7ff;
  box-shadow: inset 0 0 0 1px rgba(129, 140, 248, 0.35);
}

.accepted-flag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 5px;
  color: var(--accent-strong);
  font-size: 10.5px;
  font-weight: 650;
}

.user-meaning-input {
  width: 100%;
  min-height: 70px;
  padding: 7px 8px;
  border: 1px solid var(--border-strong);
  border-radius: 9px;
  background: var(--surface);
  color: var(--text);
  font-family: inherit;
  font-size: 12px;
  line-height: 1.5;
  resize: vertical;
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease,
    opacity 0.16s ease;
}

.user-meaning-input::placeholder {
  color: #98a2b3;
}

.user-meaning-input:focus {
  outline: none;
  border-color: #818cf8;
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.12);
}

.user-meaning-input:disabled {
  cursor: not-allowed;
  background: #f8f9fb;
}

.action-stack {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.action-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 26px;
  padding: 0 8px;
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  background: var(--surface);
  color: var(--text-secondary);
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
  transition:
    border-color 0.15s ease,
    background 0.15s ease,
    color 0.15s ease,
    box-shadow 0.15s ease;
}

.action-btn:hover:not(:disabled) {
  border-color: #a5b4fc;
  background: #f8f9ff;
  color: var(--accent-strong);
}

.action-btn.is-active {
  border-color: #818cf8;
  background: var(--accent-soft);
  color: var(--accent-strong);
  box-shadow: inset 0 0 0 1px rgba(129, 140, 248, 0.35);
}

.action-btn--cancel:hover:not(:disabled) {
  border-color: #fca5a5;
  background: #fff5f5;
  color: #b91c1c;
}

.action-btn:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.wizard-alert {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 8px 11px;
  border-radius: 10px;
  background: var(--danger-soft);
  color: var(--danger);
  font-size: 12px;
  line-height: 1.45;
}

.wizard__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 12px 22px;
  border-top: 1px solid var(--border);
  background: #fbfcff;
  flex-shrink: 0;
}

.wizard__footer-hint {
  color: var(--text-muted);
  font-size: 12px;
}

.wizard__actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.wizard__back,
.wizard__cancel {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 38px;
  padding: 0 14px;
  font-size: 12.5px;
}

.wizard__next,
.wizard__confirm {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  height: 38px;
  padding: 0 18px;
  font-size: 13px;
}

@media (max-width: 760px) {
  .wizard-overlay {
    padding: 12px;
  }

  .wizard {
    max-height: calc(100vh - 24px);
    border-radius: 18px;
  }

  .wizard__header {
    padding: 14px 16px 12px;
  }

  .wizard__steps {
    padding: 0 16px;
  }

  .wizard__body {
    padding: 14px 16px 16px;
  }

  .connector-grid {
    grid-template-columns: 1fr;
  }

  .step-intro--row {
    flex-direction: column;
    gap: 7px;
  }

  .wizard__footer {
    flex-direction: column;
    align-items: stretch;
    gap: 9px;
    padding: 11px 16px;
  }

  .wizard__actions {
    justify-content: flex-end;
  }
}
</style>
