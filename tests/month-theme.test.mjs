import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { ART_HEIGHT, ART_WIDTH, PLANTS, plantArt } from '../utils/monthArt.ts'
import { MONTH_THEMES, monthTheme } from '../utils/monthTheme.ts'

test('every month has its own colour and its own plant', () => {
  assert.equal(MONTH_THEMES.length, 12)
  assert.equal(new Set(MONTH_THEMES.map(theme => theme.plant)).size, 12)
  assert.equal(new Set(MONTH_THEMES.map(theme => theme.from)).size, 12)
  assert.equal(new Set(MONTH_THEMES.map(theme => theme.to)).size, 12)
})

test('November is blue-grey with poppies and December is red with holly', () => {
  assert.equal(monthTheme(11).plant, 'poppies')
  assert.equal(monthTheme(12).plant, 'holly')
  assert.equal(monthTheme(1).plant, 'snowdrops')

  // Blue-grey: blue is the largest channel and red is not far behind green
  const [red, green, blue] = [1, 3, 5].map(at => parseInt(monthTheme(11).to.slice(at, at + 2), 16))
  assert.ok(blue > green && green > red)
  // Red: red clearly leads
  const [r, g, b] = [1, 3, 5].map(at => parseInt(monthTheme(12).to.slice(at, at + 2), 16))
  assert.ok(r > g * 2 && r > b * 2)
})

test('the colours are dark enough for white text, and the month wraps around', () => {
  const luminance = (hex) => {
    const [r, g, b] = [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255)
      .map(channel => channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }

  for (const theme of MONTH_THEMES) {
    for (const colour of [theme.from, theme.to]) {
      // Contrast with white text of at least 3:1, as for large text
      assert.ok(1.05 / (luminance(colour) + 0.05) >= 3, `${theme.plant} ${colour}`)
    }
  }
  assert.equal(monthTheme(13), monthTheme(1))
  assert.equal(monthTheme(0), monthTheme(12))
})

test('every plant has a drawing made only of shapes inside the art box', () => {
  assert.deepEqual([...PLANTS].sort(), MONTH_THEMES.map(theme => theme.plant).sort())
  assert.equal(`${ART_WIDTH}x${ART_HEIGHT}`, '240x140')

  for (const plant of PLANTS) {
    const art = plantArt(plant)
    assert.ok(art.length > 200, plant)
    assert.doesNotMatch(art, /<script|onload|onerror|javascript:|NaN|undefined/i, plant)
    // Open and close tags balance for the container tags used
    assert.equal((art.match(/<g[ >]/g) ?? []).length, (art.match(/<\/g>/g) ?? []).length, plant)
  }
  assert.equal(plantArt('cactus'), '')
})

test('the month selector is a coloured panel for the month shown', async () => {
  const picker = await readFile(new URL('../app/components/MonthSelector.vue', import.meta.url), 'utf8')

  assert.match(picker, /monthTheme\(shown\.value\.month\)/)
  assert.match(picker, /plantArt\(theme\.value\.plant\)/)
  assert.match(picker, /linear-gradient\(135deg, \$\{theme\.from\}, \$\{theme\.to\}\)/)
  assert.match(picker, /v-html="art"/)
  // The plant overlays the panel instead of being clipped by it, with an SVG shadow
  assert.match(picker, /rounded-3xl p-3\.5 text-white"/)
  assert.doesNotMatch(picker, /relative isolate w-full overflow-hidden/)
  assert.match(picker, /<svg\s+:key="shown\.month"\s+class="month-plant [^"]*overflow-visible"/)
  assert.match(picker, /<feDropShadow[\s\S]*<g filter="url\(#month-plant-shadow\)" v-html="art" \/>/)
  // The plant again behind everything: large and blurred, centred at three quarters of the width, inside the clipped layer
  assert.match(picker, /overflow-hidden rounded-3xl"[\s\S]*?right-\[8\.33%\] top-1\/2[^"]*w-1\/3 -translate-y-1\/2[\s\S]*?<feGaussianBlur[\s\S]*?ref="backdropArt" filter="url\(#month-plant-blur\)" v-html="art"[\s\S]*?<\/div>\s*<!-- The plant is not clipped/)
  assert.match(picker, /getBBox\(\)/)
  // The shadow is in the month's own colours
  assert.match(picker, /boxShadow:[^}]*\$\{theme\.to\}[^}]*\$\{theme\.from\}/)
  assert.match(picker, /prefers-reduced-motion: reduce/)
  // The plant grows in and sways, and stops for reduced motion
  assert.match(picker, /\.month-plant \{[^}]*month-plant-grow[^}]*month-plant-sway/)
  assert.match(picker, /\.month-theme-fade, \.month-plant, \.month-shimmer \{ animation: none; \}/)
  // The shimmer of the cash flow summary's card, in white, inside the clipped layer
  assert.match(picker, /<div class="month-shimmer absolute inset-0" \/>\s*<\/div>/)
  assert.match(picker, /\.month-shimmer \{[^}]*rgb\(255 255 255 \/ 0\.2\)[^}]*animation: month-shimmer 5\.6s ease-in-out infinite/)
  // Twice as fast as the card's 4.8s pass (60% of 8s), with the same 3.2s pause
  assert.match(picker, /@keyframes month-shimmer \{[\s\S]*?42\.86%, 100% \{/)
})
