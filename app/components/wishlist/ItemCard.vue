<script setup lang="ts">
import { itemFigureLines, type ItemFigures } from '../../../utils/wishlistFigures'
import type { WishlistItem } from '../../../utils/wishlist'

// One wishlist item: what it costs and what that means next to recent savings
const props = defineProps<{
  item: WishlistItem
  figures: ItemFigures
}>()

const emit = defineEmits<{
  edit: []
  bought: []
  drop: []
  restore: []
}>()

const { budgetIcon } = useBudgetIcon()
const currency = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' })

const icon = computed(() => props.item.icon ?? budgetIcon(props.item.name))
const lines = computed(() => itemFigureLines(props.figures))
const isConsidering = computed(() => props.item.status === 'considering')
</script>

<template>
  <article
    class="rounded-2xl bg-default p-3.5 shadow-lg ring-1 ring-black/5 dark:ring-white/10"
    :data-wishlist-item="item.id"
  >
    <div class="flex items-start gap-3">
      <span
        class="flex size-11 shrink-0 items-center justify-center rounded-full text-white shadow-sm"
        :style="{ backgroundColor: item.color }"
        aria-hidden="true"
      >
        <UIcon :name="icon" class="size-6" />
      </span>

      <button
        type="button"
        class="min-w-0 flex-1 cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-500"
        :aria-label="`Edit ${item.name}`"
        @click="emit('edit')"
      >
        <span class="block truncate text-lg font-extrabold leading-tight">{{ item.name }}</span>
        <span class="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span class="text-base font-bold tabular-nums">{{ currency.format(item.amount) }}</span>
          <span
            class="inline-flex items-center gap-1 rounded-full bg-gray-500/10 px-2 py-0.5 text-xs font-semibold text-muted"
          >
            <UIcon
              :name="item.visibility === 'personal' ? 'heroicons-solid:lock-closed' : 'heroicons-solid:user-group'"
              class="size-3.5"
              aria-hidden="true"
            />
            {{ item.visibility === 'personal' ? 'Just me' : 'Household' }}
          </span>
          <span
            v-if="item.sync_error"
            class="text-xs font-semibold text-red-600 dark:text-red-400"
          >Sync failed</span>
          <span
            v-else-if="item.pending_sync"
            class="text-xs font-semibold text-amber-600 dark:text-amber-400"
          >Waiting to sync</span>
        </span>
      </button>
    </div>

    <ul v-if="isConsidering" class="mt-3 space-y-0.5 text-sm font-medium">
      <li v-for="line in lines" :key="line">{{ line }}</li>
    </ul>
    <p v-if="isConsidering" class="mt-1 text-xs text-muted">{{ figures.basis }}</p>
    <p v-if="item.sync_error" class="mt-1 text-xs text-red-600 dark:text-red-400">{{ item.sync_error }}</p>

    <div class="mt-3 flex flex-wrap gap-2">
      <template v-if="isConsidering">
        <UButton size="sm" class="rounded-full" icon="heroicons-solid:check" @click="emit('bought')">
          Mark bought
        </UButton>
        <UButton size="sm" color="neutral" variant="soft" class="rounded-full" @click="emit('drop')">
          Drop
        </UButton>
      </template>
      <UButton v-else size="sm" color="neutral" variant="soft" class="rounded-full" @click="emit('restore')">
        Back to considering
      </UButton>
    </div>
  </article>
</template>
