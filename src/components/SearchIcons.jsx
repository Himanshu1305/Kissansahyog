// The search and voice signs people know from other apps: simple one-colour shapes that take the button's text
// colour. They replace the 🔍 and 🎤 emoji, which look different on every phone (🎤 is a singer's microphone).
const base = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: 'false' }

export function MicIcon({ size = 24 }) {
  return (
    <svg {...base} width={size} height={size} data-icon="mic">
      <rect x="9" y="2.5" width="6" height="11.5" rx="3" fill="currentColor" stroke="none" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
    </svg>
  )
}

export function StopIcon({ size = 20 }) {
  return (
    <svg {...base} width={size} height={size} data-icon="stop">
      <rect x="5" y="5" width="14" height="14" rx="2.5" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function SearchIcon({ size = 22 }) {
  return (
    <svg {...base} width={size} height={size} data-icon="search">
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5L21 21" />
    </svg>
  )
}
