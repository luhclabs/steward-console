import type {
  BriefingContent,
  ChatMessage,
  ConnectorMetadata,
  ExpertDetail,
  TaskDetail,
  TaskMetrics,
  TaskSummary,
  TaskTemplate,
} from '@/types'

const now = new Date().toISOString()

export const expertFixtures: ExpertDetail[] = [
  {
    id: 'loan',
    name: 'Loan',
    description: 'Retail and commercial lending concepts, fees, and repayment structures.',
    glossaryCount: 10,
    linksCount: 10,
    nodes: [
      { id: 'loan', label: 'Loan', x: 340, y: 92 },
      { id: 'afr', label: 'AFR', x: 112, y: 196 },
      { id: 'fee', label: 'Fee', x: 528, y: 96 },
      { id: 'term-loan', label: 'Term Loan', x: 195, y: 322 },
      { id: 'overdraft', label: 'Overdraft', x: 420, y: 334 },
      { id: 'prepayment-fee', label: 'Prepayment Fee', x: 608, y: 236 },
    ],
    edges: [
      { source: 'loan', target: 'afr' },
      { source: 'loan', target: 'fee' },
      { source: 'loan', target: 'term-loan' },
      { source: 'loan', target: 'overdraft' },
      { source: 'fee', target: 'prepayment-fee' },
    ],
    glossary: [
      {
        conceptId: 'loan',
        term: 'Loan',
        meaning:
          'A sum of money borrowed from a lender that is expected to be repaid with interest over an agreed schedule.',
      },
      {
        conceptId: 'afr',
        term: 'AFR (Applicable Federal Rate)',
        meaning:
          'The minimum interest rate published by the IRS for loans, used to avoid imputed interest treatment on below-market loans.',
      },
      {
        conceptId: 'fee',
        term: 'Fee',
        meaning:
          'A charge levied by the lender for originating, servicing, or administering a loan, separate from the principal and interest.',
      },
      {
        conceptId: 'term-loan',
        term: 'Term Loan',
        meaning:
          'A loan with a fixed maturity and a defined repayment schedule, typically repaid in periodic installments over a set term.',
      },
      {
        conceptId: 'overdraft',
        term: 'Overdraft',
        meaning:
          'A credit facility that lets an account holder withdraw more than the available balance up to an approved limit, accruing interest on the drawn amount.',
      },
      {
        conceptId: 'prepayment-fee',
        term: 'Prepayment Fee',
        meaning:
          'A penalty charged when a borrower repays a loan before its scheduled maturity, compensating the lender for lost expected yield.',
      },
    ],
  },
  {
    id: 'security',
    name: 'Security',
    description: 'Collateral, liens, margin requirements, and credit risk mitigation.',
    glossaryCount: 8,
    linksCount: 7,
    nodes: [
      { id: 'security', label: 'Security', x: 340, y: 92 },
      { id: 'collateral', label: 'Collateral', x: 112, y: 196 },
      { id: 'margin', label: 'Margin', x: 528, y: 96 },
      { id: 'pledge', label: 'Pledge', x: 195, y: 322 },
      { id: 'lien', label: 'Lien', x: 420, y: 334 },
      { id: 'haircut', label: 'Haircut', x: 608, y: 236 },
    ],
    edges: [
      { source: 'security', target: 'collateral' },
      { source: 'security', target: 'margin' },
      { source: 'security', target: 'pledge' },
      { source: 'security', target: 'lien' },
      { source: 'margin', target: 'haircut' },
    ],
    glossary: [
      {
        conceptId: 'security',
        term: 'Security',
        meaning:
          'An asset or interest pledged to a lender to secure repayment of an obligation, giving the lender recourse if the borrower defaults.',
      },
      {
        conceptId: 'collateral',
        term: 'Collateral',
        meaning:
          'Assets such as property, securities, or receivables pledged by a borrower to reduce the lender’s credit risk.',
      },
      {
        conceptId: 'margin',
        term: 'Margin',
        meaning:
          'The buffer of equity or collateral a borrower must maintain against a secured position, often expressed as a loan-to-value ratio.',
      },
      {
        conceptId: 'pledge',
        term: 'Pledge',
        meaning:
          'A formal commitment of an asset as security without transferring ownership, commonly used for shares or deposits.',
      },
      {
        conceptId: 'lien',
        term: 'Lien',
        meaning:
          'A legal claim registered against an asset that entitles the lender to enforce against it if the debt is not repaid.',
      },
      {
        conceptId: 'haircut',
        term: 'Haircut',
        meaning:
          'A discount applied to the market value of collateral when calculating its lending value, covering price volatility and liquidation costs.',
      },
    ],
  },
]

export const taskFixtures: Array<{
  summary: TaskSummary
  metrics: TaskMetrics
  messages: ChatMessage[]
}> = [
  {
    summary: {
      id: 'loan',
      title: 'Loan',
      kind: 'task',
      expertId: 'loan',
      expertName: 'Loan',
      createdAt: now,
    },
    metrics: {
      expertId: 'loan',
      expertName: 'Loan',
      glossaryCount: 10,
      linksCount: 10,
      tokenUsage: 200,
    },
    messages: [
      {
        id: 'loan-m1',
        role: 'agent',
        content:
          'I have reviewed the Loan domain workspace. The active glossary covers 10 core concepts and 10 cross-references, with Prepayment Fee and Overdraft flagged as the highest-risk areas. What would you like to examine first?',
        createdAt: now,
      },
      {
        id: 'loan-m2',
        role: 'user',
        content:
          'What exactly triggers a prepayment fee, and how does it relate to the term of a loan?',
        createdAt: now,
      },
      {
        id: 'loan-m3',
        role: 'agent',
        content:
          'A prepayment fee is typically triggered when principal is repaid ahead of the amortization schedule. It protects the lender’s expected yield and is often calculated as a make-whole amount or a fixed percentage of the outstanding balance during the early years of a term loan. Shorter lock-out periods usually translate into lower fees.',
        createdAt: now,
      },
    ],
  },
  {
    summary: {
      id: 'security',
      title: 'Security',
      kind: 'task',
      expertId: 'security',
      expertName: 'Security',
      createdAt: now,
    },
    metrics: {
      expertId: 'security',
      expertName: 'Security',
      glossaryCount: 8,
      linksCount: 7,
      tokenUsage: 140,
    },
    messages: [
      {
        id: 'security-m1',
        role: 'agent',
        content:
          'The Security expert is ready. It tracks collateral, liens, pledges, and margin requirements across the active workspace. Ask about how any of these concepts interact.',
        createdAt: now,
      },
      {
        id: 'security-m2',
        role: 'user',
        content:
          'How does a haircut change the amount of collateral a borrower has to pledge?',
        createdAt: now,
      },
      {
        id: 'security-m3',
        role: 'agent',
        content:
          'A haircut discounts the market value of pledged collateral, so a higher haircut means the borrower must pledge more assets to support the same exposure. For example, a 20% haircut on securities valued at $1,000,000 provides $800,000 of lending value.',
        createdAt: now,
      },
    ],
  },
]

export const connectorFixtures: ConnectorMetadata[] = [
  {
    id: 'collibra-corp-glossary',
    name: 'Corporate Glossary',
    type: 'collibra',
    visibleLayer: 'schema',
    published: true,
    updatedAt: now,
  },
  {
    id: 'collibra-risk-catalog',
    name: 'Risk Data Catalog',
    type: 'collibra',
    visibleLayer: 'schema',
    published: false,
    updatedAt: now,
  },
  {
    id: 'mariadb-core-warehouse',
    name: 'Core Banking Warehouse',
    type: 'mariadb',
    visibleLayer: 'data',
    published: true,
    updatedAt: now,
  },
  {
    id: 'mariadb-loan-ops',
    name: 'Loan Operations DB',
    type: 'mariadb',
    visibleLayer: 'data',
    published: true,
    updatedAt: now,
  },
  {
    id: 'postgres-risk-mart',
    name: 'Risk Analytics Mart',
    type: 'postgresql',
    visibleLayer: 'data',
    published: false,
    updatedAt: now,
  },
  {
    id: 'postgres-crm-schema',
    name: 'Customer 360 Schema',
    type: 'postgresql',
    visibleLayer: 'schema',
    published: true,
    updatedAt: now,
  },
]

export const briefingFixtures: Record<string, Omit<BriefingContent, 'generatedAt'>> = {
  loan: {
    expertId: 'loan',
    expertName: 'Loan',
    ontology: {
      summary:
        'The Loan ontology models retail and commercial lending — how loans are structured, priced, and repaid, including fee mechanics, interest benchmarks, and revolving credit facilities.',
      strengths: [
        'Loan structures and repayment schedules',
        'Fee mechanics and prepayment penalties',
        'Revolving credit facilities such as overdrafts',
        'Interest-rate benchmarks like AFR',
      ],
      coreConcepts: ['Loan', 'AFR', 'Fee', 'Term Loan', 'Overdraft', 'Prepayment Fee'],
    },
    statementGuidance: {
      clear:
        'A prepayment fee applies when more than 20% of a term loan’s principal is repaid within the first 12 months.',
      vague: 'Early repayment is usually expensive.',
      recommended: [
        'A prepayment fee is waived if the borrower repays early after the third anniversary of a term loan.',
        'An overdraft limit is reviewed annually and may be reduced by the lender at each renewal date.',
        'A fixed-rate term loan does not carry an AFR floor.',
      ],
    },
  },
  security: {
    expertId: 'security',
    expertName: 'Security',
    ontology: {
      summary:
        'The Security ontology models how lenders protect their exposure — collateral valuation, margin buffers, and the legal claims used to enforce repayment.',
      strengths: [
        'Collateral valuation and haircut rules',
        'Margin and loan-to-value requirements',
        'Pledge and lien enforcement rights',
        'Credit risk mitigation structures',
      ],
      coreConcepts: ['Security', 'Collateral', 'Margin', 'Pledge', 'Lien', 'Haircut'],
    },
    statementGuidance: {
      clear:
        'Listed equities receive a 25% haircut when pledged as collateral for a margin facility.',
      vague: 'Some assets are worth less when used as security.',
      recommended: [
        'A lien on receivables must be registered within 30 days of drawdown to be enforceable.',
        'Government bonds are eligible collateral with a 5% base haircut.',
        'A pledge of shares requires prior board approval before the facility can be drawn.',
      ],
    },
  },
}

export const glossaryTermsByExpertId: Record<string, string[]> = {
  loan: ['Loan', 'AFR', 'Fee', 'Term Loan', 'Overdraft', 'Prepayment Fee'],
  security: ['Security', 'Collateral', 'Margin', 'Pledge', 'Lien', 'Haircut'],
}

export function createBriefingForExpert(expert: ExpertDetail): BriefingContent {
  const fixture = briefingFixtures[expert.id]
  if (fixture) {
    return { ...fixture, generatedAt: new Date().toISOString() }
  }
  const coreConcepts = expert.glossary.map((entry) => entry.term.split(' (')[0])
  const summary =
    coreConcepts.length > 0
      ? `The ${expert.name} ontology captures the core concepts, relationships, and definitions used by this expert.`
      : `The ${expert.name} ontology is currently empty.${
          expert.expectation ? ` Expected focus: ${expert.expectation}` : ''
        } Start a briefing or schema infering task to build its knowledge base.`
  return {
    expertId: expert.id,
    expertName: expert.name,
    generatedAt: new Date().toISOString(),
    ontology: {
      summary,
      strengths: coreConcepts.slice(0, 4),
      coreConcepts,
    },
    statementGuidance: {
      clear: `Define one precise rule about ${expert.name} with explicit conditions and scope.`,
      vague: 'Keep it general and let the expert figure out the details.',
      recommended: [
        `A ${coreConcepts[0] ?? 'concept'} is updated only when its triggering condition is met.`,
      ],
    },
  }
}

export const taskTemplateFixtures: TaskTemplate[] = [
  {
    id: 'excel-generator',
    name: 'Excel Generator',
    category: 'Reporting & Spreadsheets',
    tagline: 'Turn structured requests into reviewed, formula-ready workbooks.',
    summary:
      'The template agent clarifies the workbook you expect — sheet layout, formulas, formatting, and data sources — then builds and validates the Excel output step by step.',
    role: 'analyst',
    systems: ['Microsoft Excel', 'SharePoint / OneDrive', 'Internal reporting data sources'],
    skills: [
      'Spreadsheet modeling',
      'Formula design (lookup, aggregation, pivots)',
      'Data validation and formatting conventions',
    ],
    deliverables: [
      'Reviewed Excel workbook with requested sheets',
      'Documented formulas and calculation logic',
      'Validation checklist and stated assumptions',
    ],
  },
  {
    id: 'invoice-settlement',
    name: 'Invoice Settlement',
    category: 'Finance Operations',
    tagline: 'Reconcile invoices against purchase orders and prepare settlement actions.',
    summary:
      'The template agent confirms the settlement scope, matches invoice details against approved records, flags discrepancies, and advances toward an approval-ready settlement package.',
    role: 'analyst',
    systems: [
      'ERP / Accounts Payable system',
      'Procurement / PO platform',
      'Bank or treasury portal',
      'Document management repository',
    ],
    skills: [
      'Accounts payable reconciliation',
      'Three-way matching (PO, receipt, invoice)',
      'Tax and payment-term checks',
      'Exception handling policies',
    ],
    deliverables: [
      'Reconciled invoice settlement list',
      'Exception and discrepancy report',
      'Approval-ready settlement summary',
    ],
  },
  {
    id: 'meeting-coordinator',
    name: 'Meeting Coordinator',
    category: 'Coordination',
    tagline: 'Plan, schedule, and prepare meetings with the right participants.',
    summary:
      'The template agent confirms the meeting objective and constraints, gathers availability, prepares the agenda and materials, and coordinates invitations and follow-ups.',
    role: 'technician',
    systems: [
      'Calendar and scheduling platform',
      'Email / messaging client',
      'Video conferencing tool',
      'Shared document workspace',
    ],
    skills: [
      'Calendar and time-zone coordination',
      'Agenda drafting and minute taking',
      'Stakeholder communication etiquette',
    ],
    deliverables: [
      'Confirmed invitation and participant list',
      'Agenda and pre-read material links',
      'Meeting notes and action-item follow-up',
    ],
  },
  {
    id: 'spark-job-generation',
    name: 'Spark Job Generation',
    category: 'Data Engineering',
    tagline: 'Generate, review, and package a production-minded Spark job.',
    summary:
      'The template agent confirms input/output contracts, transformation logic, and runtime constraints, then generates Spark code together with configuration and validation guidance.',
    role: 'technician',
    systems: [
      'Apache Spark cluster / job platform',
      'Data lake or warehouse catalog',
      'Version control (Git)',
      'CI/CD pipeline',
    ],
    skills: [
      'PySpark or Scala Spark development',
      'Partitioning and performance tuning',
      'Data quality checks and idempotency',
      'Deployment and monitoring basics',
    ],
    deliverables: [
      'Review-ready Spark job code and configuration',
      'Input/output schema mapping and assumptions',
      'Test and validation plan with run instructions',
    ],
  },
  {
    id: 'boilerplate-change-request',
    name: 'Boilerplate Change Request Setup',
    category: 'Engineering Workflow',
    tagline: 'Prepare a complete, consistent change request package.',
    summary:
      'The template agent confirms change scope, risk, and required approvals, then assembles a structured change request covering impact, rollback, and validation.',
    role: 'technician',
    systems: [
      'ITSM / change management tool',
      'Version control and release pipeline',
      'Service catalog / CMDB',
      'Approval workflow tool',
    ],
    skills: [
      'Change management process',
      'Impact and risk assessment',
      'Release and rollback planning',
      'Stakeholder approval routing',
    ],
    deliverables: [
      'Standardized change request record',
      'Impact, risk, and rollback assessment',
      'Validation and approval checklist',
    ],
  },
  {
    id: 'marketplace-procurement-manifest',
    name: 'Marketplace Procurement Manifest Setup',
    category: 'Procurement',
    tagline: 'Assemble a validated procurement manifest for marketplace orders.',
    summary:
      'The template agent confirms requested items, quantities, vendor constraints, and delivery needs, then prepares a complete procurement manifest ready for submission.',
    role: 'technician',
    systems: [
      'Procurement / marketplace portal',
      'Vendor catalog and contract repository',
      'Budget / cost-center system',
      'Approval workflow tool',
    ],
    skills: [
      'Procurement request composition',
      'Vendor and contract term checks',
      'Budget coding and approval rules',
    ],
    deliverables: [
      'Submission-ready procurement manifest',
      'Vendor and pricing comparison summary',
      'Budget and approval routing checklist',
    ],
  },
]

export function buildTaskDetail(fixture: (typeof taskFixtures)[number]): TaskDetail {
  return {
    summary: { ...fixture.summary },
    metrics: { ...fixture.metrics },
    messages: fixture.messages.map((message) => ({ ...message })),
    briefing: null,
  }
}
