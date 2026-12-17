<script setup lang="ts">
import { computed } from 'vue'
import { BarChart3, BookOpen, Coins, Link2, Network } from 'lucide-vue-next'
import { formatNumber } from '@/utils/format'
import type { TaskDetail } from '@/types'

const props = defineProps<{
  task: TaskDetail
}>()

const isSpecialTask = computed(() => props.task.summary.kind !== 'task')
const metrics = computed(() => props.task.metrics)
</script>

<template>
  <div class="metrics-panel panel">
    <header class="metrics-panel__header">
      <span class="metrics-panel__icon" aria-hidden="true">
        <BarChart3 :size="16" />
      </span>
      <h2 class="metrics-panel__title">Task metrics</h2>
    </header>

    <div class="metrics-panel__body">
      <div class="expert-row">
        <span class="expert-row__avatar" aria-hidden="true">
          {{ metrics.expertName.charAt(0) }}
        </span>
        <div class="expert-row__text">
          <p class="eyebrow">Active expert</p>
          <p class="expert-row__name">Expert - {{ metrics.expertName }}</p>
        </div>
      </div>

      <div class="stat-grid">
        <div class="stat-tile">
          <span class="stat-tile__icon stat-tile__icon--indigo" aria-hidden="true">
            <BookOpen :size="15" />
          </span>
          <div>
            <p class="stat-tile__label">Glossary</p>
            <p class="stat-tile__value">{{ metrics.glossaryCount }}</p>
          </div>
        </div>
        <div class="stat-tile">
          <span class="stat-tile__icon stat-tile__icon--sky" aria-hidden="true">
            <Link2 :size="15" />
          </span>
          <div>
            <p class="stat-tile__label">Links</p>
            <p class="stat-tile__value">{{ metrics.linksCount }}</p>
          </div>
        </div>
      </div>

      <div class="token-card">
        <div class="token-card__head">
          <span class="token-card__icon" aria-hidden="true">
            <Coins :size="15" />
          </span>
          <span class="token-card__label">Token Usage</span>
        </div>
        <p class="token-card__value">{{ formatNumber(metrics.tokenUsage) }}</p>
        <div class="token-card__bar" aria-hidden="true">
          <span
            class="token-card__bar-fill"
            :style="{ width: `${Math.min(100, Math.max(8, (metrics.tokenUsage / 1000) * 100))}%` }"
          ></span>
        </div>
      </div>

    </div>

    <footer v-if="isSpecialTask" class="metrics-panel__footer">
      <RouterLink :to="`/experts/${metrics.expertId}`" class="expert-link-btn">
        <Network :size="16" />
        Open Domain Expert
      </RouterLink>
    </footer>
  </div>
</template>

<style scoped>
.metrics-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  overflow: hidden;
}

.metrics-panel__header {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 17px 20px;
  border-bottom: 1px solid var(--border);
}

.metrics-panel__icon {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 9px;
  background: var(--accent-soft);
  color: var(--accent);
}

.metrics-panel__title {
  font-size: 14px;
  font-weight: 650;
  letter-spacing: -0.005em;
}

.metrics-panel__body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.expert-row {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 12px;
  border-radius: var(--radius-md);
  background: var(--surface-soft);
  border: 1px solid var(--border);
}

.expert-row__avatar {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 11px;
  background: linear-gradient(135deg, var(--accent), #7c3aed);
  color: #fff;
  font-size: 14px;
  font-weight: 700;
  flex-shrink: 0;
  box-shadow: 0 5px 12px rgba(79, 70, 229, 0.24);
}

.expert-row__text {
  min-width: 0;
}

.expert-row__name {
  font-size: 13.5px;
  font-weight: 650;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.stat-tile {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 11px 12px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border);
  background: var(--surface);
}

.stat-tile__icon {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 9px;
  flex-shrink: 0;
}

.stat-tile__icon--indigo {
  background: var(--accent-soft);
  color: var(--accent);
}

.stat-tile__icon--sky {
  background: #e0f2fe;
  color: #0284c7;
}

.stat-tile__label {
  font-size: 11.5px;
  color: var(--text-muted);
  line-height: 1.3;
}

.stat-tile__value {
  font-size: 17px;
  font-weight: 700;
  line-height: 1.25;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}

.token-card {
  padding: 14px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border);
  background: var(--surface-soft);
}

.token-card__head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.token-card__icon {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  background: #ecfdf5;
  color: var(--success);
}

.token-card__label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
}

.token-card__value {
  margin: 10px 0 9px;
  font-family: var(--font-mono);
  font-size: 26px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}

.token-card__bar {
  height: 6px;
  border-radius: 999px;
  background: #e2e8f0;
  overflow: hidden;
}

.token-card__bar-fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, var(--accent), #818cf8);
  transition: width 0.4s ease;
}

.metrics-panel__footer {
  margin-top: auto;
  padding: 16px 20px 18px;
  border-top: 1px solid var(--border);
  background: var(--surface-soft);
}

.expert-link-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  height: 42px;
  border-radius: var(--radius-pill);
  font-size: 13.5px;
  font-weight: 650;
  background: linear-gradient(135deg, var(--accent), #6366f1);
  color: #fff;
  box-shadow: var(--shadow-accent);
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease;
}

.expert-link-btn:hover {
  transform: translateY(-1px);
}

@media (max-width: 1024px) {
  .metrics-panel {
    height: auto;
  }

  .metrics-panel__body {
    overflow: visible;
  }
}
</style>
