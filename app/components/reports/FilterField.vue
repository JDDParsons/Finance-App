<script setup lang="ts">
// One filter of a custom report: a row that says what is chosen, and opens a sheet
// from the bottom where any number of choices can be ticked. Ticks apply at once.
const props = defineProps<{
  label: string
  icon: string
  /** What is shown while nothing is chosen, such as "All budgets". */
  allLabel: string
  options: Array<{ value: string, label: string, color?: string | null, icon?: string | null }>
  searchable?: boolean
}>()

const selected = defineModel<string[]>({ required: true })

const isOpen = ref(false)
const search = ref('')

watch(isOpen, () => { search.value = '' })

const shownOptions = computed(() => {
  const needle = search.value.trim().toLowerCase()
  return needle ? props.options.filter(option => option.label.toLowerCase().includes(needle)) : props.options
})

const summary = computed(() => {
  if (!selected.value.length) return props.allLabel
  return props.options.filter(option => selected.value.includes(option.value)).map(option => option.label).join(', ')
})

function toggle(value: string) {
  selected.value = selected.value.includes(value)
    ? selected.value.filter(item => item !== value)
    : [...selected.value, value]
}
</script>

<template>
  <button
    type="button"
    class="flex w-full cursor-pointer items-center gap-3 rounded-xl bg-gray-500/5 px-3 py-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:bg-white/5"
    @click="isOpen = true"
  >
    <UIcon :name="icon" class="size-4 shrink-0" :class="selected.length ? 'text-blue-500' : 'text-muted'" aria-hidden="true" />
    <span class="min-w-0 flex-1">
      <span class="block text-[10px] font-bold uppercase leading-tight tracking-wide text-muted">{{ label }}</span>
      <span class="block truncate text-sm font-semibold" :class="selected.length ? 'text-blue-600 dark:text-blue-400' : 'text-highlighted'">
        {{ summary }}
      </span>
    </span>
    <UIcon name="heroicons:chevron-right" class="size-4 shrink-0 text-muted" aria-hidden="true" />
  </button>

  <!-- Nothing is focused when it opens: focusing the search would raise the iOS keyboard. -->
  <USlideover
    v-model:open="isOpen"
    side="bottom"
    :title="label"
    :description="selected.length ? `${selected.length} chosen` : allLabel"
    :content="{ onOpenAutoFocus: (event: Event) => event.preventDefault() }"
    :ui="{
      content: 'max-h-[85dvh] rounded-t-3xl sm:mx-auto sm:max-w-lg',
      title: 'text-2xl font-extrabold leading-tight tracking-tight',
      description: 'mt-0 text-sm font-semibold',
      body: 'overscroll-contain',
      footer: 'justify-between pb-[max(1rem,env(safe-area-inset-bottom))]',
    }"
  >
    <template #body>
      <UInput
        v-if="searchable && options.length > 8"
        v-model="search"
        class="mb-3 w-full"
        size="xl"
        variant="soft"
        color="neutral"
        :placeholder="`Search ${label.toLowerCase()}...`"
        :aria-label="`Search ${label.toLowerCase()}`"
      />

      <p v-if="!shownOptions.length" class="py-8 text-center text-muted">
        {{ options.length ? 'Nothing matches your search.' : 'There is nothing to filter by in these dates.' }}
      </p>

      <ul v-else class="flex flex-col gap-1">
        <li v-for="option in shownOptions" :key="option.value">
          <button
            type="button"
            class="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-gray-500/10"
            :aria-pressed="selected.includes(option.value)"
            @click="toggle(option.value)"
          >
            <UIcon
              v-if="option.icon"
              :name="option.icon"
              class="size-5 shrink-0 text-muted"
              :style="option.color ? { color: option.color } : undefined"
              aria-hidden="true"
            />
            <span class="min-w-0 flex-1 truncate text-sm font-semibold">{{ option.label }}</span>
            <UIcon
              :name="selected.includes(option.value) ? 'heroicons-solid:check-circle' : 'heroicons:plus-circle'"
              class="size-6 shrink-0"
              :class="selected.includes(option.value) ? 'text-blue-500' : 'text-gray-400/60'"
              aria-hidden="true"
            />
          </button>
        </li>
      </ul>
    </template>

    <template #footer>
      <UButton color="neutral" variant="ghost" :disabled="!selected.length" @click="selected = []">Clear</UButton>
      <UButton color="info" class="rounded-full px-6 font-bold" @click="isOpen = false">Done</UButton>
    </template>
  </USlideover>
</template>
