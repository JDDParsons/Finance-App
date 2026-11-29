<script setup lang="ts">
// A whole-dollar figure that counts towards its new value when it changes. The
// Remaining card and the gauge totals both use it, so they move together.
import { countUpValue, formatWholeDollars } from '../../../utils/remainingFunds'

const COUNT_UP_MS = 1100

// null while the figure is not known yet.
const props = defineProps<{ amount: number | null }>()

// The figure on screen.
const shownAmount = ref(0)
let frame: number | undefined

function stopCounting() {
  if (frame !== undefined) cancelAnimationFrame(frame)
  frame = undefined
}

function countTo(target: number) {
  stopCounting()
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    shownAmount.value = target
    return
  }

  const from = shownAmount.value
  let startedAt: number | undefined
  const step = (now: number) => {
    startedAt ??= now
    const progress = (now - startedAt) / COUNT_UP_MS
    shownAmount.value = countUpValue(from, target, progress)
    frame = progress < 1 ? requestAnimationFrame(step) : undefined
  }
  frame = requestAnimationFrame(step)
}

onMounted(() => {
  watch(
    () => props.amount,
    (amount) => { if (amount !== null) countTo(amount) },
    { immediate: true },
  )
})

onUnmounted(stopCounting)
</script>

<template>
  <span>
    <span aria-hidden="true">{{ formatWholeDollars(shownAmount) }}</span>
    <!-- Screen readers get the final figure, not each step of the count -->
    <span class="sr-only">{{ formatWholeDollars(amount ?? 0) }}</span>
  </span>
</template>
