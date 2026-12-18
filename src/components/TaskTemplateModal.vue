<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  GraduationCap,
  LayoutTemplate,
  Loader2,
  PackageCheck,
  Server,
  Sparkles,
  Workflow,
  X,
} from 'lucide-vue-next'
import type { TaskTemplate, TemplateRole } from '@/types'

const props = defineProps<{
  template: TaskTemplate
  saving: boolean
  error: string | null
}>()

const emit = defineEmits<{
  close: []
  proceed: []
}>()

const closeButton = ref<HTMLButtonElement | null>(null)

function handleClose(): void {
  if (props.saving) return
  emit('close')
}

function handleProceed(): void {
  if (props.saving) return
  emit('proceed')
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    handleClose()
  }
}

function roleLabel(role: TemplateRole): string {
  return role === 'technician' ? 'Technician' : 'Analyst'
}

function roleDescription(role: TemplateRole): string {
  return role === 'technician'
    ? 'A hands-on operator who works directly with tools and systems to execute the process.'
    : 'An analytical reviewer who interprets data, validates outputs, and supports decisions.'
}

onMounted(async () => {
  window.addEventListener('keydown', handleKeydown)
  await nextTick()
  closeButton.value?.focus()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <Teleport to="body">
    <div class="template-modal-overlay" role="presentation" @mousedown.self="handleClose">
      <div
        class="template-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="template-modal-title"
      >
        <header class="template-modal__header">
          <div class="template-modal__heading">
            <span class="template-modal__icon" aria-hidden="true">
              <LayoutTemplate :size="20" />
            </span>
            <div>
              <p class="eyebrow">{{ props.template.category }}</p>
              <h2 id="template-modal-title">{{ props.template.name }}</h2>
              <p class="template-modal__tagline">{{ props.template.tagline }}</p>
            </div>
          </div>
          <button
            type="button"
            class="template-modal__close"
            aria-label="Close template guide"
            :disabled="props.saving"
            @click="handleClose"
          >
            <X :size="18" />
          </button>
        </header>

        <div class="template-modal__body">
          <section class="template-overview">
            <div class="template-overview__label">
              <Sparkles :size="14" />
              How the agent drives this workflow
            </div>
            <p class="template-overview__text">{{ props.template.summary }}</p>
            <p class="template-overview__note">
              <Workflow :size="14" />
              <span>
                This template is an agent-driven workflow. The agent confirms the output you
                expect, then moves forward step by step — asking for deterministic inputs whenever
                needed.
              </span>
            </p>
          </section>

          <section class="template-card template-card--role">
            <div class="template-card__head">
              <span class="template-card__icon template-card__icon--indigo" aria-hidden="true">
                <Briefcase :size="15" />
              </span>
              <h3>Target role</h3>
            </div>
            <div class="template-role">
              <span class="role-badge" :class="`role-badge--${props.template.role}`">
                {{ roleLabel(props.template.role) }}
              </span>
              <p class="template-role__description">
                {{ roleDescription(props.template.role) }}
              </p>
            </div>
          </section>

          <div class="template-grid">
            <section class="template-card">
              <div class="template-card__head">
                <span class="template-card__icon template-card__icon--sky" aria-hidden="true">
                  <Server :size="15" />
                </span>
                <h3>Systems familiarity</h3>
              </div>
              <p class="template-card__hint">
                Experience working with these systems helps you move the task forward smoothly.
              </p>
              <ul class="template-list">
                <li v-for="system in props.template.systems" :key="system">
                  <CheckCircle2 :size="14" />
                  <span>{{ system }}</span>
                </li>
              </ul>
            </section>

            <section class="template-card">
              <div class="template-card__head">
                <span class="template-card__icon template-card__icon--violet" aria-hidden="true">
                  <GraduationCap :size="15" />
                </span>
                <h3>Skillset</h3>
              </div>
              <p class="template-card__hint">
                Knowledge you should bring to review and guide this workflow.
              </p>
              <ul class="template-list">
                <li v-for="skill in props.template.skills" :key="skill">
                  <CheckCircle2 :size="14" />
                  <span>{{ skill }}</span>
                </li>
              </ul>
            </section>

            <section class="template-card template-card--wide">
              <div class="template-card__head">
                <span class="template-card__icon template-card__icon--green" aria-hidden="true">
                  <PackageCheck :size="15" />
                </span>
                <h3>Expected deliverables</h3>
              </div>
              <p class="template-card__hint">
                Following this workflow produces the outcomes below in collaboration with the agent.
              </p>
              <ul class="deliverable-list">
                <li
                  v-for="(deliverable, index) in props.template.deliverables"
                  :key="deliverable"
                >
                  <span class="deliverable-list__index">{{ index + 1 }}</span>
                  <span>{{ deliverable }}</span>
                </li>
              </ul>
            </section>
          </div>
        </div>

        <footer class="template-modal__footer">
          <p v-if="props.error" class="template-modal__error" role="alert">{{ props.error }}</p>
          <div class="template-modal__footer-row">
            <p class="template-modal__footer-note">
              Templates are curated and maintained by administrators.
            </p>
            <div class="template-modal__actions">
              <button
                ref="closeButton"
                type="button"
                class="template-modal__cancel"
                :disabled="props.saving"
                @click="handleClose"
              >
                Close
              </button>
              <button
                type="button"
                class="btn-primary template-modal__confirm"
                :disabled="props.saving"
                @click="handleProceed"
              >
                <Loader2 v-if="props.saving" :size="15" class="spin" />
                <ArrowRight v-else :size="15" />
                {{ props.saving ? 'Creating task…' : 'Proceed' }}
              </button>
            </div>
          </div>
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.template-modal-overlay {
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

.template-modal {
  width: min(720px, 100%);
  max-height: calc(100vh - 48px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--surface);
  border-radius: 22px;
  box-shadow: 0 28px 70px -16px rgba(15, 23, 42, 0.42);
  animation: modal-in 0.2s ease both;
}

.template-modal__header {
  flex-shrink: 0;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 15px 20px 12px;
  border-bottom: 1px solid var(--border);
}

.template-modal__heading {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  min-width: 0;
}

.template-modal__icon {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 11px;
  background: linear-gradient(135deg, #eef2ff, #f5f3ff);
  color: var(--accent);
  flex-shrink: 0;
}

.template-modal__header h2 {
  margin-top: 1px;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: -0.015em;
}

.template-modal__tagline {
  margin-top: 2px;
  font-size: 12px;
  line-height: 1.45;
  color: var(--text-muted);
}

.template-modal__close {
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

.template-modal__close:hover {
  background: var(--surface-muted);
  color: var(--text);
}

.template-modal__body {
  overflow-y: auto;
  padding: 13px 20px;
  display: flex;
  flex-direction: column;
  gap: 11px;
}

.template-overview {
  padding: 11px 14px;
  border-radius: var(--radius-md);
  border: 1px solid var(--accent-soft-strong);
  background: linear-gradient(135deg, var(--accent-soft), #f5f3ff);
}

.template-overview__label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: var(--accent-strong);
  margin-bottom: 5px;
}

.template-overview__text {
  font-size: 13px;
  line-height: 1.55;
  color: #312e81;
}

.template-overview__note {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-top: 7px;
  padding-top: 7px;
  border-top: 1px dashed rgba(99, 102, 241, 0.28);
  font-size: 12px;
  line-height: 1.48;
  color: #4338ca;
}

.template-overview__note svg {
  flex-shrink: 0;
  margin-top: 2px;
}

.template-card {
  padding: 11px 13px;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface-soft);
}

.template-card--role {
  background: var(--surface);
}

.template-card__head {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 7px;
}

.template-card__head h3 {
  font-size: 13px;
  font-weight: 650;
  color: var(--text);
}

.template-card__icon {
  display: grid;
  place-items: center;
  width: 23px;
  height: 23px;
  border-radius: 7px;
  flex-shrink: 0;
}

.template-card__icon--indigo {
  background: var(--accent-soft);
  color: var(--accent);
}

.template-card__icon--sky {
  background: #e0f2fe;
  color: #0284c7;
}

.template-card__icon--violet {
  background: #f3e8ff;
  color: #9333ea;
}

.template-card__icon--green {
  background: var(--success-soft);
  color: var(--success);
}

.template-card__hint {
  margin: -3px 0 8px;
  font-size: 11.5px;
  line-height: 1.42;
  color: var(--text-muted);
}

.template-role {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
}

.template-role__description {
  font-size: 12.5px;
  line-height: 1.48;
  color: var(--text-secondary);
  flex: 1;
  min-width: 210px;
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

.template-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 11px;
}

.template-card--wide {
  grid-column: 1 / -1;
}

.template-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.template-list li {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  font-size: 12.5px;
  line-height: 1.44;
  color: var(--text-secondary);
}

.template-list li svg {
  flex-shrink: 0;
  margin-top: 2px;
  color: var(--accent);
}

.deliverable-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 14px;
}

.deliverable-list li {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  font-size: 12.5px;
  line-height: 1.44;
  color: var(--text-secondary);
}

.deliverable-list__index {
  display: grid;
  place-items: center;
  width: 19px;
  height: 19px;
  border-radius: 50%;
  background: var(--accent);
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  flex-shrink: 0;
  margin-top: 1px;
}

.template-modal__footer {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 10px 20px;
  border-top: 1px solid var(--border);
  background: var(--surface-soft);
}

.template-modal__error {
  padding: 9px 11px;
  border-radius: 9px;
  background: var(--danger-soft);
  color: var(--danger);
  font-size: 12px;
  font-weight: 500;
}

.template-modal__footer-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.template-modal__footer-note {
  font-size: 11.5px;
  color: var(--text-muted);
}

.template-modal__actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.template-modal__cancel {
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

.template-modal__cancel:hover:not(:disabled) {
  background: var(--surface-muted);
  color: var(--text);
}

.template-modal__confirm {
  height: 38px;
  padding: 0 18px;
  font-size: 12.5px;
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

@media (max-width: 720px) {
  .template-modal-overlay {
    padding: 12px;
    align-items: flex-end;
  }

  .template-modal__header {
    padding: 18px 18px 14px;
  }

  .template-modal__body {
    padding: 16px 18px;
  }

  .template-grid {
    grid-template-columns: 1fr;
  }

  .deliverable-list {
    grid-template-columns: 1fr;
  }

  .template-modal__footer {
    padding: 12px 18px;
  }

  .template-modal__actions {
    width: 100%;
  }

  .template-modal__cancel,
  .template-modal__confirm {
    flex: 1;
    justify-content: center;
  }
}
</style>
