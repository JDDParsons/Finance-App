import { randomUUID } from 'node:crypto'
import { createError } from 'h3'
import type { SupabaseClient } from '@supabase/supabase-js'
import { RECEIPT_BUCKET, receiptObjectPath } from '../../../utils/receipts'
import { throwIfRowMissing } from './missing-row'

const SIGNED_URL_SECONDS = 5 * 60

async function findExpense(supabase: SupabaseClient, id: string) {
  const { data, error } = await supabase.schema('finance-app')
    .from('Budget_Hit')
    .select('id, household_id, receipt_path')
    .eq('id', id)
    .eq('type', 'Expense')
    .single()
  if (error) {
    throwIfRowMissing(error)
    throw error
  }
  return data as { id: string; household_id: string; receipt_path: string | null }
}

async function setReceiptPath(supabase: SupabaseClient, id: string, path: string | null) {
  const { error } = await supabase.schema('finance-app')
    .from('Budget_Hit')
    .update({ receipt_path: path })
    .eq('id', id)
    .eq('type', 'Expense')
    .select('id')
    .single()
  if (error) {
    throwIfRowMissing(error)
    throw error
  }
}

/** Best effort: a file that cannot be removed is left behind rather than failing the request. */
export async function removeReceiptFile(supabase: SupabaseClient, path: string | null | undefined) {
  if (!path) return
  const { error } = await supabase.storage.from(RECEIPT_BUCKET).remove([path])
  if (error) console.warn('Could not remove receipt file:', error.message)
}

export async function saveReceipt(supabase: SupabaseClient, expenseId: string, data: Uint8Array) {
  const expense = await findExpense(supabase, expenseId)
  const path = receiptObjectPath(expense.household_id, expense.id, randomUUID())
  const { error } = await supabase.storage.from(RECEIPT_BUCKET)
    .upload(path, data, { contentType: 'image/jpeg' })
  if (error) throw createError({ statusCode: 502, statusMessage: 'The photo could not be stored.' })

  try {
    await setReceiptPath(supabase, expense.id, path)
  } catch (failure) {
    await removeReceiptFile(supabase, path)
    throw failure
  }
  await removeReceiptFile(supabase, expense.receipt_path)
  return { receiptPath: path }
}

export async function getReceiptUrl(supabase: SupabaseClient, expenseId: string) {
  const expense = await findExpense(supabase, expenseId)
  if (!expense.receipt_path) throw createError({ statusCode: 404, statusMessage: 'This expense has no photo.' })
  const { data, error } = await supabase.storage.from(RECEIPT_BUCKET)
    .createSignedUrl(expense.receipt_path, SIGNED_URL_SECONDS)
  if (error) throw createError({ statusCode: 502, statusMessage: 'The photo could not be opened.' })
  return { url: data.signedUrl }
}

export async function deleteReceipt(supabase: SupabaseClient, expenseId: string) {
  const expense = await findExpense(supabase, expenseId)
  await setReceiptPath(supabase, expense.id, null)
  await removeReceiptFile(supabase, expense.receipt_path)
  return { receiptPath: null }
}
