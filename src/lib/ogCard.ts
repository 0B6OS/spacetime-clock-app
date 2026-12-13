// The 1200x630 social card for a location, as an SVG string. Same geometry and
// colours as design/brand/build.py, plus today's numbers for the place.
import suncalc from "suncalc"
import type { Coords } from "./parseLocation"
import { describePlace, prettyCoords } from "./social"
import { getDateRingAngle } from "./clockMath"

const SEASONS = ["#ffe100", "#e8721c", "#59b6e6", "#3bd16a"]
const NIGHT = "#241d06"
const DAY = "#ffa600"
const SUN = "#ff00cc"
const YEAR = "#0f9a35"
const INK = "#f6e7d3"

const pol = (cx: number, cy: number, r: number, a: number) => {
  const t = (a * Math.PI) / 180
  return [cx + r * Math.sin(t), cy - r * Math.cos(t)] as const
}

function arc(cx: number, cy: number, r: number, a1: number, a2: number, color: string, w: number, cap = "butt") {
  const [x1, y1] = pol(cx, cy, r, a1)
  const [x2, y2] = pol(cx, cy, r, a2)
  const large = (a2 - a1 + 720) % 360 > 180 ? 1 : 0
  return `<path d="M${x1.toFixed(2)} ${y1.toFixed(2)} A${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="${cap}"/>`
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

/** Half the length of the day as an angle on the time ring, or null for polar day/night. */
function dayHalfWidth(coords: Coords, now: Date): number | "all" | "none" {
  const t = suncalc.getTimes(now, coords.lat, coords.long)
  if (Number.isNaN(t.sunrise.getTime()) || Number.isNaN(t.sunset.getTime())) {
    return suncalc.getPosition(t.solarNoon, coords.lat, coords.long).altitude > 0 ? "all" : "none"
  }
  return ((t.sunset.getTime() - t.sunrise.getTime()) / 86400000) * 180
}

export function locationCardSvg(coords: Coords, now = new Date()): string {
  const place = describePlace(coords, now)
  const south = coords.lat < 0
  const year = now.getFullYear()
  const june = new Date(now < new Date(year, 5, 21) ? year - 1 : year, 5, 21)
  const dec = new Date(now < new Date(year, 11, 21) ? year - 1 : year, 11, 21)
  const yearAngle = Math.max(4, getDateRingAngle(now, south ? dec : june))

  const [cx1, cx2, cy, r, w] = [140, 372, 256, 84, 36]
  const half = dayHalfWidth(coords, now)
  const rings: string[] = []
  SEASONS.forEach((c, i) => rings.push(arc(cx1, cy, r, i * 90, i * 90 + 90.5, c, w)))
  rings.push(arc(cx1, cy, r + w / 2 + w * 0.22, 0, Math.min(yearAngle, 359), YEAR, w * 0.3, "round"))
  rings.push(`<circle cx="${cx2}" cy="${cy}" r="${r}" fill="none" stroke="${NIGHT}" stroke-width="${w}"/>`)
  if (half === "all") rings.push(`<circle cx="${cx2}" cy="${cy}" r="${r}" fill="none" stroke="${DAY}" stroke-width="${w}"/>`)
  else if (half !== "none") rings.push(arc(cx2, cy, r, 360 - half, 360 + half, DAY, w))
  const [mx, my] = pol(cx2, cy, r + w / 2, 0)
  rings.push(`<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="${w * 0.62}" fill="${SUN}" filter="url(#glow)"/>`)

  const lines = [esc(place.timeZone.replace(/_/g, " "))]
  if (place.sunrise && place.sunset) lines.push(`Sunrise ${esc(place.sunrise)} · Sunset ${esc(place.sunset)}`)
  if (place.sunriseUtc && place.sunsetUtc) lines.push(`${esc(place.sunriseUtc)} and ${esc(place.sunsetUtc)} UTC`)
  if (half === "none") lines.push("Polar night: the sun stays down today")
  if (half === "all") lines.push("Midnight sun: the sun stays up today")
  const text = lines
    .map((l, i) => `<text x="72" y="${350 + i * 46}" font-family="Noto Sans" font-weight="300" font-size="34" fill="${INK}" fill-opacity=".8">${l}</text>`)
    .join("")

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">
<defs>
<filter id="glow" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<radialGradient id="g1" cx="78%" cy="50%" r="55%"><stop offset="0" stop-color="#3b0a52" stop-opacity=".75"/><stop offset="1" stop-color="#050308" stop-opacity="0"/></radialGradient>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0a0612"/><stop offset="1" stop-color="#030205"/></linearGradient>
</defs>
<rect width="1200" height="630" fill="url(#bg)"/><rect width="1200" height="630" fill="url(#g1)"/>
<g transform="translate(675 59)">${rings.join("")}</g>
<text x="72" y="150" font-family="Noto Sans" font-size="26" letter-spacing="8" fill="#2bd35a">SPACETIME CLOCK</text>
<text x="72" y="260" font-family="Noto Sans" font-weight="300" font-size="62" fill="${INK}">${esc(prettyCoords(coords))}</text>
${text}
<text x="72" y="582" font-family="Noto Sans" font-size="26" fill="${INK}" fill-opacity=".5">clock.starspace.group</text>
</svg>`
}
