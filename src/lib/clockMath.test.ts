import { describe, expect, it } from "vitest"
import {
  getDateRingAngle,
  getSolarRingAngles,
  normalizeAngle
} from "./clockMath"

describe("clock ring calculations", () => {
  it("normalizes angles into one revolution", () => {
    expect(normalizeAngle(-90)).toBe(270)
    expect(normalizeAngle(450)).toBe(90)
  })

  it("starts the date ring at the summer solstice", () => {
    const solstice = new Date("2026-06-21T00:00:00.000Z")

    expect(getDateRingAngle(solstice, solstice)).toBe(0)
    expect(
      getDateRingAngle(new Date("2026-12-20T00:00:00.000Z"), solstice)
    ).toBeCloseTo((182 / 365.25) * 359)
  })

  it("maps solar noon and daylight boundaries to ring angles", () => {
    const noon = new Date("2026-06-21T12:00:00.000Z")
    const angles = getSolarRingAngles(
      new Date("2026-06-21T18:00:00.000Z"),
      noon,
      new Date("2026-06-21T06:00:00.000Z"),
      new Date("2026-06-21T18:00:00.000Z")
    )

    expect(angles.time).toBeCloseTo(359 / 4)
    expect(angles.sunrise).toBe(180)
    expect(angles.sunset).toBe(0)
  })
})
