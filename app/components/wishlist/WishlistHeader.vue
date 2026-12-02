<script setup lang="ts">
import { GIFT_BACKDROP_BOX, WISHLIST_THEME, giftArt } from '../../../utils/giftArt'

defineEmits<{ add: [] }>()

const art = giftArt()
const theme = WISHLIST_THEME
</script>

<template>
  <div
    class="relative isolate w-full rounded-3xl p-3.5 text-white"
    :style="{ boxShadow: `0 10px 22px -8px ${theme.to}b3, 0 4px 10px -4px ${theme.from}80` }"
    data-wishlist-header
  >
    <!-- The panel's colour, with the gift large and blurred behind everything. The blur
         is an SVG filter, as iOS can cut a CSS one off in a visible rectangle. -->
    <div
      class="wishlist-theme-fade pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-3xl"
      :style="{ background: `linear-gradient(135deg, ${theme.from}, ${theme.to})` }"
      aria-hidden="true"
    >
      <svg
        class="absolute right-[8.33%] top-1/2 h-[150%] w-1/3 -translate-y-1/2 opacity-35"
        :viewBox="GIFT_BACKDROP_BOX"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <filter id="wishlist-gift-blur" x="-15%" y="-15%" width="130%" height="130%">
            <feGaussianBlur stdDeviation="2.5" />
          </filter>
        </defs>
        <g filter="url(#wishlist-gift-blur)" v-html="art" />
      </svg>
      <div class="wishlist-shimmer absolute inset-0" />
    </div>
    <!-- The gift again, crisp, reaching past the top and right edge of the panel, with a
         shadow. The text and button below are above it. -->
    <svg
      class="wishlist-gift pointer-events-none absolute bottom-0 right-[2px] h-[84%] w-full overflow-visible"
      viewBox="0 0 240 140"
      preserveAspectRatio="xMaxYMax meet"
      aria-hidden="true"
    >
      <defs>
        <filter id="wishlist-gift-shadow" x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#000" flood-opacity="0.4" />
        </filter>
      </defs>
      <g filter="url(#wishlist-gift-shadow)" v-html="art" />
    </svg>

    <!-- The same two rows as the month selector's panel, so the two are the same height:
         the heading, then a row as tall as its buttons -->
    <div class="relative">
      <h1 class="text-3xl font-extrabold leading-tight tracking-tight text-white drop-shadow-sm">
        Wishlist
      </h1>
    </div>

    <div class="relative mt-2 flex items-center gap-2">
      <UButton
        color="neutral"
        variant="ghost"
        size="sm"
        class="shrink-0 gap-1 whitespace-nowrap rounded-full bg-white px-3 font-bold hover:bg-white/90"
        :style="{ color: theme.to }"
        @click="$emit('add')"
      >
        <UIcon name="heroicons:plus" class="size-4 shrink-0" aria-hidden="true" />
        Add item
      </UButton>
      <p class="min-w-0 truncate text-[13px] font-medium leading-tight text-white/90">
        Plan for your next purchase
      </p>
    </div>
  </div>
</template>

<style scoped>
.wishlist-theme-fade {
  animation: wishlist-theme-fade 0.45s ease-out;
}

@keyframes wishlist-theme-fade {
  from { opacity: 0.35; }
  to { opacity: 1; }
}

/* One pass of light, then a pause, like the month panel's */
.wishlist-shimmer {
  background-image: linear-gradient(110deg, transparent 30%, rgb(255 255 255 / 0.2) 50%, transparent 70%);
  transform: translateX(-100%);
  animation: wishlist-shimmer 4.4s ease-in-out infinite;
}

@keyframes wishlist-shimmer {
  0% { transform: translateX(-100%); }
  27.27%, 100% { transform: translateX(100%); }
}

/* Like the month plants: the gift grows in, then sways */
.wishlist-gift {
  transform-origin: 85% 100%;
  animation:
    wishlist-gift-grow 0.7s cubic-bezier(0.3, 1.4, 0.6, 1) both,
    wishlist-gift-sway 7s 0.7s ease-in-out infinite;
}

@keyframes wishlist-gift-grow {
  from { opacity: 0; transform: scale(0.6, 0.3); }
  to { opacity: 1; transform: scale(1); }
}

/* Starts and ends upright, where the grow-in leaves off, so it takes over without a jump */
@keyframes wishlist-gift-sway {
  0%, 100% { transform: rotate(0deg); }
  25% { transform: rotate(3.5deg); }
  75% { transform: rotate(-3.5deg); }
}

@media (prefers-reduced-motion: reduce) {
  .wishlist-theme-fade, .wishlist-gift, .wishlist-shimmer { animation: none; }
}
</style>
