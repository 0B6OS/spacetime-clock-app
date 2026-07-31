export interface Coords {
  lat: number
  long: number
}

const NUMBER = /^[+-]?(\d+(\.\d*)?|\.\d+)$/

/**
 * Parses a location out of a URL path segment, e.g. "33.4484,-112.074".
 * A leading "@" (Google Maps style) and ";" as a separator are also accepted.
 * Returns null for anything that isn't a valid lat/long pair.
 */
export default function parseLocation(
  raw: string | undefined | null
): Coords | null {
  if (!raw) return null

  const parts = raw.trim().replace(/^@/, "").split(/[,;]/)
  if (parts.length !== 2) return null

  const [rawLat, rawLong] = parts.map((part) => part.trim())
  if (!NUMBER.test(rawLat) || !NUMBER.test(rawLong)) return null

  const lat = Number(rawLat)
  const long = Number(rawLong)
  if (lat < -90 || lat > 90) return null
  if (long < -180 || long > 180) return null

  return { lat, long }
}
