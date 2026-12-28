// Batch 34 - page position. The router keeps the old scroll position when the page changes, so a page opened
// from the bottom menu used to start in the middle.
//   - a new page (link, menu, button) starts at the top;
//   - Back / forward returns to where the person was on that page (retried briefly, because lists load late);
//   - an address with a #section is left to the page;
//   - only the query changing (?type=, ?etag= filters on Browse) does not move the page.
import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

const RESTORE_MS = 2500

export default function ScrollManager() {
  const { pathname, hash, key } = useLocation()
  const type = useNavigationType()
  const saved = useRef(new Map())
  const keyRef = useRef(key)
  const lastPath = useRef(null)

  useEffect(() => {
    try { window.history.scrollRestoration = 'manual' } catch { /* old browser */ }
    const onScroll = () => { saved.current.set(keyRef.current, window.scrollY) }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useLayoutEffect(() => {
    const first = lastPath.current === null
    const samePath = lastPath.current === pathname
    lastPath.current = pathname
    keyRef.current = key
    if (window.__KS_PRERENDER || first || hash) return undefined
    if (type !== 'POP') {
      if (!samePath) window.scrollTo(0, 0)
      return undefined
    }
    const y = saved.current.get(key) ?? 0
    if (!y) { window.scrollTo(0, 0); return undefined }
    // The list may still be loading: keep trying until the page is tall enough, or the person scrolls.
    const until = Date.now() + RESTORE_MS
    let frame = 0
    const stop = () => { cancelAnimationFrame(frame); off() }
    const off = () => ['touchstart', 'wheel', 'keydown'].forEach((e) => window.removeEventListener(e, stop))
    const go = () => {
      const reach = document.documentElement.scrollHeight - window.innerHeight
      window.scrollTo(0, Math.min(y, Math.max(0, reach)))
      if (reach >= y || Date.now() > until) { saved.current.set(key, window.scrollY); off(); return }
      saved.current.set(key, y)
      frame = requestAnimationFrame(go)
    }
    ;['touchstart', 'wheel', 'keydown'].forEach((e) => window.addEventListener(e, stop, { passive: true }))
    go()
    return stop
  }, [pathname, hash, key, type])

  return null
}
