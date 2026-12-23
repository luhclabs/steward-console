import { z } from 'zod'

export const sandboxModeSchema = z.enum(['draft', 'published'])
export type SandboxMode = z.infer<typeof sandboxModeSchema>

export const sandboxQueryInputSchema = z.object({
  workspaceId: z.string().min(1),
  mode: sandboxModeSchema.default('draft'),
  question: z.string().trim().min(1, 'Ask a natural-language business question'),
  overrideSqlForValidation: z.string().optional(),
})
export type SandboxQueryInput = z.infer<typeof sandboxQueryInputSchema>

export const recalledElementSchema = z.object({
  kind: z.enum(['object', 'link', 'metric', 'businessFilter']),
  name: z.string(),
  apiName: z.string(),
  score: z.number(),
  source: z.enum(['studio_draft', 'openmetadata_api']),
  sourceFqn: z.string().optional(),
  summary: z.string().default(''),
})
export type RecalledElement = z.infer<typeof recalledElementSchema>

export const resolvedJoinPathSchema = z.object({
  linkName: z.string(),
  cardinality: z.string(),
  mode: z.string(),
  joinSql: z.string(),
})
export type ResolvedJoinPath = z.infer<typeof resolvedJoinPathSchema>

export const resolvedBindingSummarySchema = z.object({
  tables: z.array(
    z.object({
      objectName: z.string(),
      tableFqn: z.string(),
      alias: z.string(),
      rowFilterSql: z.string().optional(),
      columns: z.array(z.string()),
    }),
  ),
  joinPaths: z.array(resolvedJoinPathSchema),
  wherePredicates: z.array(z.string()),
  metricExpressions: z.array(z.object({ name: z.string(), sql: z.string(), unit: z.string() })),
})
export type ResolvedBindingSummary = z.infer<typeof resolvedBindingSummarySchema>

export const sqlValidationDiagnosticSchema = z.object({
  severity: z.enum(['error', 'warning', 'info']),
  code: z.enum([
    'SYNTAX_ERROR',
    'UNKNOWN_TABLE',
    'UNKNOWN_COLUMN',
    'MISSING_JOIN_CONDITION',
    'TYPE_MISMATCH',
    'ENUM_VALUE_WARNING',
    'PII_COLUMN_REFERENCED',
  ]),
  message: z.string(),
  suggestion: z.string().optional(),
})
export type SqlValidationDiagnostic = z.infer<typeof sqlValidationDiagnosticSchema>

export const sqlValidationResultSchema = z.object({
  valid: z.boolean(),
  astParsed: z.boolean(),
  referencedTables: z.array(z.string()),
  referencedColumns: z.array(z.string()),
  piiSafeSamplesChecked: z.array(
    z.object({
      tableFqn: z.string(),
      column: z.string(),
      sampleValues: z.array(z.string()),
      piiMasked: z.boolean(),
    }),
  ),
  diagnostics: z.array(sqlValidationDiagnosticSchema),
  readOnlyExecution: z
    .object({
      executed: z.boolean(),
      rowCount: z.number().int().nonnegative().optional(),
      previewRows: z.array(z.record(z.string(), z.unknown())).optional(),
      note: z.string(),
    })
    .optional(),
})
export type SqlValidationResult = z.infer<typeof sqlValidationResultSchema>

export const sandboxAgentTraceSchema = z.object({
  threadId: z.string(),
  runId: z.string(),
  toolCalls: z
    .array(
      z.object({
        id: z.string(),
        kind: z.enum(['tool', 'subagent', 'step']).default('tool'),
        name: z.string(),
        status: z.enum(['running', 'completed', 'error']).default('completed'),
        summary: z.string().default(''),
      }),
    )
    .default([]),
  assistantSummary: z.string().default(''),
  durationMs: z.number().nonnegative().nullable().default(null),
})
export type SandboxAgentTrace = z.infer<typeof sandboxAgentTraceSchema>

export const sandboxTraceSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  mode: sandboxModeSchema,
  question: z.string(),
  retrievalSource: z.string(),
  stage1Recalled: z.array(recalledElementSchema),
  stage2Bindings: resolvedBindingSummarySchema,
  stage3Sql: z.string(),
  stage3Generator: z.enum(['dataagent_nl2sql', 'deterministic_semantic']),
  stage4Validation: sqlValidationResultSchema,
  agentTrace: sandboxAgentTraceSchema.nullable().default(null),
  createdAt: z.string(),
})
export type SandboxTrace = z.infer<typeof sandboxTraceSchema>
