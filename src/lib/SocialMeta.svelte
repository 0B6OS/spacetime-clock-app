<script lang="ts">
  // Title, description, Open Graph and Twitter cards, and structured data.
  // A location link (/44.0992,-70.2185) gets its own card; the bare site gets
  // the default one.
  import type { Coords } from "$lib/parseLocation"
  import { coordsPath, describePlace } from "$lib/social"

  export let origin: string
  export let coords: Coords | null = null

  const SITE = "Spacetime Clock"
  const DEFAULT_DESC =
    "Two rings that show how far round the year and how far round the day you are, drawn from the sun's point of view. Share any place on Earth with a link."

  $: place = coords ? describePlace(coords) : null
  $: path = coords ? `/${coordsPath(coords)}` : "/"
  $: url = origin + path
  $: title = place ? `${SITE} · ${place.label}` : `${SITE} · the year and the day as rings`
  $: description = place
    ? `The date ring and time ring for ${place.label} (${place.timeZone.replace(/_/g, " ")}).` +
      (place.sunrise && place.sunset ? ` Today the sun rises at ${place.sunrise} and sets at ${place.sunset} local time (${place.sunriseUtc} and ${place.sunsetUtc} UTC).` : "") +
      " See how far round the year and the day you are."
    : DEFAULT_DESC
  $: image = origin + (coords ? `/og/${coordsPath(coords)}.png` : "/og-default.png")
  $: imageAlt = place
    ? `Spacetime Clock rings for ${place.label}: the season colored date ring beside the time ring with its daylight arc.`
    : "Spacetime Clock: a season colored date ring beside a time ring with a daylight arc and the sun."
  $: jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: SITE,
    url,
    description,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any",
    image,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    ...(coords ? { contentLocation: { "@type": "Place", name: place?.label, geo: { "@type": "GeoCoordinates", latitude: coords.lat, longitude: coords.long } } } : {})
  })
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href={url} />

  <meta property="og:type" content="website" />
  <meta property="og:site_name" content={SITE} />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:url" content={url} />
  <meta property="og:image" content={image} />
  <meta property="og:image:type" content="image/png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content={imageAlt} />
  <meta property="og:locale" content="en_US" />

  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content={title} />
  <meta name="twitter:description" content={description} />
  <meta name="twitter:image" content={image} />
  <meta name="twitter:image:alt" content={imageAlt} />

  {@html `<script type="application/ld+json">${jsonLd.replace(/</g, "\\u003c")}</script>`}
</svelte:head>
