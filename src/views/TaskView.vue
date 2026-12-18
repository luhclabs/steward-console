<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { AlertCircle, ArrowLeft } from 'lucide-vue-next'
import ChatPanel from '@/components/ChatPanel.vue'
import TaskMetricsPanel from '@/components/TaskMetricsPanel.vue'
import { useConsoleStore } from '@/stores/console'

const route = useRoute()
const store = useConsoleStore()

const taskId = computed(() => String(route.params.taskId ?? ''))
const task = computed(() => store.taskCache[taskId.value] ?? null)
const loading = computed(() => !task.value && !store.taskErrors[taskId.value])
const error = computed(() => store.taskErrors[taskId.value] ?? null)

watch(
  taskId,
  (id) => {
    void store.ensureTask(id)
  },
  { immediate: true },
)
</script>

<template>
  <section class="task-view">
    <div class="task-view__main">
      <div v-if="loading" class="panel task-skeleton" aria-busy="true" aria-label="Loading task">
        <span class="skeleton task-skeleton__line task-skeleton__line--short"></span>
        <span class="skeleton task-skeleton__line"></span>
        <span class="skeleton task-skeleton__line task-skeleton__line--medium"></span>
        <span class="skeleton task-skeleton__line task-skeleton__line--short"></span>
      </div>

      <div v-else-if="error" class="panel task-empty" role="alert">
        <span class="task-empty__icon"><AlertCircle :size="22" /></span>
        <h2 class="task-empty__title">Task unavailable</h2>
        <p class="task-empty__message">{{ error }}</p>
        <RouterLink to="/tasks/loan" class="task-empty__link">
          <ArrowLeft :size="15" />
          Back to Loan task
        </RouterLink>
      </div>

      <ChatPanel v-else-if="task" :task="task" />
    </div>

    <aside class="rail" aria-label="Task metrics">
      <TaskMetricsPanel v-if="task" :task="task" />
      <div v-else-if="loading" class="panel rail-skeleton" aria-hidden="true">
        <span class="skeleton rail-skeleton__line rail-skeleton__line--title"></span>
        <span class="skeleton rail-skeleton__line"></span>
        <span class="skeleton rail-skeleton__line"></span>
        <span class="skeleton rail-skeleton__line rail-skeleton__line--tall"></span>
      </div>
    </aside>
  </section>
</template>

<style scoped>
.task-view {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  gap: 16px;
}

.task-view__main {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.rail {
  width: 292px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.task-skeleton {
  flex: 1;
  padding: 22px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.task-skeleton__line {
  height: 64px;
  border-radius: 14px;
}

.task-skeleton__line--short {
  width: 42%;
  height: 44px;
}

.task-skeleton__line--medium {
  width: 72%;
}

.task-empty {
  margin: auto;
  padding: 40px 48px;
  max-width: 460px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  text-align: center;
}

.task-empty__icon {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: var(--danger-soft);
  color: var(--danger);
}

.task-empty__title {
  font-size: 17px;
  font-weight: 650;
}

.task-empty__message {
  color: var(--text-muted);
  font-size: 13px;
}

.task-empty__link {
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

.task-empty__link:hover {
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
  height: 88px;
}


@media (max-width: 1024px) {
  .task-view {
    flex-direction: column;
    min-height: auto;
  }

  .task-view__main {
    min-height: 560px;
  }

  .rail {
    width: 100%;
  }

  .rail-skeleton {
    height: 260px;
  }
}
</style>
