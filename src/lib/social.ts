import suncalc from "suncalc"
import tzlookup from "tz-lookup"
import type { Coords } from "./parseLocation"

const share4 = (n: number) => String(Number(n.toFixed(4)))

/** "44.0992°N, 70.2185°W" */
export function prettyCoords({ lat, long }: Coords): string {
  const ns = lat < 0 ? "S" : "N"
  const ew = long < 0 ? "W" : "E"
  return `${Math.abs(Number(lat.toFixed(4)))}°${ns}, ${Math.abs(Number(long.toFixed(4)))}°${ew}`
}

/** The tidy URL path for a location, e.g. "44.0992,-70.2185". */
export const coordsPath = ({ lat, long }: Coords) => `${share4(lat)},${share4(long)}`

export interface Place {
  label: string
  timeZone: string
  sunrise: string
  sunset: string
  sunriseUtc: string
  sunsetUtc: string
}

const clock = (d: Date, timeZone: string) =>
  Number.isNaN(d.getTime())
    ? ""
    : new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit" }).format(d)

const utc24 = (d: Date) =>
  Number.isNaN(d.getTime())
    ? ""
    : new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", hour12: false, hour: "2-digit", minute: "2-digit" }).format(d)

/** Everything the social cards say about a place, computed for `now`. */
export function describePlace(coords: Coords, now = new Date()): Place {
  let timeZone = "UTC"
  try {
    timeZone = tzlookup(coords.lat, coords.long)
  } catch {
    /* open ocean etc. keeps UTC */
  }
  const t = suncalc.getTimes(now, coords.lat, coords.long)
  return {
    label: prettyCoords(coords),
    timeZone,
    sunrise: clock(t.sunrise, timeZone),
    sunset: clock(t.sunset, timeZone),
    sunriseUtc: utc24(t.sunrise),
    sunsetUtc: utc24(t.sunset)
  }
}
