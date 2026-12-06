<script setup lang="ts">
import { useFinanceStore } from '~/stores/finance'
import { latestMonth, monthAbbreviation, monthPickerLabel, monthStrip, olderStripEnd, stripEndFor, type Month } from '../../utils/monthNavigation'
import { monthSlideDirection, slideInMonth } from '../../utils/monthSlide'
import { plantArt } from '../../utils/monthArt'
import { monthTheme } from '../../utils/monthTheme'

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

// The strip shows 6 months, the newest ones until it is scrolled back. Scrolling
// back is remembered as where the strip ends, and null means the newest months.
const scrolledEnd = shallowRef<Month | null>(null)
const latest = computed(() => latestMonth(store.availableMonths, now.value))
const stripEnd = computed(() => scrolledEnd.value ?? latest.value)
const strip = computed(() => monthStrip(store.availableMonths, stripEnd.value, now.value))
const older = computed(() => olderStripEnd(store.availableMonths, stripEnd.value, now.value))
const currentMonth = computed(() => ({ year: now.value.getFullYear(), month: now.value.getMonth() + 1 }))
// The way back to the current month is a button of its own while the strip does not show it
const currentInStrip = computed(() => strip.value.some(m => m.year === currentMonth.value.year && m.month === currentMonth.value.month))
const isShown = (month: Month) => month.year === shown.value.year && month.month === shown.value.month

function scrollBack() {
  if (older.value) scrolledEnd.value = older.value
}

function goToCurrent() {
  scrolledEnd.value = null
  void select(currentMonth.value)
}

// A month chosen elsewhere, or when the app opens on a saved month, is brought into the strip
watch(() => shown.value.year * 12 + shown.value.month, () => {
  const end = stripEndFor(shown.value, stripEnd.value, store.availableMonths, now.value)
  scrolledEnd.value = end.year === latest.value.year && end.month === latest.value.month ? null : end
}, { immediate: true })

// The panel's colour and plant follow the month shown
const theme = computed(() => monthTheme(shown.value.month))
const art = computed(() => plantArt(theme.value.plant))

// The same plant again, large and blurred, behind everything, centred on the line
// between the third and fourth quarters of the panel. The drawing sits to the right of its box, so the box is
// fitted to the drawing to centre it.
const backdropArt = useTemplateRef<SVGGElement>('backdropArt')
const backdropBox = ref('0 0 240 140')
const BACKDROP_MARGIN = 8

function fitBackdrop() {
  const box = backdropArt.value?.getBBox()
  if (!box || !box.width || !box.height) return
  backdropBox.value = [box.x - BACKDROP_MARGIN, box.y - BACKDROP_MARGIN, box.width + 2 * BACKDROP_MARGIN, box.height + 2 * BACKDROP_MARGIN].map(Math.round).join(' ')
}

watch(art, fitBackdrop, { flush: 'post' })
onMounted(fitBackdrop)

// Soft white buttons that read on any month's colour
const pillClass = 'bg-white/35 text-white hover:bg-white/45 disabled:opacity-40'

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
  <div
    class="relative isolate w-full rounded-3xl p-3.5 text-white"
    :style="{ boxShadow: `0 10px 22px -8px ${theme.to}b3, 0 4px 10px -4px ${theme.from}80` }"
    :data-month-theme="theme.plant"
  >
    <!-- Each month fades in its own colour, with its plant large and blurred behind
         everything, centred between the third and fourth quarters of the panel. The blur is an SVG filter, as iOS can cut a CSS one off in a
         visible rectangle. -->
    <div
      :key="shown.month"
      class="month-theme-fade pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-3xl"
      :style="{ background: `linear-gradient(135deg, ${theme.from}, ${theme.to})` }"
      aria-hidden="true"
    >
      <svg
        class="absolute right-[8.33%] top-1/2 h-[190%] w-1/3 -translate-y-1/2 opacity-35"
        :viewBox="backdropBox"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <filter id="month-plant-blur" x="-15%" y="-15%" width="130%" height="130%">
            <feGaussianBlur stdDeviation="2.5" />
          </filter>
        </defs>
        <g ref="backdropArt" filter="url(#month-plant-blur)" v-html="art" />
      </svg>
      <!-- The band of light that now and then crosses the cash flow summary's card
           (card-shimmer, in main.css), in white here, as the panel is coloured, and quicker -->
      <div class="month-shimmer absolute inset-0" />
    </div>
    <!-- The plant is not clipped to the panel: it reaches past its top and right edge,
         with a shadow. The shadow is an SVG filter, as iOS can cut a CSS one off in a
         visible rectangle. The text and buttons below are above it. -->
    <svg
      :key="shown.month"
      class="month-plant pointer-events-none absolute bottom-0 right-[2px] h-[108%] w-full overflow-visible"
      viewBox="0 0 240 140"
      preserveAspectRatio="xMaxYMax meet"
      aria-hidden="true"
    >
      <defs>
        <filter id="month-plant-shadow" x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#000" flood-opacity="0.4" />
        </filter>
      </defs>
      <g filter="url(#month-plant-shadow)" v-html="art" />
    </svg>
    <!-- The month heads the page -->
    <div class="relative">
      <!-- The month slides, and its parent is clipped meanwhile, so it has one of its own -->
      <div class="min-w-0">
        <h2
          ref="heading"
          class="text-3xl font-extrabold leading-tight tracking-tight text-white drop-shadow-sm"
          :class="{ 'motion-safe:animate-pulse': pending }"
          aria-live="polite"
        >
          {{ monthPickerLabel(shown, now) }}
        </h2>
      </div>
    </div>

    <!-- The last 3 months, each a button with its first three letters. The arrow scrolls
         back a page; the white button then takes the way back to the current month.
         The row is only as wide as its buttons, which leaves the plant on the right clear. -->
    <div class="relative mt-2 flex items-center w-fit max-w-[58%] gap-1" role="group" aria-label="Month">
      <UButton
        color="neutral"
        variant="ghost"
        size="sm"
        :class="[pillClass, 'size-8 shrink-0 justify-center rounded-full p-0']"
        :disabled="!older"
        aria-label="Earlier months"
        @click="scrollBack"
      >
        <UIcon name="heroicons:chevron-left" class="size-4 shrink-0" aria-hidden="true" />
      </UButton>
      <button
        v-for="month in strip"
        :key="`${month.year}-${month.month}`"
        type="button"
        class="h-8 shrink-0 cursor-pointer rounded-full px-2.5 text-xs font-bold transition-colors disabled:cursor-default"
        :class="isShown(month) ? 'bg-white' : month.enabled ? 'bg-white/35 text-white hover:bg-white/45' : 'bg-white/15 text-white/50'"
        :style="isShown(month) ? { color: theme.to } : undefined"
        :disabled="!month.enabled"
        :aria-label="monthPickerLabel(month, now)"
        :aria-pressed="isShown(month)"
        @click="select(month)"
      >
        {{ month.abbreviation }}
      </button>
      <!-- Not shown while the strip has the current month in it -->
      <UButton
        v-if="!currentInStrip"
        color="neutral"
        variant="ghost"
        size="sm"
        class="h-8 shrink-0 gap-0.5 whitespace-nowrap rounded-full bg-white pl-2.5 pr-1.5 font-bold hover:bg-white/90"
        :style="{ color: theme.to }"
        aria-label="Go to current month"
        @click="goToCurrent"
      >
        {{ monthAbbreviation(currentMonth) }}
        <UIcon name="heroicons:chevron-right" class="size-4 shrink-0" aria-hidden="true" />
      </UButton>
    </div>
    <p v-if="selectionError" class="relative mt-2 rounded-lg bg-black/30 px-2 py-1 text-xs font-medium text-white" role="alert">
      {{ selectionError }}
    </p>
  </div>
</template>

<style scoped>
.month-theme-fade {
  animation: month-theme-fade 0.45s ease-out;
}

@keyframes month-theme-fade {
  from { opacity: 0.35; }
  to { opacity: 1; }
}

/* One pass of light, then a pause, as on the cash flow summary's card but much
   quicker: the pass takes 1.2s instead of 4.8s, and the pause between passes is the
   same 3.2s. It is off the panel at rest, so nothing shows without the animation. */
.month-shimmer {
  background-image: linear-gradient(110deg, transparent 30%, rgb(255 255 255 / 0.2) 50%, transparent 70%);
  transform: translateX(-100%);
  animation: month-shimmer 4.4s ease-in-out infinite;
}

@keyframes month-shimmer {
  0% { transform: translateX(-100%); }
  /* 1.2s of the 4.4s */
  27.27%, 100% { transform: translateX(100%); }
}

/* Like the money tree on Home: the plant grows in, then sways */
.month-plant {
  transform-origin: 85% 100%;
  animation:
    month-plant-grow 0.7s cubic-bezier(0.3, 1.4, 0.6, 1) both,
    month-plant-sway 7s 0.7s ease-in-out infinite;
}

@keyframes month-plant-grow {
  from { opacity: 0; transform: scale(0.6, 0.3); }
  to { opacity: 1; transform: scale(1); }
}

/* Starts and ends upright, where the grow-in leaves off, so it takes over without a jump */
@keyframes month-plant-sway {
  0%, 100% { transform: rotate(0deg); }
  25% { transform: rotate(3.5deg); }
  75% { transform: rotate(-3.5deg); }
}

@media (prefers-reduced-motion: reduce) {
  .month-theme-fade, .month-plant, .month-shimmer { animation: none; }
}
</style>
