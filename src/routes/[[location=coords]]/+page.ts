import parseLocation from "$lib/parseLocation"
import type { PageLoad } from "./$types"

// A location in the path (e.g. /33.4484,-112.074) overrides the browser's
// geolocation, and the geolocation request is never made.
export const load: PageLoad = ({ params }) => {
  return { urlCoords: parseLocation(params.location) }
}
