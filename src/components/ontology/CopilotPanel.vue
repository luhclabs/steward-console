<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import {
  AlertCircle,
  BookOpen,
  Bot,
  CheckCircle2,
  Cpu,
  Layers,
  Loader2,
  Send,
  Sparkles,
  Square,
  User,
  Wrench,
} from 'lucide-vue-next'
import {
  CUSTOM_OPTION_ID,
  type CopilotAnswerInput,
  type CopilotSession,
  type CopilotToolEvent,
  type MultipleChoiceQuestion,
  type WorkspaceSkill,
} from '@shared'

const props = withDefaults(
  defineProps<{
    session: CopilotSession | null
    loading: boolean
    selectedTableCount: number
    skills?: WorkspaceSkill[]
    streamingText?: string
    reasoningText?: string
    statusHint?: string
    liveSteps?: CopilotToolEvent[]
  }>(),
  {
    skills: () => [],
    streamingText: '',
    reasoningText: '',
    statusHint: '',
    liveSteps: () => [],
  },
)

const emit = defineEmits<{
  sendTurn: [payload: { message?: string; answers?: CopilotAnswerInput[]; triggerInitialDraft?: boolean }]
  cancelTurn: []
  openSkills: []
}>()

const enabledSkills = computed(() => props.skills.filter((s) => s.enabled))

const feedEl = ref<HTMLElement | null>(null)
const messageInput = ref('')
const selections = reactive<Record<string, string[]>>({})
const customTexts = reactive<Record<string, string>>({})

watch(
  () => [
    props.session?.messages.length ?? 0,
    props.streamingText.length,
    props.reasoningText.length,
    props.liveSteps.length,
    props.loading,
  ],
  async () => {
    await nextTick()
    if (feedEl.value) {
      feedEl.value.scrollTop = feedEl.value.scrollHeight
    }
  },
)

function toggleOption(q: MultipleChoiceQuestion, optionId: string): void {
  if (q.answered) return
  if (!q.multiSelect) {
    selections[q.id] = [optionId]
    return
  }
  const current = new Set(selections[q.id] ?? [])
  if (current.has(optionId)) current.delete(optionId)
  else current.add(optionId)
  selections[q.id] = Array.from(current)
}

function isSelected(q: MultipleChoiceQuestion, optionId: string): boolean {
  if (q.answered) return q.selectedOptionIds.includes(optionId)
  return (selections[q.id] ?? []).includes(optionId)
}

function isCustomExpanded(q: MultipleChoiceQuestion): boolean {
  return isSelected(q, CUSTOM_OPTION_ID)
}

function submitQuestion(q: MultipleChoiceQuestion): void {
  const chosen = selections[q.id] ?? []
  if (chosen.length === 0 || props.loading) return
  emit('sendTurn', {
    answers: [
      {
        questionId: q.id,
        selectedOptionIds: chosen,
        customText: customTexts[q.id]?.trim() ?? '',
      },
    ],
  })
}

function submitMessage(): void {
  const text = messageInput.value.trim()
  if (!text || props.loading) return
  messageInput.value = ''
  emit('sendTurn', { message: text })
}

function triggerSmartDraft(): void {
  if (props.loading) return
  emit('sendTurn', { triggerInitialDraft: true })
}
</script>

<template>
  <aside class="copilot-panel panel" aria-label="AI Modeling Copilot">
    <header class="copilot-head">
      <div class="copilot-head__title">
        <span class="copilot-icon"><Bot :size="15" /></span>
        <div>
          <h3>AI Modeling Copilot</h3>
          <p class="copilot-sub">Synced with live Draft &amp; canvas diffs</p>
        </div>
      </div>
      <button
        type="button"
        class="copilot-draft-btn"
        :disabled="loading || selectedTableCount === 0"
        :title="
          selectedTableCount > 25
            ? 'Cluster >25 tables by business theme and draft incrementally'
            : 'Start interactive AI drafting with disambiguation cards'
        "
        @click="triggerSmartDraft"
      >
        <Sparkles :size="12" />
        {{ selectedTableCount > 25 ? `Cluster (${selectedTableCount})` : 'Draft / Refine' }}
      </button>
    </header>

    <!-- Active workspace modeling skills indicator -->
    <div class="skills-strip">
      <span class="skills-strip__label">
        <BookOpen :size="11" />
        Skills:
      </span>
      <div v-if="enabledSkills.length > 0" class="skills-strip__chips">
        <span
          v-for="skill in enabledSkills"
          :key="skill.id"
          class="skill-chip"
          :title="skill.description || skill.content.slice(0, 140)"
        >
          {{ skill.name }}
        </span>
      </div>
      <span v-else class="skills-strip__empty">None active</span>
      <button
        type="button"
        class="skills-strip__btn"
        title="Configure workspace modeling skills"
        @click="emit('openSkills')"
      >
        {{ enabledSkills.length > 0 ? 'Manage' : 'Set Skills' }}
      </button>
    </div>

    <!-- Cluster progress chips when >25 tables clustered -->
    <div v-if="session && session.clusters.length > 0" class="cluster-strip">
      <span class="cluster-strip__label">
        <Layers :size="12" />
        Themes:
      </span>
      <span
        v-for="c in session.clusters"
        :key="c.id"
        class="cluster-chip"
        :class="{ 'is-drafted': c.drafted }"
      >
        <CheckCircle2 v-if="c.drafted" :size="11" />
        {{ c.name }} ({{ c.tableFqns.length }})
      </span>
    </div>

    <div ref="feedEl" class="copilot-feed">
      <div v-if="!session || session.messages.length === 0" class="copilot-empty">
        <Sparkles :size="20" class="copilot-empty__icon" />
        <p>
          Ask the Copilot to refine your Ontology, resolve join/filter ambiguities with
          multiple-choice cards, or cluster &gt;25 OpenMetadata tables into sub-themes.
        </p>
      </div>

      <div
        v-for="msg in session?.messages ?? []"
        :key="msg.id"
        class="msg"
        :class="`msg--${msg.role}`"
      >
        <div class="msg-head">
          <component :is="msg.role === 'user' ? User : Bot" :size="12" />
          <span>{{ msg.role === 'user' ? 'You' : 'Copilot' }}</span>
        </div>
        <p class="msg-body">{{ msg.content }}</p>

        <!-- Historical DataAgent tool / subagent steps -->
        <div v-if="msg.toolEvents && msg.toolEvents.length > 0" class="tool-strip">
          <span
            v-for="ev in msg.toolEvents"
            :key="ev.id"
            class="tool-chip"
            :class="`tool-chip--${ev.status}`"
            :title="ev.summary || ev.name"
          >
            <Cpu v-if="ev.kind === 'subagent'" :size="11" />
            <Wrench v-else :size="11" />
            {{ ev.name }}
          </span>
        </div>

        <!-- Multiple-Choice Question Cards -->
        <div
          v-for="q in msg.questions"
          :key="q.id"
          class="mc-card"
          :class="{ 'is-answered': q.answered }"
        >
          <div class="mc-card__head">
            <span class="mc-badge">{{ q.multiSelect ? 'Multi-Select' : 'Single-Select' }}</span>
            <p class="mc-prompt">{{ q.prompt }}</p>
          </div>

          <div class="mc-options">
            <label
              v-for="opt in q.options"
              :key="opt.id"
              class="mc-opt"
              :class="{ 'is-picked': isSelected(q, opt.id) }"
            >
              <input
                :type="q.multiSelect ? 'checkbox' : 'radio'"
                :name="`mc-${q.id}`"
                :checked="isSelected(q, opt.id)"
                :disabled="q.answered || loading"
                @change="toggleOption(q, opt.id)"
              />
              <div class="mc-opt__text">
                <strong>
                  {{ opt.label }}
                  <span v-if="opt.recommended" class="rec-pill">Recommended</span>
                </strong>
                <span v-if="opt.description" class="mc-opt__desc">{{ opt.description }}</span>
              </div>
            </label>
          </div>

          <!-- Custom Free-Text Input when 其他：自定义描述 is selected -->
          <textarea
            v-if="isCustomExpanded(q)"
            v-model="customTexts[q.id]"
            class="mc-custom-input"
            rows="2"
            :disabled="q.answered || loading"
            placeholder="请输入自定义业务语义、实体拆分规则或连接条件说明…"
          ></textarea>

          <div v-if="!q.answered" class="mc-card__foot">
            <button
              type="button"
              class="mc-submit-btn"
              :disabled="loading || !(selections[q.id]?.length)"
              @click="submitQuestion(q)"
            >
              <Loader2 v-if="loading" :size="12" class="spin" />
              Submit Selection
            </button>
          </div>
          <p v-else class="mc-answered-note">
            <CheckCircle2 :size="12" /> Submitted
            <span v-if="q.customText"> · "{{ q.customText }}"</span>
          </p>
        </div>
      </div>

      <div v-if="loading" class="msg msg--assistant msg--streaming">
        <div class="msg-head">
          <Bot :size="12" />
          <span>DataAgent Copilot</span>
          <Loader2 :size="11" class="spin" />
        </div>

        <div v-if="liveSteps.length > 0" class="live-steps">
          <div
            v-for="step in liveSteps"
            :key="step.id"
            class="live-step"
            :class="`live-step--${step.status}`"
          >
            <Loader2 v-if="step.status === 'running'" :size="11" class="spin" />
            <AlertCircle v-else-if="step.status === 'error'" :size="11" />
            <CheckCircle2 v-else :size="11" />
            <span class="live-step__kind">{{ step.kind === 'subagent' ? 'Agent' : 'Tool' }}</span>
            <strong class="live-step__name">{{ step.name }}</strong>
            <span v-if="step.summary" class="live-step__summary">{{ step.summary }}</span>
          </div>
        </div>

        <p v-if="reasoningText && !streamingText" class="reasoning-box">
          {{ reasoningText.slice(-320) }}
        </p>

        <p v-if="streamingText" class="msg-body msg-body--stream">{{ streamingText }}</p>
        <div v-else class="copilot-thinking">
          {{ statusHint || 'Analyzing live Draft & OpenMetadata context via DataAgent…' }}
        </div>
      </div>
    </div>

    <form class="copilot-composer" @submit.prevent="submitMessage">
      <input
        v-model="messageInput"
        placeholder="Instruct Copilot (e.g. split Corporate vs Retail Loan)…"
        :disabled="loading"
      />
      <button
        v-if="loading"
        type="button"
        class="stop-btn"
        title="Stop DataAgent run"
        @click="emit('cancelTurn')"
      >
        <Square :size="12" />
      </button>
      <button v-else type="submit" class="send-btn" :disabled="!messageInput.trim()">
        <Send :size="14" />
      </button>
    </form>
  </aside>
</template>

<style scoped>
.copilot-panel {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  width: 340px;
  flex-shrink: 0;
}

.copilot-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--border);
  background: var(--surface-soft);
}

.copilot-head__title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.copilot-icon {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.copilot-head h3 {
  font-size: 13px;
  font-weight: 700;
}

.copilot-sub {
  font-size: 10.5px;
  color: var(--text-muted);
}

.copilot-draft-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 26px;
  padding: 0 9px;
  border: 1px solid #c7d2fe;
  border-radius: 7px;
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-size: 11px;
  font-weight: 650;
}

.cluster-strip {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  padding: 6px 10px;
  border-bottom: 1px solid var(--border);
  background: #f8faff;
  font-size: 10.5px;
}

.skills-strip {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-bottom: 1px solid var(--border);
  background: #fafbff;
  font-size: 10.5px;
}

.skills-strip__label {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-weight: 700;
  color: var(--text-muted);
  flex-shrink: 0;
}

.skills-strip__chips {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  flex: 1;
  min-width: 0;
}

.skill-chip {
  display: inline-flex;
  align-items: center;
  max-width: 140px;
  padding: 1px 6px;
  border-radius: var(--radius-pill);
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-weight: 650;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.skills-strip__empty {
  flex: 1;
  color: var(--text-muted);
}

.skills-strip__btn {
  flex-shrink: 0;
  padding: 2px 7px;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  background: var(--surface);
  color: var(--text-secondary);
  font-size: 10.5px;
  font-weight: 600;
}

.skills-strip__btn:hover {
  border-color: #c7d2fe;
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.cluster-strip__label {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-weight: 700;
  color: var(--text-muted);
}

.cluster-chip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 6px;
  border-radius: var(--radius-pill);
  background: var(--surface-muted);
  color: var(--text-secondary);
}

.cluster-chip.is-drafted {
  background: var(--success-soft);
  color: var(--success);
}

.copilot-feed {
  flex: 1;
  overflow-y: auto;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.copilot-empty {
  margin: auto;
  text-align: center;
  padding: 16px;
  font-size: 12px;
  color: var(--text-muted);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.copilot-empty__icon {
  color: var(--accent);
}

.msg {
  padding: 9px 10px;
  border-radius: 10px;
  font-size: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.msg--user {
  background: var(--accent-soft);
  color: var(--text);
  margin-left: 16px;
}

.msg--assistant {
  background: var(--surface-soft);
  border: 1px solid var(--border);
}

.msg-head {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 10.5px;
  font-weight: 700;
  color: var(--text-muted);
}

.msg-body {
  white-space: pre-wrap;
  line-height: 1.45;
}

.mc-card {
  margin-top: 4px;
  padding: 9px;
  border: 1px solid #c7d2fe;
  border-radius: 9px;
  background: #ffffff;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.mc-card.is-answered {
  opacity: 0.85;
  border-color: var(--border);
}

.mc-badge {
  display: inline-block;
  padding: 1px 6px;
  border-radius: 5px;
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-size: 9.5px;
  font-weight: 700;
  text-transform: uppercase;
  margin-bottom: 3px;
}

.mc-prompt {
  font-size: 12px;
  font-weight: 650;
  color: var(--text);
}

.mc-options {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.mc-opt {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 6px 8px;
  border: 1px solid var(--border);
  border-radius: 7px;
  cursor: pointer;
}

.mc-opt.is-picked {
  border-color: var(--accent);
  background: #f5f7ff;
}

.mc-opt__text {
  display: flex;
  flex-direction: column;
  gap: 1px;
  font-size: 11.5px;
}

.mc-opt__desc {
  font-size: 10.5px;
  color: var(--text-muted);
}

.rec-pill {
  margin-left: 4px;
  padding: 0 5px;
  border-radius: 4px;
  background: #d1fae5;
  color: #065f46;
  font-size: 9.5px;
  font-weight: 700;
}

.mc-custom-input {
  width: 100%;
  padding: 6px 8px;
  border: 1px solid var(--accent);
  border-radius: 7px;
  font-size: 11.5px;
}

.mc-card__foot {
  display: flex;
  justify-content: flex-end;
}

.mc-submit-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 11px;
  border: none;
  border-radius: 7px;
  background: var(--accent);
  color: #fff;
  font-size: 11.5px;
  font-weight: 650;
}

.mc-answered-note {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 600;
  color: var(--success);
}

.copilot-thinking {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  color: var(--text-muted);
}

.copilot-composer {
  display: flex;
  gap: 6px;
  padding: 8px 10px;
  border-top: 1px solid var(--border);
  background: var(--surface);
}

.copilot-composer input {
  flex: 1;
  height: 32px;
  padding: 0 9px;
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  font-size: 12px;
}

.send-btn,
.stop-btn {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 8px;
  background: var(--accent);
  color: #fff;
}

.stop-btn {
  background: var(--danger);
}

.tool-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 6px;
}

.tool-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 6px;
  border-radius: var(--radius-pill);
  font-size: 10.5px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  background: var(--surface-muted);
  color: var(--text-secondary);
}

.tool-chip--completed {
  background: var(--success-soft);
  color: var(--success);
}

.tool-chip--error {
  background: #fef2f2;
  color: var(--danger);
}

.msg--streaming {
  border-style: dashed;
}

.msg-body--stream {
  white-space: pre-wrap;
}

.reasoning-box {
  margin: 4px 0 6px;
  padding: 6px 8px;
  border-left: 2px solid var(--border-strong);
  border-radius: 4px;
  background: var(--surface-soft);
  color: var(--text-muted);
  font-size: 11px;
  line-height: 1.45;
  white-space: pre-wrap;
}

.live-steps {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 4px 0 6px;
}

.live-step {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  padding: 3px 7px;
  border-radius: 6px;
  background: var(--surface-soft);
  color: var(--text-secondary);
}

.live-step--running {
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.live-step--completed {
  background: var(--success-soft);
  color: var(--success);
}

.live-step--error {
  background: #fef2f2;
  color: var(--danger);
}

.live-step__kind {
  font-size: 9.5px;
  text-transform: uppercase;
  font-weight: 700;
  opacity: 0.8;
}

.live-step__name {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10.5px;
}

.live-step__summary {
  color: var(--text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
