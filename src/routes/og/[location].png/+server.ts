import { error, redirect } from "@sveltejs/kit"
import parseLocation from "$lib/parseLocation"
import type { RequestHandler } from "./$types"

// /og/44.0992,-70.2185.png : the social card for a location link.
export const GET: RequestHandler = async ({ params }) => {
  const coords = parseLocation(params.location)
  if (!coords) throw error(404, "Not a location")

  try {
    // Loaded on demand: the WebAssembly renderer only exists in the deployed
    // worker, so under `vite dev` this falls back to the default card.
    const [{ locationCardSvg }, { svgToPng }] = await Promise.all([import("$lib/ogCard"), import("$lib/ogRender")])
    const png = await svgToPng(locationCardSvg(coords))
    return new Response(png, {
      headers: {
        "content-type": "image/png",
        // The card shows today's sunrise and sunset, so a day is long enough.
        "cache-control": "public, max-age=3600, s-maxage=86400"
      }
    })
  } catch (e) {
    console.error("og render failed", e)
    throw redirect(302, "/og-default.png")
  }
}
