<script setup lang="ts">
import { describeRemaining } from '../../../utils/remainingFunds'

const props = defineProps<{
  income: number
  expenses: number
  monthName: string
  firstName?: string | null
  loading?: boolean
}>()

const remaining = computed(() => describeRemaining(props))

// Green on white, or the warning amber on white while overspent. In dark mode the card
// is dark with lighter green, or lighter amber, text. The tree and the text are filled
// with a gradient from the card's --tone-from to --tone-to, like the gauge's arcs (their
// colours, a little deeper at the start on white so that the text stays readable).
const toneGradientText = 'bg-linear-to-r from-(--tone-from) to-(--tone-to) bg-clip-text text-transparent'
const overspent = computed(() => !props.loading && remaining.value.isOverspent)
</script>

<template>
  <div
    class="relative isolate overflow-hidden rounded-2xl bg-white p-5 shadow-lg ring-1 transition-colors dark:bg-gray-900"
    :class="overspent
      ? 'text-amber-600 shadow-amber-500/25 ring-amber-500/25 [--tone-from:#f59e0b] [--tone-to:#ea580c] dark:text-amber-400 dark:ring-amber-400/25 dark:[--tone-from:#fbbf24]'
      : 'text-green-700 shadow-emerald-600/20 ring-green-600/15 [--tone-from:#22c55e] [--tone-to:#047857] dark:text-green-400 dark:ring-green-400/20 dark:[--tone-from:#4ade80] dark:[--tone-to:#059669]'"
  >
    <!-- A faint tint behind the tree. A gradient over the whole card, because iOS
         can cut a blur filter off in a visible rectangle. -->
    <div
      class="pointer-events-none absolute inset-0 -z-10"
      :class="overspent
        ? 'bg-[radial-gradient(circle_at_15%_100%,rgb(245_158_11/0.1),transparent_55%)]'
        : 'bg-[radial-gradient(circle_at_15%_100%,rgb(34_197_94/0.09),transparent_55%)]'"
    />
    <!-- Small enough to stay out from behind the text, which it would hide. Filled with
         the same gradient as the text beside it. -->
    <HomeMoneyTree gradient class="pointer-events-none absolute bottom-0 left-2 -z-10 h-28 max-[359px]:h-20" />

    <!-- Says that the card opens something -->
    <UIcon name="heroicons:chevron-right-20-solid" class="absolute right-3 top-3 size-5 text-gray-400" aria-hidden="true" />

    <!-- Above the tree, so it can use the full width -->
    <HomeGreeting class="mb-3 pr-6" :first-name="firstName" />

    <!-- Kept clear of the tree on the left, with the amount to its right -->
    <div class="flex min-h-24 flex-col items-end justify-center pl-28 text-right">
      <p class="text-sm font-semibold opacity-90" :class="toneGradientText">{{ remaining.label }}</p>
      <USkeleton v-if="loading" class="mt-2 h-10 w-36" :class="overspent ? 'bg-amber-500/20' : 'bg-green-600/15 dark:bg-green-400/15'" />
      <p v-else class="text-4xl font-extrabold tracking-tight tabular-nums sm:text-5xl" :class="toneGradientText">
        <HomeCountUpAmount :amount="remaining.amount" />
      </p>
    </div>
  </div>
</template>
