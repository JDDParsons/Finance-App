import { fitWithin, RECEIPT_MAX_BYTES } from '../../utils/receipts'

/** Shrinks a photo and re-encodes it as a JPEG small enough to upload. */
export async function prepareReceipt(file: Blob): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    // An <img> applies the camera's orientation, and reads whatever the device can show (HEIC on iOS).
    const image = new Image()
    image.src = url
    await image.decode().catch(() => { throw new Error('This picture cannot be read on this device.') })

    const canvas = document.createElement('canvas')
    const size = fitWithin(image.naturalWidth, image.naturalHeight)
    canvas.width = size.width
    canvas.height = size.height
    const context = canvas.getContext('2d')!
    // JPEG has no transparency, so a transparent picture gets a white background.
    context.fillStyle = '#fff'
    context.fillRect(0, 0, size.width, size.height)
    context.drawImage(image, 0, 0, size.width, size.height)

    for (const quality of [0.8, 0.6, 0.4]) {
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality))
      if (blob && blob.size <= RECEIPT_MAX_BYTES) return blob
    }
    throw new Error('This picture is too large to attach.')
  } finally {
    URL.revokeObjectURL(url)
  }
}
