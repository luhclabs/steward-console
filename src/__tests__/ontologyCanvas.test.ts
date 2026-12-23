// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ModelingCanvas from '@/components/ontology/ModelingCanvas.vue'
import type { OntologyDraft } from '@shared'

const sampleDraft: OntologyDraft = {
  objects: [
    {
      id: 'obj_loan',
      apiName: 'loan',
      displayName: 'Loan',
      description: 'Loan contract',
      synonyms: [],
      binding: {
        primaryTableFqn: 'prod_pg.core_bank.lending.loans',
        rowFilterSql: '',
        extensionTables: [],
      },
      properties: [
        {
          id: 'p1',
          apiName: 'loan_id',
          displayName: 'Loan ID',
          dataType: 'STRING',
          description: '',
          isPrimaryKey: true,
          isTitle: true,
          synonyms: [],
          enumDescriptions: [],
          binding: null,
        },
      ],
      position: { x: 80, y: 80 },
    },
    {
      id: 'obj_customer',
      apiName: 'customer',
      displayName: 'Customer',
      description: 'Borrower',
      synonyms: [],
      binding: null,
      properties: [],
      position: { x: 420, y: 80 },
    },
  ],
  links: [
    {
      id: 'lnk_1',
      apiName: 'borrowed_by',
      displayName: 'Borrowed By',
      sourceObjectId: 'obj_loan',
      targetObjectId: 'obj_customer',
      direction: 'directed',
      cardinality: '1:N',
      description: '',
      binding: null,
    },
  ],
  metrics: [],
  businessFilters: [],
}

describe('ModelingCanvas', () => {
  it('renders Object cards with PK/Title/table badges and labeled directed Link edges with cardinality', async () => {
    const wrapper = mount(ModelingCanvas, {
      props: {
        draft: sampleDraft,
        selectedObjectId: 'obj_loan',
        selectedLinkId: null,
      },
    })

    const cards = wrapper.findAll('.object-card')
    expect(cards).toHaveLength(2)
    expect(cards[0].text()).toContain('Loan')
    expect(cards[0].text()).toContain('lending.loans')
    expect(cards[0].text()).toContain('Title')

    const edgeLabels = wrapper.findAll('.edge-label')
    expect(edgeLabels).toHaveLength(1)
    expect(edgeLabels[0].text()).toContain('Borrowed By')
    expect(edgeLabels[0].text()).toContain('1:N')

    await cards[1].trigger('click')
    expect(wrapper.emitted('selectObject')?.[0]).toEqual(['obj_customer'])

    await edgeLabels[0].trigger('click')
    expect(wrapper.emitted('selectLink')?.[0]).toEqual(['lnk_1'])
  })
})
