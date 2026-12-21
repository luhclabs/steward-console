export interface GuideStep {
  title: string
  actor: string
  actorKind: 'you' | 'agent' | 'both'
  description: string
  actionLabel?: string
}

/**
 * Closing steps shared verbatim by the Briefing and Schema Infering guides
 * so both onboarding flows describe the final three steps identically.
 */
export const sharedClosingSteps: GuideStep[] = [
  {
    title: 'Merge conflicts together',
    actor: 'You + Agent',
    actorKind: 'both',
    description:
      'If an obvious conflict is found, you help the agent decide how to reconcile and merge the new semantics with the existing ontology.',
  },
  {
    title: 'Extract learned concepts',
    actor: 'You',
    actorKind: 'you',
    description:
      'Once all statements are submitted, review the glossary and relationships learned in this session — with conflicts already resolved.',
    actionLabel: 'Extract Concepts',
  },
  {
    title: 'Confirm and persist',
    actor: 'You',
    actorKind: 'you',
    description:
      'After you confirm the extracted result, the newly learned glossary is persisted into the domain’s ontology knowledge base.',
  },
]
