import type { ParamMatcher } from "@sveltejs/kit"
import parseLocation from "$lib/parseLocation"

// Only let coordinate-shaped segments hit the clock route, so other paths
// (and typos) still 404 instead of silently rendering the clock.
export const match: ParamMatcher = (param) => parseLocation(param) !== null
