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

// Green on white, or orange on white while overspent. In dark mode the card is dark
// with lighter green, or lighter orange, text.
const overspent = computed(() => !props.loading && remaining.value.isOverspent)
</script>

<template>
  <div
    class="relative isolate overflow-hidden rounded-2xl bg-white p-5 shadow-lg ring-1 transition-colors dark:bg-gray-900"
    :class="overspent
      ? 'text-orange-600 shadow-orange-600/20 ring-orange-500/20 dark:text-orange-400 dark:ring-orange-400/25'
      : 'text-green-700 shadow-emerald-600/20 ring-green-600/15 dark:text-green-400 dark:ring-green-400/20'"
  >
    <!-- A soft tint behind the tree. A gradient over the whole card, because iOS
         can cut a blur filter off in a visible rectangle. -->
    <div
      class="pointer-events-none absolute inset-0 -z-10"
      :class="overspent
        ? 'bg-[radial-gradient(circle_at_15%_100%,rgb(249_115_22/0.14),transparent_55%)]'
        : 'bg-[radial-gradient(circle_at_15%_100%,rgb(34_197_94/0.16),transparent_55%)]'"
    />
    <!-- Small enough to stay out from behind the text, which it would hide -->
    <HomeMoneyTree
      class="pointer-events-none absolute bottom-0 left-2 -z-10 h-28 max-[359px]:h-20"
      :class="overspent ? 'text-orange-500 dark:text-orange-400' : 'text-green-600 dark:text-green-500'"
    />

    <!-- Above the tree, so it can use the full width -->
    <HomeGreeting class="mb-3" :first-name="firstName" />

    <!-- Kept clear of the tree on the left, with the amount to its right -->
    <div class="flex min-h-24 flex-col items-end justify-center pl-28 text-right">
      <p class="text-sm font-semibold opacity-90">{{ remaining.label }}</p>
      <USkeleton v-if="loading" class="mt-2 h-10 w-36" :class="overspent ? 'bg-orange-500/20' : 'bg-green-600/15 dark:bg-green-400/15'" />
      <p v-else class="text-4xl font-extrabold tracking-tight tabular-nums sm:text-5xl">
        <HomeCountUpAmount :amount="remaining.amount" />
      </p>
    </div>
  </div>
</template>
