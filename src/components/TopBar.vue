<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { Bot, Plug, ShieldCheck, Users } from 'lucide-vue-next'
import { isMockApi } from '@/api'

const route = useRoute()

const navItems = computed(() => [
  {
    key: 'ontologies',
    label: 'Ontologies',
    to: '/domains/loan',
    icon: Users,
  },
  {
    key: 'agents',
    label: 'Agents',
    to: '/tasks/loan',
    icon: Bot,
  },
  {
    key: 'connectors',
    label: 'OpenMetadata',
    to: '/connectors',
    icon: Plug,
  },
])

const activeSection = computed(() => {
  if (route.name === 'domain') return 'ontologies'
  if (route.name === 'task') return 'agents'
  return 'connectors'
})
</script>

<template>
  <header class="topbar">
    <div class="topbar__brand">
      <span class="brand-mark" aria-hidden="true">
        <ShieldCheck :size="19" :stroke-width="2.2" />
      </span>
      <span class="brand-copy">
        <span class="brand-name">Steward Console</span>
        <span class="brand-sub">Knowledge workspace</span>
      </span>
    </div>

    <nav class="topnav" aria-label="Primary">
      <RouterLink
        v-for="item in navItems"
        :key="item.key"
        :to="item.to"
        class="topnav__item"
        :class="{ 'is-active': activeSection === item.key }"
        :aria-current="activeSection === item.key ? 'page' : undefined"
      >
        <component :is="item.icon" :size="16" />
        <span>{{ item.label }}</span>
      </RouterLink>
    </nav>

    <div class="topbar__status" :class="{ 'is-mock': isMockApi }">
      <span class="status-dot" aria-hidden="true"></span>
      {{ isMockApi ? 'Mock API' : 'API Connected' }}
    </div>
  </header>
</template>

<style scoped>
.topbar {
  position: relative;
  z-index: 20;
  display: flex;
  align-items: stretch;
  gap: 28px;
  height: 64px;
  padding: 0 24px;
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(22px) saturate(160%);
  border-bottom: 1px solid rgba(226, 232, 240, 0.9);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.8),
    0 8px 28px -24px rgba(15, 23, 42, 0.32);
  flex-shrink: 0;
}

.topbar__brand {
  align-self: center;
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  flex-shrink: 0;
}

.brand-mark {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 11px;
  background: linear-gradient(135deg, #4f46e5 0%, #6366f1 48%, #8b5cf6 100%);
  color: #fff;
  flex-shrink: 0;
  box-shadow:
    0 10px 22px -8px rgba(79, 70, 229, 0.55),
    0 2px 4px rgba(79, 70, 229, 0.18),
    inset 0 1px 0 rgba(255, 255, 255, 0.28);
}

.brand-copy {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.brand-name {
  font-size: 14.5px;
  font-weight: 700;
  letter-spacing: -0.015em;
  line-height: 1.2;
  color: var(--text);
  white-space: nowrap;
}

.brand-sub {
  font-size: 10.5px;
  font-weight: 550;
  letter-spacing: 0.02em;
  line-height: 1.2;
  color: var(--text-subtle);
  white-space: nowrap;
}

.topnav {
  display: flex;
  align-items: stretch;
  gap: 4px;
  height: 100%;
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;
}

.topnav::-webkit-scrollbar {
  display: none;
}

.topnav__item {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 100%;
  padding: 0 18px;
  color: #667085;
  font-size: 14px;
  font-weight: 550;
  letter-spacing: -0.01em;
  white-space: nowrap;
  flex-shrink: 0;
  transition: color 0.18s ease;
}

.topnav__item svg {
  color: #98a2b3;
  transition:
    color 0.18s ease,
    transform 0.18s ease;
}

.topnav__item:hover {
  color: var(--text);
}

.topnav__item:hover svg {
  color: var(--text-secondary);
}

.topnav__item.is-active {
  color: var(--accent-strong);
  font-weight: 650;
}

.topnav__item.is-active svg {
  color: var(--accent);
  transform: translateY(-0.5px);
}

.topnav__item::after {
  content: '';
  position: absolute;
  left: 14px;
  right: 14px;
  bottom: 0;
  height: 2.5px;
  border-radius: 3px 3px 0 0;
  background: linear-gradient(90deg, #4f46e5 0%, #7c3aed 100%);
  box-shadow: 0 -1px 10px rgba(99, 102, 241, 0.45);
  opacity: 0;
  transform: scaleX(0.55);
  transform-origin: center;
  transition:
    opacity 0.2s ease,
    transform 0.24s cubic-bezier(0.4, 0, 0.2, 1);
}

.topnav__item.is-active::after {
  opacity: 1;
  transform: scaleX(1);
}

.topbar__status {
  align-self: center;
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 11px;
  border-radius: var(--radius-pill);
  background: rgba(255, 255, 255, 0.78);
  color: var(--success);
  border: 1px solid #cdeee0;
  font-size: 11.5px;
  font-weight: 650;
  letter-spacing: 0.005em;
  white-space: nowrap;
  flex-shrink: 0;
  box-shadow:
    0 1px 2px rgba(15, 23, 42, 0.04),
    inset 0 1px 0 rgba(255, 255, 255, 0.8);
}

.topbar__status.is-mock {
  background: linear-gradient(135deg, #eef2ff 0%, #f5f3ff 100%);
  color: var(--accent-strong);
  border-color: var(--accent-soft-strong);
}

.status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
  box-shadow: 0 0 0 3px color-mix(in srgb, currentColor 18%, transparent);
}

@media (max-width: 900px) {
  .topbar {
    gap: 12px;
    padding: 0 14px;
  }

  .brand-sub {
    display: none;
  }

  .brand-name {
    display: none;
  }

  .topnav {
    flex: 1 1 auto;
  }
}

@media (max-width: 640px) {
  .topbar__status {
    display: none;
  }

  .topnav__item {
    padding: 0 12px;
  }
}
</style>
