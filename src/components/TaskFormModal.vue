<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Check, CheckCircle2, Loader2, Sparkles, Users, X } from 'lucide-vue-next'
import type { CreateTaskInput, ExpertSummary } from '@/types'

const props = defineProps<{
  experts: ExpertSummary[]
  saving: boolean
  error: string | null
}>()

const emit = defineEmits<{
  close: []
  submit: [input: CreateTaskInput]
}>()

const requirement = ref('')
const selectedExpertId = ref('')
const localErrors = ref<{ requirement?: string }>({})
const requirementInput = ref<HTMLTextAreaElement | null>(null)

const hasExperts = computed(() => props.experts.length > 0)

watch(
  () => props.experts,
  (experts) => {
    if (selectedExpertId.value && !experts.some((expert) => expert.id === selectedExpertId.value)) {
      selectedExpertId.value = ''
    }
  },
)

function clearRequirementError(): void {
  if (localErrors.value.requirement) {
    localErrors.value.requirement = undefined
  }
}

function selectExpert(expertId: string): void {
  selectedExpertId.value = selectedExpertId.value === expertId ? '' : expertId
  clearRequirementError()
}

function validate(): boolean {
  if (!hasExperts.value) {
    if (!requirement.value.trim()) {
      localErrors.value = {
        requirement: 'Expectation or requirement is required when no ontologies are available.',
      }
      return false
    }
  } else if (!requirement.value.trim() && !selectedExpertId.value) {
    localErrors.value = {
      requirement: 'Enter an expectation or requirement, or select a ontology below.',
    }
    return false
  }
  localErrors.value = {}
  return true
}

function handleClose(): void {
  if (props.saving) return
  emit('close')
}

function handleSubmit(): void {
  if (props.saving) return
  if (!validate()) return
  emit('submit', {
    requirement: requirement.value.trim() || undefined,
    expertId: selectedExpertId.value || undefined,
  })
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    handleClose()
  }
}

onMounted(async () => {
  window.addEventListener('keydown', handleKeydown)
  await nextTick()
  requirementInput.value?.focus()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <Teleport to="body">
    <div class="task-modal-overlay" role="presentation" @mousedown.self="handleClose">
      <div class="task-modal" role="dialog" aria-modal="true" aria-labelledby="task-modal-title">
        <header class="task-modal__header">
          <div>
            <p class="eyebrow">New task</p>
            <h2 id="task-modal-title">Start a New Task</h2>
            <p class="task-modal__subtitle">
              Tell us what you need. We’ll route the task to the best ontology — or you can choose
              one yourself.
            </p>
          </div>
          <button
            type="button"
            class="task-modal__close"
            aria-label="Close dialog"
            :disabled="saving"
            @click="handleClose"
          >
            <X :size="18" />
          </button>
        </header>

        <form class="task-modal__body" novalidate @submit.prevent="handleSubmit">
          <section class="requirement-field">
            <div class="requirement-field__label-row">
              <label for="task-requirement" class="requirement-field__label">
                <Sparkles :size="15" />
                Expectation or requirement
              </label>
              <span class="field-badge" :class="{ 'field-badge--required': !hasExperts }">
                {{ hasExperts ? 'Optional' : 'Required' }}
              </span>
            </div>
            <textarea
              id="task-requirement"
              ref="requirementInput"
              v-model="requirement"
              class="requirement-field__input"
              :class="{ 'has-error': localErrors.requirement }"
              rows="4"
              placeholder="We will direct the best ontology to the task based on the expectation or requirement filled up"
              @input="clearRequirementError"
            ></textarea>
            <p v-if="localErrors.requirement" class="field__error" role="alert">
              {{ localErrors.requirement }}
            </p>
            <p v-else-if="hasExperts" class="requirement-field__hint">
              Provide a requirement, pick a ontology below, or both — at least one input is
              required. Leave the ontology unselected and the agent will route automatically.
            </p>
            <p v-else class="requirement-field__hint">
              No ontologies are available yet. Describe your expectation or requirement and a new
              ontology will be created automatically using this text as its description.
            </p>
          </section>

          <section class="experts-picker">
            <div class="experts-picker__header">
              <div>
                <p class="experts-picker__label">
                  <Users :size="15" />
                  Choose a ontology
                </p>
                <p class="experts-picker__hint">
                  {{
                    hasExperts
                      ? 'Optional. Select one of your existing ontologies to handle this task directly.'
                      : 'Your existing ontologies will appear here once available.'
                  }}
                </p>
              </div>
              <span v-if="hasExperts" class="field-badge">Optional</span>
            </div>

            <div v-if="hasExperts" class="experts-picker__list" role="radiogroup" aria-label="Existing ontologies">
              <button
                v-for="expert in experts"
                :key="expert.id"
                type="button"
                class="expert-option"
                :class="{ 'is-selected': selectedExpertId === expert.id }"
                role="radio"
                :aria-checked="selectedExpertId === expert.id"
                @click="selectExpert(expert.id)"
              >
                <span class="expert-option__avatar" aria-hidden="true">
                  {{ expert.name.charAt(0).toUpperCase() }}
                </span>
                <span class="expert-option__copy">
                  <span class="expert-option__name">{{ expert.name }}</span>
                  <span class="expert-option__description">{{ expert.description }}</span>
                </span>
                <span class="expert-option__check" aria-hidden="true">
                  <CheckCircle2 v-if="selectedExpertId === expert.id" :size="18" />
                  <span v-else class="expert-option__radio"></span>
                </span>
              </button>
            </div>

            <div v-else class="experts-picker__empty">
              <span class="experts-picker__empty-icon" aria-hidden="true">
                <Users :size="18" />
              </span>
              <p>No ontologies yet — a new ontology will be generated from your requirement.</p>
            </div>
          </section>

          <p v-if="error" class="task-modal__error" role="alert">{{ error }}</p>

          <footer class="task-modal__footer">
            <button
              type="button"
              class="task-modal__cancel"
              :disabled="saving"
              @click="handleClose"
            >
              Cancel
            </button>
            <button type="submit" class="btn-primary task-modal__submit" :disabled="saving">
              <Loader2 v-if="saving" :size="15" class="spin" />
              <Check v-else :size="15" />
              {{ saving ? 'Creating task…' : 'Confirm & Start Task' }}
            </button>
          </footer>
        </form>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.task-modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(15, 23, 42, 0.46);
  backdrop-filter: blur(6px);
  animation: overlay-in 0.16s ease both;
}

.task-modal {
  width: min(620px, 100%);
  max-height: calc(100vh - 48px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--surface);
  border-radius: 22px;
  box-shadow: 0 28px 70px -16px rgba(15, 23, 42, 0.42);
  animation: modal-in 0.2s ease both;
}

.task-modal__header {
  flex-shrink: 0;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 15px 20px 12px;
  background: var(--surface);
  border-bottom: 1px solid var(--border);
}

.task-modal__header h2 {
  margin-top: 1px;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.task-modal__subtitle {
  margin-top: 3px;
  max-width: 480px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-muted);
}

.task-modal__close {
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
    background 0.15s ease,
    color 0.15s ease;
}

.task-modal__close:hover:not(:disabled) {
  background: var(--surface-muted);
  color: var(--text);
}

.task-modal__body {
  overflow-y: auto;
  padding: 14px 20px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.requirement-field {
  padding: 12px 14px;
  border-radius: 13px;
  border: 1px solid #dbe3ff;
  background: linear-gradient(135deg, #eef2ff 0%, #faf8ff 100%);
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.requirement-field__label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.requirement-field__label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 700;
  color: #312e81;
}

.requirement-field__label svg {
  color: var(--accent);
}

.field-badge {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 8px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text-muted);
  font-size: 10.5px;
  font-weight: 650;
  letter-spacing: 0.02em;
  white-space: nowrap;
}

.field-badge--required {
  border-color: #fecaca;
  background: #fef2f2;
  color: var(--danger);
}

.requirement-field__input {
  width: 100%;
  min-height: 92px;
  padding: 10px 12px;
  border: 1.5px solid #a5b4fc;
  border-radius: 11px;
  background: var(--surface);
  font-size: 13.5px;
  line-height: 1.55;
  color: var(--text);
  resize: vertical;
  outline: none;
  box-shadow: 0 6px 16px rgba(79, 70, 229, 0.08);
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease;
}

.requirement-field__input::placeholder {
  color: #94a3b8;
}

.requirement-field__input:focus {
  border-color: var(--accent);
  box-shadow:
    0 0 0 4px var(--accent-ring),
    0 8px 20px rgba(79, 70, 229, 0.12);
}

.requirement-field__input.has-error {
  border-color: var(--danger);
}

.requirement-field__input.has-error:focus {
  box-shadow: 0 0 0 4px rgba(220, 38, 38, 0.14);
}

.requirement-field__hint {
  font-size: 12px;
  line-height: 1.55;
  color: var(--text-muted);
}

.field__error {
  font-size: 12px;
  font-weight: 550;
  color: var(--danger);
}

.experts-picker {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.experts-picker__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.experts-picker__label {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  font-weight: 650;
  color: var(--text-secondary);
}

.experts-picker__label svg {
  color: var(--text-muted);
}

.experts-picker__hint {
  margin-top: 3px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-muted);
}

.experts-picker__list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 190px;
  overflow-y: auto;
  padding-right: 2px;
}

.expert-option {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--surface);
  text-align: left;
  transition:
    border-color 0.15s ease,
    background 0.15s ease,
    box-shadow 0.15s ease;
}

.expert-option:hover {
  border-color: #c7d2fe;
  background: #f8f9ff;
}

.expert-option.is-selected {
  border-color: var(--accent);
  background: var(--accent-soft);
  box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.1);
}

.expert-option__avatar {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: var(--accent-soft-strong);
  color: var(--accent-strong);
  font-size: 13px;
  font-weight: 700;
  flex-shrink: 0;
}

.expert-option.is-selected .expert-option__avatar {
  background: linear-gradient(135deg, var(--accent), #6366f1);
  color: #fff;
}

.expert-option__copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.expert-option__name {
  font-size: 13.5px;
  font-weight: 650;
  color: var(--text);
}

.expert-option__description {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-size: 12px;
  line-height: 1.45;
  color: var(--text-muted);
}

.expert-option__check {
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  color: var(--accent);
  flex-shrink: 0;
}

.expert-option__radio {
  width: 16px;
  height: 16px;
  border: 1.5px solid var(--border-strong);
  border-radius: 50%;
}

.experts-picker__empty {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border: 1px dashed var(--border-strong);
  border-radius: 12px;
  background: var(--surface-soft);
  color: var(--text-muted);
  font-size: 12.5px;
  line-height: 1.5;
}

.experts-picker__empty-icon {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 9px;
  background: var(--surface-muted);
  color: var(--text-muted);
  flex-shrink: 0;
}

.task-modal__error {
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--danger-soft);
  color: var(--danger);
  font-size: 12.5px;
  font-weight: 500;
}

.task-modal__footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 2px;
}

.task-modal__cancel {
  height: 38px;
  padding: 0 15px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-pill);
  background: var(--surface);
  color: var(--text-secondary);
  font-size: 13px;
  font-weight: 600;
  transition:
    background 0.16s ease,
    color 0.16s ease;
}

.task-modal__cancel:hover:not(:disabled) {
  background: var(--surface-muted);
  color: var(--text);
}

.task-modal__submit {
  height: 38px;
  padding: 0 18px;
  font-size: 13px;
}

@keyframes overlay-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes modal-in {
  from {
    opacity: 0;
    transform: translateY(10px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@media (max-width: 560px) {
  .task-modal-overlay {
    padding: 12px;
    align-items: flex-end;
  }

  .task-modal__header {
    padding: 18px 18px 14px;
  }

  .task-modal__body {
    padding: 16px 18px 18px;
  }

  .task-modal__footer {
    flex-direction: column-reverse;
    align-items: stretch;
  }

  .task-modal__cancel,
  .task-modal__submit {
    justify-content: center;
  }
}
</style>
