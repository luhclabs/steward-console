export type TaskKind = 'task' | 'briefing' | 'schema-infering'

export interface TaskSummary {
  id: string
  title: string
  kind: TaskKind
  expertId: string
  expertName: string
  createdAt: string
}

export interface ExpertSummary {
  id: string
  name: string
  description: string
}

export interface ConceptNode {
  id: string
  label: string
  x: number
  y: number
}

export interface ConceptEdge {
  source: string
  target: string
}

export interface GlossaryEntry {
  conceptId: string
  term: string
  meaning: string
}

export interface ExpertDetail extends ExpertSummary {
  expectation?: string
  glossaryCount: number
  linksCount: number
  nodes: ConceptNode[]
  edges: ConceptEdge[]
  glossary: GlossaryEntry[]
}

export interface CreateExpertInput {
  name: string
  expectation: string
}

export interface CreateTaskInput {
  requirement?: string
  expertId?: string
  templateId?: string
}

export interface CreateTaskResult {
  task: TaskSummary
  createdExpert?: ExpertSummary
}

export interface ChatMessage {
  id: string
  role: 'agent' | 'user'
  content: string
  createdAt: string
}

export interface TaskMetrics {
  expertId: string
  expertName: string
  glossaryCount: number
  linksCount: number
  tokenUsage: number
}

export interface OntologyOverview {
  summary: string
  strengths: string[]
  coreConcepts: string[]
}

export interface StatementGuidance {
  clear: string
  vague: string
  recommended: string[]
}

export interface BriefingContent {
  expertId: string
  expertName: string
  generatedAt: string
  ontology: OntologyOverview
  statementGuidance: StatementGuidance
}

export interface TaskDetail {
  summary: TaskSummary
  metrics: TaskMetrics
  messages: ChatMessage[]
  briefing: BriefingContent | null
}

export interface SendMessageResult {
  agentMessage: ChatMessage
  metrics: TaskMetrics
}

export interface ExtractConceptsResult {
  concepts: string[]
}

export interface SchemaInferingConflict {
  id: string
  conceptId: string
  term: string
  existingMeaning: string
  newMeaning: string
}

export type SchemaInferingDecision = 'existing' | 'new' | 'user'

export interface SchemaInferingResolution {
  conflictId: string
  decision: SchemaInferingDecision
  userMeaning?: string
}

export interface SchemaInferingInput {
  connectorIds: string[]
  resolutions: SchemaInferingResolution[]
}

export type ConnectorType = 'collibra' | 'mariadb' | 'postgresql'

export type ConnectorVisibleLayer = 'schema' | 'data'

export interface ConnectorMetadata {
  id: string
  name: string
  type: ConnectorType
  visibleLayer: ConnectorVisibleLayer
  published: boolean
  updatedAt: string
}

export interface ConnectorMetadataInput {
  id: string
  name: string
  type: ConnectorType
  visibleLayer: ConnectorVisibleLayer
  published: boolean
}

export type McpServerTransport = 'http' | 'sse' | 'stdio'

export interface McpServerTool {
  name: string
  method: 'GET' | 'POST' | 'PUT' | 'DELETE'
  path: string
  description: string
}

export interface McpServer {
  id: string
  name: string
  description: string
  owner: string
  endpoint: string
  transport: McpServerTransport
  version: string
  published: boolean
  tools: McpServerTool[]
  updatedAt: string
}

export type TemplateRole = 'technician' | 'analyst'

export interface TaskTemplate {
  id: string
  name: string
  category: string
  tagline: string
  summary: string
  role: TemplateRole
  systems: string[]
  skills: string[]
  deliverables: string[]
}
