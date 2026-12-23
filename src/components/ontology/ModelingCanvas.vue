<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  AlertTriangle,
  Database,
  KeyRound,
  LayoutGrid,
  Maximize2,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-vue-next'
import type { LinkTypeSpec, ObjectTypeSpec, OntologyDraft } from '@shared'

export interface CanvasDiffBadge {
  changeType: 'add' | 'modify' | 'delete'
  proposalItemId: string
  summary: string
}

const props = withDefaults(
  defineProps<{
    draft: OntologyDraft
    selectedObjectId?: string | null
    selectedLinkId?: string | null
    driftObjectIds?: Set<string>
    driftLinkIds?: Set<string>
    objectDiffMap?: Record<string, CanvasDiffBadge>
    linkDiffMap?: Record<string, CanvasDiffBadge>
    ghostObjects?: Array<ObjectTypeSpec & { proposalItemId: string }>
    ghostLinks?: Array<LinkTypeSpec & { proposalItemId: string }>
  }>(),
  {
    selectedObjectId: null,
    selectedLinkId: null,
  },
)

const emit = defineEmits<{
  selectObject: [objectId: string]
  selectLink: [linkId: string]
  moveObject: [payload: { objectId: string; x: number; y: number }]
  autoLayout: []
  acceptProposalItem: [proposalItemId: string]
  rejectProposalItem: [proposalItemId: string]
}>()

const CARD_WIDTH = 248
const CARD_BASE_HEIGHT = 76
const PROP_ROW_HEIGHT = 24

const zoom = ref(1)
const panX = ref(0)
const panY = ref(0)
const panning = ref(false)
const panStart = ref({ x: 0, y: 0 })

const draggingId = ref<string | null>(null)
const dragOffset = ref({ x: 0, y: 0 })
const localPositions = ref<Record<string, { x: number; y: number }>>({})

const allObjects = computed(() => {
  const existingIds = new Set(props.draft.objects.map((o) => o.id))
  const extras = (props.ghostObjects ?? []).filter((g) => !existingIds.has(g.id))
  return [
    ...props.draft.objects.map((o) => ({ ...o, isGhost: false, proposalItemId: '' })),
    ...extras.map((g) => ({ ...g, isGhost: true })),
  ]
})

function getCardPosition(obj: ObjectTypeSpec, index: number): { x: number; y: number } {
  if (localPositions.value[obj.id]) return localPositions.value[obj.id]
  if (obj.position) return obj.position
  return {
    x: 60 + (index % 3) * 320,
    y: 60 + Math.floor(index / 3) * 230,
  }
}

function getCardHeight(obj: ObjectTypeSpec): number {
  const visibleProps = Math.min(obj.properties.length, 6)
  const bindingRow = obj.binding?.primaryTableFqn ? 26 : 0
  return CARD_BASE_HEIGHT + bindingRow + Math.max(1, visibleProps) * PROP_ROW_HEIGHT
}

const positionedObjects = computed(() =>
  allObjects.value.map((obj, index) => {
    const pos = getCardPosition(obj, index)
    const height = getCardHeight(obj)
    const filterCount = props.draft.businessFilters.filter((f) => f.objectTypeId === obj.id).length
    const metricCount = props.draft.metrics.filter((m) => m.objectTypeId === obj.id).length
    return {
      obj,
      x: pos.x,
      y: pos.y,
      width: CARD_WIDTH,
      height,
      filterCount,
      metricCount,
      hasDrift: props.driftObjectIds?.has(obj.id) ?? false,
      diff: obj.isGhost
        ? ({ changeType: 'add', proposalItemId: obj.proposalItemId, summary: 'Proposed Object' } as CanvasDiffBadge)
        : (props.objectDiffMap?.[obj.id] ?? null),
    }
  }),
)

const posMap = computed(() => {
  const map = new Map<string, (typeof positionedObjects.value)[number]>()
  for (const item of positionedObjects.value) {
    map.set(item.obj.id, item)
  }
  return map
})

const allLinks = computed(() => {
  const existingIds = new Set(props.draft.links.map((l) => l.id))
  const extras = (props.ghostLinks ?? []).filter((g) => !existingIds.has(g.id))
  return [
    ...props.draft.links.map((l) => ({ ...l, isGhost: false, proposalItemId: '' })),
    ...extras.map((g) => ({ ...g, isGhost: true })),
  ]
})

const renderedLinks = computed(() => {
  return allLinks.value
    .map((link) => {
      const source = posMap.value.get(link.sourceObjectId)
      const target = posMap.value.get(link.targetObjectId)
      if (!source || !target) return null

      const sx = source.x + source.width / 2
      const sy = source.y + source.height / 2
      const tx = target.x + target.width / 2
      const ty = target.y + target.height / 2

      // Connect from right/left edge depending on relative X
      const startX = sx <= tx ? source.x + source.width : source.x
      const startY = sy
      const endX = sx <= tx ? target.x : target.x + target.width
      const endY = ty

      const dx = Math.max(60, Math.abs(endX - startX) * 0.45)
      const c1x = sx <= tx ? startX + dx : startX - dx
      const c2x = sx <= tx ? endX - dx : endX + dx

      const pathD = `M ${startX} ${startY} C ${c1x} ${startY}, ${c2x} ${endY}, ${endX} ${endY}`
      const midX = (startX + endX) / 2
      const midY = (startY + endY) / 2

      const diff: CanvasDiffBadge | null = link.isGhost
        ? { changeType: 'add', proposalItemId: link.proposalItemId, summary: 'Proposed Link' }
        : (props.linkDiffMap?.[link.id] ?? null)

      return {
        link,
        pathD,
        midX,
        midY,
        hasDrift: props.driftLinkIds?.has(link.id) ?? false,
        diff,
      }
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
})

function zoomIn(): void {
  zoom.value = Math.min(1.8, Math.round((zoom.value + 0.15) * 100) / 100)
}

function zoomOut(): void {
  zoom.value = Math.max(0.45, Math.round((zoom.value - 0.15) * 100) / 100)
}

function resetView(): void {
  zoom.value = 1
  panX.value = 0
  panY.value = 0
}

function handleWheel(event: WheelEvent): void {
  if (event.ctrlKey || event.metaKey) {
    event.preventDefault()
    if (event.deltaY < 0) zoomIn()
    else zoomOut()
  }
}

function startPan(event: MouseEvent): void {
  if (draggingId.value) return
  panning.value = true
  panStart.value = { x: event.clientX - panX.value, y: event.clientY - panY.value }
}

function startDragCard(event: MouseEvent, item: (typeof positionedObjects.value)[number]): void {
  if (item.obj.isGhost) return
  event.stopPropagation()
  draggingId.value = item.obj.id
  dragOffset.value = {
    x: event.clientX / zoom.value - item.x,
    y: event.clientY / zoom.value - item.y,
  }
  emit('selectObject', item.obj.id)
}

function handleMouseMove(event: MouseEvent): void {
  if (draggingId.value) {
    const x = Math.round(event.clientX / zoom.value - dragOffset.value.x)
    const y = Math.round(event.clientY / zoom.value - dragOffset.value.y)
    localPositions.value[draggingId.value] = { x, y }
    return
  }
  if (panning.value) {
    panX.value = event.clientX - panStart.value.x
    panY.value = event.clientY - panStart.value.y
  }
}

function handleMouseUp(): void {
  if (draggingId.value) {
    const id = draggingId.value
    const pos = localPositions.value[id]
    draggingId.value = null
    if (pos) {
      emit('moveObject', { objectId: id, x: pos.x, y: pos.y })
      delete localPositions.value[id]
    }
  }
  panning.value = false
}

function shortTableName(fqn: string): string {
  const parts = fqn.split('.')
  return parts.length >= 2 ? parts.slice(-2).join('.') : fqn
}
</script>

<template>
  <div
    class="canvas-stage"
    @wheel="handleWheel"
    @mousedown="startPan"
    @mousemove="handleMouseMove"
    @mouseup="handleMouseUp"
    @mouseleave="handleMouseUp"
  >
    <!-- Floating Canvas Controls -->
    <div class="canvas-controls" @mousedown.stop>
      <button type="button" class="ctrl-btn" title="Zoom out" @click="zoomOut">
        <ZoomOut :size="14" />
      </button>
      <span class="zoom-label">{{ Math.round(zoom * 100) }}%</span>
      <button type="button" class="ctrl-btn" title="Zoom in" @click="zoomIn">
        <ZoomIn :size="14" />
      </button>
      <button type="button" class="ctrl-btn" title="Reset view" @click="resetView">
        <Maximize2 :size="14" />
      </button>
      <span class="ctrl-sep"></span>
      <button
        type="button"
        class="ctrl-btn ctrl-btn--wide"
        title="Automatically arrange Object cards"
        @click="emit('autoLayout')"
      >
        <LayoutGrid :size="14" />
        Auto Layout
      </button>
    </div>

    <div v-if="positionedObjects.length === 0" class="canvas-empty">
      <Sparkles :size="26" class="canvas-empty__icon" />
      <h3>Start Modeling Your Ontology</h3>
      <p>
        Add your first Object Type manually or run AI Drafting on selected OpenMetadata tables to
        populate the ER-style canvas.
      </p>
    </div>

    <div
      v-else
      class="canvas-world"
      :style="{
        transform: `translate(${panX}px, ${panY}px) scale(${zoom})`,
      }"
    >
      <!-- SVG Edge Layer -->
      <svg class="canvas-edges" width="4000" height="3000" aria-label="Ontology relationship links">
        <defs>
          <marker
            id="arrow-default"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#94a3b8" />
          </marker>
          <marker
            id="arrow-active"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#4f46e5" />
          </marker>
          <marker
            id="arrow-add"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#059669" />
          </marker>
        </defs>

        <g
          v-for="edge in renderedLinks"
          :key="edge.link.id"
          class="edge-group"
          @click.stop="emit('selectLink', edge.link.id)"
        >
          <path :d="edge.pathD" class="edge-hit" />
          <path
            :d="edge.pathD"
            class="edge-path"
            :class="{
              'is-selected': selectedLinkId === edge.link.id,
              'is-drift': edge.hasDrift,
              'is-diff-add': edge.diff?.changeType === 'add',
              'is-diff-modify': edge.diff?.changeType === 'modify',
              'is-diff-delete': edge.diff?.changeType === 'delete',
            }"
            :marker-end="
              edge.diff?.changeType === 'add'
                ? 'url(#arrow-add)'
                : selectedLinkId === edge.link.id
                  ? 'url(#arrow-active)'
                  : 'url(#arrow-default)'
            "
            :marker-start="
              edge.link.direction === 'bidirectional' ? 'url(#arrow-default)' : undefined
            "
          />
        </g>
      </svg>

      <!-- Floating Link Labels -->
      <div
        v-for="edge in renderedLinks"
        :key="`label-${edge.link.id}`"
        class="edge-label"
        :class="{
          'is-selected': selectedLinkId === edge.link.id,
          'is-drift': edge.hasDrift,
          'is-diff-add': edge.diff?.changeType === 'add',
          'is-diff-modify': edge.diff?.changeType === 'modify',
          'is-diff-delete': edge.diff?.changeType === 'delete',
        }"
        :style="{ left: `${edge.midX}px`, top: `${edge.midY}px` }"
        @mousedown.stop
        @click.stop="emit('selectLink', edge.link.id)"
      >
        <span class="edge-label__name">{{ edge.link.displayName }}</span>
        <span class="edge-label__card">{{ edge.link.cardinality }}</span>
        <AlertTriangle v-if="edge.hasDrift" :size="11" class="drift-icon" />
        <span v-if="edge.diff" class="inline-diff-actions">
          <button
            type="button"
            class="diff-mini-btn diff-mini-btn--ok"
            title="Accept proposed link"
            @click.stop="emit('acceptProposalItem', edge.diff.proposalItemId)"
          >
            ✓
          </button>
          <button
            type="button"
            class="diff-mini-btn diff-mini-btn--no"
            title="Reject proposed link"
            @click.stop="emit('rejectProposalItem', edge.diff.proposalItemId)"
          >
            ✕
          </button>
        </span>
      </div>

      <!-- ER-style Object Cards -->
      <article
        v-for="item in positionedObjects"
        :key="item.obj.id"
        class="object-card"
        :class="{
          'is-selected': selectedObjectId === item.obj.id,
          'is-drift': item.hasDrift,
          'is-diff-add': item.diff?.changeType === 'add',
          'is-diff-modify': item.diff?.changeType === 'modify',
          'is-diff-delete': item.diff?.changeType === 'delete',
        }"
        :style="{ left: `${item.x}px`, top: `${item.y}px`, width: `${item.width}px` }"
        @mousedown="startDragCard($event, item)"
        @click.stop="emit('selectObject', item.obj.id)"
      >
        <div v-if="item.diff" class="card-diff-bar" :class="`card-diff-bar--${item.diff.changeType}`">
          <span>
            {{
              item.diff.changeType === 'add'
                ? '+ Proposed Add'
                : item.diff.changeType === 'modify'
                  ? '~ Proposed Edit'
                  : '− Proposed Delete'
            }}
          </span>
          <span class="inline-diff-actions">
            <button
              type="button"
              class="diff-mini-btn diff-mini-btn--ok"
              title="Accept proposal"
              @click.stop="emit('acceptProposalItem', item.diff.proposalItemId)"
            >
              Accept
            </button>
            <button
              type="button"
              class="diff-mini-btn diff-mini-btn--no"
              title="Reject proposal"
              @click.stop="emit('rejectProposalItem', item.diff.proposalItemId)"
            >
              Reject
            </button>
          </span>
        </div>

        <header class="card-head">
          <div class="card-head__titles">
            <h4 class="card-title">{{ item.obj.displayName }}</h4>
            <code class="card-api">{{ item.obj.apiName }}</code>
          </div>
          <span v-if="item.hasDrift" class="drift-pill" title="Schema drift detected">
            <AlertTriangle :size="11" />
            Drift
          </span>
        </header>

        <div v-if="item.obj.binding?.primaryTableFqn" class="card-binding">
          <Database :size="11" />
          <span :title="item.obj.binding.primaryTableFqn">
            {{ shortTableName(item.obj.binding.primaryTableFqn) }}
          </span>
          <span v-if="item.obj.binding.extensionTables.length > 0" class="ext-count">
            +{{ item.obj.binding.extensionTables.length }} ext
          </span>
        </div>

        <ul class="card-props">
          <li v-if="item.obj.properties.length === 0" class="card-prop card-prop--empty">
            No properties defined yet
          </li>
          <li
            v-for="prop in item.obj.properties.slice(0, 6)"
            :key="prop.id"
            class="card-prop"
            :class="{ 'is-pk': prop.isPrimaryKey }"
          >
            <span class="card-prop__name">
              <KeyRound v-if="prop.isPrimaryKey" :size="11" class="pk-icon" />
              <span>{{ prop.displayName }}</span>
              <span v-if="prop.isTitle" class="title-pill">Title</span>
            </span>
            <code class="card-prop__type">{{ prop.dataType }}</code>
          </li>
          <li v-if="item.obj.properties.length > 6" class="card-prop card-prop--more">
            +{{ item.obj.properties.length - 6 }} more properties
          </li>
        </ul>

        <footer v-if="item.filterCount > 0 || item.metricCount > 0" class="card-foot">
          <span v-if="item.filterCount > 0">{{ item.filterCount }} filter(s)</span>
          <span v-if="item.metricCount > 0">{{ item.metricCount }} metric(s)</span>
        </footer>
      </article>
    </div>
  </div>
</template>

<style scoped>
.canvas-stage {
  position: relative;
  flex: 1;
  min-height: 360px;
  overflow: hidden;
  background-color: #fafcff;
  background-image: radial-gradient(#dce3f0 1px, transparent 1px);
  background-size: 20px 20px;
  cursor: grab;
  user-select: none;
}

.canvas-stage:active {
  cursor: grabbing;
}

.canvas-controls {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 10;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 6px;
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(8px);
  box-shadow: var(--shadow-xs);
}

.ctrl-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-width: 28px;
  height: 28px;
  padding: 0 6px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 600;
}

.ctrl-btn:hover {
  background: var(--surface-muted);
  color: var(--text);
}

.ctrl-btn--wide {
  padding: 0 9px;
}

.zoom-label {
  min-width: 38px;
  text-align: center;
  font-size: 11.5px;
  font-weight: 650;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

.ctrl-sep {
  width: 1px;
  height: 16px;
  background: var(--border);
  margin: 0 2px;
}

.canvas-empty {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 24px;
  text-align: center;
  color: var(--text-muted);
}

.canvas-empty__icon {
  color: var(--accent);
}

.canvas-empty h3 {
  font-size: 15px;
  color: var(--text);
}

.canvas-world {
  position: relative;
  width: 4000px;
  height: 3000px;
  transform-origin: 0 0;
}

.canvas-edges {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.edge-group {
  pointer-events: stroke;
  cursor: pointer;
}

.edge-hit {
  fill: none;
  stroke: transparent;
  stroke-width: 16;
}

.edge-path {
  fill: none;
  stroke: #94a3b8;
  stroke-width: 2;
  transition: stroke 0.15s ease, stroke-width 0.15s ease;
}

.edge-path.is-selected {
  stroke: #4f46e5;
  stroke-width: 3;
}

.edge-path.is-drift {
  stroke: #dc2626;
  stroke-dasharray: 5 4;
}

.edge-path.is-diff-add {
  stroke: #059669;
  stroke-width: 2.5;
  stroke-dasharray: 6 4;
}

.edge-path.is-diff-modify {
  stroke: #d97706;
  stroke-width: 2.5;
}

.edge-path.is-diff-delete {
  stroke: #dc2626;
  stroke-dasharray: 4 4;
}

.edge-label {
  position: absolute;
  transform: translate(-50%, -50%);
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border-strong);
  background: rgba(255, 255, 255, 0.96);
  box-shadow: var(--shadow-xs);
  font-size: 11px;
  font-weight: 600;
  color: var(--text-secondary);
  cursor: pointer;
  white-space: nowrap;
}

.edge-label.is-selected {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.edge-label.is-drift {
  border-color: #fca5a5;
  background: #fef2f2;
  color: #b91c1c;
}

.edge-label.is-diff-add {
  border-color: #6ee7b7;
  background: #ecfdf5;
  color: #047857;
}

.edge-label.is-diff-modify {
  border-color: #fcd34d;
  background: #fffbeb;
  color: #b45309;
}

.edge-label.is-diff-delete {
  border-color: #fca5a5;
  background: #fef2f2;
  color: #b91c1c;
  text-decoration: line-through;
}

.edge-label__card {
  padding: 0 5px;
  border-radius: 5px;
  background: var(--surface-muted);
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: 10px;
}

.object-card {
  position: absolute;
  border-radius: 12px;
  border: 1.5px solid var(--border-strong);
  background: #ffffff;
  box-shadow: 0 8px 20px -10px rgba(15, 23, 42, 0.16);
  overflow: hidden;
  cursor: move;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.object-card:hover {
  border-color: #a5b4fc;
}

.object-card.is-selected {
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--accent-ring), 0 12px 24px -10px rgba(79, 70, 229, 0.35);
}

.object-card.is-drift {
  border-color: #ef4444;
}

.object-card.is-diff-add {
  border: 2px dashed #10b981;
  background: #f0fdf4;
}

.object-card.is-diff-modify {
  border: 2px solid #f59e0b;
}

.object-card.is-diff-delete {
  border: 2px dashed #ef4444;
  opacity: 0.78;
}

.card-diff-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 10px;
  font-size: 10.5px;
  font-weight: 700;
}

.card-diff-bar--add {
  background: #d1fae5;
  color: #065f46;
}

.card-diff-bar--modify {
  background: #fef3c7;
  color: #92400e;
}

.card-diff-bar--delete {
  background: #fee2e2;
  color: #991b1b;
}

.inline-diff-actions {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.diff-mini-btn {
  padding: 1px 6px;
  border: none;
  border-radius: 5px;
  font-size: 10px;
  font-weight: 700;
}

.diff-mini-btn--ok {
  background: #059669;
  color: #fff;
}

.diff-mini-btn--no {
  background: #dc2626;
  color: #fff;
}

.card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 6px;
  padding: 10px 12px 8px;
  background: linear-gradient(180deg, #f8faff 0%, #ffffff 100%);
  border-bottom: 1px solid var(--border);
}

.card-title {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--text);
  line-height: 1.25;
}

.card-api {
  font-family: var(--font-mono);
  font-size: 10.5px;
  color: var(--text-muted);
}

.drift-pill {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 6px;
  border-radius: var(--radius-pill);
  background: #fef2f2;
  color: #b91c1c;
  font-size: 10px;
  font-weight: 700;
}

.drift-icon {
  color: #dc2626;
}

.card-binding {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 5px 12px;
  background: #f0f9ff;
  border-bottom: 1px solid #e0f2fe;
  color: #0369a1;
  font-family: var(--font-mono);
  font-size: 10.5px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ext-count {
  margin-left: auto;
  padding: 0 5px;
  border-radius: 4px;
  background: #bae6fd;
  font-weight: 700;
}

.card-props {
  list-style: none;
  margin: 0;
  padding: 6px 10px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.card-prop {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
  color: var(--text-secondary);
}

.card-prop.is-pk {
  font-weight: 650;
  color: var(--text);
}

.card-prop--empty,
.card-prop--more {
  color: var(--text-subtle);
  font-style: italic;
  font-size: 11px;
}

.card-prop__name {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pk-icon {
  color: #d97706;
  flex-shrink: 0;
}

.title-pill {
  padding: 0 4px;
  border-radius: 4px;
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-size: 9.5px;
  font-weight: 700;
}

.card-prop__type {
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--text-muted);
  flex-shrink: 0;
}

.card-foot {
  display: flex;
  gap: 8px;
  padding: 5px 12px;
  border-top: 1px solid var(--border);
  background: var(--surface-soft);
  font-size: 10.5px;
  color: var(--text-muted);
}
</style>
