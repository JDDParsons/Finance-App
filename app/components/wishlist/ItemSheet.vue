<script setup lang="ts">
import { useWishlistStore } from '~/stores/wishlist'
import {
  WISHLIST_DEFAULT_COLOR,
  validateWishlistCreate,
  type WishlistItem,
  type WishlistVisibility,
} from '../../../utils/wishlist'

// Adds an item, or edits or deletes one, in a sheet that slides up from the bottom
const props = defineProps<{
  /** The item to edit, or null to add a new one. Kept after closing for the slide away. */
  item: WishlistItem | null
}>()

const open = defineModel<boolean>('open', { default: false })

const store = useWishlistStore()
const { budgetIcon } = useBudgetIcon()

const name = ref('')
const amount = ref('')
const color = ref(WISHLIST_DEFAULT_COLOR)
const icon = ref<string | null>(null)
const visibility = ref<WishlistVisibility>('household')

// The sheet asks before it deletes, and before it changes who can see an item
const step = ref<'form' | 'delete' | 'visibility'>('form')
const saving = ref(false)
const error = ref<string | null>(null)

const isEditing = computed(() => !!props.item)

watch(open, (isOpen) => {
  if (!isOpen) return
  step.value = 'form'
  error.value = null
  saving.value = false
  name.value = props.item?.name ?? ''
  amount.value = props.item ? String(props.item.amount) : ''
  color.value = props.item?.color ?? WISHLIST_DEFAULT_COLOR
  icon.value = props.item?.icon ?? null
  visibility.value = props.item?.visibility ?? 'household'
})

const checked = computed(() => validateWishlistCreate({
  name: name.value,
  amount: amount.value,
  color: color.value,
  icon: icon.value,
  visibility: visibility.value,
}))

const changes = computed(() => {
  const item = props.item
  if (!item || !checked.value.ok) return null
  const next = checked.value.value
  const diff: Record<string, unknown> = {}
  if (next.name !== item.name) diff.name = next.name
  if (next.amount !== item.amount) diff.amount = next.amount
  if (next.color !== item.color) diff.color = next.color
  if (next.icon !== item.icon) diff.icon = next.icon
  if (next.visibility !== item.visibility) diff.visibility = next.visibility
  return diff
})

const canSave = computed(() => {
  if (saving.value || !checked.value.ok) return false
  return isEditing.value ? Object.keys(changes.value ?? {}).length > 0 : true
})

const previewIcon = computed(() => icon.value ?? budgetIcon(name.value || 'gift'))

function message(e: any) {
  return e?.data?.statusMessage || e?.statusMessage || e?.message || 'Could not save the item.'
}

async function save() {
  if (!canSave.value || !checked.value.ok) return
  // Changing who can see an item asks first
  if (isEditing.value && changes.value && 'visibility' in changes.value && step.value === 'form') {
    step.value = 'visibility'
    return
  }
  saving.value = true
  error.value = null
  try {
    if (props.item) await store.updateItem(props.item.id, changes.value as any)
    else await store.addItem(checked.value.value)
    open.value = false
  } catch (e: any) {
    error.value = message(e)
    step.value = 'form'
  } finally {
    saving.value = false
  }
}

async function remove() {
  if (!props.item) return
  saving.value = true
  error.value = null
  try {
    await store.removeItem(props.item.id)
    open.value = false
  } catch (e: any) {
    error.value = message(e)
    step.value = 'form'
  } finally {
    saving.value = false
  }
}

const visibilityOptions: Array<{ value: WishlistVisibility, label: string }> = [
  { value: 'household', label: 'Household' },
  { value: 'personal', label: 'Just me' },
]

const visibilityWarning = computed(() => visibility.value === 'personal'
  ? 'Other members of your household will no longer see this item, and it will become yours.'
  : 'Everyone in your household will be able to see and change this item.')
</script>

<template>
  <USlideover
    v-model:open="open"
    side="bottom"
    :title="step === 'delete' ? 'Delete this item?' : isEditing ? 'Edit item' : 'Add to wishlist'"
    :description="step === 'form' ? 'Something you are thinking of buying' : undefined"
    :ui="{
      content: 'max-h-[90dvh] rounded-t-3xl sm:mx-auto sm:max-w-lg',
      title: 'text-2xl font-extrabold leading-tight tracking-tight',
      description: 'mt-0 text-sm font-semibold',
      body: 'overscroll-contain',
      footer: 'pb-[max(1rem,env(safe-area-inset-bottom))]',
    }"
  >
    <template #body>
      <form v-if="step === 'form'" class="flex flex-col gap-4" @submit.prevent="save">
        <UFormField label="Name">
          <UInput v-model="name" size="xl" class="w-full" placeholder="New laptop" maxlength="100" autocomplete="off" />
        </UFormField>
        <UFormField label="Amount">
          <UInput v-model="amount" size="xl" class="w-full" inputmode="decimal" placeholder="0.00" autocomplete="off" />
        </UFormField>
        <UFormField label="Colour"><BudgetsColorPicker v-model="color" /></UFormField>
        <UFormField label="Icon">
          <BudgetsChooseIcon v-model="icon" :color="color" />
          <p class="mt-1 text-xs text-muted">
            <UIcon :name="previewIcon" class="mr-1 inline size-4 align-text-bottom" aria-hidden="true" />
            {{ icon ? 'Chosen icon' : 'Picked from the name' }}
          </p>
        </UFormField>
        <UFormField label="Who can see it">
          <SegmentedControl
            label="Who can see this item"
            :options="visibilityOptions"
            :selected="visibility"
            @select="visibility = $event"
          />
        </UFormField>
        <p v-if="error" role="alert" class="text-sm text-red-600 dark:text-red-400">{{ error }}</p>
        <button type="submit" class="hidden" tabindex="-1" aria-hidden="true" />
      </form>

      <div v-else-if="step === 'visibility'" class="flex flex-col gap-3">
        <p class="text-sm">{{ visibilityWarning }}</p>
      </div>

      <div v-else class="flex flex-col gap-3">
        <p class="text-sm">
          "{{ item?.name }}" will be removed from the wishlist. This cannot be undone.
        </p>
        <p v-if="error" role="alert" class="text-sm text-red-600 dark:text-red-400">{{ error }}</p>
      </div>
    </template>

    <template #footer>
      <div v-if="step === 'form'" class="flex w-full flex-col gap-2">
        <div class="flex gap-2">
          <UButton color="neutral" variant="outline" size="lg" class="flex-1 justify-center" @click="open = false">
            Cancel
          </UButton>
          <UButton size="lg" class="flex-1 justify-center" :disabled="!canSave" :loading="saving" @click="save">
            {{ isEditing ? 'Save' : 'Add' }}
          </UButton>
        </div>
        <UButton
          v-if="isEditing"
          color="error"
          variant="ghost"
          size="lg"
          class="justify-center"
          icon="heroicons-solid:trash"
          @click="step = 'delete'"
        >
          Delete item
        </UButton>
      </div>
      <div v-else-if="step === 'visibility'" class="flex w-full gap-2">
        <UButton color="neutral" variant="outline" size="lg" class="flex-1 justify-center" @click="step = 'form'">
          Back
        </UButton>
        <UButton size="lg" class="flex-1 justify-center" :loading="saving" @click="save">Change</UButton>
      </div>
      <div v-else class="flex w-full gap-2">
        <UButton color="neutral" variant="outline" size="lg" class="flex-1 justify-center" @click="step = 'form'">
          Back
        </UButton>
        <UButton color="error" size="lg" class="flex-1 justify-center" :loading="saving" @click="remove">
          Delete
        </UButton>
      </div>
    </template>
  </USlideover>
</template>
