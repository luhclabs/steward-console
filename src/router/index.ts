import { createRouter, createWebHistory } from 'vue-router'
import TaskView from '@/views/TaskView.vue'
import ExpertView from '@/views/ExpertView.vue'
import ConnectorsView from '@/views/ConnectorsView.vue'
import McpServersView from '@/views/McpServersView.vue'
import TaskTemplatesView from '@/views/TaskTemplatesView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      redirect: '/domains/loan',
    },
    {
      path: '/tasks/:taskId',
      name: 'task',
      component: TaskView,
    },
    {
      path: '/domains/:domainId',
      name: 'domain',
      component: ExpertView,
    },
    {
      path: '/experts/:expertId',
      redirect: (to) => `/domains/${String(to.params.expertId ?? '')}`,
    },
    {
      path: '/task-templates',
      name: 'task-templates',
      component: TaskTemplatesView,
    },
    {
      path: '/connectors',
      name: 'connectors',
      component: ConnectorsView,
    },
    {
      path: '/mcp-servers',
      name: 'mcp-servers',
      component: McpServersView,
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/domains/loan',
    },
  ],
  scrollBehavior: () => ({ top: 0 }),
})

router.afterEach(() => {
  document.title = 'Steward Console'
})

export default router
