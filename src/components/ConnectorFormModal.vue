<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { Check, ChevronDown, Database, Layers, Loader2, X } from 'lucide-vue-next'
import type {
  ConnectorMetadata,
  ConnectorMetadataInput,
  ConnectorType,
  ConnectorVisibleLayer,
} from '@/types'

const props = defineProps<{
  connector: ConnectorMetadata | null
  saving: boolean
  error: string | null
}>()

const emit = defineEmits<{
  close: []
  submit: [input: ConnectorMetadataInput]
}>()

const isEdit = computed(() => props.connector !== null)

const name = ref(props.connector?.name ?? '')
const connectorId = ref(props.connector?.id ?? '')
const type = ref<ConnectorType>(props.connector?.type ?? 'collibra')
const visibleLayer = ref<ConnectorVisibleLayer>(props.connector?.visibleLayer ?? 'schema')
const published = ref(props.connector?.published ?? false)
const localErrors = ref<{ name?: string; id?: string }>({})
const nameInput = ref<HTMLInputElement | null>(null)

const typeOptions: Array<{ value: ConnectorType; label: string }> = [
  { value: 'collibra', label: 'Collibra' },
  { value: 'mariadb', label: 'MariaDB' },
  { value: 'postgresql', label: 'PostgreSQL' },
]

const ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/

function validate(): boolean {
  const errors: { name?: string; id?: string } = {}

  if (!name.value.trim()) {
    errors.name = 'Connector name is required.'
  }

  if (!isEdit.value) {
    const idValue = connectorId.value.trim()
    if (!idValue) {
      errors.id = 'Connector ID is required.'
    } else if (!ID_PATTERN.test(idValue)) {
      errors.id = 'Use letters, numbers, hyphens, or underscores only.'
    }
  }

  localErrors.value = errors
  return Object.keys(errors).length === 0
}

function handleClose(): void {
  if (props.saving) return
  emit('close')
}

function handleSubmit(): void {
  if (props.saving) return
  if (!validate()) return

  emit('submit', {
    id: connectorId.value.trim(),
    name: name.value.trim(),
    type: type.value,
    visibleLayer: visibleLayer.value,
    published: published.value,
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
  if (!isEdit.value) {
    nameInput.value?.focus()
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <Teleport to="body">
    <div class="modal-overlay" role="presentation" @mousedown.self="handleClose">
      <div
        class="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="connector-modal-title"
      >
        <header class="modal__header">
          <div>
            <p class="eyebrow">{{ isEdit ? 'Edit connector' : 'New connector' }}</p>
            <h2 id="connector-modal-title">
              {{ isEdit ? 'Edit Connector Metadata' : 'Add Connector Metadata' }}
            </h2>
          </div>
          <button
            type="button"
            class="modal__close"
            aria-label="Close dialog"
            :disabled="saving"
            @click="handleClose"
          >
            <X :size="18" />
          </button>
        </header>

        <form class="modal__body" novalidate @submit.prevent="handleSubmit">
          <div class="field">
            <label for="connector-name" class="field__label">
              Connector Name
              <span class="field__required" aria-hidden="true">*</span>
            </label>
            <input
              id="connector-name"
              ref="nameInput"
              v-model="name"
              class="field__input"
              :class="{ 'has-error': localErrors.name }"
              type="text"
              placeholder="e.g. Core Banking Warehouse"
              autocomplete="off"
            />
            <p v-if="localErrors.name" class="field__error" role="alert">
              {{ localErrors.name }}
            </p>
          </div>

          <div class="field">
            <label for="connector-id" class="field__label">
              Connector ID
              <span class="field__required" aria-hidden="true">*</span>
            </label>
            <input
              id="connector-id"
              v-model="connectorId"
              class="field__input field__input--mono"
              :class="{ 'has-error': localErrors.id }"
              type="text"
              placeholder="e.g. mariadb-core-warehouse"
              autocomplete="off"
              :disabled="isEdit"
            />
            <p v-if="localErrors.id" class="field__error" role="alert">
              {{ localErrors.id }}
            </p>
            <p v-else class="field__hint">
              {{
                isEdit
                  ? 'The connector ID is used to reference this connector in chat and cannot be changed.'
                  : 'Users can reference this ID in task conversations to quickly select the connector.'
              }}
            </p>
          </div>

          <div class="field-row">
            <div class="field">
              <label for="connector-type" class="field__label">
                Connector Type
                <span class="field__required" aria-hidden="true">*</span>
              </label>
              <div class="select-wrap">
                <select id="connector-type" v-model="type" class="field__input field__select">
                  <option v-for="option in typeOptions" :key="option.value" :value="option.value">
                    {{ option.label }}
                  </option>
                </select>
                <ChevronDown :size="15" class="select-wrap__icon" />
              </div>
            </div>

            <div class="field">
              <span class="field__label">Visible Layer</span>
              <div class="segmented" role="radiogroup" aria-label="Visible layer">
                <button
                  type="button"
                  role="radio"
                  class="segmented__option"
                  :class="{ 'is-active': visibleLayer === 'schema' }"
                  :aria-checked="visibleLayer === 'schema'"
                  @click="visibleLayer = 'schema'"
                >
                  <Layers :size="14" />
                  Schema
                </button>
                <button
                  type="button"
                  role="radio"
                  class="segmented__option"
                  :class="{ 'is-active': visibleLayer === 'data' }"
                  :aria-checked="visibleLayer === 'data'"
                  @click="visibleLayer = 'data'"
                >
                  <Database :size="14" />
                  Data
                </button>
              </div>
            </div>
          </div>

          <p class="field__hint field__hint--layer">
            {{
              visibleLayer === 'schema'
                ? 'Schema layer exposes metadata and structure only.'
                : 'Data layer allows access to business data.'
            }}
          </p>

          <div class="publish-field">
            <div>
              <p class="field__label">Published</p>
              <p class="field__hint">
                Published connectors are visible to users when referencing data channels in task
                conversations.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              class="switch"
              :class="{ 'is-on': published }"
              :aria-checked="published"
              aria-label="Toggle published"
              @click="published = !published"
            >
              <span class="switch__thumb"></span>
            </button>
          </div>

          <p v-if="error" class="modal__error" role="alert">{{ error }}</p>

          <footer class="modal__footer">
            <button type="button" class="btn-ghost" :disabled="saving" @click="handleClose">
              Cancel
            </button>
            <button type="submit" class="btn-primary modal__submit" :disabled="saving">
              <Loader2 v-if="saving" :size="15" class="spin" />
              <Check v-else :size="15" />
              {{ saving ? 'Saving…' : isEdit ? 'Save Changes' : 'Add Connector' }}
            </button>
          </footer>
        </form>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.modal-overlay {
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

.modal {
  width: min(560px, 100%);
  max-height: calc(100vh - 48px);
  overflow-y: auto;
  background: var(--surface);
  border-radius: 22px;
  box-shadow: 0 28px 70px -16px rgba(15, 23, 42, 0.42);
  animation: modal-in 0.2s ease both;
}

.modal__header {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 15px 20px 12px;
  background: var(--surface);
  border-bottom: 1px solid var(--border);
  border-radius: 22px 22px 0 0;
}

.modal__header h2 {
  margin-top: 1px;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.modal__close {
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
}

.modal__close:hover:not(:disabled) {
  background: var(--surface-muted);
  color: var(--text);
}

.modal__body {
  padding: 14px 20px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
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
  height: 36px;
  padding: 0 11px;
  border: 1px solid var(--border-strong);
  border-radius: 9px;
  background: var(--surface);
  font-size: 13px;
  color: var(--text);
  outline: none;
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease;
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

.field__input:disabled {
  background: var(--surface-muted);
  color: var(--text-muted);
  cursor: not-allowed;
}

.field__input--mono {
  font-family: var(--font-mono);
  font-size: 12.5px;
}

.field__select {
  appearance: none;
  -webkit-appearance: none;
  padding-right: 32px;
  cursor: pointer;
}

.select-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.select-wrap__icon {
  position: absolute;
  right: 11px;
  color: var(--text-subtle);
  pointer-events: none;
}

.field__hint {
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-muted);
}

.field__hint--layer {
  margin-top: -5px;
}

.field__error {
  font-size: 12px;
  font-weight: 500;
  color: var(--danger);
}

.segmented {
  display: flex;
  gap: 3px;
  height: 36px;
  padding: 3px;
  border: 1px solid var(--border-strong);
  border-radius: 9px;
  background: var(--surface-soft);
}

.segmented__option {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--text-muted);
  font-size: 12.5px;
  font-weight: 600;
  transition:
    background 0.15s ease,
    color 0.15s ease,
    box-shadow 0.15s ease;
}

.segmented__option:hover {
  color: var(--text);
}

.segmented__option.is-active {
  background: #ffffff;
  color: var(--accent-strong);
  box-shadow: var(--shadow-xs);
}

.publish-field {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 11px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--surface-soft);
}

.modal__error {
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--danger-soft);
  color: var(--danger);
  font-size: 12.5px;
  font-weight: 500;
}

.modal__footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 4px;
}

.modal__submit {
  height: 36px;
  padding: 0 16px;
  font-size: 12.5px;
}

.btn-ghost {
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

.btn-ghost:hover:not(:disabled) {
  background: var(--surface-muted);
  color: var(--text);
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
  .modal-overlay {
    padding: 12px;
    align-items: flex-end;
  }

  .modal__header {
    padding: 18px 18px 14px;
  }

  .modal__body {
    padding: 16px 18px 18px;
  }

  .field-row {
    grid-template-columns: 1fr;
  }
}
</style>
