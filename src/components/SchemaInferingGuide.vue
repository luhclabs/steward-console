<script setup lang="ts">
import {
  AlertCircle,
  ArrowRight,
  Bot,
  CheckCircle2,
  Database,
  Layers,
  Loader2,
  Network,
  Sparkles,
  Target,
  Users,
  Wand2,
} from 'lucide-vue-next'
import GuideModal from '@/components/GuideModal.vue'
import { sharedClosingSteps, type GuideStep } from '@/utils/guideSteps'

const props = defineProps<{
  expertName: string
  saving: boolean
  error: string | null
}>()

const emit = defineEmits<{
  close: []
  confirm: []
}>()

const steps: GuideStep[] = [
  {
    title: 'Choose a connector',
    actor: 'You',
    actorKind: 'you',
    description:
      'Select the connector you want the expert to infer from. Only legitimate, published connectors configured in Connector Metadata can be used.',
  },
  {
    title: 'Agent reads the schema',
    actor: 'Agent',
    actorKind: 'agent',
    description:
      'The agent connects to the connector and reads the underlying data schema, including table names, column names, descriptions, and keys.',
  },
  {
    title: 'Generate glossary for review',
    actor: 'You + Agent',
    actorKind: 'both',
    description:
      'The agent turns schema signals into candidate ontology glossary terms, definitions, and relationships. Review the result and edit any glossary entry to make it accurate.',
    actionLabel: 'Editable glossary',
  },
  ...sharedClosingSteps,
]

function handleConfirm(): void {
  if (props.saving) return
  emit('confirm')
}
</script>

<template>
  <GuideModal
    labelled-by="schema-infering-guide-title"
    :saving="saving"
    @close="emit('close')"
  >
    <header class="guide-hero">
      <div class="guide-hero__heading">
        <span class="guide-hero__icon" aria-hidden="true">
          <Sparkles :size="21" />
        </span>
        <div>
          <p class="eyebrow">Schema Infering Guide</p>
          <h2 id="schema-infering-guide-title" class="guide-hero__title">
            Schema Infering · {{ expertName }}
          </h2>
          <p class="guide-hero__subtitle">
            A quick tour before creating a schema infering task for the {{ expertName }} expert.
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
          Let the agent read the data schema behind a legitimate connector — table names, column
          names, descriptions, and keys — and <strong>infer an ontology knowledge graph</strong> from
          it, distilled into the {{ expertName }} expert’s knowledge.
        </p>
      </section>

      <div class="guide-mode-grid">
        <div class="guide-mode-card">
          <span class="guide-mode-card__icon guide-mode-card__icon--schema" aria-hidden="true">
            <Database :size="18" />
          </span>
          <div>
            <h4>Read the schema</h4>
            <p>Connect to a legitimate connector and inspect its columns, descriptions, and structure.</p>
          </div>
        </div>
        <div class="guide-mode-card">
          <span class="guide-mode-card__icon guide-mode-card__icon--ontology" aria-hidden="true">
            <Network :size="18" />
          </span>
          <div>
            <h4>Infer ontology knowledge</h4>
            <p>Turn schema signals into candidate glossary terms and relationships for the expert.</p>
          </div>
        </div>
      </div>
    </header>

    <div class="guide-body">
      <section class="caution-card" aria-label="Important caution">
        <span class="caution-card__icon" aria-hidden="true">
          <AlertCircle :size="19" />
        </span>
        <div>
          <h3>Verify inferred results carefully</h3>
          <p>
            Schema infering produces suggestions derived from schema metadata — it is
            <strong>inferred knowledge, not authoritative data</strong>. Please review every
            inferred term, definition, and relationship yourself and judge whether it is correct
            before accepting it.
          </p>
        </div>
      </section>

      <section class="guide-section">
        <div class="guide-section-heading">
          <span class="guide-section-heading__icon" aria-hidden="true">
            <Layers :size="17" />
          </span>
          <div>
            <h3>How schema infering works</h3>
            <p>From connector selection to reviewed ontology knowledge persisted in the expert.</p>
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
    </div>

    <template #footer>
      <p v-if="error" class="guide-footer-error" role="alert">
        <AlertCircle :size="14" />
        <span>{{ error }}</span>
      </p>
      <div class="guide-footer-row">
        <div class="guide-footer-info">
          <span class="guide-footer-badge" aria-hidden="true">
            <CheckCircle2 :size="17" />
          </span>
          <div>
            <p class="guide-footer-title">Ready to create a Schema Infering task?</p>
            <p class="guide-footer-hint">
              Confirm &amp; Proceed to add a Schema Infering task for the {{ expertName }} expert to
              the task list.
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
            :disabled="saving"
            @click="handleConfirm"
          >
            <Loader2 v-if="saving" :size="16" class="spin" />
            <ArrowRight v-else :size="16" />
            {{ saving ? 'Creating task…' : 'Confirm & Proceed' }}
          </button>
        </div>
      </div>
    </template>
  </GuideModal>
</template>

<style scoped>
.guide-mode-card__icon--schema {
  background: #ecfeff;
  color: #0891b2;
}

.guide-mode-card__icon--ontology {
  background: var(--accent-soft);
  color: var(--accent);
}

.caution-card {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 15px 17px;
  border-radius: 15px;
  background: #fffbeb;
  border: 1px solid #fcd34d;
}

.caution-card__icon {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: #fef3c7;
  color: #d97706;
  flex-shrink: 0;
}

.caution-card h3 {
  font-size: 13.5px;
  font-weight: 700;
  color: #92400e;
  margin-bottom: 3px;
}

.caution-card p {
  font-size: 13px;
  line-height: 1.62;
  color: #78350f;
}

.caution-card strong {
  font-weight: 650;
  color: #92400e;
}
</style>
