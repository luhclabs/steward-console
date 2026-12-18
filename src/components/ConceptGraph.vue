<script setup lang="ts">
import { computed } from 'vue'
import type { ConceptEdge, ConceptNode } from '@/types'

const props = defineProps<{
  nodes: ConceptNode[]
  edges: ConceptEdge[]
  selectedId: string
}>()

const emit = defineEmits<{
  select: [nodeId: string]
}>()

const NODE_RADIUS = 48
const MAX_LINE_CHARS = 11

const nodeMap = computed(() => {
  const map = new Map<string, ConceptNode>()
  for (const node of props.nodes) map.set(node.id, node)
  return map
})

interface RenderedEdge {
  key: string
  x1: number
  y1: number
  x2: number
  y2: number
  active: boolean
}

const renderedEdges = computed<RenderedEdge[]>(() => {
  const result: RenderedEdge[] = []
  for (const edge of props.edges) {
    const source = nodeMap.value.get(edge.source)
    const target = nodeMap.value.get(edge.target)
    if (!source || !target) continue
    const dx = target.x - source.x
    const dy = target.y - source.y
    const distance = Math.hypot(dx, dy) || 1
    const offset = NODE_RADIUS + 3
    result.push({
      key: `${edge.source}-${edge.target}`,
      x1: source.x + (dx / distance) * offset,
      y1: source.y + (dy / distance) * offset,
      x2: target.x - (dx / distance) * offset,
      y2: target.y - (dy / distance) * offset,
      active: props.selectedId === edge.source || props.selectedId === edge.target,
    })
  }
  return result
})

function wrapLabel(label: string): string[] {
  const words = label.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let current = ''

  const pushWord = (word: string) => {
    if (word.length > MAX_LINE_CHARS) {
      for (let index = 0; index < word.length; index += MAX_LINE_CHARS) {
        lines.push(word.slice(index, index + MAX_LINE_CHARS))
      }
      return
    }
    if (!current) {
      current = word
    } else if (`${current} ${word}`.length <= MAX_LINE_CHARS) {
      current = `${current} ${word}`
    } else {
      lines.push(current)
      current = word
    }
  }

  for (const word of words) pushWord(word)
  if (current) lines.push(current)
  return lines.length > 0 ? lines : [label]
}

function firstLineOffset(label: string): number {
  const lineCount = wrapLabel(label).length
  return 4.5 - (lineCount - 1) * 8.5
}

function handleSelect(nodeId: string): void {
  emit('select', nodeId)
}
</script>

<template>
  <div class="concept-graph">
    <svg
      :viewBox="`0 0 680 420`"
      preserveAspectRatio="xMidYMid meet"
      role="group"
      aria-label="Concept relationship map"
    >
      <g class="graph-edges" aria-hidden="true">
        <line
          v-for="edge in renderedEdges"
          :key="edge.key"
          class="graph-edge"
          :class="{ 'is-active': edge.active }"
          :x1="edge.x1"
          :y1="edge.y1"
          :x2="edge.x2"
          :y2="edge.y2"
        />
      </g>

      <g
        v-for="node in nodes"
        :key="node.id"
        class="graph-node"
        :class="{ 'is-selected': node.id === selectedId }"
        role="button"
        tabindex="0"
        :aria-label="`${node.label} concept`"
        :aria-pressed="node.id === selectedId"
        @click="handleSelect(node.id)"
        @keydown.enter.prevent="handleSelect(node.id)"
        @keydown.space.prevent="handleSelect(node.id)"
      >
        <title>{{ node.label }}</title>
        <circle class="graph-node__circle" :cx="node.x" :cy="node.y" :r="NODE_RADIUS" />
        <text class="graph-node__label" :x="node.x" :y="node.y" text-anchor="middle">
          <tspan
            v-for="(line, index) in wrapLabel(node.label)"
            :key="index"
            :x="node.x"
            :dy="index === 0 ? firstLineOffset(node.label) : 17"
          >
            {{ line }}
          </tspan>
        </text>
      </g>
    </svg>
  </div>
</template>

<style scoped>
.concept-graph {
  flex: 1;
  min-height: 280px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4px 16px 0;
  background-color: #fbfcff;
  background-image:
    radial-gradient(circle at 50% 46%, rgba(99, 102, 241, 0.055), transparent 56%),
    radial-gradient(#dfe6f2 1px, transparent 1px);
  background-size:
    100% 100%,
    22px 22px;
  background-position: center;
}

.concept-graph svg {
  width: 100%;
  height: 100%;
  max-height: 460px;
  overflow: visible;
  animation: graph-in 0.4s ease both;
}

.graph-edge {
  stroke: #cbd5e1;
  stroke-width: 1.6;
  stroke-linecap: round;
  transition:
    stroke 0.2s ease,
    stroke-width 0.2s ease;
}

.graph-edge.is-active {
  stroke: #a5b4fc;
  stroke-width: 2.6;
}

.graph-node {
  cursor: pointer;
  outline: none;
}

.graph-node__circle {
  fill: #ffffff;
  stroke: #cfd8e6;
  stroke-width: 2;
  filter: drop-shadow(0 6px 14px rgba(15, 23, 42, 0.09));
  transition:
    fill 0.18s ease,
    stroke 0.18s ease,
    stroke-width 0.18s ease,
    filter 0.18s ease;
}

.graph-node:hover .graph-node__circle {
  fill: #f5f3ff;
  stroke: var(--accent);
}

.graph-node:focus-visible .graph-node__circle {
  stroke: var(--accent);
  stroke-width: 3;
}

.graph-node.is-selected .graph-node__circle {
  fill: var(--accent);
  stroke: #c7d2fe;
  stroke-width: 6;
  filter: drop-shadow(0 10px 18px rgba(79, 70, 229, 0.32));
}

.graph-node__label {
  font-family: var(--font-sans);
  font-size: 13px;
  font-weight: 600;
  fill: #334155;
  pointer-events: none;
  user-select: none;
  transition: fill 0.18s ease;
}

.graph-node:hover .graph-node__label {
  fill: var(--accent-strong);
}

.graph-node.is-selected .graph-node__label {
  fill: #ffffff;
}

@keyframes graph-in {
  from {
    opacity: 0;
    transform: scale(0.98);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}
</style>
