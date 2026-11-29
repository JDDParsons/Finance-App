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

// How many slides are running inside each clipped box.
const running = new WeakMap<HTMLElement, number>()

/** Slides elements in, unless the device asks for reduced motion. Nothing stays on them afterwards. */
export function slideInMonth(elements: Iterable<Element>, direction: -1 | 0 | 1) {
  if (!direction || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  for (const element of elements) {
    // While the element sits off to the side, the page must not scroll that way.
    // Only its parent is clipped: changing overflow on the page itself also
    // changes how the body scrolls, which the pinned header depends on.
    const box = element.parentElement
    if (box) {
      running.set(box, (running.get(box) ?? 0) + 1)
      box.style.overflowX = 'clip'
    }
    const done = () => {
      if (!box) return
      const left = (running.get(box) ?? 1) - 1
      running.set(box, left)
      if (!left) box.style.overflowX = ''
    }
    element.animate(monthSlideKeyframes(direction), MONTH_SLIDE_TIMING).finished.then(done, done)
  }
}
