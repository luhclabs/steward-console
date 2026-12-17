<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { AlertCircle, ArrowLeft, Database, MousePointerClick, Sparkles } from 'lucide-vue-next'
import BriefingPanel from '@/components/BriefingPanel.vue'
import ConceptGraph from '@/components/ConceptGraph.vue'
import GlossaryPanel from '@/components/GlossaryPanel.vue'
import SchemaInferingGuide from '@/components/SchemaInferingGuide.vue'
import { useConsoleStore } from '@/stores/console'

const route = useRoute()
const router = useRouter()
const store = useConsoleStore()

const expertId = computed(() => String(route.params.expertId ?? ''))
const expert = computed(() => store.expertCache[expertId.value] ?? null)
const loading = computed(() => !expert.value && !store.expertErrors[expertId.value])
const error = computed(() => store.expertErrors[expertId.value] ?? null)
const selectedId = ref('')

const showBriefingGuide = ref(false)
const briefingPreview = computed(() => store.briefingPreviews[expertId.value] ?? null)
const briefingPreviewLoading = computed(() =>
  Boolean(store.briefingPreviewLoading[expertId.value]),
)
const briefingPreviewError = computed(() => store.briefingPreviewErrors[expertId.value] ?? null)
const generatingBriefing = computed(() => Boolean(store.briefingLoading[expertId.value]))
const briefingActionError = computed(() => store.briefingErrors[expertId.value] ?? null)
const briefingGuideError = computed(
  () => briefingActionError.value ?? briefingPreviewError.value,
)

const showInferingGuide = ref(false)
const generatingInfering = computed(() => Boolean(store.schemaInferingLoading[expertId.value]))
const inferingError = computed(() => store.schemaInferingErrors[expertId.value] ?? null)

watch(
  expertId,
  (id) => {
    showBriefingGuide.value = false
    showInferingGuide.value = false
    void store.ensureExpert(id)
  },
  { immediate: true },
)

watch(
  expert,
  (value) => {
    if (value) {
      selectedId.value = value.nodes[0]?.id ?? ''
    }
  },
  { immediate: true },
)

function openBriefingGuide(): void {
  if (!expert.value) return
  store.clearBriefingError(expert.value.id)
  showBriefingGuide.value = true
  void store.ensureBriefingPreview(expert.value.id)
}

function closeBriefingGuide(): void {
  if (generatingBriefing.value) return
  showBriefingGuide.value = false
}

function retryBriefingPreview(): void {
  if (!expert.value) return
  void store.ensureBriefingPreview(expert.value.id, true)
}

async function handleBriefingConfirm(): Promise<void> {
  if (!expert.value || generatingBriefing.value || !briefingPreview.value) return
  const summary = await store.generateBriefing(expert.value.id)
  if (summary) {
    showBriefingGuide.value = false
    await router.push({ name: 'task', params: { taskId: summary.id } })
  }
}

function openInferingGuide(): void {
  if (!expert.value) return
  store.clearSchemaInferingError(expert.value.id)
  showInferingGuide.value = true
}

function closeInferingGuide(): void {
  if (generatingInfering.value) return
  showInferingGuide.value = false
}

async function handleSchemaInfering(): Promise<void> {
  if (!expert.value || generatingInfering.value) return
  const summary = await store.generateSchemaInfering(expert.value.id)
  if (summary) {
    showInferingGuide.value = false
    await router.push({ name: 'task', params: { taskId: summary.id } })
  }
}
</script>

<template>
  <section class="expert-view">
    <div class="expert-view__main">
      <div v-if="loading" class="panel graph-skeleton" aria-busy="true" aria-label="Loading expert">
        <div class="graph-skeleton__header">
          <span class="skeleton graph-skeleton__title"></span>
          <span class="skeleton graph-skeleton__chip"></span>
        </div>
        <div class="graph-skeleton__canvas">
          <span class="skeleton graph-skeleton__node"></span>
          <span class="skeleton graph-skeleton__node graph-skeleton__node--sm"></span>
          <span class="skeleton graph-skeleton__node graph-skeleton__node--sm"></span>
        </div>
      </div>

      <div v-else-if="error" class="panel expert-empty" role="alert">
        <span class="expert-empty__icon"><AlertCircle :size="22" /></span>
        <h2 class="expert-empty__title">Domain expert unavailable</h2>
        <p class="expert-empty__message">{{ error }}</p>
        <RouterLink to="/experts/loan" class="expert-empty__link">
          <ArrowLeft :size="15" />
          Back to Loan expert
        </RouterLink>
      </div>

      <template v-else-if="expert">
        <div class="graph-panel panel">
          <header class="graph-panel__header">
            <div>
              <p class="eyebrow">Concept Map</p>
              <h2 class="graph-panel__title">{{ expert.name }} knowledge graph</h2>
              <p v-if="expert.expectation" class="graph-panel__expectation">
                <strong>Expectation:</strong> {{ expert.expectation }}
              </p>
            </div>
            <span class="chip">{{ expert.nodes.length }} concepts</span>
          </header>

          <ConceptGraph
            v-if="expert.nodes.length > 0"
            :nodes="expert.nodes"
            :edges="expert.edges"
            :selected-id="selectedId"
            @select="selectedId = $event"
          />
          <div v-else class="graph-blank">
            <span class="graph-blank__icon" aria-hidden="true">
              <Sparkles :size="20" />
            </span>
            <p class="graph-blank__title">No ontology concepts yet</p>
            <p class="graph-blank__text">
              This expert starts with a clean slate. Launch a Briefing or Schema Infering task to
              build its knowledge base.
            </p>
          </div>

          <p class="graph-hint">
            <MousePointerClick :size="14" />
            {{
              expert.nodes.length > 0
                ? 'Select a concept node to read its glossary definition.'
                : 'The concept map will populate as knowledge is added.'
            }}
          </p>
        </div>

        <div class="briefing-bar">
          <div class="briefing-bar__actions">
            <button type="button" class="briefing-btn" @click="openBriefingGuide">
              <Sparkles :size="18" />
              Briefing
            </button>
            <button
              type="button"
              class="schema-infering-btn"
              @click="openInferingGuide"
            >
              <Database :size="18" />
              Schema Infering
            </button>
          </div>
          <p class="briefing-bar__hint">
            Start a guided briefing or schema infering task for the {{ expert.name }} expert.
          </p>
        </div>
      </template>
    </div>

    <aside class="rail" aria-label="Glossary">
      <GlossaryPanel v-if="expert" :expert="expert" :concept-id="selectedId" />
      <div v-else-if="loading" class="panel rail-skeleton" aria-hidden="true">
        <span class="skeleton rail-skeleton__line rail-skeleton__line--title"></span>
        <span class="skeleton rail-skeleton__line rail-skeleton__line--tall"></span>
      </div>
    </aside>

    <BriefingPanel
      v-if="showBriefingGuide && expert"
      :expert-name="expert.name"
      :briefing="briefingPreview"
      :glossary-count="expert.glossaryCount"
      :links-count="expert.linksCount"
      :loading="briefingPreviewLoading"
      :error="briefingGuideError"
      :saving="generatingBriefing"
      @close="closeBriefingGuide"
      @retry="retryBriefingPreview"
      @confirm="handleBriefingConfirm"
    />

    <SchemaInferingGuide
      v-if="showInferingGuide && expert"
      :expert-name="expert.name"
      :saving="generatingInfering"
      :error="inferingError"
      @close="closeInferingGuide"
      @confirm="handleSchemaInfering"
    />
  </section>
</template>

<style scoped>
.expert-view {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  gap: 20px;
}

.expert-view__main {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.rail {
  width: 300px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.graph-panel {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.graph-panel__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 20px 22px 8px;
}

.graph-panel__title {
  margin-top: 3px;
  font-size: 16px;
  font-weight: 650;
  letter-spacing: -0.01em;
}

.graph-panel__expectation {
  margin-top: 5px;
  max-width: 560px;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--text-muted);
}

.graph-panel__expectation strong {
  font-weight: 600;
  color: var(--text-secondary);
}

.graph-blank {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 24px;
  text-align: center;
}

.graph-blank__icon {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  border-radius: 14px;
  background: var(--accent-soft);
  color: var(--accent);
}

.graph-blank__title {
  font-size: 15px;
  font-weight: 650;
  color: var(--text);
}

.graph-blank__text {
  max-width: 360px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-muted);
}

.graph-hint {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 0 22px 16px;
  font-size: 12px;
  color: var(--text-subtle);
}

.briefing-bar {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  flex-shrink: 0;
}

.briefing-bar__actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  flex-wrap: wrap;
}

.briefing-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  height: 46px;
  min-width: 168px;
  padding: 0 30px;
  border: none;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--accent), #6366f1);
  color: #fff;
  font-size: 14px;
  font-weight: 650;
  box-shadow: var(--shadow-accent);
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease,
    opacity 0.18s ease;
}

.briefing-btn:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 12px 24px rgba(79, 70, 229, 0.3);
}

.briefing-btn:disabled {
  opacity: 0.78;
}

.schema-infering-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  height: 46px;
  min-width: 168px;
  padding: 0 26px;
  border: 1px solid #c7d2fe;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, #ffffff, #eef2ff);
  color: var(--accent-strong);
  font-size: 14px;
  font-weight: 650;
  box-shadow: 0 4px 12px rgba(79, 70, 229, 0.1);
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease,
    border-color 0.18s ease,
    background 0.18s ease;
}

.schema-infering-btn svg {
  color: #0891b2;
}

.schema-infering-btn:hover {
  transform: translateY(-2px);
  border-color: #a5b4fc;
  background: #ffffff;
  box-shadow: 0 10px 22px rgba(79, 70, 229, 0.16);
}

.briefing-bar__hint {
  font-size: 12px;
  color: var(--text-subtle);
}

.briefing-bar__error {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--danger);
}

.graph-skeleton {
  flex: 1;
  padding: 22px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.graph-skeleton__header {
  display: flex;
  justify-content: space-between;
}

.graph-skeleton__title {
  width: 180px;
  height: 26px;
}

.graph-skeleton__chip {
  width: 92px;
  height: 24px;
  border-radius: 999px;
}

.graph-skeleton__canvas {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 28px;
}

.graph-skeleton__node {
  width: 110px;
  height: 110px;
  border-radius: 50%;
}

.graph-skeleton__node--sm {
  width: 82px;
  height: 82px;
}

.expert-empty {
  margin: auto;
  padding: 36px 44px;
  max-width: 440px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  text-align: center;
}

.expert-empty__icon {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: var(--danger-soft);
  color: var(--danger);
}

.expert-empty__title {
  font-size: 17px;
  font-weight: 650;
}

.expert-empty__message {
  color: var(--text-muted);
  font-size: 13px;
}

.expert-empty__link {
  margin-top: 6px;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 9px 16px;
  border-radius: var(--radius-pill);
  background: var(--accent);
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  transition: background 0.18s ease;
}

.expert-empty__link:hover {
  background: var(--accent-strong);
}

.rail-skeleton {
  padding: 22px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  height: 100%;
}

.rail-skeleton__line {
  height: 44px;
  border-radius: 12px;
}

.rail-skeleton__line--title {
  width: 55%;
  height: 24px;
}

.rail-skeleton__line--tall {
  height: 120px;
}

@media (max-width: 1024px) {
  .expert-view {
    flex-direction: column;
    min-height: auto;
  }

  .graph-panel {
    min-height: 460px;
  }

  .rail {
    width: 100%;
  }

  .rail-skeleton {
    height: 240px;
  }
}
</style>
