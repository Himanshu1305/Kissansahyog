// Batch 34 - pure rules of the admin "Follow-ups" tab: which items a view shows, and the WhatsApp messages.
// WhatsApp opens with the text ready; the admin presses send. Nothing is sent by itself and nothing costs money.
export const VIEWS = ['renew', 'labour', 'photo']
export const STATES = ['todo', 'mitra', 'closed']
export const MITRA_BATCH = 15 // people in one message to a Mitra

export const stateOf = (r) => (r.status === 'closed' ? 'closed' : r.mitra_id ? 'mitra' : 'todo')
export function inView(r, view) {
  if (view === 'photo') return r.kind === 'photo'
  if (r.kind !== 'renew') return false
  return view === 'labour' ? r.category === 'labor' : r.category !== 'labor'
}
export const filterRows = (rows, view, state) => (rows || []).filter((r) => inView(r, view) && stateOf(r) === state)
export const countRows = (rows, view) => Object.fromEntries(STATES.map((s) => [s, filterRows(rows, view, s).length]))
export const openCount = (rows, view) => (rows || []).filter((r) => inView(r, view) && r.status !== 'closed').length

export function hiDate(iso) {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : new Intl.DateTimeFormat('hi-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long' }).format(d)
}
export const waNumber = (phone) => { const d = String(phone || '').replace(/\D/g, '').slice(-10); return /^[6-9]\d{9}$/.test(d) ? `91${d}` : '' }
// Without a number WhatsApp asks which contact to send to.
export const waUrl = (phone, text) => `https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(text)}`

const LINK = 'https://kissansahyog.com/my'
export function farmerMessage(r, title) {
  const hello = `नमस्ते ${(r.full_name || '').trim() || 'किसान भाई/बहन'} जी, किसान सहयोग से।`
  if (r.kind === 'photo') return `${hello}\n\nआपकी लिस्टिंग "${title}" में अभी फ़ोटो नहीं है। फ़ोटो होने से लोगों को आपका सामान समझने में आसानी होती है।\n\nफ़ोटो जोड़ने के लिए यहाँ लॉगिन करें और "फ़ोटो जोड़ें" दबाएँ:\n${LINK}`
  const when = r.is_expired ? `${hiDate(r.expires_at)} को बंद हो गई है` : `${hiDate(r.expires_at)} को बंद हो जाएगी`
  return `${hello}\n\nआपकी लिस्टिंग "${title}" ${when}। क्या यह अभी भी चालू है?\n\nचालू है तो इस मैसेज का जवाब "हाँ" लिखें, या यहाँ लॉगिन करके "30 दिन और चालू रखें" दबाएँ:\n${LINK}\n\nअब ज़रूरत नहीं है तो "नहीं" लिखें।`
}
// items: [{ row, title }]. Only what the Mitra needs to call: name, place, number, listing.
export function mitraMessage(mitra, items) {
  const photo = items[0]?.row.kind === 'photo'
  const ask = photo
    ? 'कृपया इनसे मिलकर या फ़ोन करके लिस्टिंग में फ़ोटो जुड़वाएँ (ऐप में: मेरी लिस्टिंग > फ़ोटो जोड़ें):'
    : 'कृपया इनसे पूछें कि लिस्टिंग अभी भी चालू रखनी है या नहीं, और हमें "हाँ" या "नहीं" बताएँ:'
  const lines = items.map(({ row, title }, i) => `${i + 1}. ${(row.full_name || '').trim() || 'नाम नहीं'}${row.place ? `, ${row.place}` : ''}\n   ${row.phone || 'नंबर नहीं'}\n   ${title}`)
  return `नमस्ते ${mitra.display_name} जी, किसान सहयोग से।\n\n${ask}\n\n${lines.join('\n')}\n\nये नंबर सिर्फ़ इसी काम के लिए हैं, किसी और को न दें।`
}
