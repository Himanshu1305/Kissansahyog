// Batch 31 - exactly ONE link per post, chosen by what leads it. Every path is a real route of src/App.jsx (a test checks this).
export const SITE = 'kissansahyog.com'

export const LINK_PATHS = {
  weather: '/mausam',
  msp: '/msp',
  mandi: '/msp',          // the mandi prices live on the /msp page
  scheme: '/yojana',
  mela: '/kisan-mela',
  sawaal: '/sawaal',
  browse: '/browse',
  home: '/',
}

// lead = the lead type used in the campaign name; key = a LINK_PATHS key or a full internal path such as /sawaal/<slug>
export function buildLink({ key, date, lead = key }) {
  const raw = LINK_PATHS[key] || (typeof key === 'string' && key.startsWith('/') ? key : LINK_PATHS.home)
  const [path, query] = raw.split('?')
  const utm = `utm_source=whatsapp&utm_medium=channel&utm_campaign=morning_${lead}&utm_content=${date.replace(/-/g, '')}`
  return `${SITE}${path === '/' ? '' : path}${path === '/' ? '/' : ''}?${query ? `${query}&` : ''}${utm}`
}
