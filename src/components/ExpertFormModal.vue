<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { Check, Loader2, X } from 'lucide-vue-next'
import type { CreateExpertInput } from '@/types'

const props = defineProps<{
  saving: boolean
  error: string | null
}>()

const emit = defineEmits<{
  close: []
  submit: [input: CreateExpertInput]
}>()

const name = ref('')
const expectation = ref('')
const localErrors = ref<{ name?: string; expectation?: string }>({})
const nameInput = ref<HTMLInputElement | null>(null)

function validate(): boolean {
  const errors: { name?: string; expectation?: string } = {}
  if (!name.value.trim()) {
    errors.name = 'Name is required.'
  }
  if (!expectation.value.trim()) {
    errors.expectation = 'Expectation of this expert is required.'
  }
  localErrors.value = errors
  return Object.keys(errors).length === 0
}

function clearFieldError(field: 'name' | 'expectation'): void {
  if (localErrors.value[field]) {
    localErrors.value[field] = undefined
  }
}

function handleClose(): void {
  if (props.saving) return
  emit('close')
}

function handleSubmit(): void {
  if (props.saving) return
  if (!validate()) return
  emit('submit', {
    name: name.value.trim(),
    expectation: expectation.value.trim(),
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
  nameInput.value?.focus()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <Teleport to="body">
    <div class="expert-modal-overlay" role="presentation" @mousedown.self="handleClose">
      <div
        class="expert-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="expert-modal-title"
      >
        <header class="expert-modal__header">
          <div>
            <p class="eyebrow">New domain expert</p>
            <h2 id="expert-modal-title">Add Domain Expert</h2>
            <p class="expert-modal__subtitle">
              Create a new expert with an empty knowledge base. Its concept map and glossary will
              start fresh.
            </p>
          </div>
          <button
            type="button"
            class="expert-modal__close"
            aria-label="Close dialog"
            :disabled="saving"
            @click="handleClose"
          >
            <X :size="18" />
          </button>
        </header>

        <form class="expert-modal__body" novalidate @submit.prevent="handleSubmit">
          <div class="field">
            <label for="expert-name" class="field__label">
              Name
              <span class="field__required" aria-hidden="true">*</span>
            </label>
            <input
              id="expert-name"
              ref="nameInput"
              v-model="name"
              class="field__input"
              :class="{ 'has-error': localErrors.name }"
              type="text"
              placeholder="e.g. Treasury"
              autocomplete="off"
              @input="clearFieldError('name')"
            />
            <p v-if="localErrors.name" class="field__error" role="alert">
              {{ localErrors.name }}
            </p>
          </div>

          <div class="field">
            <label for="expert-expectation" class="field__label">
              Expectation of this expert
              <span class="field__required" aria-hidden="true">*</span>
            </label>
            <textarea
              id="expert-expectation"
              v-model="expectation"
              class="field__input field__textarea"
              :class="{ 'has-error': localErrors.expectation }"
              rows="4"
              placeholder="Describe what this expert should know or achieve, e.g. treasury products, cash management, and hedging rules."
              @input="clearFieldError('expectation')"
            ></textarea>
            <p v-if="localErrors.expectation" class="field__error" role="alert">
              {{ localErrors.expectation }}
            </p>
            <p v-else class="field__hint">
              This expectation guides what the new expert should learn and how its knowledge base
              should evolve.
            </p>
          </div>

          <p v-if="error" class="expert-modal__error" role="alert">{{ error }}</p>

          <footer class="expert-modal__footer">
            <button type="button" class="expert-modal__cancel" :disabled="saving" @click="handleClose">
              Cancel
            </button>
            <button type="submit" class="btn-primary expert-modal__submit" :disabled="saving">
              <Loader2 v-if="saving" :size="15" class="spin" />
              <Check v-else :size="15" />
              {{ saving ? 'Saving…' : 'Save' }}
            </button>
          </footer>
        </form>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.expert-modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(15, 23, 42, 0.42);
  backdrop-filter: blur(4px);
  animation: overlay-in 0.16s ease both;
}

.expert-modal {
  width: min(520px, 100%);
  max-height: calc(100vh - 48px);
  overflow-y: auto;
  background: var(--surface);
  border-radius: 20px;
  box-shadow: 0 24px 60px rgba(15, 23, 42, 0.28);
  animation: modal-in 0.2s ease both;
}

.expert-modal__header {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 22px 24px 16px;
  background: var(--surface);
  border-bottom: 1px solid var(--border);
  border-radius: 20px 20px 0 0;
}

.expert-modal__header h2 {
  margin-top: 2px;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.expert-modal__subtitle {
  margin-top: 5px;
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--text-muted);
}

.expert-modal__close {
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

.expert-modal__close:hover:not(:disabled) {
  background: var(--surface-muted);
  color: var(--text);
}

.expert-modal__body {
  padding: 20px 24px 22px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field__label {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12.5px;
  font-weight: 650;
  color: var(--text-secondary);
}

.field__required {
  color: var(--danger);
}

.field__input {
  width: 100%;
  height: 40px;
  padding: 0 12px;
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  background: var(--surface);
  font-size: 13.5px;
  color: var(--text);
  outline: none;
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease;
}

.field__textarea {
  height: auto;
  min-height: 104px;
  padding: 10px 12px;
  line-height: 1.55;
  resize: vertical;
}

.field__input:focus {
  border-color: var(--accent);
  box-shadow: 0 0 0 4px var(--accent-ring);
}

.field__input.has-error {
  border-color: var(--danger);
}

.field__input.has-error:focus {
  box-shadow: 0 0 0 4px rgba(220, 38, 38, 0.14);
}

.field__hint {
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-muted);
}

.field__error {
  font-size: 12px;
  font-weight: 500;
  color: var(--danger);
}

.expert-modal__error {
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--danger-soft);
  color: var(--danger);
  font-size: 12.5px;
  font-weight: 500;
}

.expert-modal__footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 6px;
}

.expert-modal__cancel {
  height: 40px;
  padding: 0 16px;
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

.expert-modal__cancel:hover:not(:disabled) {
  background: var(--surface-muted);
  color: var(--text);
}

.expert-modal__submit {
  height: 40px;
  padding: 0 20px;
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
  .expert-modal-overlay {
    padding: 12px;
    align-items: flex-end;
  }

  .expert-modal__header {
    padding: 18px 18px 14px;
  }

  .expert-modal__body {
    padding: 16px 18px 18px;
  }
}
</style>
