/**
 * Which slide a scrolled carousel is showing. `offsets` are the slides' left
 * edges in order; the first one sits where nothing has been scrolled.
 */
export function nearestSlide(offsets: number[], scrollLeft: number) {
  let nearest = 0
  let distance = Infinity
  offsets.forEach((offset, index) => {
    const away = Math.abs(offset - offsets[0]! - scrollLeft)
    if (away < distance) {
      nearest = index
      distance = away
    }
  })
  return nearest
}
