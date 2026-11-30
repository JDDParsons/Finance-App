<script setup lang="ts">
import { nearestSlide } from '../../../utils/carousel'

// One label for each card in the slot, in order
defineProps<{
  labels: string[]
}>()

const track = ref<HTMLElement>()
const current = ref(0)

const slideOffsets = () => Array.from(track.value?.children ?? [], slide => (slide as HTMLElement).offsetLeft)

function onScroll() {
  if (track.value) current.value = nearestSlide(slideOffsets(), track.value.scrollLeft)
}

function show(index: number) {
  const offsets = slideOffsets()
  if (offsets[index] === undefined) return
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  track.value?.scrollTo({ left: offsets[index] - offsets[0]!, behavior: reducedMotion ? 'auto' : 'smooth' })
}
</script>

<template>
  <!-- Swiped through on mobile and tablet; side by side on desktop -->
  <div class="min-w-0">
    <!-- The browser's own scrolling, so swipes feel native and taps still reach the
         charts. It runs to the screen's edges, with room around the cards' shadows;
         the gap is wider than the side padding, so the next card stays out of sight. -->
    <div
      ref="track"
      class="-mx-4 -my-3 flex snap-x snap-mandatory gap-5 overflow-x-auto overscroll-x-contain px-4 py-3 [scrollbar-width:none] sm:-mx-6 sm:gap-7 sm:px-6 lg:m-0 lg:grid lg:grid-cols-2 xl:grid-cols-3 lg:gap-3 lg:overflow-visible lg:p-0 [&::-webkit-scrollbar]:hidden [&>*]:w-full [&>*]:shrink-0 [&>*]:snap-center [&>*]:snap-always"
      @scroll.passive="onScroll"
    >
      <slot />
    </div>

    <div class="mt-2 flex justify-center lg:hidden">
      <button
        v-for="(label, index) in labels"
        :key="label"
        type="button"
        class="group cursor-pointer p-1.5 focus:outline-none"
        :aria-label="`Show ${label}`"
        :aria-current="index === current ? 'true' : undefined"
        @click="show(index)"
      >
        <span
          class="block h-2 rounded-full transition-all group-focus-visible:ring-2 group-focus-visible:ring-green-500"
          :class="index === current ? 'w-6 bg-linear-to-r from-green-500 to-emerald-700' : 'w-2 bg-gray-500/30'"
        />
      </button>
    </div>
  </div>
</template>
