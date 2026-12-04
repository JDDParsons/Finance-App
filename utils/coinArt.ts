// Stacks of coins, as SVG markup, for the Savings header panel. Like the wishlist's
// gift (giftArt.ts) it is drawn in a 240 x 140 box, toward the right, behind the
// heading. The markup is built from fixed numbers only, never from user input.

import { ART_HEIGHT, ART_WIDTH } from './monthArt.ts'

export { ART_HEIGHT, ART_WIDTH }

/** The panel's gold, light to dark. Both ends are dark enough for white text. */
export const SAVINGS_THEME = { from: '#b8860b', to: '#7a5605' }

/** The part of the art box the coins fill, for the large blurred copy behind the panel. */
export const COIN_BACKDROP_BOX = '130 20 108 116'

const FACE = '#fde68a'
const EDGE = '#f59e0b'
const RIM = '#b45309'
const SHINE = '#fffbeb'

const HALF_WIDTH = 20
const THICKNESS = 9

/** One coin seen a little from above, its top face centred on (x, y). */
function coin(x: number, y: number) {
  return `<path d="M${x - HALF_WIDTH} ${y}v${THICKNESS}a${HALF_WIDTH} 7 0 0 0 ${HALF_WIDTH * 2} 0v-${THICKNESS}z" fill="${EDGE}" stroke="${RIM}" stroke-width="1"/>`
    + `<ellipse cx="${x}" cy="${y}" rx="${HALF_WIDTH}" ry="7" fill="${FACE}" stroke="${RIM}" stroke-width="1"/>`
    + `<ellipse cx="${x}" cy="${y}" rx="12" ry="4" fill="none" stroke="${EDGE}" stroke-width="1.2"/>`
}

/** A stack of coins standing on the bottom of the art, drawn from the lowest up. */
function stack(x: number, count: number, base: number) {
  return Array.from({ length: count }, (_, index) =>
    // Every other coin is a little off, so the stack looks piled by hand
    coin(x + (index % 2 ? 2 : -1), base - index * THICKNESS)).join('')
}

export function coinArt() {
  return '<g>'
    + stack(158, 4, 120)
    + stack(210, 8, 120)
    + stack(184, 6, 126)
    // A few sparkles around them
    + `<circle cx="140" cy="58" r="2.5" fill="${SHINE}" opacity="0.8"/>`
    + `<circle cx="234" cy="38" r="2" fill="${SHINE}" opacity="0.7"/>`
    + `<circle cx="170" cy="40" r="2" fill="${SHINE}" opacity="0.6"/>`
    + `<path d="M188 34l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="${SHINE}" opacity="0.85"/>`
    + '</g>'
}
