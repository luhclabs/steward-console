import { defineStore } from 'pinia'
import { ref } from 'vue'
import { api } from '@/api'
import type {
  BriefingContent,
  ConnectorMetadata,
  ConnectorMetadataInput,
  CreateExpertInput,
  CreateTaskInput,
  CreateTaskResult,
  ExpertDetail,
  ExpertSummary,
  McpServer,
  SchemaInferingConflict,
  SchemaInferingInput,
  TaskDetail,
  TaskSummary,
  TaskTemplate,
} from '@/types'

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return 'Something went wrong. Please try again.'
}

export const useConsoleStore = defineStore('console', () => {
  const tasks = ref<TaskSummary[]>([])
  const experts = ref<ExpertSummary[]>([])
  const taskCache = ref<Record<string, TaskDetail>>({})
  const expertCache = ref<Record<string, ExpertDetail>>({})

  const initialized = ref(false)
  const initError = ref<string | null>(null)

  const taskLoading = ref<Record<string, boolean>>({})
  const taskErrors = ref<Record<string, string | null>>({})
  const expertLoading = ref<Record<string, boolean>>({})
  const expertErrors = ref<Record<string, string | null>>({})

  const sendingTaskIds = ref<Record<string, boolean>>({})
  const sendErrors = ref<Record<string, string | null>>({})
  const extractingTaskIds = ref<Record<string, boolean>>({})
  const extractErrors = ref<Record<string, string | null>>({})
  const briefingLoading = ref<Record<string, boolean>>({})
  const briefingErrors = ref<Record<string, string | null>>({})
  const briefingPreviews = ref<Record<string, BriefingContent>>({})
  const briefingPreviewLoading = ref<Record<string, boolean>>({})
  const briefingPreviewErrors = ref<Record<string, string | null>>({})
  const briefingMockupCache = ref<Record<string, TaskDetail>>({})
  const briefingMockupLoading = ref<Record<string, boolean>>({})
  const briefingMockupErrors = ref<Record<string, string | null>>({})
  const schemaInferingLoading = ref<Record<string, boolean>>({})
  const schemaInferingErrors = ref<Record<string, string | null>>({})

  const connectors = ref<ConnectorMetadata[]>([])
  const connectorsLoaded = ref(false)
  const connectorsLoading = ref(false)
  const connectorsError = ref<string | null>(null)
  const connectorUpdatingIds = ref<Record<string, boolean>>({})

  const taskTemplates = ref<TaskTemplate[]>([])
  const taskTemplatesLoaded = ref(false)
  const taskTemplatesLoading = ref(false)
  const taskTemplatesError = ref<string | null>(null)

  const mcpServers = ref<McpServer[]>([])
  const mcpServersLoaded = ref(false)
  const mcpServersLoading = ref(false)
  const mcpServersError = ref<string | null>(null)
  const mcpServerUpdatingIds = ref<Record<string, boolean>>({})

  async function init(): Promise<void> {
    if (initialized.value) return
    try {
      const [taskList, expertList] = await Promise.all([api.listTasks(), api.listExperts()])
      tasks.value = taskList
      experts.value = expertList
      initialized.value = true
      initError.value = null
    } catch (error) {
      initError.value = errorMessage(error)
    }
  }

  async function ensureTask(taskId: string): Promise<void> {
    if (!taskId || taskCache.value[taskId]) return
    taskLoading.value[taskId] = true
    taskErrors.value[taskId] = null
    try {
      const detail = await api.getTask(taskId)
      taskCache.value[taskId] = detail
    } catch (error) {
      taskErrors.value[taskId] = errorMessage(error)
    } finally {
      taskLoading.value[taskId] = false
    }
  }

  async function ensureExpert(expertId: string): Promise<void> {
    if (!expertId || expertCache.value[expertId]) return
    expertLoading.value[expertId] = true
    expertErrors.value[expertId] = null
    try {
      const detail = await api.getExpert(expertId)
      expertCache.value[expertId] = detail
    } catch (error) {
      expertErrors.value[expertId] = errorMessage(error)
    } finally {
      expertLoading.value[expertId] = false
    }
  }

  async function addExpert(input: CreateExpertInput): Promise<ExpertDetail> {
    const created = await api.createExpert(input)
    if (!experts.value.some((expert) => expert.id === created.id)) {
      experts.value.push({
        id: created.id,
        name: created.name,
        description: created.description,
      })
    }
    expertCache.value[created.id] = created
    expertErrors.value[created.id] = null
    return created
  }

  async function createTask(input: CreateTaskInput): Promise<CreateTaskResult> {
    const result = await api.createTask(input)
    if (!tasks.value.some((task) => task.id === result.task.id)) {
      tasks.value.push(result.task)
    }
    if (result.createdExpert && !experts.value.some((expert) => expert.id === result.createdExpert!.id)) {
      experts.value.push(result.createdExpert)
    }
    await ensureTask(result.task.id)
    return result
  }

  async function sendMessage(taskId: string, content: string): Promise<void> {
    const task = taskCache.value[taskId]
    const trimmed = content.trim()
    if (!task || !trimmed || sendingTaskIds.value[taskId]) return

    sendingTaskIds.value[taskId] = true
    sendErrors.value[taskId] = null

    task.messages.push({
      id: `local-${taskId}-${Date.now()}`,
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
    })

    try {
      const result = await api.sendMessage(taskId, trimmed)
      task.messages.push(result.agentMessage)
      task.metrics = result.metrics
    } catch (error) {
      sendErrors.value[taskId] = errorMessage(error)
    } finally {
      sendingTaskIds.value[taskId] = false
    }
  }

  async function extractConcepts(taskId: string): Promise<string[]> {
    if (extractingTaskIds.value[taskId]) return []
    extractingTaskIds.value[taskId] = true
    extractErrors.value[taskId] = null
    try {
      const result = await api.extractConcepts(taskId)
      return result.concepts
    } catch (error) {
      extractErrors.value[taskId] = errorMessage(error)
      return []
    } finally {
      extractingTaskIds.value[taskId] = false
    }
  }

  async function ensureBriefingPreview(expertId: string, force = false): Promise<void> {
    if (!expertId || briefingPreviewLoading.value[expertId]) return
    if (briefingPreviews.value[expertId] && !force) return
    briefingPreviewLoading.value[expertId] = true
    briefingPreviewErrors.value[expertId] = null
    try {
      briefingPreviews.value[expertId] = await api.getBriefingPreview(expertId)
    } catch (error) {
      briefingPreviewErrors.value[expertId] = errorMessage(error)
    } finally {
      briefingPreviewLoading.value[expertId] = false
    }
  }

  async function ensureBriefingMockup(expertId: string, force = false): Promise<void> {
    if (!expertId || briefingMockupLoading.value[expertId]) return
    if (briefingMockupCache.value[expertId] && !force) return
    briefingMockupLoading.value[expertId] = true
    briefingMockupErrors.value[expertId] = null
    try {
      briefingMockupCache.value[expertId] = await api.getBriefingMockup(expertId)
    } catch (error) {
      briefingMockupErrors.value[expertId] = errorMessage(error)
    } finally {
      briefingMockupLoading.value[expertId] = false
    }
  }

  async function generateBriefing(expertId: string): Promise<TaskSummary | null> {
    if (briefingLoading.value[expertId]) return null
    briefingLoading.value[expertId] = true
    briefingErrors.value[expertId] = null
    try {
      const summary = await api.createBriefing(expertId)
      if (!tasks.value.some((task) => task.id === summary.id)) {
        tasks.value.push(summary)
      }
      if (!taskCache.value[summary.id]) {
        await ensureTask(summary.id)
      }
      return summary
    } catch (error) {
      briefingErrors.value[expertId] = errorMessage(error)
      return null
    } finally {
      briefingLoading.value[expertId] = false
    }
  }

  function clearBriefingError(expertId: string): void {
    briefingErrors.value[expertId] = null
  }

  async function generateSchemaInfering(expertId: string): Promise<TaskSummary | null> {
    if (schemaInferingLoading.value[expertId]) return null
    schemaInferingLoading.value[expertId] = true
    schemaInferingErrors.value[expertId] = null
    try {
      const summary = await api.createSchemaInfering(expertId)
      if (!tasks.value.some((task) => task.id === summary.id)) {
        tasks.value.push(summary)
      }
      if (!taskCache.value[summary.id]) {
        await ensureTask(summary.id)
      }
      return summary
    } catch (error) {
      schemaInferingErrors.value[expertId] = errorMessage(error)
      return null
    } finally {
      schemaInferingLoading.value[expertId] = false
    }
  }

  function clearSchemaInferingError(expertId: string): void {
    schemaInferingErrors.value[expertId] = null
  }

  async function previewSchemaInfering(
    expertId: string,
    connectorIds: string[],
  ): Promise<SchemaInferingConflict[]> {
    return api.getSchemaInferingPreview(expertId, connectorIds)
  }

  async function applySchemaInfering(
    expertId: string,
    input: SchemaInferingInput,
  ): Promise<ExpertDetail> {
    if (schemaInferingLoading.value[expertId]) {
      return expertCache.value[expertId]
    }
    schemaInferingLoading.value[expertId] = true
    schemaInferingErrors.value[expertId] = null
    try {
      const updated = await api.applySchemaInfering(expertId, input)
      expertCache.value[expertId] = updated
      delete briefingPreviews.value[expertId]
      return updated
    } catch (error) {
      const message = errorMessage(error)
      schemaInferingErrors.value[expertId] = message
      throw error
    } finally {
      schemaInferingLoading.value[expertId] = false
    }
  }

  async function ensureConnectors(force = false): Promise<void> {
    if (connectorsLoading.value) return
    if (connectorsLoaded.value && !force) return
    connectorsLoading.value = true
    connectorsError.value = null
    try {
      connectors.value = await api.listConnectors()
      connectorsLoaded.value = true
    } catch (error) {
      connectorsError.value = errorMessage(error)
    } finally {
      connectorsLoading.value = false
    }
  }

  async function ensureTaskTemplates(force = false): Promise<void> {
    if (taskTemplatesLoading.value) return
    if (taskTemplatesLoaded.value && !force) return
    taskTemplatesLoading.value = true
    taskTemplatesError.value = null
    try {
      taskTemplates.value = await api.listTaskTemplates()
      taskTemplatesLoaded.value = true
    } catch (error) {
      taskTemplatesError.value = errorMessage(error)
    } finally {
      taskTemplatesLoading.value = false
    }
  }

  async function ensureMcpServers(force = false): Promise<void> {
    if (mcpServersLoading.value) return
    if (mcpServersLoaded.value && !force) return
    mcpServersLoading.value = true
    mcpServersError.value = null
    try {
      mcpServers.value = await api.listMcpServers()
      mcpServersLoaded.value = true
    } catch (error) {
      mcpServersError.value = errorMessage(error)
    } finally {
      mcpServersLoading.value = false
    }
  }

  async function setMcpServerPublished(
    serverId: string,
    published: boolean,
  ): Promise<McpServer> {
    const current = mcpServers.value.find((server) => server.id === serverId)
    if (!current) {
      throw new Error('MCP server not found.')
    }
    if (mcpServerUpdatingIds.value[serverId]) return current
    mcpServerUpdatingIds.value[serverId] = true
    try {
      const updated = await api.setMcpServerPublished(serverId, published)
      mcpServers.value = mcpServers.value.map((server) =>
        server.id === serverId ? updated : server,
      )
      return updated
    } finally {
      mcpServerUpdatingIds.value[serverId] = false
    }
  }

  async function addConnector(input: ConnectorMetadataInput): Promise<ConnectorMetadata> {
    const created = await api.createConnector(input)
    connectors.value = [...connectors.value, created]
    connectorsLoaded.value = true
    return created
  }

  async function editConnector(
    connectorId: string,
    input: ConnectorMetadataInput,
  ): Promise<ConnectorMetadata> {
    const updated = await api.updateConnector(connectorId, input)
    connectors.value = connectors.value.map((connector) =>
      connector.id === connectorId ? updated : connector,
    )
    return updated
  }

  async function setConnectorPublished(
    connectorId: string,
    published: boolean,
  ): Promise<ConnectorMetadata> {
    const current = connectors.value.find((connector) => connector.id === connectorId)
    if (!current) {
      throw new Error('Connector not found.')
    }
    if (connectorUpdatingIds.value[connectorId]) return current
    connectorUpdatingIds.value[connectorId] = true
    try {
      const updated = await api.setConnectorPublished(connectorId, published)
      connectors.value = connectors.value.map((connector) =>
        connector.id === connectorId ? updated : connector,
      )
      return updated
    } finally {
      connectorUpdatingIds.value[connectorId] = false
    }
  }

  return {
    tasks,
    experts,
    taskCache,
    expertCache,
    initialized,
    initError,
    taskLoading,
    taskErrors,
    expertLoading,
    expertErrors,
    sendingTaskIds,
    sendErrors,
    extractingTaskIds,
    extractErrors,
    briefingLoading,
    briefingErrors,
    briefingPreviews,
    briefingPreviewLoading,
    briefingPreviewErrors,
    briefingMockupCache,
    briefingMockupLoading,
    briefingMockupErrors,
    schemaInferingLoading,
    schemaInferingErrors,
    connectors,
    connectorsLoaded,
    connectorsLoading,
    connectorsError,
    connectorUpdatingIds,
    taskTemplates,
    taskTemplatesLoaded,
    taskTemplatesLoading,
    taskTemplatesError,
    mcpServers,
    mcpServersLoaded,
    mcpServersLoading,
    mcpServersError,
    mcpServerUpdatingIds,
    init,
    ensureTask,
    ensureExpert,
    addExpert,
    createTask,
    sendMessage,
    extractConcepts,
    ensureBriefingPreview,
    ensureBriefingMockup,
    generateBriefing,
    clearBriefingError,
    generateSchemaInfering,
    clearSchemaInferingError,
    previewSchemaInfering,
    applySchemaInfering,
    ensureConnectors,
    addConnector,
    editConnector,
    setConnectorPublished,
    ensureTaskTemplates,
    ensureMcpServers,
    setMcpServerPublished,
  }
})
