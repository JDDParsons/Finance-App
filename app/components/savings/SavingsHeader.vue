<script setup lang="ts">
import { COIN_BACKDROP_BOX, SAVINGS_THEME, coinArt } from '../../../utils/coinArt'

const art = coinArt()
const theme = SAVINGS_THEME
</script>

<template>
  <div
    class="relative isolate w-full rounded-3xl p-3.5 text-white"
    :style="{ boxShadow: `0 10px 22px -8px ${theme.to}b3, 0 4px 10px -4px ${theme.from}80` }"
    data-savings-header
  >
    <!-- The panel's gold, with the coins large and blurred behind everything. The blur
         is an SVG filter, as iOS can cut a CSS one off in a visible rectangle. -->
    <div
      class="savings-theme-fade pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-3xl"
      :style="{ background: `linear-gradient(135deg, ${theme.from}, ${theme.to})` }"
      aria-hidden="true"
    >
      <svg
        class="absolute right-[8.33%] top-1/2 h-[150%] w-1/3 -translate-y-1/2 opacity-35"
        :viewBox="COIN_BACKDROP_BOX"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <filter id="savings-coins-blur" x="-15%" y="-15%" width="130%" height="130%">
            <feGaussianBlur stdDeviation="2.5" />
          </filter>
        </defs>
        <g filter="url(#savings-coins-blur)" v-html="art" />
      </svg>
      <div class="savings-shimmer absolute inset-0" />
    </div>
    <!-- The coins again, crisp, in front of the panel, with a shadow -->
    <svg
      class="savings-coins pointer-events-none absolute bottom-0 right-[2px] h-[96%] w-full overflow-visible"
      viewBox="0 0 240 140"
      preserveAspectRatio="xMaxYMax meet"
      aria-hidden="true"
    >
      <defs>
        <filter id="savings-coins-shadow" x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#000" flood-opacity="0.4" />
        </filter>
      </defs>
      <g filter="url(#savings-coins-shadow)" v-html="art" />
    </svg>

    <!-- The same two rows as the other header panels, so they are the same height: the
         heading, then a row as tall as their small buttons -->
    <div class="relative">
      <h1 class="text-3xl font-extrabold leading-tight tracking-tight text-white drop-shadow-sm">
        Savings
      </h1>
    </div>

    <div class="relative mt-2 flex h-7 items-center">
      <p class="min-w-0 truncate text-[13px] font-medium leading-tight text-white/90">
        What you kept each month
      </p>
    </div>
  </div>
</template>

<style scoped>
.savings-theme-fade {
  animation: savings-theme-fade 0.45s ease-out;
}

@keyframes savings-theme-fade {
  from { opacity: 0.35; }
  to { opacity: 1; }
}

/* One pass of light, then a pause, like the month panel's */
.savings-shimmer {
  background-image: linear-gradient(110deg, transparent 30%, rgb(255 255 255 / 0.2) 50%, transparent 70%);
  transform: translateX(-100%);
  animation: savings-shimmer 4.4s ease-in-out infinite;
}

@keyframes savings-shimmer {
  0% { transform: translateX(-100%); }
  27.27%, 100% { transform: translateX(100%); }
}

/* Like the month plants: the coins grow in, then sway, only slightly, as stacks do */
.savings-coins {
  transform-origin: 85% 100%;
  animation:
    savings-coins-grow 0.7s cubic-bezier(0.3, 1.4, 0.6, 1) both,
    savings-coins-sway 7s 0.7s ease-in-out infinite;
}

@keyframes savings-coins-grow {
  from { opacity: 0; transform: scale(0.6, 0.3); }
  to { opacity: 1; transform: scale(1); }
}

@keyframes savings-coins-sway {
  0%, 100% { transform: rotate(0deg); }
  25% { transform: rotate(1.5deg); }
  75% { transform: rotate(-1.5deg); }
}

@media (prefers-reduced-motion: reduce) {
  .savings-theme-fade, .savings-coins, .savings-shimmer { animation: none; }
}
</style>
