import { describe, expect, it } from "vitest"
import parseLocation from "./parseLocation"

describe("parseLocation", () => {
  it.each([
    ["33.4484,-112.074", { lat: 33.4484, long: -112.074 }],
    ["@51.5; -0.12", { lat: 51.5, long: -0.12 }],
    [".5,+180", { lat: 0.5, long: 180 }]
  ])("parses %s", (raw, expected) => {
    expect(parseLocation(raw)).toEqual(expected)
  })

  it.each([undefined, null, "", "1", "91,0", "0,-181", "1e2,0", "1,2,3"])(
    "rejects invalid coordinates: %s",
    (raw) => {
      expect(parseLocation(raw)).toBeNull()
    }
  )
})
