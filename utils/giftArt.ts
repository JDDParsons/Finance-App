// A gift box with a bow, as SVG markup, for the Wishlist's header panel. Like the
// month plants (monthArt.ts) it is drawn in a 240 x 140 box, toward the right, behind
// the heading. The markup is built from fixed numbers only, never from user input.

import { ART_HEIGHT, ART_WIDTH } from './monthArt.ts'

export { ART_HEIGHT, ART_WIDTH }

/** The panel's colour, light to dark. Both ends are dark enough for white text. */
export const WISHLIST_THEME = { from: '#e0509a', to: '#a3246a' }

/** The part of the art box the gift fills, for the large blurred copy behind the panel. */
export const GIFT_BACKDROP_BOX = '136 20 104 120'

const BOX = '#fbcfe8'
const BOX_SHADE = '#f472b6'
const LID = '#fde4f1'
const RIBBON = '#ffffff'
const RIBBON_SHADE = '#f1d5e4'

export function giftArt() {
  return '<g>'
    // The box, with a darker side to give it depth
    + `<rect x="158" y="70" width="64" height="62" rx="4" fill="${BOX}"/>`
    + `<rect x="206" y="70" width="16" height="62" rx="4" fill="${BOX_SHADE}" opacity="0.45"/>`
    // The lid, a little wider than the box
    + `<rect x="152" y="52" width="76" height="22" rx="4" fill="${LID}"/>`
    + `<rect x="212" y="52" width="16" height="22" rx="4" fill="${BOX_SHADE}" opacity="0.35"/>`
    // The ribbon down the middle, over lid and box
    + `<rect x="185" y="52" width="10" height="80" fill="${RIBBON}"/>`
    + `<rect x="185" y="52" width="3" height="80" fill="${RIBBON_SHADE}" opacity="0.7"/>`
    // The bow: two loops and a knot
    + `<ellipse cx="173" cy="43" rx="15" ry="9" fill="${RIBBON}" transform="rotate(-28 173 43)"/>`
    + `<ellipse cx="207" cy="43" rx="15" ry="9" fill="${RIBBON}" transform="rotate(28 207 43)"/>`
    + `<ellipse cx="173" cy="43" rx="8" ry="4" fill="${RIBBON_SHADE}" transform="rotate(-28 173 43)"/>`
    + `<ellipse cx="207" cy="43" rx="8" ry="4" fill="${RIBBON_SHADE}" transform="rotate(28 207 43)"/>`
    + `<circle cx="190" cy="51" r="7" fill="${RIBBON}"/>`
    + `<circle cx="190" cy="51" r="3.5" fill="${RIBBON_SHADE}"/>`
    // The tails of the bow
    + `<path d="M186 55Q180 66 172 68L176 60Q182 58 186 55Z" fill="${RIBBON}" opacity="0.9"/>`
    + `<path d="M194 55Q200 66 208 68L204 60Q198 58 194 55Z" fill="${RIBBON}" opacity="0.9"/>`
    // A few sparkles around it
    + '<circle cx="146" cy="40" r="2.5" fill="#ffffff" opacity="0.8"/>'
    + '<circle cx="236" cy="62" r="2" fill="#ffffff" opacity="0.7"/>'
    + '<circle cx="150" cy="96" r="2" fill="#ffffff" opacity="0.6"/>'
    + '<path d="M232 28l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#ffffff" opacity="0.85"/>'
    + '</g>'
}
