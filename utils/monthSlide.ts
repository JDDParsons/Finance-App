import type { Month } from './monthNavigation'

/**
 * Which side a newly shown month comes in from: 1 from the right (a later month),
 * -1 from the left (an earlier one), 0 when it is the same month.
 */
export function monthSlideDirection(from: Month, to: Month): -1 | 0 | 1 {
  return Math.sign((to.year - from.year) * 12 + to.month - from.month) as -1 | 0 | 1
}

// Only position and opacity change, which the browser can animate without
// laying the page out again.
export function monthSlideKeyframes(direction: -1 | 1) {
  return [
    { opacity: 0, transform: `translateX(${direction * 48}px)` },
    { opacity: 1, transform: 'translateX(0)' },
  ]
}

export const MONTH_SLIDE_TIMING = { duration: 320, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }

let running = 0

/** Slides elements in, unless the device asks for reduced motion. Nothing stays on them afterwards. */
export function slideInMonth(elements: Iterable<Element>, direction: -1 | 0 | 1) {
  if (!direction || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  for (const element of elements) {
    // While anything sits off to the side, the page must not scroll that way.
    running++
    document.documentElement.style.overflowX = 'clip'
    const done = () => { if (--running === 0) document.documentElement.style.overflowX = '' }
    element.animate(monthSlideKeyframes(direction), MONTH_SLIDE_TIMING).finished.then(done, done)
  }
}
