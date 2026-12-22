import type {
  BriefingContent,
  ConnectorMetadata,
  ConnectorMetadataInput,
  CreateExpertInput,
  CreateTaskInput,
  CreateTaskResult,
  ExpertDetail,
  ExpertSummary,
  ExtractConceptsResult,
  McpServer,
  SchemaInferingConflict,
  SchemaInferingInput,
  SendMessageResult,
  TaskDetail,
  TaskSummary,
  TaskTemplate,
} from '@/types'

export interface ConsoleApi {
  listTasks(): Promise<TaskSummary[]>
  listExperts(): Promise<ExpertSummary[]>
  getTask(taskId: string): Promise<TaskDetail>
  getExpert(expertId: string): Promise<ExpertDetail>
  createExpert(input: CreateExpertInput): Promise<ExpertDetail>
  createTask(input: CreateTaskInput): Promise<CreateTaskResult>
  sendMessage(taskId: string, content: string): Promise<SendMessageResult>
  extractConcepts(taskId: string): Promise<ExtractConceptsResult>
  createBriefing(expertId: string): Promise<TaskSummary>
  getBriefingPreview(expertId: string): Promise<BriefingContent>
  getBriefingMockup(expertId: string): Promise<TaskDetail>
  createSchemaInfering(expertId: string): Promise<TaskSummary>
  getSchemaInferingPreview(
    expertId: string,
    connectorIds: string[],
  ): Promise<SchemaInferingConflict[]>
  applySchemaInfering(expertId: string, input: SchemaInferingInput): Promise<ExpertDetail>
  listConnectors(): Promise<ConnectorMetadata[]>
  createConnector(input: ConnectorMetadataInput): Promise<ConnectorMetadata>
  updateConnector(connectorId: string, input: ConnectorMetadataInput): Promise<ConnectorMetadata>
  setConnectorPublished(connectorId: string, published: boolean): Promise<ConnectorMetadata>
  listTaskTemplates(): Promise<TaskTemplate[]>
  listMcpServers(): Promise<McpServer[]>
  setMcpServerPublished(serverId: string, published: boolean): Promise<McpServer>
}
