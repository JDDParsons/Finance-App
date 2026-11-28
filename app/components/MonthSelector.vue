<script setup lang="ts">
import { useFinanceStore } from '~/stores/finance'
import { adjacentMonth, monthPickerLabel, otherMonthNotice, type Month } from '../../utils/monthNavigation'

const store = useFinanceStore()
const appData = useAppData()
const selectionError = ref<string | null>(null)

// A month being loaded. It is shown at once, so that tapping again moves on from
// it. Shallow, so that the object can be compared with the one asked for.
const pending = shallowRef<Month | null>(null)
const shown = computed(() => pending.value ?? store.selectedMonth)

// The app can stay open into a new month, so "now" is read again on return.
const now = ref(new Date())
const refresh = () => { now.value = new Date() }
let timer: ReturnType<typeof setInterval> | undefined

onMounted(() => {
  timer = setInterval(refresh, 60_000)
  document.addEventListener('visibilitychange', refresh)
})

onUnmounted(() => {
  clearInterval(timer)
  document.removeEventListener('visibilitychange', refresh)
})

const previous = computed(() => adjacentMonth(store.availableMonths, shown.value, -1, now.value))
const next = computed(() => adjacentMonth(store.availableMonths, shown.value, 1, now.value))
const notice = computed(() => otherMonthNotice(shown.value, now.value))

async function select(target: Month | null) {
  if (!target) return
  selectionError.value = null
  pending.value = target
  try {
    await appData.selectMonth(target.year, target.month)
  } catch (error: any) {
    if (pending.value === target) selectionError.value = error?.message || 'Could not load that month.'
  } finally {
    if (pending.value === target) pending.value = null
  }
}
</script>

<template>
  <!-- data-month-picker lets the sync notice make room for itself (see main.css) -->
  <div data-month-picker class="w-full">
    <!-- The month heads the page; on another month, a way back sits beside it -->
    <div class="flex min-h-10 items-center justify-between gap-3 max-[359px]:gap-2">
      <h2
        class="min-w-0 text-3xl max-[359px]:text-2xl font-extrabold leading-tight tracking-tight text-highlighted"
        :class="{ 'motion-safe:animate-pulse': pending }"
        aria-live="polite"
      >
        {{ monthPickerLabel(shown, now) }}
      </h2>
      <button
        v-if="notice"
        type="button"
        class="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-yellow-300 py-1.5 pl-2.5 pr-3.5 text-left text-xs leading-tight text-yellow-950 shadow-sm transition-colors active:bg-yellow-400 max-[359px]:pl-2 max-[359px]:pr-2.5 max-[359px]:text-[11px]"
        @click="select(notice.current)"
      >
        <UIcon name="heroicons:exclamation-triangle-solid" class="size-5 shrink-0 max-[359px]:size-4" aria-hidden="true" />
        <span class="flex flex-col">
          <span class="font-medium">{{ notice.message }}</span>
          <span class="font-bold underline">{{ notice.action }}</span>
        </span>
      </button>
    </div>

    <div class="mt-2 flex items-center gap-2">
      <UButton
        color="neutral"
        variant="soft"
        size="sm"
        class="rounded-full pl-2 pr-3 disabled:opacity-30"
        :disabled="!previous"
        aria-label="Previous month"
        @click="select(previous)"
      >
        <UIcon name="heroicons:chevron-left" class="size-4" aria-hidden="true" />
        Previous
      </UButton>
      <UButton
        color="neutral"
        variant="soft"
        size="sm"
        class="rounded-full pl-3 pr-2 disabled:opacity-30"
        :disabled="!next"
        aria-label="Next month"
        @click="select(next)"
      >
        Next
        <UIcon name="heroicons:chevron-right" class="size-4" aria-hidden="true" />
      </UButton>
    </div>
    <p v-if="selectionError" class="mt-1 text-xs text-red-600 dark:text-red-400" role="alert">
      {{ selectionError }}
    </p>
  </div>
</template>
