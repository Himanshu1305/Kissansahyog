// Public data access for the community features (Kisan Sawaal Q&A, Kisan Safalta
// success stories, Sarkari Yojana schemes). Anon reads published/active rows only
// (RLS). Question + story submissions INSERT via the anon client but RLS forces
// is_published = false, so they are invisible until an admin publishes them. Admin
// writes go through the is_admin-checked RPCs in src/lib/admin/adminApi.js.
import { supabase } from '../supabaseClient'
import { toAppError, AppError } from '../errors'
import { topUpFeaturedSawaal } from './sawaalSelection.js'

export { topUpFeaturedSawaal } from './sawaalSelection.js'

// --- Kisan Sawaal (Q&A) ----------------------------------------------------
export async function fetchPublishedSawaal() {
  const { data, error } = await supabase
    .from('kisan_sawaal')
    .select('*')
    .eq('is_published', true)
    .order('created_at', { ascending: false })
  if (error) throw toAppError(error)
  return data || []
}

// Phase 12 — knowledge-base helpers. Published Q&As that have a slug + answer.
export async function fetchSawaalBySlug(slug) {
  const { data, error } = await supabase
    .from('kisan_sawaal').select('*').eq('slug', slug).eq('is_published', true).maybeSingle()
  if (error) throw toAppError(error)
  return data
}

// Batch 2 item F — resolve an old (legacy) Q&A slug to its new slug, so
// /sawaal/<old-slug> can client-redirect (Navigate replace) to the new URL.
export async function fetchSawaalSlugRedirect(oldSlug) {
  const { data } = await supabase
    .from('kisan_sawaal_slug_redirects').select('new_slug').eq('old_slug', oldSlug).maybeSingle()
  return data?.new_slug || null
}

// All published knowledge-base Q&As (have a slug). Lightweight columns for lists.
export async function fetchKbSawaal() {
  const { data, error } = await supabase
    .from('kisan_sawaal')
    .select('id,slug,question_hi,question_en,answer_hi,answer_en,crop,category,season,is_featured,published_at')
    .eq('is_published', true)
    .not('slug', 'is', null)
    .order('is_featured', { ascending: false })
    .order('published_at', { ascending: true })
  if (error) throw toAppError(error)
  return data || []
}

// Related Q&As: same crop or category, excluding the current slug.
export async function fetchRelatedSawaal({ crop, category, excludeSlug, limit = 6 }) {
  let q = supabase.from('kisan_sawaal')
    .select('slug,question_hi,question_en,crop,category')
    .eq('is_published', true).not('slug', 'is', null)
  if (crop) q = q.eq('crop', crop)
  else if (category) q = q.eq('category', category)
  const { data, error } = await q.limit(limit + 1)
  if (error) return []
  return (data || []).filter((r) => r.slug !== excludeSlug).slice(0, limit)
}

export async function fetchFeaturedSawaal(limit = 2) {
  const { data, error } = await supabase
    .from('kisan_sawaal')
    .select('id,question_hi,question_en,answer_hi,answer_en,category,asked_by_village,answered_by')
    .eq('is_published', true)
    .eq('is_featured', true)
    .order('answered_at', { ascending: false })
    .limit(limit)
  if (error) throw toAppError(error)
  const featured = data || []
  if (topUpFeaturedSawaal(featured, [], limit).length >= limit) return topUpFeaturedSawaal(featured, [], limit)

  const { data: recent, error: recentError } = await supabase
    .from('kisan_sawaal')
    .select('id,question_hi,question_en,answer_hi,answer_en,category,asked_by_village,answered_by')
    .eq('is_published', true)
    .order('answered_at', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(Math.max(limit * 4, 12))
  if (recentError) throw toAppError(recentError)
  return topUpFeaturedSawaal(featured, recent || [], limit)
}

// Submit a question for admin review. Never published on insert (RLS enforces).
export async function submitSawaal({ question_hi, asked_by_name, asked_by_village, category, photo_url, crop, symptom_tag }) {
  if (!question_hi || !question_hi.trim()) throw new AppError('question_required')
  // When no name is given, omit the column so the DB default (a Hindi "Kisan")
  // applies — keeps this file free of hardcoded Devanagari (bilingual audit).
  const row = {
    question_hi: question_hi.trim(),
    asked_by_village: asked_by_village?.trim() || null,
    category: category || 'general',
    is_published: false,
  }
  if (asked_by_name && asked_by_name.trim()) row.asked_by_name = asked_by_name.trim()
  if (photo_url) row.photo_url = photo_url // Phase 4 §8 — optional attached photo
  if (crop) row.crop = crop                 // Phase 6 — pest-report tags
  if (symptom_tag) row.symptom_tag = symptom_tag
  const { error } = await supabase.from('kisan_sawaal').insert(row)
  if (error) throw toAppError(error)
  return true
}

// --- Kisan Safalta (success stories) --------------------------------------
// Every public column; contact_phone is private and not readable (migration 0082).
const SAFALTA_COLUMNS = 'id,farmer_name,village,district,crop_or_activity,story_hi,story_en,income_before,income_after,how_helped_hi,how_helped_en,photo_url,is_published,is_featured,published_at,created_at'
export async function fetchPublishedSafalta() {
  const { data, error } = await supabase
    .from('kisan_safalta')
    .select(SAFALTA_COLUMNS)
    .eq('is_published', true)
    .order('published_at', { ascending: false })
  if (error) throw toAppError(error)
  return data || []
}

export async function fetchFeaturedSafalta(limit = 3) {
  const { data, error } = await supabase
    .from('kisan_safalta')
    .select(SAFALTA_COLUMNS)
    .eq('is_published', true)
    .eq('is_featured', true)
    .order('published_at', { ascending: false })
    .limit(limit)
  if (error) throw toAppError(error)
  return data || []
}

// Submit a success story for admin review. Never published/featured on insert.
export async function submitSafalta({ farmer_name, village, crop_or_activity, story_hi, contact_phone }) {
  if (!farmer_name || !farmer_name.trim()) throw new AppError('name_required')
  if (!story_hi || !story_hi.trim()) throw new AppError('story_required')
  const { error } = await supabase.from('kisan_safalta').insert({
    farmer_name: farmer_name.trim(),
    village: village?.trim() || '—',
    crop_or_activity: crop_or_activity?.trim() || '—',
    story_hi: story_hi.trim(),
    how_helped_hi: '—', // required NOT NULL; admin fills the real value on review
    contact_phone: contact_phone?.trim() || null,
    is_published: false,
    is_featured: false,
  })
  if (error) throw toAppError(error)
  return true
}

// --- Sarkari Yojana (schemes) ---------------------------------------------
export async function fetchActiveYojana() {
  const { data, error } = await supabase
    .from('sarkari_yojana')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
  if (error) throw toAppError(error)
  return data || []
}

// Active schemes filtered by government_level ('central' | 'state'); null = all.
export async function fetchYojanaByLevel(level = null) {
  let q = supabase.from('sarkari_yojana').select('*').eq('is_active', true).order('sort_order', { ascending: true })
  if (level) q = q.eq('government_level', level)
  const { data, error } = await q
  if (error) throw toAppError(error)
  return data || []
}

// Single scheme by slug (active only) for the /yojana/:slug detail page.
export async function fetchYojanaBySlug(slug) {
  const { data, error } = await supabase
    .from('sarkari_yojana').select('*').eq('slug', slug).eq('is_active', true).maybeSingle()
  if (error) throw toAppError(error)
  return data
}

export async function fetchFeaturedYojana(limit = 3) {
  const { data, error } = await supabase
    .from('sarkari_yojana')
    .select('*')
    .eq('is_active', true)
    .eq('is_featured', true)
    .order('sort_order', { ascending: true })
    .limit(limit)
  if (error) throw toAppError(error)
  return data || []
}

// --- Bilingual field pickers (Hindi default, English fallback) -------------
const pick = (hi, en) => hi || en || ''
export const sawaalQuestion = (r, lang) => (lang === 'hi' ? pick(r.question_hi, r.question_en) : pick(r.question_en, r.question_hi))
export const sawaalAnswer = (r, lang) => (lang === 'hi' ? pick(r.answer_hi, r.answer_en) : pick(r.answer_en, r.answer_hi))
export const safaltaStory = (r, lang) => (lang === 'hi' ? pick(r.story_hi, r.story_en) : pick(r.story_en, r.story_hi))
export const safaltaHelped = (r, lang) => (lang === 'hi' ? pick(r.how_helped_hi, r.how_helped_en) : pick(r.how_helped_en, r.how_helped_hi))
export const yojanaName = (r, lang) => (lang === 'hi' ? pick(r.scheme_name_hi, r.scheme_name_en) : pick(r.scheme_name_en, r.scheme_name_hi))
export const yojanaMinistry = (r, lang) => (lang === 'hi' ? pick(r.ministry_hi, r.ministry_en) : pick(r.ministry_en, r.ministry_hi))
export const yojanaDesc = (r, lang) => (lang === 'hi' ? pick(r.description_hi, r.description_en) : pick(r.description_en, r.description_hi))
export const yojanaBenefit = (r, lang) => (lang === 'hi' ? pick(r.benefit_hi, r.benefit_en) : pick(r.benefit_en, r.benefit_hi))
export const yojanaEligibility = (r, lang) => (lang === 'hi' ? pick(r.eligibility_hi, r.eligibility_en) : pick(r.eligibility_en, r.eligibility_hi))
export const yojanaHowTo = (r, lang) => (lang === 'hi' ? pick(r.how_to_apply_hi, r.how_to_apply_en) : pick(r.how_to_apply_en, r.how_to_apply_hi))
export const yojanaDeadline = (r, lang) => (lang === 'hi' ? pick(r.deadline_note_hi, r.deadline_note_en) : pick(r.deadline_note_en, r.deadline_note_hi))
export const yojanaDocs = (r, lang) => (lang === 'hi' ? pick(r.documents_required_hi, r.documents_required_en) : pick(r.documents_required_en, r.documents_required_hi))
// FAQ pickers for the jsonb faqs array [{q_hi,q_en,a_hi,a_en}]
export const faqQ = (f, lang) => (lang === 'hi' ? pick(f.q_hi, f.q_en) : pick(f.q_en, f.q_hi))
export const faqA = (f, lang) => (lang === 'hi' ? pick(f.a_hi, f.a_en) : pick(f.a_en, f.a_hi))
