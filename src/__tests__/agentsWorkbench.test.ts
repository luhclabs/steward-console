// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import AgentsView from '@/views/AgentsView.vue'
import { studioApi } from '@/api/studioApi'
import { resetMockStudioState } from '@/api/mock/studioApiMock'
import type { SandboxStreamEvent } from '@shared'

describe('Agents Evaluation Workbench — Sessions & 7-Stage NL2SQL Workflow', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    resetMockStudioState()
  })

  it('starts with no pre-seeded sample sessions so users start directly from New Session', async () => {
    const amlSessions = await studioApi.listSandboxSessions('ws_aml')
    expect(amlSessions).toHaveLength(0)

    const lendingSessions = await studioApi.listSandboxSessions('ws_lending')
    expect(lendingSessions).toHaveLength(0)
  })

  it('supports creating, querying, and deleting evaluation sessions while streaming all 7 workflow stages', async () => {
    const created = await studioApi.createSandboxSession({
      workspaceId: 'ws_aml',
      mode: 'published',
    })
    expect(created.traces).toHaveLength(0)

    const events: SandboxStreamEvent[] = []
    const trace = await studioApi.streamSandboxQuery(
      {
        workspaceId: 'ws_aml',
        sessionId: created.id,
        mode: 'published',
        question:
          'Find shared devices used by 3 or more customers linked to open AML alerts and total wire volume',
      },
      (ev) => events.push(ev),
    )

    expect(trace).not.toBeNull()
    expect(trace?.workflow?.stages.map((s) => s.id)).toEqual([
      'queries',
      'semantic_fetch',
      'loop',
      'generate_sql',
      'security_guardrail',
      'sql_validation',
      'dry_run',
    ])
    expect(trace?.workflow?.loopIterations.length).toBe(2)
    expect(trace?.workflow?.dryRun.status).toBe('executed')
    expect(trace?.workflow?.dryRun.previewRows.length).toBeGreaterThan(0)

    // Verify progressive process events streamed across stages
    expect(events.some((e) => e.type === 'run_started')).toBe(true)
    expect(events.some((e) => e.type === 'query_analyzed')).toBe(true)
    expect(events.some((e) => e.type === 'semantic_fetched')).toBe(true)
    expect(events.filter((e) => e.type === 'iteration_update').length).toBe(2)
    expect(events.some((e) => e.type === 'guardrail_evaluated')).toBe(true)
    expect(events.some((e) => e.type === 'sql_validated')).toBe(true)
    expect(events.some((e) => e.type === 'dry_run_completed')).toBe(true)
    expect(events.some((e) => e.type === 'run_completed')).toBe(true)

    // Session auto-titled from first question and persisted trace
    const afterList = await studioApi.listSandboxSessions('ws_aml')
    const updatedSession = afterList.find((s) => s.id === created.id)
    expect(updatedSession).toBeDefined()
    expect(updatedSession?.traces).toHaveLength(1)
    expect(updatedSession?.title).toContain('Find shared devices')

    await studioApi.deleteSandboxSession('ws_aml', created.id)
    const afterDelete = await studioApi.listSandboxSessions('ws_aml')
    expect(afterDelete.some((s) => s.id === created.id)).toBe(false)
  })

  it('blocks destructive DML queries at Security Guardrail and skips Dry Run', async () => {
    const trace = await studioApi.runSandboxQuery({
      workspaceId: 'ws_lending',
      mode: 'draft',
      question: 'Delete expired loan records and drop customer table',
    })

    expect(trace.workflow?.securityGuardrail.verdict).toBe('blocked')
    expect(trace.workflow?.dryRun.status).toBe('skipped_guardrail')
    expect(trace.workflow?.dryRun.previewRows).toHaveLength(0)
  })

  it('mounts AgentsView with empty sessions sidebar, New Session modal (workspace + published/draft versions), 7-stage workflow, and Dry Run table', async () => {
    const wrapper = mount(AgentsView, {
      global: {
        stubs: {
          Teleport: true,
        },
      },
    })
    await flushPromises()
    // Wait briefly for mock API delays
    await new Promise((r) => setTimeout(r, 220))
    await flushPromises()

    expect(wrapper.find('.sandbox-head').exists()).toBe(false)
    expect(wrapper.text()).toContain('Sessions (0)')
    expect(wrapper.text()).toContain('New Session')
    expect(wrapper.findAll('.session-row')).toHaveLength(0)
    expect(wrapper.find('.no-session-empty').exists()).toBe(true)

    // Clicking New Session opens workspace + version picker modal (including Published & Draft)
    await wrapper.find('.new-session-btn').trigger('click')
    await new Promise((r) => setTimeout(r, 120))
    await flushPromises()

    const versionOpts = wrapper.findAll('.version-opt')
    expect(versionOpts.length).toBeGreaterThanOrEqual(2)
    expect(versionOpts.some((o) => o.text().includes('v1'))).toBe(true)
    expect(versionOpts.some((o) => o.text().includes('Draft'))).toBe(true)

    // Pick Draft version and start session
    const draftOpt = versionOpts.find((o) => o.text().includes('Draft'))
    await draftOpt!.trigger('click')
    await wrapper.find('.modal-body').trigger('submit')
    await new Promise((r) => setTimeout(r, 100))
    await flushPromises()

    expect(wrapper.findAll('.session-row')).toHaveLength(1)
    expect(wrapper.find('.empty-session-card').exists()).toBe(false)
    expect(wrapper.find('.trace-stages').exists()).toBe(false)

    // Both session sidebar tag and session header bar display workspace and version
    const firstSessionCard = wrapper.findAll('.session-row')[0]
    expect(firstSessionCard.find('.ws-pill').text().trim().length).toBeGreaterThan(0)
    expect(firstSessionCard.find('.ver-pill').text().trim()).toBe('Draft')
    expect(wrapper.find('.session-bar .ws-pill').text().trim()).toBe(
      firstSessionCard.find('.ws-pill').text().trim(),
    )
    expect(wrapper.find('.session-bar .ver-pill').text().trim()).toBe('Draft')

    // Run a query inside the newly created session and verify all 7 stages start collapsed
    await wrapper.find('.composer-input').setValue(
      'Show total suspicious transaction volume USD and alert count for high-risk customers',
    )
    await wrapper.find('.composer').trigger('submit')
    await new Promise((r) => setTimeout(r, 2400))
    await flushPromises()

    expect(wrapper.text()).toContain('Agent Workflow Pipeline')
    expect(wrapper.find('#stage-queries').exists()).toBe(true)
    expect(wrapper.find('#stage-semantic_fetch').exists()).toBe(true)
    expect(wrapper.find('#stage-loop').exists()).toBe(true)
    expect(wrapper.find('#stage-generate_sql').exists()).toBe(true)
    expect(wrapper.find('#stage-security_guardrail').exists()).toBe(true)
    expect(wrapper.find('#stage-sql_validation').exists()).toBe(true)
    expect(wrapper.find('#stage-dry_run').exists()).toBe(true)
    expect(wrapper.findAll('.stage-body')).toHaveLength(0)
    expect(wrapper.find('.log-list').exists()).toBe(false)
    expect(wrapper.find('.preview-table').exists()).toBe(false)

    // Expanding Stage 7 (Dry Run) reveals the preview table with realistic mock rows
    await wrapper.find('#stage-dry_run .stage-head').trigger('click')
    await flushPromises()
    expect(wrapper.find('.preview-table').exists()).toBe(true)

    // Clicking again collapses Stage 7
    await wrapper.find('#stage-dry_run .stage-head').trigger('click')
    await flushPromises()
    expect(wrapper.find('.preview-table').exists()).toBe(false)

    // Multi-turn UX: Turn 1 renders as a conversation turn with user bubble, assistant reply,
    // follow-up suggestions, and follow-up mode on the bottom composer
    expect(wrapper.findAll('.conv-turn')).toHaveLength(1)
    expect(wrapper.find('.user-bubble').text()).toContain('Turn 1')
    expect(wrapper.find('.assistant-summary').text().length).toBeGreaterThan(10)
    expect(wrapper.find('.composer-context-hint').text()).toContain('Turn 2')
    const followUpChips = wrapper.findAll('.followup-chip')
    expect(followUpChips.length).toBeGreaterThan(0)

    // Clicking a follow-up suggestion appends Turn 2 while keeping Turn 1 visible in the thread
    await followUpChips[0].trigger('click')
    await new Promise((r) => setTimeout(r, 2600))
    await flushPromises()

    const turns = wrapper.findAll('.conv-turn')
    expect(turns).toHaveLength(2)
    expect(turns[0].find('.user-bubble').text()).toContain('Turn 1')
    expect(turns[1].find('.user-bubble').text()).toContain('Turn 2')
    expect(turns[1].find('.followup-pill').exists()).toBe(true)
    expect(turns[1].find('.turn-context-banner').exists()).toBe(true)

    // Earlier Turn 1 workflow auto-collapses while Turn 2 is expanded; user can re-expand Turn 1 inline
    expect(turns[0].find('.trace-stages').exists()).toBe(false)
    expect(turns[1].find('.trace-stages').exists()).toBe(true)
    await turns[0].find('.workflow-toggle-btn').trigger('click')
    await flushPromises()
    expect(turns[0].find('.trace-stages').exists()).toBe(true)
    expect(turns[1].find('.trace-stages').exists()).toBe(true)

    wrapper.unmount()
  }, 15000)
})
