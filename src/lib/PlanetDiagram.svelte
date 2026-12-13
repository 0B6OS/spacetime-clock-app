<script lang="ts">
  // Two pictures that explain the two rings:
  //  - the time ring is one spin of the planet (seen from above the pole)
  //  - the date ring is one trip of the planet around the sun
  // Every angle here is the same number the rings use, measured clockwise
  // from the top of the ring (time: from solar noon, date: from the summer
  // solstice of the viewer's hemisphere).
  export let time360 = 0
  export let date360 = 0
  export let lat = 0
  export let hasLocation = false
  export let south = false
  export let sunrise360 = 0
  export let sunset360 = 0

  const rad = (deg: number) => (deg * Math.PI) / 180
  const TILT = 23.44

  // Seen from above the pole of the viewer's hemisphere. From above the north
  // pole the planet spins and orbits counterclockwise; from above the south
  // pole, clockwise. `dir` turns a ring angle into a screen direction.
  $: dir = south ? 1 : -1

  // Point at ring-angle `a` (degrees, 0 = top) on a circle around (cx, cy).
  const pt = (cx: number, cy: number, r: number, a: number, d: number) => ({
    x: cx + d * r * Math.sin(rad(a)),
    y: cy - r * Math.cos(rad(a))
  })
  const arc = (cx: number, cy: number, r: number, a1: number, a2: number, d: number) => {
    const n = Math.max(2, Math.ceil(Math.abs(a2 - a1) / 4))
    return Array.from({ length: n + 1 }, (_, i) => {
      const p = pt(cx, cy, r, a1 + ((a2 - a1) * i) / n, d)
      return `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`
    }).join(" ")
  }

  // A degree label placed outside a circle. 0 is the top, then clockwise on the rings.
  const tag = (cx: number, cy: number, r: number, a: number, d: number, deg: string, name: string) => {
    const p = pt(cx, cy, r, a, d)
    const top = a === 0
    const bottom = a === 180
    const side = !top && !bottom
    const right = p.x > cx
    return {
      deg,
      name,
      px: p.x,
      py: p.y,
      x: p.x + (side ? (right ? 12 : -12) : 0),
      anchor: side ? (right ? "start" : "end") : "middle",
      y1: top ? p.y - 26 : bottom ? p.y + 24 : p.y - 2,
      y2: top ? p.y - 7 : bottom ? p.y + 43 : p.y + 18
    }
  }

  // ---- Panel A: the spin --------------------------------------------------
  const A = { cx: 300, cy: 395, R: 180 }
  // Days since the hemisphere's summer solstice, and the sun's declination.
  $: daysSinceJune = (date360 / 359) * 365.25 + (south ? 182.6 : 0)
  $: decl = TILT * Math.cos(rad((daysSinceJune / 365.25) * 360))
  // Where the day/night edge crosses the planet when looked at from above the pole.
  // (An ellipse, because the day/night edge is a tilted circle seen end-on.)
  $: termPts = Array.from({ length: 61 }, (_, i) => {
    const w = -A.R + (A.R * 2 * i) / 60
    const y = A.cy + (south ? -1 : 1) * Math.sin(rad(decl)) * Math.sqrt(Math.max(0, A.R * A.R - w * w))
    return `${i ? "L" : "M"}${(A.cx + w).toFixed(1)} ${y.toFixed(1)}`
  }).join(" ")
  $: litPath = `${termPts} A${A.R} ${A.R} 0 0 0 ${A.cx - A.R} ${A.cy} Z`
  $: rho = A.R * Math.cos(rad(lat))
  $: you = pt(A.cx, A.cy, rho, time360, dir)
  // Ring colours its daylight arc from sunrise360+90 to sunset360+90.
  $: dayFrom = sunrise360 + 90
  $: dayTo = sunset360 + 90 + (sunset360 > sunrise360 ? 0 : 360)
  $: dayPath = hasLocation && (sunrise360 || sunset360) ? arc(A.cx, A.cy, rho, dayFrom, dayTo, dir) : ""
  $: spinArrow = arc(A.cx, A.cy, A.R + 26, 105, 150, dir)
  $: solarHours = (12 + (time360 / 360) * 24) % 24
  $: solarClock =
    String(Math.floor(solarHours)).padStart(2, "0") +
    ":" +
    String(Math.floor((solarHours % 1) * 60)).padStart(2, "0")

  $: spinTags = [
    tag(A.cx, A.cy, A.R + 22, 0, dir, "0°", "solar noon"),
    tag(A.cx, A.cy, A.R + 22, 90, dir, "90°", "6 pm"),
    tag(A.cx, A.cy, A.R + 22, 180, dir, "180°", "midnight"),
    tag(A.cx, A.cy, A.R + 22, 270, dir, "270°", "6 am")
  ]

  // ---- Panel B: the orbit -------------------------------------------------
  const B = { cx: 300, cy: 350, R: 205 }
  $: earth = pt(B.cx, B.cy, B.R, daysSinceJune * (360 / 365.25), dir)
  // The lit side of the little planet faces the sun at the centre.
  $: earthFacing = (Math.atan2(B.cy - earth.y, B.cx - earth.x) * 180) / Math.PI
  const seasons = [
    { color: "hsl(55deg 100% 50%)", from: 0 },
    { color: "hsl(25deg 85% 50%)", from: 90 },
    { color: "hsl(200deg 80% 65%)", from: 180 },
    { color: "hsl(130deg 70% 55%)", from: 270 }
  ]
  // The four turning points; June sits at the top. The ring's 0° is the summer
  // solstice of your hemisphere, so in the south it is December (the bottom).
  $: marks = [
    { a: 0, t: "June solstice" },
    { a: 90, t: "September equinox" },
    { a: 180, t: "December solstice" },
    { a: 270, t: "March equinox" }
  ].map((m) => ({
    ...tag(B.cx, B.cy, B.R + (m.a % 180 === 0 ? 52 : 24), m.a, dir, `${(m.a + (south ? 180 : 0)) % 360}°`, m.t),
    ex: pt(B.cx, B.cy, B.R, m.a, dir).x,
    ey: pt(B.cx, B.cy, B.R, m.a, dir).y
  }))
</script>

<div class="grid grid-cols-1 lg:grid-cols-2 gap-8 w-full max-w-[110rem] mx-auto px-6 md:px-12">
  <figure class="panel">
    <figcaption class="panel-title">
      <span class="panel-kicker">Date ring</span>
      One trip around the sun
    </figcaption>
    <svg viewBox="-130 0 860 710" role="img" aria-label="The planet's orbit around the sun, coloured by season">
      <!-- seasons around the orbit, same colours as the date ring -->
      {#each seasons as s}
        <path d={arc(B.cx, B.cy, B.R, s.from, s.from + 90, dir)} fill="none" stroke={s.color} stroke-width="16" stroke-opacity="0.85" />
      {/each}
      {#each marks as m}
        <circle cx={m.ex} cy={m.ey} r="6" fill="hsl(34deg 73% 90%)" />
        <text x={m.x} y={m.y1} text-anchor={m.anchor} class="svg-label deg">{m.deg}</text>
        <text x={m.x} y={m.y2} text-anchor={m.anchor} class="svg-label dim">{m.name}</text>
      {/each}

      <!-- the sun -->
      <circle cx={B.cx} cy={B.cy} r="110" fill="url(#pd-glow)" />
      <circle cx={B.cx} cy={B.cy} r="42" fill="url(#pd-sun)" />
      <text x={B.cx} y={B.cy + 70} text-anchor="middle" class="svg-label">Sun</text>

      <!-- the planet, lit on the side facing the sun, with its tilted axis -->
      <g transform={`translate(${earth.x} ${earth.y})`}>
        <circle r="30" fill="hsl(230deg 45% 9%)" stroke="hsl(34deg 73% 90% / 0.4)" stroke-width="2" />
        <g transform={`rotate(${earthFacing})`}>
          <path d="M0 -30 A30 30 0 0 1 0 30 Z" fill="hsl(205deg 65% 52%)" />
        </g>
        <circle r="30" fill="none" stroke="hsl(34deg 73% 90% / 0.4)" stroke-width="2" />
        <line x1="0" y1="-42" x2="0" y2="42" stroke="hsl(34deg 73% 90% / 0.8)" stroke-width="2.5" transform="rotate(-23.44)" />
      </g>
      <text x={earth.x + (B.cx - earth.x) * 0.3} y={earth.y + (B.cy - earth.y) * 0.3 + 5} text-anchor="middle" class="svg-label strong">Earth today · {date360.toFixed(0)}°</text>

      <text x={B.cx} y="702" text-anchor="middle" class="svg-label dim">Seen from above the {south ? "south" : "north"} pole · the axis always tilts the same way, 23.4°</text>
    </svg>
    <p class="panel-text">
      The date ring starts at your hemisphere's <b>summer solstice</b>, when your half of the planet leans most toward the sun.
      Today the planet is <b class="text-secondary">{date360.toFixed(0)}°</b> of the way round, which is why the ring is partly filled.
      The tilt, not the distance, makes the seasons.
    </p>
  </figure>

  <figure class="panel">
    <figcaption class="panel-title">
      <span class="panel-kicker">Time ring</span>
      One spin of the planet
    </figcaption>
    <svg viewBox="-130 0 860 710" role="img" aria-label="The planet seen from above its pole, spinning under the sun">
      <defs>
        <radialGradient id="pd-sun">
          <stop offset="0%" stop-color="hsl(310deg 100% 80%)" />
          <stop offset="60%" stop-color="hsl(310deg 100% 55%)" />
          <stop offset="100%" stop-color="hsl(310deg 100% 50%)" />
        </radialGradient>
        <radialGradient id="pd-glow">
          <stop offset="0%" stop-color="hsl(310deg 100% 60%)" stop-opacity="0.55" />
          <stop offset="100%" stop-color="hsl(310deg 100% 60%)" stop-opacity="0" />
        </radialGradient>
        <linearGradient id="pd-day" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="hsl(205deg 60% 42%)" />
          <stop offset="100%" stop-color="hsl(220deg 50% 22%)" />
        </linearGradient>
        <marker id="pd-arrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" fill="hsl(34deg 73% 90%)" />
        </marker>
      </defs>

      <!-- sun and its light -->
      <circle cx={A.cx} cy="58" r="90" fill="url(#pd-glow)" />
      <circle cx={A.cx} cy="58" r="32" fill="url(#pd-sun)" />
      {#each [-150, -100, -50, 0, 50, 100, 150] as dx}
        <line x1={A.cx + dx} y1="100" x2={A.cx + dx} y2={A.cy - Math.sqrt(Math.max(0, A.R * A.R - dx * dx)) - 6} stroke="hsl(310deg 100% 70%)" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="3 9" />
      {/each}
      <text x={A.cx + 50} y="52" class="svg-label">Sun</text>

      <!-- the planet: night, then the lit part above the day/night edge -->
      <circle cx={A.cx} cy={A.cy} r={A.R} fill="hsl(230deg 45% 7%)" stroke="hsl(34deg 73% 90% / 0.2)" stroke-width="2" />
      <path d={litPath} fill="url(#pd-day)" />
      <path d={termPts} fill="none" stroke="hsl(34deg 73% 90% / 0.3)" stroke-dasharray="4 6" />
      <text x={A.cx} y={A.cy + A.R * 0.6} text-anchor="middle" class="svg-label dim">night</text>
      <text x={A.cx} y={A.cy - A.R * 0.62} text-anchor="middle" class="svg-label dim">day</text>

      <!-- where 0°, 90°, 180° and 270° are -->
      {#each spinTags as m}
        <circle cx={m.px} cy={m.py} r="5" fill="hsl(34deg 73% 90%)" />
        <text x={m.x} y={m.y1} text-anchor={m.anchor} class="svg-label deg">{m.deg}</text>
        <text x={m.x} y={m.y2} text-anchor={m.anchor} class="svg-label dim">{m.name}</text>
      {/each}

      <!-- the pole, and the circle your place travels on -->
      <circle cx={A.cx} cy={A.cy} r="4" fill="hsl(34deg 73% 90%)" />
      <text x={A.cx + 10} y={A.cy + 5} class="svg-label dim">{south ? "S" : "N"} pole</text>
      {#if hasLocation}
        <circle cx={A.cx} cy={A.cy} r={rho} fill="none" stroke="hsl(34deg 73% 90% / 0.3)" stroke-dasharray="2 6" />
        {#if dayPath}
          <path d={dayPath} fill="none" stroke="hsl(39deg 100% 50%)" stroke-width="9" stroke-linecap="round" />
        {/if}
        <line x1={A.cx} y1={A.cy} x2={you.x} y2={you.y} stroke="hsl(310deg 100% 60% / 0.6)" stroke-width="2" />
        <circle cx={you.x} cy={you.y} r="15" fill="hsl(310deg 100% 50%)" style="filter: drop-shadow(0 0 8px hsl(310deg 100% 50%))" />
        <circle cx={you.x} cy={you.y} r="5" fill="white" />
        <text x={you.x} y={you.y - 24} text-anchor="middle" class="svg-label strong">You · {time360.toFixed(0)}°</text>
      {/if}

      <!-- which way it spins -->
      <path d={spinArrow} fill="none" stroke="hsl(34deg 73% 90%)" stroke-width="3" marker-end="url(#pd-arrow)" />
      <text x={A.cx + dir * (A.R + 40)} y={A.cy + 120} text-anchor={south ? "start" : "end"} class="svg-label dim">Earth spins this way</text>

      <text x={A.cx} y="702" text-anchor="middle" class="svg-label dim">Seen from above the {south ? "south" : "north"} pole</text>
    </svg>
    <p class="panel-text">
      {#if hasLocation}
        Your place is the dot. At <b>solar noon</b> it faces the sun, at the top. It has since turned
        <b class="text-secondary">{time360.toFixed(0)}°</b>, so the sun's clock reads <b>{solarClock}</b>. The amber part of your circle is where you are in daylight.
        The sun marker on the time ring shows exactly this angle.
      {:else}
        Once we know where you are, your place appears here as a dot. At solar noon it faces the sun, at the top, and the time ring marks how far it has turned since.
      {/if}
    </p>
  </figure>
</div>

<style>
  .panel {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    padding: 1.75rem 1.5rem 2rem;
    border-radius: 1.5rem;
    background: hsla(var(--background), 0.3);
    border: 1px solid hsla(var(--foreground), 0.1);
    box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
  }
  .panel-title {
    text-align: center;
    font-size: clamp(1.4rem, 2vw, 2.4rem);
    font-weight: 300;
  }
  .panel-kicker {
    display: block;
    font-size: clamp(0.9rem, 1.1vw, 1.25rem);
    letter-spacing: 0.25em;
    text-transform: uppercase;
    color: hsl(var(--accent));
  }
  svg {
    width: 100%;
    height: auto;
    max-height: 80vh;
  }
  .panel-text {
    text-align: center;
    max-width: 44rem;
    margin: 0 auto;
    font-size: clamp(1rem, 1.3vw, 1.5rem);
    line-height: 1.5;
    opacity: 0.8;
  }
  .svg-label {
    font-size: 20px;
    fill: hsl(34deg 73% 90%);
    paint-order: stroke;
    stroke: hsl(264deg 100% 1%);
    stroke-width: 5px;
    stroke-linejoin: round;
  }
  .svg-label.deg {
    font-size: 24px;
    font-weight: 700;
    fill: hsl(34deg 96% 52%);
  }
  .svg-label.dim {
    opacity: 0.6;
    font-size: 17px;
  }
  .svg-label.strong {
    font-weight: 600;
  }
</style>
