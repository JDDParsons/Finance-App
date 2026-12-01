// Small flat illustrations of a plant for each month, as SVG markup. They are
// drawn in a 240 x 140 box, with the plant toward the right, behind the month's
// name. The markup is built here from fixed numbers only, never from user input.

export const ART_WIDTH = 240
export const ART_HEIGHT = 140

const round = (value: number) => Math.round(value * 10) / 10

function circle(x: number, y: number, r: number, fill: string, opacity = 1) {
  return `<circle cx="${round(x)}" cy="${round(y)}" r="${round(r)}" fill="${fill}" opacity="${opacity}"/>`
}

// Petals fanned out around a point, each an ellipse that starts at the centre
function petals(x: number, y: number, count: number, length: number, width: number, fill: string, turn = 0, opacity = 1) {
  return Array.from({ length: count }, (_, index) => {
    const angle = turn + (360 / count) * index
    return `<ellipse cx="${round(x)}" cy="${round(y - length / 2)}" rx="${round(width / 2)}" ry="${round(length / 2)}" fill="${fill}" opacity="${opacity}" transform="rotate(${round(angle)} ${round(x)} ${round(y)})"/>`
  }).join('')
}

function stem(path: string, stroke: string, width = 2.5) {
  return `<path d="${path}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round"/>`
}

// A pointed leaf from (x, y), reaching out at an angle (0 = right, 90 = down)
function leaf(x: number, y: number, length: number, angle: number, fill: string, width = length * 0.32) {
  const half = round(width / 2)
  return `<path d="M0 0Q${round(length / 2)} ${-half} ${round(length)} 0Q${round(length / 2)} ${half} 0 0Z" fill="${fill}" transform="translate(${round(x)} ${round(y)}) rotate(${round(angle)})"/>`
}

// A star-shaped outline of alternating long and short points, stretched to fit
function spiky(x: number, y: number, points: number, outer: number, inner: number, stretch: number, angle: number, fill: string) {
  const corners = Array.from({ length: points * 2 }, (_, index) => {
    const turn = (Math.PI / points) * index
    const radius = index % 2 ? inner : outer
    return `${round(Math.cos(turn) * radius * stretch)},${round(Math.sin(turn) * radius)}`
  })
  return `<polygon points="${corners.join(' ')}" fill="${fill}" transform="translate(${round(x)} ${round(y)}) rotate(${round(angle)})"/>`
}

const WHITE = '#ffffff'
const LEAF = '#1fbf5f'
const LEAF_DARK = '#12994a'

function snowdrops() {
  const drop = (x: number, y: number) =>
    stem(`M${x} 136Q${x} ${y - 14} ${x + 8} ${y}`, LEAF, 2.5)
    + `<ellipse cx="${x + 9}" cy="${y + 9}" rx="7" ry="14" fill="${WHITE}" transform="rotate(-18 ${x + 9} ${y + 9})"/>`
    + `<ellipse cx="${x + 5}" cy="${y + 8}" rx="4" ry="11" fill="#b3deff" transform="rotate(-18 ${x + 5} ${y + 8})"/>`
  return leaf(150, 138, 62, -70, LEAF_DARK) + leaf(176, 138, 56, -105, LEAF) + leaf(206, 138, 60, -78, LEAF_DARK)
    + drop(150, 62) + drop(184, 40) + drop(212, 72)
}

function violets() {
  const flower = (x: number, y: number, size: number) =>
    petals(x, y, 5, size, size * 0.6, '#b866ff', 36) + circle(x, y, size * 0.17, '#ffe14d')
  return leaf(150, 130, 50, -30, LEAF_DARK) + leaf(190, 136, 56, -140, LEAF) + leaf(214, 132, 40, -50, LEAF_DARK)
    + stem('M168 130Q164 96 170 70', LEAF, 2) + stem('M204 134Q214 100 206 52', LEAF, 2) + stem('M188 134Q190 90 184 40', LEAF, 2)
    + flower(170, 66, 22) + flower(206, 50, 24) + flower(184, 36, 20)
}

function daffodils() {
  const flower = (x: number, y: number, size: number) =>
    petals(x, y, 6, size, size * 0.46, '#ffe94d', 0)
    + circle(x, y, size * 0.3, '#ff8a00') + circle(x, y, size * 0.18, '#ffb800')
  return leaf(150, 138, 76, -68, LEAF_DARK) + leaf(180, 138, 84, -96, LEAF) + leaf(212, 138, 70, -112, LEAF_DARK)
    + stem('M170 136Q168 90 172 62', LEAF, 2.5) + stem('M196 136Q198 80 192 40', LEAF, 2.5) + stem('M216 134Q222 100 214 76', LEAF, 2.5)
    + flower(172, 58, 28) + flower(192, 36, 30) + flower(214, 72, 24)
}

function cherryBlossom() {
  const blossom = (x: number, y: number, size: number) =>
    petals(x, y, 5, size, size * 0.8, '#ffa3c2', 18) + circle(x, y, size * 0.16, '#ff5c8f')
  return stem('M236 140Q196 112 170 96Q150 84 128 84', '#5b3a2e', 5)
    + stem('M196 112Q190 88 178 70', '#5b3a2e', 3) + stem('M214 124Q226 98 222 72', '#5b3a2e', 3)
    + blossom(170, 96, 24) + blossom(180, 66, 22) + blossom(222, 68, 26) + blossom(142, 84, 20) + blossom(204, 100, 18)
    + blossom(232, 102, 14) + circle(160, 60, 3, '#ffa3c2', 0.8) + circle(240, 40, 3, '#ffa3c2', 0.8) + circle(120, 110, 3, '#ffa3c2', 0.8)
}

function lilyOfTheValley() {
  const sprig = (baseX: number, tipX: number, topY: number) => {
    const bells = [0.18, 0.4, 0.62, 0.84].map((along) => {
      const x = baseX + (tipX - baseX) * along * 0.9 + 6
      const y = topY + 8 + along * 34
      return circle(x, y, 8, WHITE) + circle(x, y - 7, 3, '#e5f5ec')
    }).join('')
    return stem(`M${baseX} 138Q${baseX - 8} ${topY - 4} ${tipX} ${topY + 6}`, LEAF, 2) + bells
  }
  return leaf(150, 138, 96, -62, LEAF_DARK, 36) + leaf(190, 138, 90, -108, LEAF, 34)
    + sprig(180, 170, 40) + sprig(196, 198, 56) + sprig(168, 150, 70)
}

function roses() {
  const rose = (x: number, y: number, size: number) =>
    circle(x, y, size, '#ff7a94') + circle(x, y, size * 0.74, '#ff4565') + circle(x, y, size * 0.5, '#ff1744')
    + `<path d="M${round(x - size * 0.4)} ${round(y)}Q${x} ${round(y - size * 0.5)} ${round(x + size * 0.4)} ${round(y)}Q${x} ${round(y + size * 0.2)} ${round(x - size * 0.4)} ${round(y)}Z" fill="#c4002f"/>`
  return stem('M176 138Q174 100 180 66', LEAF, 3) + stem('M206 138Q214 96 208 48', LEAF, 3)
    + leaf(176, 112, 34, -150, LEAF_DARK) + leaf(180, 96, 34, -30, LEAF) + leaf(208, 104, 34, -30, LEAF_DARK) + leaf(206, 84, 30, -150, LEAF)
    + rose(180, 60, 20) + rose(208, 42, 24) + rose(152, 96, 16)
}

function sunflowers() {
  const flower = (x: number, y: number, size: number) =>
    petals(x, y, 14, size, size * 0.3, '#ffe500', 0) + petals(x, y, 14, size * 0.82, size * 0.28, '#ffc400', 13)
    + circle(x, y, size * 0.42, '#7a3b0c') + circle(x, y, size * 0.26, '#a34a10', 0.9)
  return stem('M186 140Q184 96 188 64', LEAF, 4) + stem('M222 140Q220 110 224 84', LEAF, 3.5)
    + leaf(186, 118, 36, -145, LEAF_DARK, 14) + leaf(186, 104, 34, -38, LEAF, 14) + leaf(222, 120, 28, -140, LEAF, 12)
    + flower(188, 52, 38) + flower(226, 72, 28)
}

function waterLilies() {
  const pad = (x: number, y: number, width: number) =>
    `<ellipse cx="${x}" cy="${y}" rx="${width}" ry="${round(width * 0.28)}" fill="${LEAF_DARK}" opacity="0.9"/>`
  const lily = (x: number, y: number, size: number) =>
    petals(x, y, 8, size, size * 0.4, '#ff9fd6', 0, 0.95) + petals(x, y, 8, size * 0.72, size * 0.36, '#ff5fba', 22)
    + circle(x, y, size * 0.16, '#ffe500')
  return pad(158, 122, 44) + pad(216, 114, 32) + pad(192, 98, 22)
    + `<path d="M0 134Q60 128 240 134V140H0Z" fill="#ffffff" opacity="0.14"/>`
    + lily(162, 100, 40) + lily(214, 92, 30)
}

function asters() {
  const aster = (x: number, y: number, size: number) =>
    petals(x, y, 16, size, size * 0.14, '#9aa8ff', 0) + petals(x, y, 16, size * 0.86, size * 0.14, '#6f7cff', 11)
    + circle(x, y, size * 0.14, '#ffb800')
  return stem('M170 140Q166 100 172 70', LEAF, 2.5) + stem('M198 140Q206 90 198 46', LEAF, 2.5) + stem('M222 140Q226 110 220 90', LEAF, 2.5)
    + leaf(170, 118, 28, -150, LEAF_DARK, 10) + leaf(198, 112, 30, -35, LEAF, 10) + leaf(222, 124, 24, -150, LEAF_DARK, 10)
    + aster(172, 62, 30) + aster(198, 40, 34) + aster(220, 84, 24)
}

function mapleLeaves() {
  const maple = (x: number, y: number, size: number, angle: number, fill: string) =>
    spiky(x, y, 5, size, size * 0.42, 1, angle, fill) + stem(`M${x} ${y}L${round(x + Math.cos((angle + 90) * Math.PI / 180) * size * 1.2)} ${round(y + Math.sin((angle + 90) * Math.PI / 180) * size * 1.2)}`, '#7c2d12', 2)
  return maple(176, 56, 34, -8, '#ff7a00') + maple(220, 86, 28, 20, '#ffb000') + maple(150, 110, 22, -30, '#ff9a3d') + maple(214, 34, 18, 10, '#ffc27a')
}

function poppies() {
  const poppy = (x: number, y: number, size: number, turn: number) =>
    petals(x, y, 4, size, size * 0.95, '#ff2d2d', 45 + turn, 0.95) + petals(x, y, 4, size * 0.7, size * 0.7, '#ff5a4d', turn, 0.9)
    + circle(x, y, size * 0.2, '#1f2937')
    + Array.from({ length: 8 }, (_, index) => circle(x + Math.cos(index * 0.785) * size * 0.3, y + Math.sin(index * 0.785) * size * 0.3, size * 0.035, '#1f2937')).join('')
  return stem('M172 140Q166 100 176 68', LEAF, 2.5) + stem('M204 140Q214 96 206 44', LEAF, 2.5) + stem('M228 138Q230 110 224 92', LEAF, 2.5)
    + leaf(172, 120, 30, -150, LEAF_DARK, 10) + leaf(206, 116, 32, -30, LEAF, 10)
    + poppy(176, 62, 34, 0) + poppy(206, 40, 38, 12) + poppy(226, 88, 26, 5)
}

function holly() {
  const sprig = (x: number, y: number, size: number, angle: number) =>
    spiky(x, y, 7, size, size * 0.62, 1.7, angle, LEAF) + spiky(x, y, 7, size * 0.7, size * 0.44, 1.5, angle, LEAF_DARK)
  return `<g transform="translate(0 -22)">` + stem('M236 128Q196 112 150 108', '#5b3a2e', 3)
    + sprig(156, 84, 19, -25) + sprig(200, 80, 19, 28) + sprig(174, 114, 19, 160) + sprig(218, 112, 19, 205) + sprig(134, 112, 16, 185)
    + sprig(232, 84, 16, -20)
    + circle(184, 98, 9, '#ff2222') + circle(198, 101, 9, '#ff0f0f') + circle(190, 111, 9, '#e00000')
    + circle(181, 95, 2.4, WHITE, 0.7) + circle(195, 98, 2.4, WHITE, 0.7) + circle(187, 108, 2.4, WHITE, 0.7) + '</g>'
}

const ART: Record<string, () => string> = {
  snowdrops, violets, daffodils, 'cherry blossom': cherryBlossom, 'lily of the valley': lilyOfTheValley,
  roses, sunflowers, 'water lilies': waterLilies, asters, 'maple leaves': mapleLeaves, poppies, holly,
}

/** The SVG shapes for a plant, or an empty string when it has no drawing. */
export function plantArt(plant: string) {
  return ART[plant]?.() ?? ''
}

export const PLANTS = Object.keys(ART)
