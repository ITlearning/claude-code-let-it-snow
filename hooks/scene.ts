// The desktop and mobile backdrop: a snowy night (or a pale winter day in
// light mode) with a string of lights, pine trees on the hills and falling snow.
// Built once, as one SVG string, from a seeded random so it is the same each load.

const W = 1600
const H = 1000

function seeded(seed: number): () => number {
  let a = seed >>> 0

  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const n = (value: number) => Math.round(value * 10) / 10

type Layer = { name: string; count: number; rMin: number; rMax: number }

const FAR: Layer = { name: 'far', count: 70, rMin: 1.2, rMax: 2.1 }
const MID: Layer = { name: 'mid', count: 44, rMin: 2.2, rMax: 3.3 }
const NEAR: Layer = { name: 'near', count: 18, rMin: 3.6, rMax: 5.6 }

// One layer of snow: the flakes once in view and once again a screen above,
// so a fall of exactly one screen height loops with no seam.
function snowLayer(layer: Layer, random: () => number): string {
  const flakes: string[] = []

  for (let i = 0; i < layer.count; i += 1) {
    const x = n(random() * W)
    const y = n(random() * H)
    const r = n(layer.rMin + random() * (layer.rMax - layer.rMin))
    flakes.push(`<circle cx="${x}" cy="${y}" r="${r}"/>`)
    flakes.push(`<circle cx="${x}" cy="${n(y - H)}" r="${r}"/>`)
  }

  return `<g class="fall ${layer.name}"><g class="sway ${layer.name}">${flakes.join('')}</g></g>`
}

function pine(x: number, base: number, height: number): string {
  const tiers = 3
  const parts: string[] = []

  for (let i = 0; i < tiers; i += 1) {
    const top = base - height + (i * height) / 3.6
    const bottom = top + height / 2.1
    const half = (height * 0.3 * (i + 1.4)) / 2.4
    parts.push(`M${n(x)} ${n(top)}L${n(x + half)} ${n(bottom)}L${n(x - half)} ${n(bottom)}Z`)
  }
  const trunk = height * 0.06
  parts.push(`M${n(x - trunk)} ${n(base - height * 0.12)}h${n(trunk * 2)}v${n(height * 0.14)}h${n(-trunk * 2)}Z`)

  return parts.join('')
}

function star(cx: number, cy: number, outer: number): string {
  const points: string[] = []

  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? outer : outer * 0.45
    const angle = -Math.PI / 2 + (i * Math.PI) / 5
    points.push(`${n(cx + radius * Math.cos(angle))},${n(cy + radius * Math.sin(angle))}`)
  }

  return points.join(' ')
}

// A sagging wire across the top with bulbs that glow slowly, never flash.
function lights(random: () => number): string {
  const colors = ['red', 'gold', 'green', 'blue']
  const spans = 4
  const spanWidth = W / spans
  const sag = 46
  const top = 18
  let wire = `M0 ${top}`
  const bulbs: string[] = []
  let index = 0

  for (let s = 0; s < spans; s += 1) {
    const x0 = s * spanWidth
    wire += `Q${n(x0 + spanWidth / 2)} ${top + sag * 2} ${n(x0 + spanWidth)} ${top}`

    for (let k = 1; k <= 6; k += 1) {
      const t = k / 7
      const x = x0 + t * spanWidth
      const y = top + 2 * (1 - t) * t * sag * 2
      const color = colors[index % colors.length] ?? 'gold'
      const delay = n(-random() * 4)
      bulbs.push(
        `<g class="bulb ${color}" style="animation-delay:${delay}s">` +
          `<circle class="halo" cx="${n(x)}" cy="${n(y + 9)}" r="12"/>` +
          `<ellipse cx="${n(x)}" cy="${n(y + 9)}" rx="5" ry="7"/>` +
          `</g>`,
      )
      index += 1
    }
  }

  return `<path class="wire" d="${wire}"/>${bulbs.join('')}`
}

function decoratedTree(x: number, base: number, height: number, random: () => number): string {
  const balls: string[] = []
  const colors = ['red', 'gold', 'blue']

  for (let i = 0; i < 9; i += 1) {
    const rowT = 0.25 + (i / 9) * 0.6
    const y = base - height + rowT * height
    const half = rowT * height * 0.33
    const bx = x + (random() * 2 - 1) * half * 0.75
    balls.push(`<circle class="ball ${colors[i % 3] ?? 'red'}" cx="${n(bx)}" cy="${n(y)}" r="5"/>`)
  }

  return (
    `<path class="tree" d="${pine(x, base, height)}"/>` +
    balls.join('') +
    `<polygon class="star" points="${star(x, base - height - 6, 16)}"/>`
  )
}

export function buildScene(): string {
  const random = seeded(1225)
  const css = `
.sky0{stop-color:#050d18}.sky1{stop-color:#0f2236}.sky2{stop-color:#1c3a55}
.hill-back{fill:#7d97ae}.hill-front{fill:#b9cbdc}
.tree{fill:#0c2a20}.tree-far{fill:#123a2e}
.moon{fill:#f3f1e4;opacity:0.9}
.snow circle{fill:#ffffff}
.far{opacity:0.45}.mid{opacity:0.7}.near{opacity:0.9}
.wire{fill:none;stroke:#1d2a22;stroke-width:2}
.bulb ellipse{opacity:0.95}.bulb .halo{opacity:0.16}
.red{fill:#e2384d}.gold{fill:#f4c542}.green{fill:#3fbf73}.blue{fill:#5aa8f0}
.star{fill:#f6cf4a}
@media (prefers-color-scheme: light) {
.sky0{stop-color:#8fadc9}.sky1{stop-color:#bcd0e2}.sky2{stop-color:#e6eef5}
.hill-back{fill:#e1eaf2}.hill-front{fill:#fbfdff}
.tree{fill:#21503f}.tree-far{fill:#3d6e5b}
.moon{opacity:0}
.snow circle{fill:#ffffff;stroke:#90a9c1;stroke-width:0.6}
.wire{stroke:#5d6b63}
}
.fall{animation:fall linear infinite}
.fall.far{animation-duration:46s}.fall.mid{animation-duration:30s}.fall.near{animation-duration:19s}
.sway{animation:sway ease-in-out infinite alternate}
.sway.far{animation-duration:9s}.sway.mid{animation-duration:6.5s}.sway.near{animation-duration:5s}
.bulb{animation:glow 4s ease-in-out infinite alternate}
.star{animation:glow 5s ease-in-out infinite alternate}
@keyframes fall{from{transform:translate(0,0)}to{transform:translate(0,${H}px)}}
@keyframes sway{from{transform:translate(-22px,0)}to{transform:translate(22px,0)}}
@keyframes glow{from{opacity:0.55}to{opacity:1}}
`
  const backHill = `M0 790Q260 730 560 780T1160 760T1600 770V${H}H0Z`
  const frontHill = `M0 880Q380 820 780 892T1600 862V${H}H0Z`
  const farTrees = [pine(1010, 784, 90), pine(1080, 780, 70), pine(420, 772, 80), pine(480, 778, 60)].join('')
  const nearTrees = [pine(330, 896, 170), pine(440, 890, 120), pine(1400, 876, 140)].join('')

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">` +
    `<style>${css}</style>` +
    `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" class="sky0"/><stop offset="0.6" class="sky1"/><stop offset="1" class="sky2"/>` +
    `</linearGradient></defs>` +
    `<rect width="${W}" height="${H}" fill="url(#sky)"/>` +
    `<circle class="moon" cx="1180" cy="190" r="40"/>` +
    `<g class="snow">${snowLayer(FAR, random)}</g>` +
    `<path class="hill-back" d="${backHill}"/>` +
    `<path class="tree-far" d="${farTrees}"/>` +
    `<g class="snow">${snowLayer(MID, random)}</g>` +
    `<path class="hill-front" d="${frontHill}"/>` +
    `<path class="tree" d="${nearTrees}"/>` +
    decoratedTree(1240, 884, 230, random) +
    lights(random) +
    `<g class="snow">${snowLayer(NEAR, random)}</g>` +
    `</svg>`
  )
}
