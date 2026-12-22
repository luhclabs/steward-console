<script setup lang="ts">
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  Database,
  FlaskConical,
  GraduationCap,
  Layers,
  Lightbulb,
  Link2,
  Loader2,
  MessageSquare,
  RotateCw,
  Sparkles,
  Target,
  Users,
  Wand2,
  XCircle,
} from 'lucide-vue-next'
import GuideModal from '@/components/GuideModal.vue'
import { sharedClosingSteps, type GuideStep } from '@/utils/guideSteps'
import type { BriefingContent } from '@/types'

const props = defineProps<{
  expertName: string
  briefing: BriefingContent | null
  glossaryCount: number
  linksCount: number
  loading: boolean
  error: string | null
  saving: boolean
}>()

const emit = defineEmits<{
  close: []
  retry: []
  confirm: []
}>()

const steps: GuideStep[] = [
  {
    title: 'Submit a statement',
    actor: 'You',
    actorKind: 'you',
    description:
      'Share a business rule, definition, or constraint in natural language. Keep each statement clear and unambiguous.',
  },
  {
    title: 'Agent interprets the statement',
    actor: 'Agent',
    actorKind: 'agent',
    description:
      'The briefing agent parses your statement and extracts the concepts, attributes, and relationships it implies.',
  },
  {
    title: 'Conflict check',
    actor: 'Agent',
    actorKind: 'agent',
    description:
      'The agent compares the meaning of your statement with existing ontology concepts to see whether they align or conflict.',
  },
  ...sharedClosingSteps,
]

function handleConfirm(): void {
  if (props.saving || props.loading || !props.briefing) return
  emit('confirm')
}
</script>

<template>
  <GuideModal labelled-by="briefing-guide-title" :saving="saving" @close="emit('close')">
    <header class="guide-hero">
      <div class="guide-hero__heading">
        <span class="guide-hero__icon" aria-hidden="true">
          <Sparkles :size="21" />
        </span>
        <div>
          <p class="eyebrow">Briefing Guide</p>
          <h2 id="briefing-guide-title" class="guide-hero__title">Briefing · {{ expertName }}</h2>
          <p class="guide-hero__subtitle">
            A quick tour before you start briefing the {{ expertName }} ontology.
          </p>
        </div>
      </div>

      <section class="guide-goal">
        <div class="guide-goal__head">
          <span class="guide-goal__icon" aria-hidden="true">
            <Target :size="15" />
          </span>
          <h3>Your goal</h3>
        </div>
        <p>
          In a briefing task, you share relevant business knowledge with the {{ expertName }}
          ontology. The ontology learns from your statements and distills them into ontology
          semantics. You can also quiz it like an exam — testing whether its understanding of each
          glossary term and relationship is aligned with yours.
        </p>
      </section>

      <div class="guide-mode-grid">
        <div class="guide-mode-card">
          <span class="guide-mode-card__icon guide-mode-card__icon--teach" aria-hidden="true">
            <GraduationCap :size="18" />
          </span>
          <div>
            <h4>Teach the ontology</h4>
            <p>Explain how your ontology works — the ontology turns your statements into ontology semantics.</p>
          </div>
        </div>
        <div class="guide-mode-card">
          <span class="guide-mode-card__icon guide-mode-card__icon--test" aria-hidden="true">
            <FlaskConical :size="18" />
          </span>
          <div>
            <h4>Quiz like an exam</h4>
            <p>Check that the ontology’s grasp of glossary terms and relationships matches your own.</p>
          </div>
        </div>
      </div>
    </header>

    <div class="guide-body">
      <div v-if="loading" class="guide-state" aria-busy="true">
        <Loader2 :size="20" class="spin" />
        <p class="guide-state__title">Preparing the briefing guide…</p>
        <p class="guide-state__text">
          Loading the {{ expertName }} ontology overview and statement guidance.
        </p>
      </div>

      <div v-else-if="error && !briefing" class="guide-state" role="alert">
        <span class="guide-state__icon guide-state__icon--error" aria-hidden="true">
          <AlertCircle :size="20" />
        </span>
        <p class="guide-state__title">Unable to load the briefing guide</p>
        <p class="guide-state__text">{{ error }}</p>
        <button type="button" class="guide-state__btn" @click="emit('retry')">
          <RotateCw :size="14" />
          Retry
        </button>
      </div>

      <template v-else-if="briefing">
        <section class="guide-section">
          <div class="guide-section-heading">
            <span class="guide-section-heading__icon" aria-hidden="true">
              <Database :size="17" />
            </span>
            <div>
              <h3>The ontology behind the {{ expertName }} ontology</h3>
              <p>A snapshot of the knowledge this ontology already holds — and where it is strongest.</p>
            </div>
          </div>

          <div class="ontology-card">
            <p class="ontology-card__summary">{{ briefing.ontology.summary }}</p>

            <div class="ontology-stats">
              <div class="ontology-stat">
                <span class="ontology-stat__icon ontology-stat__icon--indigo" aria-hidden="true">
                  <BookOpen :size="15" />
                </span>
                <div>
                  <p class="ontology-stat__label">Glossary terms</p>
                  <p class="ontology-stat__value">{{ glossaryCount }}</p>
                </div>
              </div>
              <div class="ontology-stat">
                <span class="ontology-stat__icon ontology-stat__icon--sky" aria-hidden="true">
                  <Link2 :size="15" />
                </span>
                <div>
                  <p class="ontology-stat__label">Relationships</p>
                  <p class="ontology-stat__value">{{ linksCount }}</p>
                </div>
              </div>
              <div class="ontology-stat">
                <span class="ontology-stat__icon ontology-stat__icon--violet" aria-hidden="true">
                  <Layers :size="15" />
                </span>
                <div>
                  <p class="ontology-stat__label">Focus areas</p>
                  <p class="ontology-stat__value">{{ briefing.ontology.strengths.length }}</p>
                </div>
              </div>
            </div>

            <div class="ontology-block">
              <p class="ontology-block__label">What this ontology excels at</p>
              <ul v-if="briefing.ontology.strengths.length > 0" class="strength-list">
                <li v-for="strength in briefing.ontology.strengths" :key="strength">
                  <CheckCircle2 :size="15" />
                  <span>{{ strength }}</span>
                </li>
              </ul>
              <p v-else class="ontology-empty">
                No strengths captured yet. Use Briefing or Schema Infering to build this
                ontology’s knowledge base.
              </p>
            </div>

            <div class="ontology-block">
              <p class="ontology-block__label">Core concepts on the map</p>
              <div v-if="briefing.ontology.coreConcepts.length > 0" class="concept-chips">
                <span
                  v-for="concept in briefing.ontology.coreConcepts"
                  :key="concept"
                  class="concept-chip"
                >
                  <span class="concept-chip__dot" aria-hidden="true"></span>
                  {{ concept }}
                </span>
              </div>
              <p v-else class="ontology-empty">No core concepts mapped yet.</p>
            </div>
          </div>
        </section>

        <section class="guide-section">
          <div class="guide-section-heading">
            <span class="guide-section-heading__icon" aria-hidden="true">
              <MessageSquare :size="17" />
            </span>
            <div>
              <h3>Write clear, unambiguous statements</h3>
              <p>
                The briefing agent converts every natural-language statement into ontology
                knowledge for the ontology.
              </p>
            </div>
          </div>

          <div class="statement-tip">
            <Lightbulb :size="16" />
            <p>
              One idea per statement, explicit scope and conditions, and exact ontology terms.
              Unambiguous input produces cleaner ontology mappings.
            </p>
          </div>

          <div class="statement-compare">
            <div class="statement-card statement-card--good">
              <span class="statement-card__badge">
                <CheckCircle2 :size="13" />
                Clear &amp; unambiguous
              </span>
              <p>“{{ briefing.statementGuidance.clear }}”</p>
            </div>
            <div class="statement-card statement-card--vague">
              <span class="statement-card__badge">
                <XCircle :size="13" />
                Too vague
              </span>
              <p>“{{ briefing.statementGuidance.vague }}”</p>
            </div>
          </div>

          <div class="recommended">
            <div class="recommended__head">
              <MessageSquare :size="13" />
              Recommended statements for {{ expertName }}
            </div>
            <ul class="recommended__list">
              <li
                v-for="statement in briefing.statementGuidance.recommended"
                :key="statement"
                class="recommended__item"
              >
                <MessageSquare :size="14" />
                <span>{{ statement }}</span>
              </li>
            </ul>
          </div>
        </section>

        <section class="guide-section">
          <div class="guide-section-heading">
            <span class="guide-section-heading__icon" aria-hidden="true">
              <Layers :size="17" />
            </span>
            <div>
              <h3>How a briefing session works</h3>
              <p>From your first statement to a glossary persisted in the ontology knowledge base.</p>
            </div>
          </div>

          <ol class="guide-process">
            <li v-for="(step, index) in steps" :key="step.title" class="guide-step">
              <div class="guide-step__rail" aria-hidden="true">
                <span class="guide-step__num">{{ index + 1 }}</span>
                <span v-if="index < steps.length - 1" class="guide-step__line"></span>
              </div>
              <div class="guide-step__content">
                <div class="guide-step__head">
                  <h4>{{ step.title }}</h4>
                  <span class="guide-role-badge" :class="`guide-role-badge--${step.actorKind}`">
                    <Bot v-if="step.actorKind === 'agent'" :size="11" />
                    <Users v-else-if="step.actorKind === 'both'" :size="11" />
                    {{ step.actor }}
                  </span>
                </div>
                <p>{{ step.description }}</p>
                <span v-if="step.actionLabel" class="guide-step__action">
                  <Wand2 :size="13" />
                  {{ step.actionLabel }}
                </span>
              </div>
            </li>
          </ol>
        </section>
      </template>
    </div>

    <template #footer>
      <p v-if="briefing && error" class="guide-footer-error" role="alert">
        <AlertCircle :size="14" />
        <span>{{ error }}</span>
      </p>
      <div class="guide-footer-row">
        <div class="guide-footer-info">
          <span class="guide-footer-badge" aria-hidden="true">
            <CheckCircle2 :size="17" />
          </span>
          <div>
            <p class="guide-footer-title">Ready to brief the {{ expertName }} ontology?</p>
            <p class="guide-footer-hint">
              Confirm to add a Briefing task and enter the briefing chat.
            </p>
          </div>
        </div>
        <div class="guide-footer-actions">
          <button
            type="button"
            class="guide-cancel-btn"
            :disabled="saving"
            @click="emit('close')"
          >
            Cancel
          </button>
          <button
            type="button"
            class="guide-confirm-btn"
            :disabled="saving || loading || !briefing"
            @click="handleConfirm"
          >
            <Loader2 v-if="saving" :size="16" class="spin" />
            <ArrowRight v-else :size="16" />
            {{ saving ? 'Creating task…' : 'Confirm & Start Briefing' }}
          </button>
        </div>
      </div>
    </template>
  </GuideModal>
</template>

<style scoped>
.guide-mode-card__icon--teach {
  background: var(--accent-soft);
  color: var(--accent);
}

.guide-mode-card__icon--test {
  background: var(--success-soft);
  color: var(--success);
}

/* Ontology snapshot */
.ontology-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px 16px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--surface-soft);
}

.ontology-card__summary {
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-secondary);
}

.ontology-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.ontology-stat {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 10px;
  background: #fff;
  border: 1px solid var(--border);
}

.ontology-stat__icon {
  display: grid;
  place-items: center;
  width: 27px;
  height: 27px;
  border-radius: 8px;
  flex-shrink: 0;
}

.ontology-stat__icon--indigo {
  background: var(--accent-soft);
  color: var(--accent);
}

.ontology-stat__icon--sky {
  background: #e0f2fe;
  color: #0284c7;
}

.ontology-stat__icon--violet {
  background: #f5f3ff;
  color: #7c3aed;
}

.ontology-stat__label {
  font-size: 11px;
  color: var(--text-muted);
  line-height: 1.3;
}

.ontology-stat__value {
  font-size: 16px;
  font-weight: 700;
  line-height: 1.2;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}

.ontology-block__label {
  margin-bottom: 7px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: var(--text-subtle);
}

.ontology-empty {
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-subtle);
}

.strength-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px 12px;
}

.strength-list li {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  font-size: 12.5px;
  line-height: 1.45;
  color: var(--text-secondary);
}

.strength-list svg {
  color: var(--success);
  flex-shrink: 0;
  margin-top: 2px;
}

.concept-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.concept-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border-radius: var(--radius-pill);
  background: #fff;
  border: 1px solid var(--border-strong);
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
}

.concept-chip__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--accent);
}

/* Statement guidance */
.statement-tip {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 11px;
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #92400e;
  font-size: 12.5px;
  line-height: 1.55;
}

.statement-tip svg {
  color: #d97706;
  flex-shrink: 0;
  margin-top: 1px;
}

.statement-compare {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.statement-card {
  padding: 11px 13px;
  border-radius: 12px;
  border: 1px solid;
}

.statement-card--good {
  background: #f0fdf4;
  border-color: #bbf7d0;
}

.statement-card--vague {
  background: #fff7ed;
  border-color: #fed7aa;
}

.statement-card__badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-bottom: 6px;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.statement-card--good .statement-card__badge {
  color: #047857;
}

.statement-card--vague .statement-card__badge {
  color: #c2410c;
}

.statement-card p {
  font-size: 12.5px;
  line-height: 1.55;
}

.statement-card--good p {
  color: #166534;
}

.statement-card--vague p {
  color: #7c2d12;
}

.recommended {
  border: 1px solid var(--border);
  border-radius: 12px;
  overflow: hidden;
  background: #fff;
}

.recommended__head {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  background: var(--surface-soft);
  border-bottom: 1px solid var(--border);
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--text-subtle);
}

.recommended__list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.recommended__item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 9px 12px;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--text-secondary);
  border-top: 1px solid var(--border);
}

.recommended__item:first-child {
  border-top: none;
}

.recommended__item svg {
  color: var(--accent);
  flex-shrink: 0;
  margin-top: 2px;
}

@media (max-width: 720px) {
  .strength-list,
  .statement-compare {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 560px) {
  .ontology-stats {
    grid-template-columns: 1fr;
  }
}
</style>
