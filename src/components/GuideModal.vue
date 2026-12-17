<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import { X } from 'lucide-vue-next'

const props = withDefaults(
  defineProps<{
    labelledBy: string
    saving?: boolean
  }>(),
  {
    saving: false,
  },
)

const emit = defineEmits<{
  close: []
}>()

function requestClose(): void {
  if (props.saving) return
  emit('close')
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    requestClose()
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <Teleport to="body">
    <div class="guide-overlay" role="presentation" @mousedown.self="requestClose">
      <div class="guide-dialog" role="dialog" aria-modal="true" :aria-labelledby="labelledBy">
        <button
          type="button"
          class="guide-dialog__close"
          aria-label="Close guide"
          :disabled="saving"
          @click="requestClose"
        >
          <X :size="18" />
        </button>
        <div class="guide-dialog__scroll">
          <slot />
        </div>
        <footer class="guide-dialog__footer">
          <slot name="footer" />
        </footer>
      </div>
    </div>
  </Teleport>
</template>
