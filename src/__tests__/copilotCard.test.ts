// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { CUSTOM_OPTION_ID, CUSTOM_OPTION_LABEL, ensureCustomOption } from '@shared'
import CopilotPanel from '@/components/ontology/CopilotPanel.vue'

describe('CopilotPanel Multiple-Choice Question Card', () => {
  it('renders custom free-text input when 其他：自定义描述 is chosen and submits answer', async () => {
    const q = ensureCustomOption({
      id: 'q1',
      prompt: 'Choose join key for Loan -> Customer',
      multiSelect: false,
      category: 'binding',
      answered: false,
      selectedOptionIds: [],
      customText: '',
      options: [{ id: 'opt1', label: 'customer_id', description: 'Direct FK', recommended: true, isCustom: false }],
    })

    const wrapper = mount(CopilotPanel, {
      props: {
        loading: false,
        selectedTableCount: 4,
        session: {
          workspaceId: 'ws_1',
          clusters: [],
          updatedAt: '2026-12-22T09:00:00Z',
          messages: [
            {
              id: 'm1',
              role: 'assistant',
              content: 'Please clarify join key:',
              createdAt: '2026-12-22T09:00:00Z',
              questions: [q],
              proposalBatchId: null,
              toolEvents: [],
            },
          ],
        },
      },
    })

    expect(wrapper.text()).toContain(CUSTOM_OPTION_LABEL)
    expect(wrapper.find('.mc-custom-input').exists()).toBe(false)

    // Pick final option (其他：自定义描述)
    const inputs = wrapper.findAll('.mc-opt input')
    await inputs[inputs.length - 1].trigger('change')

    const customTextarea = wrapper.find('.mc-custom-input')
    expect(customTextarea.exists()).toBe(true)
    await customTextarea.setValue('Use borrower_party_id instead')

    await wrapper.find('.mc-submit-btn').trigger('click')
    const emitted = wrapper.emitted('sendTurn')?.[0]?.[0] as {
      answers: Array<{ questionId: string; selectedOptionIds: string[]; customText: string }>
    }
    expect(emitted.answers[0]).toEqual({
      questionId: 'q1',
      selectedOptionIds: [CUSTOM_OPTION_ID],
      customText: 'Use borrower_party_id instead',
    })
  })

  it('renders live DataAgent streaming text, tool/subagent steps, and emits cancelTurn on stop', async () => {
    const wrapper = mount(CopilotPanel, {
      props: {
        loading: true,
        selectedTableCount: 3,
        streamingText: 'Inspecting join keys…',
        liveSteps: [
          {
            id: 'sub_1',
            kind: 'subagent',
            name: 'om-catalog-explorer',
            status: 'completed',
            summary: 'Loaded table lineage',
          },
          {
            id: 'tc_1',
            kind: 'tool',
            name: 'emit_modeling_proposal',
            status: 'running',
            summary: 'Running tool…',
          },
        ],
        session: {
          workspaceId: 'ws_1',
          clusters: [],
          updatedAt: '2026-12-22T09:00:00Z',
          messages: [],
        },
      },
    })

    expect(wrapper.text()).toContain('Inspecting join keys…')
    expect(wrapper.text()).toContain('om-catalog-explorer')
    expect(wrapper.text()).toContain('emit_modeling_proposal')

    await wrapper.find('.stop-btn').trigger('click')
    expect(wrapper.emitted('cancelTurn')).toHaveLength(1)
  })
})
