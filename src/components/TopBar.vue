<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { ShieldCheck } from 'lucide-vue-next'
import { isMockApi } from '@/api'
import { useConsoleStore } from '@/stores/console'

const route = useRoute()
const store = useConsoleStore()

const pageTitle = computed(() => {
  if (route.name === 'task') {
    const taskId = String(route.params.taskId ?? '')
    const task = store.tasks.find((item) => item.id === taskId)
    if (task) return `Task - ${task.title}`
    return 'Task'
  }
  if (route.name === 'expert') {
    const expertId = String(route.params.expertId ?? '')
    const expert = store.experts.find((item) => item.id === expertId)
    const name = expert?.name ?? (expertId ? expertId.charAt(0).toUpperCase() + expertId.slice(1) : '')
    return name ? `Domain Expert - ${name}` : 'Domain Expert'
  }
  if (route.name === 'task-templates') {
    return 'Task Templates'
  }
  if (route.name === 'connectors') {
    return 'Connector Metadata'
  }
  if (route.name === 'mcp-servers') {
    return 'MCP Server'
  }
  return 'Workspace'
})
</script>

<template>
  <header class="topbar">
    <div class="topbar__brand">
      <span class="brand-mark" aria-hidden="true">
        <ShieldCheck :size="19" :stroke-width="2.2" />
      </span>
      <span class="brand-name">Steward Console</span>
    </div>
    <span class="topbar__divider" aria-hidden="true"></span>
    <h1 class="topbar__title">{{ pageTitle }}</h1>
    <div class="topbar__status" :class="{ 'is-mock': isMockApi }">
      <span class="status-dot" aria-hidden="true"></span>
      {{ isMockApi ? 'Mock API' : 'API Connected' }}
    </div>
  </header>
</template>

<style scoped>
.topbar {
  display: flex;
  align-items: center;
  gap: 14px;
  height: 56px;
  padding: 0 20px;
  background: rgba(255, 255, 255, 0.78);
  backdrop-filter: blur(18px) saturate(140%);
  border-bottom: 1px solid rgba(226, 232, 240, 0.9);
  box-shadow: 0 1px 0 rgba(15, 23, 42, 0.02);
  flex-shrink: 0;
  z-index: 10;
}

.topbar__brand {
  display: flex;
  align-items: center;
  gap: 11px;
  flex-shrink: 0;
}

.brand-mark {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: linear-gradient(135deg, #4f46e5 0%, #6366f1 52%, #7c3aed 100%);
  color: #fff;
  box-shadow:
    0 8px 18px -4px rgba(79, 70, 229, 0.45),
    inset 0 1px 0 rgba(255, 255, 255, 0.22);
}

.brand-name {
  font-size: 15px;
  font-weight: 700;
  letter-spacing: -0.015em;
  color: var(--text);
}

.topbar__divider {
  width: 1px;
  height: 20px;
  background: var(--border);
  flex-shrink: 0;
}

.topbar__title {
  font-size: 13.5px;
  font-weight: 550;
  color: var(--text-secondary);
  letter-spacing: -0.005em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.topbar__status {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 9px;
  border-radius: var(--radius-pill);
  background: rgba(255, 255, 255, 0.72);
  color: var(--success);
  border: 1px solid #cdeee0;
  font-size: 11.5px;
  font-weight: 650;
  white-space: nowrap;
  flex-shrink: 0;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
}

.topbar__status.is-mock {
  background: var(--accent-soft);
  color: var(--accent-strong);
  border-color: var(--accent-soft-strong);
}

.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  box-shadow: 0 0 0 3px color-mix(in srgb, currentColor 18%, transparent);
}

@media (max-width: 640px) {
  .topbar {
    padding: 0 16px;
    gap: 10px;
  }

  .topbar__status {
    display: none;
  }

  .brand-name {
    font-size: 15px;
  }
}
</style>
