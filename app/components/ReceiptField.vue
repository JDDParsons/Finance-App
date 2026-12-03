<script setup lang="ts">
import { useHitsApi } from '~/composables/api/useHitsApi'
import { prepareReceipt } from '~/utils/prepareReceipt.client'

// The receipt photo control of the create screen (a pill) and the expense card (a row).
// It only picks and shows photos: the parent decides when one is uploaded or removed.
const props = defineProps<{
  variant: 'pill' | 'row'
  /** A photo chosen but not uploaded yet. */
  photo: Blob | null
  /** The saved photo, if the expense has one that is not being removed. */
  expenseId?: string
  savedPath?: string | null
  /** Why the photo cannot be changed right now, besides being offline. */
  disabledReason?: string | null
}>()

const emit = defineEmits<{
  pick: [photo: Blob]
  remove: []
}>()

const { getReceiptUrl } = useHitsApi()

const online = ref(true)
const setOnline = () => { online.value = navigator.onLine }
onMounted(() => {
  setOnline()
  window.addEventListener('online', setOnline)
  window.addEventListener('offline', setOnline)
})

const blocked = computed(() => !online.value
  ? 'Photos need a connection.'
  : props.disabledReason ?? null)
const hasPhoto = computed(() => !!props.photo || !!props.savedPath)

const photoUrl = ref<string | null>(null)
const savedUrl = ref<string | null>(null)
const shownUrl = computed(() => props.photo ? photoUrl.value : savedUrl.value)

function releasePhotoUrl() {
  if (photoUrl.value) URL.revokeObjectURL(photoUrl.value)
  photoUrl.value = null
}

watch(() => props.photo, (photo) => {
  releasePhotoUrl()
  if (photo) photoUrl.value = URL.createObjectURL(photo)
}, { immediate: true })

// Signed links expire, so a fresh one is fetched each time the photo is opened.
async function loadSavedUrl() {
  const path = props.savedPath
  if (!path || !props.expenseId || !online.value) return
  try {
    const { url } = await getReceiptUrl(props.expenseId)
    if (props.savedPath === path) savedUrl.value = url
  } catch {
    // The row still says there is a photo; opening it tries again.
  }
}

watch([() => props.savedPath, online], () => {
  savedUrl.value = null
  loadSavedUrl()
})
onMounted(() => nextTick(loadSavedUrl))

onBeforeUnmount(() => {
  releasePhotoUrl()
  window.removeEventListener('online', setOnline)
  window.removeEventListener('offline', setOnline)
})

const choosing = ref(false)
const viewing = ref(false)
const message = ref<string | null>(null)
const cameraInput = ref<HTMLInputElement | null>(null)
const libraryInput = ref<HTMLInputElement | null>(null)

function open() {
  message.value = null
  if (hasPhoto.value) {
    if (!props.photo) loadSavedUrl()
    viewing.value = true
  } else if (blocked.value) {
    message.value = blocked.value
  } else {
    choosing.value = true
  }
}

// Called straight from the tap, which browsers require to open the camera or library.
function browse(input: HTMLInputElement | null) {
  input?.click()
}

async function use(file: Blob) {
  try {
    emit('pick', await prepareReceipt(file))
    message.value = null
  } catch (error: any) {
    message.value = error?.message || 'The photo could not be used.'
  }
  choosing.value = false
  viewing.value = false
}

function onFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  // Cleared so that picking the same file again still counts as a change.
  input.value = ''
  if (file) use(file)
}

async function paste() {
  try {
    for (const item of await navigator.clipboard.read()) {
      const type = item.types.find(t => t.startsWith('image/'))
      if (type) return await use(await item.getType(type))
    }
    message.value = 'There is no picture on the clipboard.'
  } catch {
    message.value = 'The clipboard could not be read.'
  }
  choosing.value = false
}

function replace() {
  viewing.value = false
  choosing.value = true
}

function remove() {
  viewing.value = false
  emit('remove')
}
</script>

<template>
  <div :class="variant === 'row' ? 'w-full' : 'contents'">
    <TagPill
      v-if="variant === 'pill'"
      icon="heroicons:camera"
      label="Receipt"
      :filled="hasPhoto"
      :aria-label="hasPhoto ? 'View receipt' : 'Add receipt'"
      @click="open"
    >
      <img v-if="shownUrl" :src="shownUrl" alt="" class="size-5 shrink-0 rounded object-cover" />
    </TagPill>
    <button
      v-else
      type="button"
      class="flex cursor-pointer items-center gap-1.5 text-left text-xs"
      :aria-label="hasPhoto ? 'View receipt' : 'Add receipt'"
      @click="open"
    >
      <UIcon name="heroicons-solid:camera" class="size-3.5 shrink-0 text-gray-400" aria-hidden="true" />
      <img v-if="shownUrl" :src="shownUrl" alt="Receipt" class="size-12 rounded-md object-cover" />
      <span v-else-if="hasPhoto" class="text-gray-400">Receipt photo</span>
      <span v-else class="text-gray-300 dark:text-gray-600">Add receipt</span>
    </button>
    <p v-if="message" class="mt-1 w-full text-xs text-amber-600 dark:text-amber-400" role="status">{{ message }}</p>

    <input ref="cameraInput" type="file" accept="image/*" capture="environment" class="hidden" @change="onFile" />
    <input ref="libraryInput" type="file" accept="image/*" class="hidden" @change="onFile" />

    <USlideover v-model:open="choosing" side="bottom" title="Add receipt" description="Choose where the photo comes from." :ui="{ content: 'rounded-t-3xl sm:mx-auto sm:max-w-lg' }">
      <template #body>
        <div class="flex flex-col gap-2 pb-safe">
          <UButton block size="xl" variant="soft" icon="heroicons:camera" @click="browse(cameraInput)">Take photo</UButton>
          <UButton block size="xl" variant="soft" icon="heroicons:photo" @click="browse(libraryInput)">Choose from library</UButton>
          <UButton block size="xl" variant="soft" icon="heroicons:clipboard" @click="paste">Paste</UButton>
        </div>
      </template>
    </USlideover>

    <UModal v-model:open="viewing" fullscreen title="Receipt" description="The photo attached to this expense.">
      <template #body>
        <img v-if="shownUrl" :src="shownUrl" alt="Receipt" class="mx-auto max-h-full max-w-full object-contain" />
        <p v-else class="text-center text-muted">{{ online ? 'Loading the photo…' : 'Connect to see the photo.' }}</p>
      </template>
      <template #footer>
        <div class="flex w-full flex-col gap-2">
          <p v-if="blocked" class="text-center text-xs text-muted">{{ blocked }}</p>
          <div class="flex justify-center gap-2">
            <UButton variant="soft" :disabled="!!blocked" @click="replace">Replace</UButton>
            <UButton variant="soft" color="error" :disabled="!!blocked" @click="remove">Remove</UButton>
          </div>
        </div>
      </template>
    </UModal>
  </div>
</template>
