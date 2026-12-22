<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  AlertCircle,
  Bot,
  Loader2,
  RotateCw,
  Send,
  Sparkles,
  User,
  X,
} from 'lucide-vue-next'
import { useConsoleStore } from '@/stores/console'
import type { ChatMessage } from '@/types'

const props = defineProps<{
  ontologyId: string
  ontologyName: string
}>()

const emit = defineEmits<{
  close: []
}>()

const store = useConsoleStore()

const mockup = computed(() => store.briefingMockupCache[props.ontologyId] ?? null)
const loading = computed(() => Boolean(store.briefingMockupLoading[props.ontologyId]))
const error = computed(() => store.briefingMockupErrors[props.ontologyId] ?? null)

const messages = ref<ChatMessage[]>([])
const draft = ref('')
const sending = ref(false)
const messagesEl = ref<HTMLElement | null>(null)
const inputEl = ref<HTMLTextAreaElement | null>(null)
let replyTimer: number | undefined
let initialized = false

const canSend = computed(() => draft.value.trim().length > 0 && !sending.value)

function formatTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function scrollToBottom(): void {
  void nextTick(() => {
    const el = messagesEl.value
    if (el) {
      el.scrollTop = el.scrollHeight
    }
  })
}

function handleClose(): void {
  emit('close')
}

function retry(): void {
  void store.ensureBriefingMockup(props.ontologyId, true)
}

function resizeInput(): void {
  const el = inputEl.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${Math.min(el.scrollHeight, 116)}px`
}

function buildAgentReply(input: string): string {
  const normalized = input.trim()
  const snippet = normalized.length > 88 ? `${normalized.slice(0, 85)}…` : normalized
  const glossary = store.expertCache[props.ontologyId]?.glossary ?? []
  const lower = normalized.toLowerCase()
  const matched = glossary
    .filter((entry) => lower.includes(entry.term.split(' (')[0].toLowerCase()))
    .sort((a, b) => b.term.length - a.term.length)[0]

  if (normalized.endsWith('?')) {
    if (matched) {
      return `In the ${props.ontologyName} ontology, ${matched.term} means:\n\n${matched.meaning}\n\nThis comes from the current glossary. Let me know if you'd like to test or refine another concept.`
    }
    const firstTerm = glossary[0]?.term
    return firstTerm
      ? `Good question. I checked the ${props.ontologyName} ontology and can connect this to ${firstTerm} and its related glossary terms. Could you narrow down which concept or relationship you want me to verify first?`
      : `Good question. The ${props.ontologyName} ontology does not contain enough concepts to answer that yet — share a definition or run Schema Infering first.`
  }
  return `Understood — I've noted your statement: "${snippet}". I'll interpret the concepts and relationships it implies, check them against the existing ${props.ontologyName} ontology for conflicts, and prepare any proposed glossary updates for your review before they are persisted.`
}

function handleSend(): void {
  if (!canSend.value) return
  const content = draft.value.trim()
  const now = new Date().toISOString()
  messages.value = [
    ...messages.value,
    {
      id: `briefing-local-user-${Date.now()}`,
      role: 'user',
      content,
      createdAt: now,
    },
  ]
  draft.value = ''
  resizeInput()
  sending.value = true
  scrollToBottom()

  if (replyTimer) window.clearTimeout(replyTimer)
  replyTimer = window.setTimeout(() => {
    const reply = buildAgentReply(content)
    messages.value = [
      ...messages.value,
      {
        id: `briefing-local-agent-${Date.now()}`,
        role: 'agent',
        content: reply,
        createdAt: new Date().toISOString(),
      },
    ]
    sending.value = false
    scrollToBottom()
  }, 700)
}

function handleComposerKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault()
    handleSend()
  }
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    handleClose()
  }
}

watch(
  mockup,
  (value) => {
    if (!value || initialized) return
    initialized = true
    messages.value = value.messages.map((message) => ({ ...message }))
    scrollToBottom()
  },
  { immediate: true },
)

watch(
  messages,
  () => {
    scrollToBottom()
  },
  { deep: true },
)

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
  void store.ensureBriefingMockup(props.ontologyId)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
  if (replyTimer) window.clearTimeout(replyTimer)
})
</script>

<template>
  <Teleport to="body">
    <div class="briefing-modal-overlay" role="presentation" @mousedown.self="handleClose">
      <div
        class="briefing-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="briefing-modal-title"
      >
        <header class="briefing-modal__header">
          <div class="briefing-modal__heading">
            <span class="briefing-modal__icon" aria-hidden="true">
              <Sparkles :size="20" />
            </span>
            <div>
              <p class="eyebrow">Briefing</p>
              <h2 id="briefing-modal-title" class="briefing-modal__title">
                Briefing · {{ ontologyName }}
              </h2>
              <p class="briefing-modal__subtitle">
                Chat with the briefing assistant for the {{ ontologyName }} ontology.
              </p>
            </div>
          </div>
          <button
            type="button"
            class="briefing-modal__close"
            aria-label="Close dialog"
            @click="handleClose"
          >
            <X :size="18" />
          </button>
        </header>

        <div class="briefing-modal__body">
          <div v-if="loading" class="briefing-state" aria-busy="true">
            <Loader2 :size="20" class="spin" />
            <p class="briefing-state__title">Preparing the briefing preview…</p>
            <p class="briefing-state__text">
              Loading the mockup briefing session for {{ ontologyName }}.
            </p>
          </div>

          <div v-else-if="error && !mockup" class="briefing-state" role="alert">
            <span class="briefing-state__icon briefing-state__icon--error" aria-hidden="true">
              <AlertCircle :size="20" />
            </span>
            <p class="briefing-state__title">Unable to load the briefing preview</p>
            <p class="briefing-state__text">{{ error }}</p>
            <button type="button" class="briefing-state__btn" @click="retry">
              <RotateCw :size="14" />
              Retry
            </button>
          </div>

          <template v-else-if="mockup">
            <div class="briefing-summary">
              <div class="briefing-stat">
                <span class="briefing-stat__label">Glossary terms</span>
                <span class="briefing-stat__value">{{ mockup.metrics.glossaryCount }}</span>
              </div>
              <div class="briefing-stat">
                <span class="briefing-stat__label">Relationships</span>
                <span class="briefing-stat__value">{{ mockup.metrics.linksCount }}</span>
              </div>
              <div class="briefing-stat">
                <span class="briefing-stat__label">Token usage</span>
                <span class="briefing-stat__value">{{ mockup.metrics.tokenUsage }}</span>
              </div>
              <span class="briefing-summary__badge">Briefing session</span>
            </div>

            <div
              ref="messagesEl"
              class="briefing-chat-scroll"
              aria-label="Briefing conversation"
              aria-live="polite"
            >
              <article
                v-for="message in messages"
                :key="message.id"
                class="briefing-message"
                :class="`is-${message.role}`"
              >
                <span class="briefing-avatar" aria-hidden="true">
                  <Bot v-if="message.role === 'agent'" :size="15" />
                  <User v-else :size="15" />
                </span>
                <div class="briefing-message__body">
                  <div class="briefing-message__meta">
                    <span class="briefing-message__role">
                      {{ message.role === 'agent' ? 'Briefing agent' : 'You' }}
                    </span>
                    <span class="briefing-message__time">
                      {{ formatTime(message.createdAt) }}
                    </span>
                  </div>
                  <div class="briefing-bubble">{{ message.content }}</div>
                </div>
              </article>

              <div v-if="sending" class="briefing-message is-agent is-typing">
                <span class="briefing-avatar" aria-hidden="true">
                  <Bot :size="15" />
                </span>
                <div class="briefing-message__body">
                  <div class="briefing-message__meta">
                    <span class="briefing-message__role">Briefing agent</span>
                    <span class="briefing-message__time">Thinking…</span>
                  </div>
                  <div class="briefing-bubble briefing-bubble--typing" aria-label="Agent is typing">
                    <span></span>
                    <span></span>
                    <span></span>
                  </div>
                </div>
              </div>
            </div>

            <div class="briefing-composer-wrap">
              <form class="briefing-composer" @submit.prevent="handleSend">
                <textarea
                  ref="inputEl"
                  v-model="draft"
                  class="briefing-composer__input"
                  rows="1"
                  placeholder="Reply to the briefing agent..."
                  aria-label="Message"
                  :disabled="sending"
                  @input="resizeInput"
                  @keydown="handleComposerKeydown"
                ></textarea>
                <button
                  type="submit"
                  class="briefing-composer__send"
                  :disabled="!canSend"
                  aria-label="Send message"
                >
                  <Loader2 v-if="sending" :size="16" class="spin" />
                  <Send v-else :size="16" :stroke-width="2.1" />
                </button>
              </form>
              <div class="briefing-composer-meta">
                <span>Enter to send · Shift + Enter for a new line</span>
                <button type="button" class="briefing-composer-meta__close" @click="handleClose">
                  Close
                </button>
              </div>
            </div>
          </template>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.briefing-modal-overlay {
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

.briefing-modal {
  display: flex;
  flex-direction: column;
  width: min(920px, 100%);
  height: min(780px, calc(100vh - 48px));
  overflow: hidden;
  background: var(--surface);
  border-radius: 22px;
  box-shadow: 0 28px 70px -16px rgba(15, 23, 42, 0.42);
  animation: modal-in 0.2s ease both;
}

.briefing-modal__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  padding: 16px 22px 13px;
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
}

.briefing-modal__heading {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  min-width: 0;
}

.briefing-modal__icon {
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

.briefing-modal__title {
  margin-top: 1px;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.briefing-modal__subtitle {
  margin-top: 3px;
  color: var(--text-secondary);
  font-size: 12.5px;
  line-height: 1.5;
}

.briefing-modal__close {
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

.briefing-modal__close:hover {
  background: var(--surface-muted);
  color: var(--text);
}

.briefing-modal__body {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  padding: 13px 22px 0;
  display: flex;
  flex-direction: column;
  gap: 11px;
  background: linear-gradient(180deg, #fbfcff 0%, #ffffff 28%);
}

.briefing-summary {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
  flex-shrink: 0;
}

.briefing-stat {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 10px;
  border: 1px solid var(--border);
  border-radius: 11px;
  background: var(--surface);
  box-shadow: 0 4px 12px -10px rgba(15, 23, 42, 0.3);
}

.briefing-stat__label {
  color: var(--text-muted);
  font-size: 11px;
}

.briefing-stat__value {
  color: var(--text);
  font-size: 13px;
  font-weight: 700;
}

.briefing-summary__badge {
  margin-left: auto;
  padding: 4px 10px;
  border-radius: var(--radius-pill);
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-size: 11px;
  font-weight: 650;
}

.briefing-chat-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 4px 4px 12px 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  scrollbar-width: thin;
}

.briefing-message {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  max-width: 88%;
}

.briefing-message.is-user {
  align-self: flex-end;
  flex-direction: row-reverse;
}

.briefing-avatar {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  margin-top: 17px;
  border-radius: 9px;
  background: linear-gradient(135deg, #eef2ff 0%, #f5f3ff 100%);
  color: var(--accent-strong);
  flex-shrink: 0;
}

.briefing-message.is-user .briefing-avatar {
  background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%);
  color: #fff;
}

.briefing-message__body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.briefing-message.is-user .briefing-message__body {
  align-items: flex-end;
}

.briefing-message__meta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.briefing-message__role {
  color: var(--text-secondary);
  font-size: 10.5px;
  font-weight: 650;
}

.briefing-message__time {
  color: var(--text-muted);
  font-size: 10px;
}

.briefing-bubble {
  padding: 10px 14px;
  border: 1px solid var(--border);
  border-radius: 4px 15px 15px 15px;
  background: var(--surface);
  color: var(--text);
  font-size: 13px;
  line-height: 1.6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  box-shadow: 0 6px 16px -14px rgba(15, 23, 42, 0.35);
}

.briefing-message.is-user .briefing-bubble {
  border-color: transparent;
  border-radius: 15px 4px 15px 15px;
  background: linear-gradient(135deg, #4f46e5 0%, #6366f1 58%, #7c3aed 100%);
  color: #fff;
  box-shadow: 0 10px 20px -14px rgba(79, 70, 229, 0.6);
}

.briefing-bubble--typing {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 36px;
  padding: 10px 14px;
}

.briefing-bubble--typing span {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #a5b4fc;
  animation: briefing-typing 1s infinite ease-in-out;
}

.briefing-bubble--typing span:nth-child(2) {
  animation-delay: 0.15s;
}

.briefing-bubble--typing span:nth-child(3) {
  animation-delay: 0.3s;
}

@keyframes briefing-typing {
  0%,
  60%,
  100% {
    transform: translateY(0);
    opacity: 0.45;
  }
  30% {
    transform: translateY(-4px);
    opacity: 1;
  }
}

.briefing-composer-wrap {
  flex-shrink: 0;
  padding: 10px 0 11px;
  border-top: 1px solid var(--border);
  background: #fbfcff;
}

.briefing-composer {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  padding: 6px 8px 6px 13px;
  border: 1px solid var(--border-strong);
  border-radius: 15px;
  background: var(--surface);
  box-shadow: 0 8px 20px -16px rgba(15, 23, 42, 0.35);
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease;
}

.briefing-composer:focus-within {
  border-color: #818cf8;
  box-shadow:
    0 0 0 3px rgba(99, 102, 241, 0.12),
    0 8px 20px -16px rgba(15, 23, 42, 0.35);
}

.briefing-composer__input {
  flex: 1;
  min-height: 24px;
  max-height: 116px;
  padding: 5px 0;
  border: none;
  outline: none;
  background: transparent;
  color: var(--text);
  font-family: inherit;
  font-size: 13.5px;
  line-height: 1.5;
  resize: none;
}

.briefing-composer__input::placeholder {
  color: var(--text-subtle);
}

.briefing-composer__send {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border: none;
  border-radius: 11px;
  background: linear-gradient(135deg, #4f46e5 0%, #6366f1 58%, #7c3aed 100%);
  color: #fff;
  flex-shrink: 0;
  box-shadow: 0 8px 16px -8px rgba(79, 70, 229, 0.6);
  transition:
    transform 0.16s ease,
    opacity 0.16s ease,
    box-shadow 0.16s ease;
}

.briefing-composer__send:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 10px 18px -8px rgba(79, 70, 229, 0.65);
}

.briefing-composer__send:disabled {
  opacity: 0.45;
  box-shadow: none;
  cursor: not-allowed;
}

.briefing-composer-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 6px;
  color: var(--text-subtle);
  font-size: 11px;
}

.briefing-composer-meta__close {
  height: 26px;
  padding: 0 10px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--surface);
  color: var(--text-secondary);
  font-size: 11.5px;
  font-weight: 600;
  transition:
    border-color 0.15s ease,
    background 0.15s ease,
    color 0.15s ease;
}

.briefing-composer-meta__close:hover {
  border-color: #c7d2fe;
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.briefing-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 36px 18px;
  border: 1px dashed var(--border-strong);
  border-radius: 14px;
  background: var(--surface-muted);
  text-align: center;
  color: var(--text-secondary);
}

.briefing-state__icon {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 12px;
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.briefing-state__icon--error {
  background: var(--danger-soft);
  color: var(--danger);
}

.briefing-state__title {
  color: var(--text);
  font-size: 13.5px;
  font-weight: 650;
}

.briefing-state__text {
  max-width: 420px;
  font-size: 12px;
  line-height: 1.5;
}

.briefing-state__btn {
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

@media (max-width: 760px) {
  .briefing-modal-overlay {
    padding: 12px;
  }

  .briefing-modal {
    height: calc(100vh - 24px);
    max-height: calc(100vh - 24px);
    border-radius: 18px;
  }

  .briefing-modal__header {
    padding: 14px 16px 12px;
  }

  .briefing-modal__body {
    padding: 12px 16px 0;
  }

  .briefing-message {
    max-width: 96%;
  }
}
</style>
