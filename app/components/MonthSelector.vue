<script setup lang="ts">
import { useFinanceStore } from '~/stores/finance'
import { adjacentMonth, monthPickerLabel, currentMonthTarget, type Month } from '../../utils/monthNavigation'
import { monthSlideDirection, slideInMonth } from '../../utils/monthSlide'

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
const current = computed(() => currentMonthTarget(shown.value, now.value))

// The name slides in as soon as it changes. The page below follows when the new
// month's data arrives, which can be later. Watching a number means a refresh of
// the same month does not slide again. Only a month picked here slides: the app
// also switches to the saved month while it launches, behind the splash screen.
// A slide then is the likely cause of a doubled header in the installed iOS app,
// seen only after launching on another month.
let pickedMonthKey: number | null = null
const heading = useTemplateRef('heading')
const monthKey = ({ year, month }: Month) => year * 12 + month - 1
const toMonth = (key: number) => ({ year: Math.floor(key / 12), month: (key % 12) + 1 })

watch(() => monthKey(shown.value), (to, from) => {
  if (to === pickedMonthKey && heading.value) slideInMonth([heading.value], monthSlideDirection(toMonth(from), toMonth(to)))
}, { flush: 'post' })

watch(() => monthKey(store.selectedMonth), (to, from) => {
  if (to !== pickedMonthKey) return
  slideInMonth(document.querySelectorAll('[data-month-content]'), monthSlideDirection(toMonth(from), toMonth(to)))
}, { flush: 'post' })

async function select(target: Month | null) {
  if (!target) return
  selectionError.value = null
  pickedMonthKey = monthKey(target)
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
  <div class="w-full">
    <!-- The month heads the page, in a row with the profile avatar -->
    <div class="flex items-center justify-between gap-3">
      <!-- The month slides, and its parent is clipped meanwhile, so it has one of its own -->
      <div class="min-w-0 flex-1">
        <h2
          ref="heading"
          class="text-3xl font-extrabold leading-tight tracking-tight text-highlighted"
          :class="{ 'motion-safe:animate-pulse': pending }"
          aria-live="polite"
        >
          {{ monthPickerLabel(shown, now) }}
        </h2>
      </div>
      <ProfileAvatar />
    </div>

    <div class="mt-2 flex items-center justify-between gap-1">
      <UButton
        color="neutral"
        variant="soft"
        size="sm"
        class="gap-0.5 whitespace-nowrap rounded-full pl-1.5 pr-2.5 disabled:opacity-30 max-[374px]:pl-0.5 max-[374px]:pr-1.5 max-[374px]:text-[11px]"
        :disabled="!previous"
        @click="select(previous)"
      >
        <UIcon name="heroicons:chevron-left" class="size-4 shrink-0" aria-hidden="true" />
        Previous month
      </UButton>
      <!-- The blue way back, faded while already on the current month -->
      <UButton
        color="info"
        variant="soft"
        size="sm"
        class="whitespace-nowrap rounded-full px-2.5 font-bold disabled:opacity-30 max-[374px]:px-1.5 max-[374px]:text-[11px]"
        :disabled="!current"
        @click="select(current)"
      >
        Current month
      </UButton>
      <UButton
        color="neutral"
        variant="soft"
        size="sm"
        class="gap-0.5 whitespace-nowrap rounded-full pl-2.5 pr-1.5 disabled:opacity-30 max-[374px]:pl-1.5 max-[374px]:pr-0.5 max-[374px]:text-[11px]"
        :disabled="!next"
        @click="select(next)"
      >
        Next month
        <UIcon name="heroicons:chevron-right" class="size-4 shrink-0" aria-hidden="true" />
      </UButton>
    </div>
    <p v-if="selectionError" class="mt-1 text-xs text-red-600 dark:text-red-400" role="alert">
      {{ selectionError }}
    </p>
  </div>
</template>
