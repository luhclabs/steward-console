<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { AlertCircle, Loader2, Plug, Send, ShieldCheck, User, Wand2 } from 'lucide-vue-next'
import { useConsoleStore } from '@/stores/console'
import type { ConnectorMetadata, ConnectorType, TaskDetail } from '@/types'

interface MentionState {
  start: number
  end: number
  query: string
}

const props = defineProps<{
  task: TaskDetail
}>()

const store = useConsoleStore()
const draft = ref('')
const extracted = ref<string[]>([])
const scrollEl = ref<HTMLElement | null>(null)
const textareaEl = ref<HTMLTextAreaElement | null>(null)
const mentionListEl = ref<HTMLElement | null>(null)
const mention = ref<MentionState | null>(null)
const activeIndex = ref(0)

let blurTimer: number | undefined

const sending = computed(() => Boolean(store.sendingTaskIds[props.task.summary.id]))
const sendError = computed(() => store.sendErrors[props.task.summary.id] ?? null)
const canSend = computed(() => draft.value.trim().length > 0 && !sending.value)
const extracting = computed(() => Boolean(store.extractingTaskIds[props.task.summary.id]))
const extractError = computed(() => store.extractErrors[props.task.summary.id] ?? null)

const publishedConnectors = computed(() =>
  store.connectors.filter((connector) => connector.published),
)
const filteredMentionConnectors = computed(() => {
  const state = mention.value
  if (!state) return []
  const query = state.query.trim().toLowerCase()
  if (!query) return publishedConnectors.value
  return publishedConnectors.value.filter(
    (connector) =>
      connector.name.toLowerCase().includes(query) ||
      connector.id.toLowerCase().includes(query),
  )
})
const mentionOpen = computed(() => mention.value !== null)
const mentionLoading = computed(() => store.connectorsLoading && !store.connectorsLoaded)
const mentionLoadError = computed(() =>
  !store.connectorsLoaded ? store.connectorsError : null,
)
const activeMentionOptionId = computed(() => {
  const connector = filteredMentionConnectors.value[activeIndex.value]
  return connector ? `mention-option-${connector.id}` : undefined
})

function connectorTypeLabel(type: ConnectorType): string {
  if (type === 'collibra') return 'Collibra'
  if (type === 'mariadb') return 'MariaDB'
  return 'PostgreSQL'
}

async function scrollToBottom(): Promise<void> {
  await nextTick()
  const el = scrollEl.value
  if (el) el.scrollTop = el.scrollHeight
}

function resizeTextarea(): void {
  const el = textareaEl.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${Math.min(el.scrollHeight, 140)}px`
}

function syncMentionState(el: HTMLTextAreaElement): void {
  const caret = el.selectionStart ?? el.value.length
  const before = el.value.slice(0, caret)
  const atIndex = before.lastIndexOf('@')

  if (atIndex === -1) {
    mention.value = null
    return
  }

  const charBefore = atIndex > 0 ? before[atIndex - 1] : ''
  if (charBefore && !/\s/.test(charBefore)) {
    mention.value = null
    return
  }

  const query = before.slice(atIndex + 1)
  if (/\s/.test(query)) {
    mention.value = null
    return
  }

  const wasOpen = mention.value !== null
  mention.value = { start: atIndex, end: caret, query }

  if (!wasOpen) {
    activeIndex.value = 0
    if (!store.connectorsLoaded && !store.connectorsLoading) {
      void store.ensureConnectors()
    }
  }
}

function handleInput(): void {
  resizeTextarea()
  const el = textareaEl.value
  if (el) syncMentionState(el)
}

function handleTextareaClick(): void {
  const el = textareaEl.value
  if (el) syncMentionState(el)
}

function handleBlur(): void {
  if (blurTimer) window.clearTimeout(blurTimer)
  blurTimer = window.setTimeout(() => {
    mention.value = null
  }, 120)
}

function selectConnector(connector: ConnectorMetadata): void {
  const el = textareaEl.value
  const state = mention.value
  if (!el || !state) return

  const end = el.selectionStart ?? state.end
  const token = `@${connector.name} (${connector.id}) `
  const before = draft.value.slice(0, state.start)
  const after = draft.value.slice(end)
  draft.value = `${before}${token}${after}`
  const caret = before.length + token.length

  mention.value = null
  activeIndex.value = 0

  void nextTick(() => {
    el.focus()
    el.setSelectionRange(caret, caret)
    resizeTextarea()
  })
}

async function handleSend(): Promise<void> {
  if (!canSend.value) return
  const content = draft.value
  draft.value = ''
  mention.value = null
  activeIndex.value = 0
  await nextTick()
  resizeTextarea()
  await store.sendMessage(props.task.summary.id, content)
}

function handleKeydown(event: KeyboardEvent): void {
  if (mention.value) {
    const items = filteredMentionConnectors.value
    if (event.key === 'ArrowDown' && items.length > 0) {
      event.preventDefault()
      activeIndex.value = (activeIndex.value + 1) % items.length
      return
    }
    if (event.key === 'ArrowUp' && items.length > 0) {
      event.preventDefault()
      activeIndex.value = (activeIndex.value - 1 + items.length) % items.length
      return
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      mention.value = null
      return
    }
    if (
      (event.key === 'Tab' ||
        (event.key === 'Enter' && !event.shiftKey && !event.isComposing)) &&
      items.length > 0
    ) {
      event.preventDefault()
      selectConnector(items[activeIndex.value])
      return
    }
  }

  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault()
    void handleSend()
  }
}

async function handleExtract(): Promise<void> {
  if (extracting.value) return
  extracted.value = []
  const concepts = await store.extractConcepts(props.task.summary.id)
  extracted.value = concepts
}

watch(
  () => [props.task.messages.length, sending.value],
  () => {
    void scrollToBottom()
  },
)

watch(
  () => mention.value?.query,
  () => {
    activeIndex.value = 0
  },
)

watch(filteredMentionConnectors, (items) => {
  if (activeIndex.value >= items.length) {
    activeIndex.value = 0
  }
})

watch(activeIndex, async (index) => {
  await nextTick()
  const item = mentionListEl.value?.querySelectorAll<HTMLElement>('.mention-item')[index]
  item?.scrollIntoView({ block: 'nearest' })
})

watch(
  () => props.task.summary.id,
  () => {
    draft.value = ''
    extracted.value = []
    mention.value = null
    activeIndex.value = 0
    void scrollToBottom()
  },
)

onMounted(() => {
  void scrollToBottom()
})

onBeforeUnmount(() => {
  if (blurTimer) window.clearTimeout(blurTimer)
})
</script>

<template>
  <div class="chat-panel panel">
    <div ref="scrollEl" class="chat-scroll" role="log" aria-live="polite">
      <div
        v-for="message in task.messages"
        :key="message.id"
        class="message"
        :class="`message--${message.role}`"
      >
        <div class="message__meta">
          <span class="avatar" :class="`avatar--${message.role}`" aria-hidden="true">
            <ShieldCheck v-if="message.role === 'agent'" :size="13" :stroke-width="2.2" />
            <User v-else :size="13" :stroke-width="2.2" />
          </span>
          <span class="message__role">{{ message.role }}</span>
        </div>
        <div class="message__bubble">{{ message.content }}</div>
      </div>

      <div v-if="sending" class="message message--agent" aria-label="Agent is typing">
        <div class="message__meta">
          <span class="avatar avatar--agent" aria-hidden="true">
            <ShieldCheck :size="13" :stroke-width="2.2" />
          </span>
          <span class="message__role">agent</span>
          <span class="message__typing-label">thinking</span>
        </div>
        <div class="message__bubble message__bubble--typing">
          <span></span>
          <span></span>
          <span></span>
        </div>
      </div>
    </div>

    <div class="composer-wrap">
      <div v-if="sendError" class="send-error" role="alert">
        <AlertCircle :size="14" />
        <span>{{ sendError }}</span>
      </div>
      <div v-if="extracted.length > 0" class="extracted" aria-live="polite">
        <span class="extracted__label">Extracted concepts</span>
        <div class="extracted__chips">
          <span v-for="concept in extracted" :key="concept" class="extracted__chip">
            {{ concept }}
          </span>
        </div>
      </div>
      <div class="composer-shell">
        <div v-if="mention" class="mention-list" @mousedown.prevent>
          <div class="mention-list__header">
            <span class="mention-list__header-title">
              <Plug :size="13" />
              Reference a connector
            </span>
            <span class="mention-list__hint">↑↓ navigate · Enter select · Esc close</span>
          </div>

          <div v-if="mentionLoading" class="mention-list__state">
            <Loader2 :size="14" class="spin" />
            Loading connectors…
          </div>
          <div v-else-if="mentionLoadError" class="mention-list__state">
            <AlertCircle :size="14" />
            <span>Unable to load connectors.</span>
            <button
              type="button"
              class="mention-list__retry"
              @click="store.ensureConnectors(true)"
            >
              Retry
            </button>
          </div>
          <div v-else-if="filteredMentionConnectors.length === 0" class="mention-list__state">
            <span v-if="publishedConnectors.length === 0">
              No published connectors yet. Publish connectors in Connector Metadata first.
            </span>
            <span v-else>No published connectors match “{{ mention.query }}”.</span>
          </div>
          <div
            v-else
            id="mention-listbox"
            ref="mentionListEl"
            class="mention-list__items"
            role="listbox"
            aria-label="Published connectors"
          >
            <button
              v-for="(connector, index) in filteredMentionConnectors"
              :id="`mention-option-${connector.id}`"
              :key="connector.id"
              type="button"
              role="option"
              class="mention-item"
              :class="{ 'is-active': index === activeIndex }"
              :aria-selected="index === activeIndex"
              @mouseenter="activeIndex = index"
              @mousedown.prevent="selectConnector(connector)"
            >
              <span
                class="mention-item__avatar"
                :class="`mention-avatar--${connector.type}`"
                aria-hidden="true"
              >
                {{ connector.name.charAt(0).toUpperCase() }}
              </span>
              <span class="mention-item__body">
                <span class="mention-item__top">
                  <span class="mention-item__name">{{ connector.name }}</span>
                  <span class="mention-item__type" :class="`mention-type--${connector.type}`">
                    {{ connectorTypeLabel(connector.type) }}
                  </span>
                </span>
                <span class="mention-item__bottom">
                  <code class="mention-item__id">{{ connector.id }}</code>
                  <span class="mention-item__sep" aria-hidden="true">·</span>
                  <span class="mention-item__layer">
                    {{ connector.visibleLayer === 'schema' ? 'Schema layer' : 'Data layer' }}
                  </span>
                </span>
              </span>
            </button>
          </div>
        </div>

        <div class="composer">
          <textarea
            ref="textareaEl"
            v-model="draft"
            class="composer__input"
            rows="1"
            placeholder="Ask about this task..."
            aria-label="Message"
            role="combobox"
            aria-autocomplete="list"
            :aria-expanded="mentionOpen"
            :aria-controls="mentionOpen ? 'mention-listbox' : undefined"
            :aria-activedescendant="activeMentionOptionId"
            :disabled="sending"
            @input="handleInput"
            @keydown="handleKeydown"
            @click="handleTextareaClick"
            @blur="handleBlur"
          ></textarea>
          <button
            type="button"
            class="composer__send"
            :disabled="!canSend"
            aria-label="Send message"
            @click="handleSend"
          >
            <Send :size="17" :stroke-width="2.1" />
          </button>
        </div>
      </div>
      <div class="composer-meta">
        <p class="composer__hint">
          Enter to send · Shift + Enter for a new line · @ to reference a connector
        </p>
        <div class="composer-meta__actions">
          <span v-if="extractError" class="extract-error" role="alert">{{ extractError }}</span>
          <span class="tooltip-wrap">
            <button
              type="button"
              class="extract-btn"
              :disabled="extracting"
              aria-describedby="extract-concepts-tooltip"
              @click="handleExtract"
            >
              <Loader2 v-if="extracting" :size="14" class="spin" />
              <Wand2 v-else :size="14" />
              {{ extracting ? 'Extracting…' : 'Extract Concepts' }}
            </button>
            <span id="extract-concepts-tooltip" role="tooltip" class="extract-tooltip">
              Analyze this conversation and extract the glossary terms and relationships learned
              from your statements, so you can review them before they are persisted.
            </span>
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.chat-panel {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.chat-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 26px 26px 12px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.message {
  display: flex;
  flex-direction: column;
  gap: 7px;
  max-width: 82%;
  animation: message-in 0.28s ease both;
}

.message--agent {
  align-self: flex-start;
}

.message--user {
  align-self: flex-end;
  align-items: flex-end;
}

.message__meta {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 0 4px;
}

.message--user .message__meta {
  flex-direction: row-reverse;
}

.avatar {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  flex-shrink: 0;
}

.avatar--agent {
  background: linear-gradient(135deg, var(--accent), #7c3aed);
  color: #fff;
  box-shadow: 0 3px 8px rgba(79, 70, 229, 0.25);
}

.avatar--user {
  background: var(--surface-muted);
  color: var(--text-secondary);
  border: 1px solid var(--border);
}

.message__role {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--text-subtle);
}

.message__typing-label {
  font-size: 11px;
  font-weight: 500;
  color: var(--text-subtle);
}

.message__bubble {
  padding: 13px 17px;
  font-size: 14px;
  line-height: 1.65;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.message--agent .message__bubble {
  background: var(--surface);
  border: 1px solid var(--border);
  border-bottom-left-radius: 6px;
  border-radius: 4px 16px 16px 16px;
  color: var(--text);
  box-shadow: var(--shadow-xs);
}

.message--user .message__bubble {
  background: linear-gradient(135deg, var(--accent), #6366f1);
  color: #fff;
  border-radius: 16px 4px 16px 16px;
  box-shadow: 0 6px 16px rgba(79, 70, 229, 0.22);
}

.message__bubble--typing {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 15px 18px;
}

.message__bubble--typing span {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--text-subtle);
  animation: typing 1.1s ease-in-out infinite;
}

.message__bubble--typing span:nth-child(2) {
  animation-delay: 0.15s;
}

.message__bubble--typing span:nth-child(3) {
  animation-delay: 0.3s;
}

.composer-wrap {
  padding: 12px 20px 16px;
  border-top: 1px solid var(--border);
  background: linear-gradient(180deg, rgba(248, 250, 252, 0.5), #ffffff 60%);
}

.send-error {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 10px;
  padding: 8px 12px;
  border-radius: var(--radius-sm);
  background: var(--danger-soft);
  color: var(--danger);
  font-size: 12.5px;
  font-weight: 500;
}

.composer-shell {
  position: relative;
}

.mention-list {
  position: absolute;
  left: 0;
  right: 0;
  bottom: calc(100% + 8px);
  z-index: 30;
  overflow: hidden;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 14px;
  box-shadow: 0 16px 36px rgba(15, 23, 42, 0.16);
  animation: mention-in 0.14s ease both;
}

.mention-list__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 12px;
  background: var(--surface-soft);
  border-bottom: 1px solid var(--border);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--text-muted);
}

.mention-list__header-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--accent-strong);
}

.mention-list__hint {
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0;
  text-transform: none;
  color: var(--text-subtle);
  white-space: nowrap;
}

.mention-list__items {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 240px;
  overflow-y: auto;
  padding: 6px;
}

.mention-list__state {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 18px 14px;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--text-muted);
  text-align: center;
}

.mention-list__retry {
  padding: 4px 10px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-pill);
  background: var(--surface);
  color: var(--accent-strong);
  font-size: 11.5px;
  font-weight: 600;
  transition:
    background 0.15s ease,
    border-color 0.15s ease;
}

.mention-list__retry:hover {
  background: var(--accent-soft);
  border-color: #c7d2fe;
}

.mention-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 10px;
  border: none;
  border-radius: 10px;
  background: transparent;
  text-align: left;
  transition: background 0.12s ease;
}

.mention-item.is-active {
  background: var(--accent-soft);
}

.mention-item__avatar {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  font-size: 12px;
  font-weight: 700;
  flex-shrink: 0;
}

.mention-avatar--collibra {
  background: #f5f3ff;
  color: #7c3aed;
}

.mention-avatar--mariadb {
  background: #e0f2fe;
  color: #0284c7;
}

.mention-avatar--postgresql {
  background: #e0e7ff;
  color: #4338ca;
}

.mention-item__body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  min-width: 0;
}

.mention-item__top {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.mention-item__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  font-weight: 650;
  color: var(--text);
}

.mention-item__type {
  flex-shrink: 0;
  padding: 1px 6px;
  border-radius: var(--radius-pill);
  font-size: 10.5px;
  font-weight: 650;
}

.mention-type--collibra {
  background: #f5f3ff;
  color: #6d28d9;
}

.mention-type--mariadb {
  background: #e0f2fe;
  color: #0369a1;
}

.mention-type--postgresql {
  background: #e0e7ff;
  color: #4338ca;
}

.mention-item__bottom {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.mention-item__id {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--font-mono);
  font-size: 11.5px;
  color: var(--text-muted);
}

.mention-item__sep {
  color: var(--text-subtle);
  font-size: 11px;
}

.mention-item__layer {
  flex-shrink: 0;
  font-size: 10.5px;
  font-weight: 600;
  color: var(--text-subtle);
}

.composer {
  display: flex;
  align-items: flex-end;
  gap: 10px;
  padding: 9px 10px 9px 16px;
  border: 1px solid var(--border-strong);
  border-radius: 16px;
  background: var(--surface);
  box-shadow: var(--shadow-xs);
  transition:
    border-color 0.18s ease,
    box-shadow 0.18s ease;
}

.composer:focus-within {
  border-color: var(--accent);
  box-shadow: 0 0 0 4px var(--accent-ring);
}

.composer__input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  resize: none;
  background: transparent;
  padding: 7px 0;
  font-size: 14px;
  line-height: 1.5;
  max-height: 140px;
  color: var(--text);
}

.composer__input::placeholder {
  color: var(--text-subtle);
}

.composer__input:disabled {
  opacity: 0.65;
}

.composer__send {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border: none;
  border-radius: 12px;
  background: linear-gradient(135deg, var(--accent), #6366f1);
  color: #fff;
  flex-shrink: 0;
  box-shadow: 0 5px 12px rgba(79, 70, 229, 0.26);
  transition:
    transform 0.16s ease,
    opacity 0.16s ease,
    box-shadow 0.16s ease;
}

.composer__send:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 7px 16px rgba(79, 70, 229, 0.32);
}

.composer__send:disabled {
  opacity: 0.42;
  box-shadow: none;
}

.composer-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 8px;
}

.composer__hint {
  padding-left: 4px;
  font-size: 11.5px;
  color: var(--text-subtle);
}

.composer-meta__actions {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-left: auto;
}

.extract-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 12px;
  border: 1px solid var(--accent-soft-strong);
  border-radius: var(--radius-pill);
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-size: 12px;
  font-weight: 650;
  transition:
    background 0.18s ease,
    color 0.18s ease,
    border-color 0.18s ease,
    transform 0.18s ease,
    box-shadow 0.18s ease;
}

.extract-btn:hover:not(:disabled) {
  background: var(--accent);
  border-color: var(--accent);
  color: #fff;
  transform: translateY(-1px);
  box-shadow: var(--shadow-accent);
}

.extract-btn:disabled {
  opacity: 0.7;
}

.tooltip-wrap {
  position: relative;
  display: inline-flex;
}

.extract-tooltip {
  position: absolute;
  right: 0;
  bottom: calc(100% + 10px);
  z-index: 20;
  width: max-content;
  max-width: 268px;
  padding: 9px 11px;
  border-radius: 10px;
  background: #0f172a;
  color: #f8fafc;
  font-size: 11.5px;
  font-weight: 500;
  line-height: 1.5;
  text-align: left;
  white-space: normal;
  box-shadow: 0 10px 24px rgba(15, 23, 42, 0.22);
  opacity: 0;
  visibility: hidden;
  transform: translateY(4px);
  transition:
    opacity 0.16s ease,
    transform 0.16s ease,
    visibility 0.16s ease;
  pointer-events: none;
}

.extract-tooltip::after {
  content: '';
  position: absolute;
  top: 100%;
  right: 24px;
  border: 5px solid transparent;
  border-top-color: #0f172a;
}

.tooltip-wrap:hover .extract-tooltip,
.tooltip-wrap:focus-within .extract-tooltip {
  opacity: 1;
  visibility: visible;
  transform: translateY(0);
}

.extract-error {
  font-size: 12px;
  font-weight: 500;
  color: var(--danger);
}

.extracted {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
  padding: 9px 12px;
  border-radius: 12px;
  background: var(--accent-soft);
  border: 1px dashed #c7d2fe;
}

.extracted__label {
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: var(--accent-strong);
}

.extracted__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.extracted__chip {
  padding: 3px 9px;
  border-radius: var(--radius-pill);
  background: var(--surface);
  color: var(--accent-strong);
  font-size: 12px;
  font-weight: 600;
  border: 1px solid var(--accent-soft-strong);
}

@keyframes mention-in {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes message-in {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes typing {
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

@media (max-width: 1024px) {
  .chat-panel {
    min-height: 540px;
  }

  .message {
    max-width: 94%;
  }
}
</style>
