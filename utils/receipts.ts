// Receipt photo rules shared by the app and the server. The bucket in the
// add_expense_receipts migration has the same size and type limits.
export const RECEIPT_BUCKET = 'receipts'
export const RECEIPT_MAX_BYTES = 2 * 1024 * 1024
export const RECEIPT_MAX_EDGE = 1600

/** The size to draw a photo at so its longer side is at most `maxEdge`. Never enlarges. */
export function fitWithin(width: number, height: number, maxEdge = RECEIPT_MAX_EDGE) {
  const scale = Math.min(1, maxEdge / Math.max(width, height))
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

export function isJpeg(data: Uint8Array) {
  return data.length > 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff
}

export function receiptObjectPath(householdId: string, expenseId: string, name: string) {
  return `${householdId}/${expenseId}/${name}.jpg`
}
