// Batch 34 - data access for the admin "Follow-ups" tab (migration 0083). Every call is checked in the database (admin + session).
import { supabase } from '../supabaseClient'
import { toAppError } from '../errors'
async function rpc(name, args) {
  const { data, error } = await supabase.rpc(name, args)
  if (error) throw toAppError(error)
  return data
}
export const listFollowups = (actor) => rpc('admin_list_followups', { p_actor: actor })
export const saveFollowup = (actor, row, patch) => rpc('admin_save_followup', { p_actor: actor, p_listing_id: row.listing_id, p_kind: row.kind, p_patch: patch })
export const renewListing = (actor, listingId) => rpc('admin_renew_listing', { p_actor: actor, p_listing_id: listingId })
