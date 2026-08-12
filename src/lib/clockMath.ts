const DAY_MS = 24 * 60 * 60 * 1000

export function normalizeAngle(angle: number): number {
  return ((angle % 360) + 360) % 360
}

export function getDateRingAngle(datetime: Date, summerSolstice: Date): number {
  const daysSinceSolstice = Math.floor(
    (datetime.getTime() - summerSolstice.getTime()) / DAY_MS
  )
  return (daysSinceSolstice / 365.25) * 359
}

export function getSolarRingAngles(
  datetime: Date,
  solarNoon: Date,
  sunrise: Date,
  sunset: Date
) {
  return {
    time: ((datetime.getTime() - solarNoon.getTime()) / DAY_MS) * 359,
    sunrise: normalizeAngle(
      ((sunrise.getTime() - solarNoon.getTime()) / DAY_MS) * 360 - 90
    ),
    sunset: normalizeAngle(
      ((sunset.getTime() - solarNoon.getTime()) / DAY_MS) * 360 - 90
    )
  }
}
