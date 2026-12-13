<script lang="ts">
  import { onMount, onDestroy } from "svelte"
  import Geolocation from "svelte-geolocation"
  import stardate from "stardate-converter"
  import suncalc from "suncalc"
  import tzlookup from "tz-lookup"
  import PlanetDiagram from "$lib/PlanetDiagram.svelte"
  import SocialMeta from "$lib/SocialMeta.svelte"
  import getHemisphere from "$lib/getHemisphere"
  import { getDateRingAngle, getSolarRingAngles } from "$lib/clockMath"
  import gsap from "gsap"
  import { page } from "$app/stores"
  import type { PageData } from "./$types"

  export let data: PageData

  // Coordinates from the URL path (e.g. /33.4484,-112.074), if any
  const urlCoords = data.urlCoords

  let datetime: Date = new Date()
  
  // SVG circle references for GSAP animations
  let dateProgressCircle: SVGCircleElement
  let sunMarker: SVGCircleElement
  let timeRingElement: HTMLDivElement
  let dateRingElement: HTMLDivElement
  let mainContainer: HTMLDivElement
  let utcTimeText: HTMLDivElement
  let stardateText: HTMLDivElement
  let locationWarning: HTMLDivElement
  let sunriseInfo: HTMLDivElement
  let timeNumberText: HTMLDivElement

  let juneSolstice = new Date(datetime.getFullYear(), 5, 21)
  let decemberSolstice = new Date(datetime.getFullYear(), 11, 21)
  if (datetime < juneSolstice) {
    juneSolstice = new Date(datetime.getFullYear() - 1, 5, 21)
  }
  if (datetime < decemberSolstice) {
    decemberSolstice = new Date(datetime.getFullYear() - 1, 11, 21)
  }
  let hemisphere = "North"
  let summerSolstice = juneSolstice
  // let decemberSolstice = seasons.dec_solstice

  let geoEvents: any = []
  let coords = { lat: 0, long: 0 }
  let hasLocation = false // Track if we have location data

  // IANA timezone of the location, and the current time there
  let timeZone = ""
  $: {
    try {
      timeZone = hasLocation ? tzlookup(coords.lat, coords.long) : ""
    } catch {
      timeZone = ""
    }
  }
  // HH:MM for a moment, in the place's timezone or in UTC; "" when there is no such moment
  // (polar day or night).
  const hhmm = (d: Date, tz: string) =>
    !d || Number.isNaN(d.getTime())
      ? ""
      : new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour12: false, hour: "2-digit", minute: "2-digit" }).format(d)
  $: sunTimes = hasLocation
    ? [
        { name: "Sunrise", deg: sunrise360deg, date: sunrise, color: "hsl(var(--daytime))" },
        { name: "Sunset", deg: sunset360deg, date: sunset, color: "hsl(var(--secondary))" }
      ].map((e) => ({
        ...e,
        local: hhmm(e.date, timeZone || "UTC"),
        utc: hhmm(e.date, "UTC")
      }))
    : []

  // "EST", "PDT", ... (en-US gives the familiar names where en-GB gives "GMT-5")
  $: tzAbbr = timeZone
    ? new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "short" })
        .formatToParts(datetime)
        .find((p) => p.type === "timeZoneName")?.value ?? ""
    : ""

  $: localParts = timeZone
    ? new Intl.DateTimeFormat("en-GB", {
        timeZone,
        hour12: false,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        timeZoneName: "short"
      })
        .formatToParts(datetime)
        .reduce((o, p) => ((o[p.type] = p.value), o), {} as Record<string, string>)
    : null
  let hasAnimatedIn = false // Track if we've done the initial animation
  let hasAnimatedSunriseSunset = false // Track if sunrise/sunset have been animated
  let lastNoon: Date = new Date(
    datetime.getFullYear(),
    datetime.getMonth(),
    datetime.getDate(),
    12,
    0,
    0
  )
  let sunrise: Date = new Date(
    datetime.getFullYear(),
    datetime.getMonth(),
    datetime.getDate(),
    6,
    0,
    0
  )
  let sunset: Date = new Date(
    datetime.getFullYear(),
    datetime.getMonth(),
    datetime.getDate(),
    18,
    0,
    0
  )

  let solarData: suncalc.GetTimesResult
  let currentStardate = stardate(datetime)

  // Shared by the URL override and the browser geolocation response
  function applyCoords(lat: number, long: number) {
    coords = { lat, long }
    hasLocation = true
    solarData = suncalc.getTimes(new Date(), lat, long)
    if (new Date() < solarData.solarNoon) {
      solarData = suncalc.getTimes(
        new Date(Date.now() - 24 * 60 * 60 * 1000),
        lat,
        long
      )
    }
    hemisphere = getHemisphere(lat)
    summerSolstice = hemisphere === "North" ? juneSolstice : decemberSolstice
  }

  // Applied before the date angle below so the ring uses the right solstice
  if (urlCoords) {
    applyCoords(urlCoords.lat, urlCoords.long)
  }

  let date360 = getDateRingAngle(datetime, summerSolstice)
  let date360deg = date360 + "deg"
  let date100prog = (date360 / 359) * 100
  let time360 = 180 // Start at bottom (180 degrees)
  let time360deg = time360 + "deg"
  let sunrise360 = 0 // Start at top, will animate to actual position
  let sunrise360deg = sunrise360 + "deg"
  let sunset360 = 0 // Start at top, will animate to actual position
  let sunset360deg = sunset360 + "deg"
  
  // Reactive background style for time ring
  // Conic gradient needs to rotate by 90deg to align with our coordinate system where top = 0
  // In our system: top=0, right=90, bottom=180, left=270
  // In CSS conic: right=0, bottom=90, left=180, top=270
  // So we need to add 90 to our angles to convert to CSS conic coordinates
  $: sunriseVisual = sunrise360deg
  $: sunsetVisual = sunset360deg
  
  // Handle wrap-around case where sunset < sunrise (daylight wraps past midnight)
  // When both are at 0 (before animation), show all dark
  $: timeRingBackground = sunrise360 === 0 && sunset360 === 0
    ? `radial-gradient(hsl(264deg 100% 1%) 40%, transparent 41%), conic-gradient(from 90deg, hsl(51deg 91% 4%) 0deg 360deg)`
    : sunset360 > sunrise360 
      ? `radial-gradient(hsl(264deg 100% 1%) 40%, transparent 41%), conic-gradient(from 90deg, hsl(51deg 91% 4%) 0deg ${sunriseVisual}, hsl(39deg 100% 50%) ${sunriseVisual} ${sunsetVisual}, hsl(51deg 91% 4%) ${sunsetVisual} 360deg)`
      : `radial-gradient(hsl(264deg 100% 1%) 40%, transparent 41%), conic-gradient(from 90deg, hsl(39deg 100% 50%) 0deg ${sunsetVisual}, hsl(51deg 91% 4%) ${sunsetVisual} ${sunriseVisual}, hsl(39deg 100% 50%) ${sunriseVisual} 360deg)`

  onMount(() => {
    // Quick entrance animations (max 0.2s)
    const tl = gsap.timeline({ defaults: { ease: "power2.out" } })
    
    tl.from(mainContainer, {
      opacity: 0,
      duration: 0.2
    })
    .from([dateRingElement, timeRingElement], {
      opacity: 0,
      scale: 0.9,
      duration: 0.2,
      stagger: 0.05
    }, "-=0.1")
    .to(timeNumberText, {
      opacity: 1,
      duration: 0.2,
      ease: "power2.out"
    }, "<")
    .from([utcTimeText, stardateText], {
      opacity: 0,
      y: 10,
      stagger: 0.05,
      duration: 0.15
    }, "-=0.1")
    
    // Calculate SVG circle properties for GSAP animations
    const updateCircleProgress = () => {
      if (!dateProgressCircle || !sunMarker) return
      
      // Get the SVG parent elements to calculate actual sizes
      const dateSvg = dateProgressCircle.closest('svg')
      const timeSvg = sunMarker.closest('svg')
      
      if (!dateSvg || !timeSvg) return
      
      // Calculate circle properties based on SVG viewBox or clientWidth
      const dateSize = dateSvg.clientWidth || 384 // fallback to md size
      const timeSize = timeSvg.clientWidth || 384
      
      const dateK = dateSize / 384 // strokes scale with the donut
      const timeK = timeSize / 384
      const dateRadius = (dateSize - 20 * dateK) / 2
      const timeRadius = (timeSize - 33 * timeK) / 2
      
      const dateCircumference = dateRadius * 2 * Math.PI
      
      // Animate date progress circle with smooth easing
      const dateProgress = (date360 / 359) * 100
      const dateDash = (dateProgress * dateCircumference) / 100
      gsap.to(dateProgressCircle, {
        attr: {
          "stroke-dasharray": `${dateDash} ${dateCircumference - dateDash}`
        },
        duration: 0.2,
        ease: "power2.out"
      })
      
      // Animate sun marker position
      const angle = (time360 - 90) * (Math.PI / 180) // Convert to radians, offset by -90 for top
      const markerRadius = timeRadius + (33 * timeK / 2) // Position on the middle of the stroke width
      const centerX = timeSize / 2
      const centerY = timeSize / 2
      const markerX = centerX + markerRadius * Math.cos(angle)
      const markerY = centerY + markerRadius * Math.sin(angle)
      
      // Set sun marker position directly without animation
      sunMarker.setAttribute("cx", markerX.toString())
      sunMarker.setAttribute("cy", markerY.toString())
    }
    
    // Wait for elements to be mounted and sized
    setTimeout(() => {
      updateCircleProgress()
    }, 100)
    window.addEventListener("resize", updateCircleProgress)
    
    refreshInterval = setInterval(function () {
      datetime = new Date()
      date360 = getDateRingAngle(datetime, summerSolstice)
      if (hasLocation) {
        solarData = suncalc.getTimes(new Date(), coords.lat, coords.long)
        if (new Date() < solarData.solarNoon) {
          solarData = suncalc.getTimes(
            new Date(Date.now() - 24 * 60 * 60 * 1000),
            coords.lat,
            coords.long
          )
        }
      }
      lastNoon = solarData?.solarNoon
        ? solarData.solarNoon
        : new Date(
            datetime.getFullYear(),
            datetime.getMonth(),
            datetime.getDate(),
            12,
            0,
            0
          )
      sunrise = solarData?.sunrise
        ? solarData.sunrise
        : new Date(
            datetime.getFullYear(),
            datetime.getMonth(),
            datetime.getDate(),
            6,
            0,
            0
          )
      sunset = solarData?.sunset
        ? solarData.sunset
        : new Date(
            datetime.getFullYear(),
            datetime.getMonth(),
            datetime.getDate(),
            18,
            0,
            0
          )
      
      // Only calculate time360 if we have location
      if (hasLocation) {
        const targetTime360 = getSolarRingAngles(
          datetime,
          lastNoon,
          sunrise,
          sunset
        ).time
        
        // Animate from bottom (180) to target on first acquisition, following circular path
        if (!hasAnimatedIn) {
          hasAnimatedIn = true
          gsap.to({ value: 180 }, {
            value: targetTime360,
            duration: 0.2,
            ease: "power2.out",
            onUpdate: function() {
              time360 = this.targets()[0].value
              updateCircleProgress()
            }
          })
          // Fade in sun marker
          gsap.to(sunMarker, {
            opacity: 1,
            duration: 0.2,
            ease: "power2.out"
          })
        } else {
          time360 = targetTime360
        }
      } else {
        time360 = 180 // Keep at bottom until we have location
      }

      time360deg = time360 - 90 + "deg"
      
      // Calculate sunrise/sunset positions relative to solar noon (same as time360)
      // Sunrise is before noon (negative offset from noon), sunset is after noon (positive offset)
      const solarAngles = getSolarRingAngles(datetime, lastNoon, sunrise, sunset)
      const targetSunrise360 = solarAngles.sunrise
      const targetSunset360 = solarAngles.sunset
      
      // Animate sunrise/sunset on first acquisition
      if (hasLocation && !hasAnimatedSunriseSunset) {
        hasAnimatedSunriseSunset = true
        gsap.to({ sunrise: 0, sunset: 0 }, {
          sunrise: targetSunrise360,
          sunset: targetSunset360,
          duration: 0.2,
          ease: "power2.out",
          onUpdate: function() {
            sunrise360 = this.targets()[0].sunrise
            sunset360 = this.targets()[0].sunset
            sunrise360deg = sunrise360.toFixed(0) + "deg"
            sunset360deg = sunset360.toFixed(0) + "deg"
          }
        })
      } else {
        sunrise360 = targetSunrise360
        sunset360 = targetSunset360
        sunrise360deg = sunrise360.toFixed(0) + "deg"
        sunset360deg = sunset360.toFixed(0) + "deg"
      }
      
      // Update GSAP animations
      updateCircleProgress()
    }, 9)
  })

  // Shareable permalink for wherever the clock is currently pointed. Four
  // decimals is ~11m — precise enough for the sun, vague enough to send to
  // someone without handing over the house.
  const share4 = (n: number) => Number(n.toFixed(4)).toString()
  $: sharePath = `/${share4(coords.lat)},${share4(coords.long)}`
  $: shareUrl = $page.url.origin + sharePath

  let copyState: "idle" | "copied" | "manual" = "idle"
  let copyTimer: ReturnType<typeof setTimeout>
  let shareUrlText: HTMLSpanElement

  async function copyShareUrl() {
    clearTimeout(copyTimer)
    try {
      await navigator.clipboard.writeText(shareUrl)
      copyState = "copied"
      copyTimer = setTimeout(() => (copyState = "idle"), 1500)
    } catch {
      // writeText rejects when the document isn't focused, and is unavailable
      // outside a secure context. Select the URL so it's one keystroke away
      // rather than leaving a button that looks broken.
      const range = document.createRange()
      range.selectNodeContents(shareUrlText)
      const selection = window.getSelection()
      selection?.removeAllRanges()
      selection?.addRange(range)
      copyState = "manual"
      copyTimer = setTimeout(() => (copyState = "idle"), 3000)
    }
  }

  function toggleHelp() {
    // toggle visibility of .help-overlay with quick GSAP animation
    let overlay = document.getElementsByClassName(
      "help-overlay"
    ) as HTMLCollectionOf<HTMLElement>
    
    if (overlay[0].style.visibility == "visible") {
      gsap.to(overlay[0], {
        opacity: 0,
        duration: 0.2,
        ease: "power2.inOut",
        onComplete: () => {
          overlay[0].style.visibility = "hidden"
        }
      })
    } else {
      overlay[0].style.visibility = "visible"
      overlay[0].style.opacity = "0"
      gsap.to(overlay[0], {
        opacity: 1,
        duration: 0.2,
        ease: "power2.inOut"
      })
    }
  }
  
  function handleRingHover(ring: HTMLDivElement, isEntering: boolean) {
    if (!ring) return
    
    if (isEntering) {
      gsap.to(ring, {
        scale: 1.02,
        duration: 0.15,
        ease: "power2.out"
      })
    } else {
      gsap.to(ring, {
        scale: 1,
        duration: 0.15,
        ease: "power2.out"
      })
    }
  }
  
  let refreshInterval: number | null = null
  
  onDestroy(() => {
    if (refreshInterval) {
      clearInterval(refreshInterval)
    }
    clearTimeout(copyTimer)
  })
</script>

<SocialMeta origin={$page.url.origin} coords={urlCoords} />

{#if !urlCoords}
  <Geolocation
    getPosition
    on:position={(e) => {
      geoEvents = [...geoEvents, e.detail]
      if (!e.detail) return;
      if (!e.detail.coords) return;

      // Quick fade in when location is obtained
      if (!hasLocation && timeRingElement) {
        gsap.to(timeRingElement, {
          opacity: 1,
          duration: 0.2,
          ease: "power2.out"
        })

        // Fade out the location warning
        if (locationWarning) {
          gsap.to(locationWarning, {
            opacity: 0,
            duration: 0.2,
            ease: "power2.in"
          })
        }
      }

      applyCoords(e.detail.coords.latitude, e.detail.coords.longitude)
    }}
    on:error={(e) => {
      geoEvents = [...geoEvents, e.detail]
      console.log(e.detail) // GeolocationError
    }}
  />
{/if}

<div
  class="flex-col relative overflow-hidden"
  style="--time360deg: {time360deg}; --date360deg: {date360deg}; --date100prog: {date100prog}; --sunrise360deg: {sunrise360deg}; --sunset360deg: {sunset360deg};"
>
  <!-- Animated background particles -->
  <div class="particles-bg"></div>
  
  <div class="flex min-h-screen relative" bind:this={mainContainer}>
    <div class="help-button flex absolute left-10 top-10 z-20 invisible">
      <button
        on:click={toggleHelp}
        class="text-2xl font-bold bg-slate-500 p-3 px-5 bg-opacity-20 rounded-md hover:bg-opacity-40 transition-all duration-300 hover:scale-110"
        >?</button
      >
    </div>
    <div
      class="help-overlay m-auto md:flex space-x-0 md:space-x-8 space-y-8 md:space-y-0 items-center justify-center text-center flex h-screen w-screen z-10 absolute invisible -ml-3 backdrop-blur-md"
    >
      <div class="daydonut-help h-60 w-60 md:h-96 md:w-96 rounded-full shadow-2xl">
        <div class="flex items-center justify-center h-full text-3xl font-thin">
          <div class="mt-24 text-red-600 animate-pulse">Date 360</div>
        </div>
      </div>
      <div class="timedonut-help h-60 w-60 md:h-96 md:w-96 rounded-full shadow-2xl">
        <div
          class="flex items-center h-full w-full justify-center text-3xl font-thin timeindicator"
        >
          <div class="mt-24 text-red-600 animate-pulse">Time 360</div>
        </div>
      </div>
    </div>
    <div
      class="m-auto flex flex-col md:flex-row items-center justify-center text-center perspective-container ring-gap"
    >
      <div 
        class="daydonut donut-size rounded-full ring-glow hover-float" 
        bind:this={dateRingElement}
        on:mouseenter={() => handleRingHover(dateRingElement, true)}
        on:mouseleave={() => handleRingHover(dateRingElement, false)}
        role="img"
        aria-label="Date ring showing day of year progress"
      >
        <svg class="circular-progress-date donut-size drop-shadow-2xl">
          <defs>
            <filter id="glow-date">
              <feGaussianBlur stdDeviation="4" result="coloredBlur"/>
              <feMerge>
                <feMergeNode in="coloredBlur"/>
                <feMergeNode in="SourceGraphic"/>
              </feMerge>
            </filter>
            <linearGradient id="yearGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" style="stop-color:hsl(127deg, 100%, 28%);stop-opacity:1" />
              <stop offset="50%" style="stop-color:hsl(127deg, 100%, 18%);stop-opacity:1" />
              <stop offset="100%" style="stop-color:hsl(127deg, 100%, 38%);stop-opacity:1" />
            </linearGradient>
          </defs>
          <circle class="outer-bg"></circle>
          <circle class="bg"></circle>
          <circle class="fg" bind:this={dateProgressCircle}></circle>
        </svg>

        <div class="flex items-center justify-center h-full donut-text" style="color: hsl(127deg, 20%, 40%);">
          {date360.toFixed(0)}
        </div>
      </div>
      <div 
        class="timedonut donut-size rounded-full ring-glow hover-float" 
        bind:this={timeRingElement} 
        style="opacity: 1; background: {timeRingBackground};"
        on:mouseenter={() => handleRingHover(timeRingElement, true)}
        on:mouseleave={() => handleRingHover(timeRingElement, false)}
        role="img"
        aria-label="Time ring showing current time position"
      >
        <svg class="circular-progress-time donut-size drop-shadow-2xl">
          <defs>
            <filter id="glow-sun">
              <feGaussianBlur stdDeviation="6" result="coloredBlur"/>
              <feMerge>
                <feMergeNode in="coloredBlur"/>
                <feMergeNode in="SourceGraphic"/>
              </feMerge>
            </filter>
            <radialGradient id="sunGradient">
              <stop offset="0%" style="stop-color:hsl(310deg, 100%, 70%);stop-opacity:1" />
              <stop offset="100%" style="stop-color:hsl(310deg, 100%, 50%);stop-opacity:1" />
            </radialGradient>
          </defs>
          <circle class="outer-bg"></circle>
          <circle class="bg"></circle>
          <circle class="sun-marker" bind:this={sunMarker} cx="192" cy="368" opacity="0"></circle>
        </svg>

        <div
          class="flex items-center h-full w-full justify-center donut-text timeindicator"
        >
          <div bind:this={timeNumberText} style="opacity: 0; color: hsl(310deg, 20%, 50%);">{time360.toFixed(2)}</div>
        </div>
      </div>
    </div>
  </div>

  {#if !hasLocation}
    <div class="flex items-center justify-center text-xl md:text-3xl text-yellow-400 mt-10 px-6 animate-pulse" bind:this={locationWarning}>
      <div class="backdrop-blur-sm bg-yellow-900/20 px-8 py-4 rounded-3xl shadow-xl border border-yellow-400/30 text-center">
        ⚠️ Waiting for location… the time ring sits at 0° (midnight)
      </div>
    </div>
  {/if}

  <div class="flex flex-wrap justify-center gap-6 w-full max-w-[110rem] mx-auto px-6 md:px-12 mt-12">
    {#if localParts}
      <div class="info-card info-text">
        <div class="info-label">Local time</div>
        <div class="info-value font-mono tabular-nums">
          {localParts.hour === "24" ? "00" : localParts.hour}<span class="text-accent">:</span>{localParts.minute}<span class="text-accent">:</span>{localParts.second}
        </div>
        <div class="info-sub font-mono tabular-nums">{localParts.year}/{localParts.month}/{localParts.day} · {tzAbbr}</div>
        <div class="info-sub text-sm">{timeZone.replace(/_/g, " ")}</div>
      </div>
    {/if}

    <div class="info-card info-text" bind:this={utcTimeText}>
      <div class="info-label">UTC / GMT</div>
      <div class="info-value font-mono tabular-nums">
        {datetime.getUTCHours().toString().padStart(2, "0")}<span class="text-accent">:</span>{datetime
          .getUTCMinutes()
          .toString()
          .padStart(2, "0")}<span class="text-accent">:</span>{datetime.getUTCSeconds().toString().padStart(2, "0")}
      </div>
      <div class="info-sub font-mono tabular-nums">
        {datetime.getUTCFullYear() +
          "/" +
          (datetime.getUTCMonth() + 1).toString().padStart(2, "0") +
          "/" +
          datetime.getUTCDate().toString().padStart(2, "0")}
      </div>
    </div>

    <div class="info-card info-text" bind:this={stardateText}>
      <div class="info-label">Stardate</div>
      <div class="info-value font-mono tabular-nums text-primary">{currentStardate}</div>
      <div class="info-sub">Days from the Star Trek epoch</div>
    </div>

    <div class="info-card" bind:this={sunriseInfo}>
      <div class="info-label">Sun on the time ring</div>
      <div class="flex items-start justify-center gap-10">
        {#each hasLocation ? sunTimes : [{ name: "Sunrise", deg: sunrise360deg, color: "hsl(var(--daytime))", local: "", utc: "" }, { name: "Sunset", deg: sunset360deg, color: "hsl(var(--secondary))", local: "", utc: "" }] as e}
          <div>
            <div class="info-value font-mono tabular-nums" style="color: {e.color};">{e.deg.replace("deg", "°")}</div>
            <div class="info-sub">{e.name}</div>
            {#if e.local || e.utc}
              <div class="sun-time font-mono tabular-nums">{e.local} <span>{tzAbbr || "local"}</span></div>
              <div class="sun-time font-mono tabular-nums">{e.utc} <span>UTC</span></div>
            {/if}
          </div>
        {/each}
      </div>
      <details class="info-details">
        <summary>Details</summary>
        <p>Sunrise {(sunrise.getTime() / 1000) % 86400} s into the UTC day</p>
        <p>Sunset {(sunset.getTime() / 1000) % 86400} s into the UTC day</p>
        <p class="break-all">
          Location {JSON.stringify(coords)}
          {#if urlCoords}<span class="text-secondary">(from URL)</span>{/if}
        </p>
      </details>
    </div>
  </div>

  <div class="mt-16">
    <PlanetDiagram
      {time360}
      {date360}
      lat={coords.lat}
      {hasLocation}
      south={hemisphere === "South"}
      {sunrise360}
      {sunset360}
    />
  </div>
</div>
<footer class="flex flex-col items-center gap-5 text-center px-6 py-12 mt-8">
  {#if hasLocation}
    <div class="flex flex-wrap items-center justify-center gap-2 max-w-full">
      <a
        href={sharePath}
        class="px-6 py-4 rounded-2xl backdrop-blur-sm bg-background/30 border border-foreground/10 hover:border-secondary/50 transition-all duration-300 font-mono text-base md:text-xl break-all"
      >
        <span class="text-secondary">Share this location:</span>
        <span bind:this={shareUrlText}>{shareUrl}</span>
      </a>
      <button
        on:click={copyShareUrl}
        class="px-6 py-4 rounded-2xl backdrop-blur-sm bg-background/30 border border-foreground/10 hover:border-primary/50 transition-all duration-300 text-base md:text-xl whitespace-nowrap"
      >
        {copyState === "copied"
          ? "Copied"
          : copyState === "manual"
            ? "Press Ctrl+C"
            : "Copy"}
      </button>
    </div>
  {/if}
  <a
    href="https://github.com/starspacegroup/spacetime-clock"
    class="inline-block px-8 py-4 rounded-2xl backdrop-blur-sm bg-background/30 border border-foreground/10 hover:border-primary/50 transition-all duration-300 hover:scale-105 hover:shadow-lg hover:shadow-primary/20"
  >
    <span class="text-xl md:text-2xl">Open Source on GitHub</span>
  </a>
</footer>

<input type="hidden" bind:value={time360deg} />
<input type="hidden" bind:value={date360deg} />
<input type="hidden" bind:value={date100prog} />
<input type="hidden" bind:value={sunrise360deg} />
<input type="hidden" bind:value={sunset360deg} />

<style>
  :global(:root) {
    --d: min(calc((100vw - 120px) / 1.15), calc((100vh - 160px) / 2.4));
  }
  @media (min-width: 768px) {
    :global(:root) {
      --d: min(calc((100vw - 140px) / 2.4), calc((100vh - 140px) / 1.15));
    }
  }
  /* Space between the rings: wide enough that the sun marker (which hangs
     outside the time ring) and the hover lift can never touch the other ring. */
  .ring-gap {
    gap: calc(var(--d) * 0.2);
  }
  .donut-size {
    --k: calc(var(--d) / 384);
    width: var(--d);
    height: var(--d);
  }
  .donut-text {
    font-size: calc(var(--d) * 0.16);
  }
  .particles-bg {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    z-index: -1;
    background: 
      radial-gradient(circle at 20% 30%, rgba(265, 95%, 57%, 0.05) 0%, transparent 40%),
      radial-gradient(circle at 80% 70%, rgba(135, 73%, 49%, 0.05) 0%, transparent 40%),
      radial-gradient(circle at 50% 50%, rgba(310, 100%, 50%, 0.03) 0%, transparent 50%);
  }

  .perspective-container {
    perspective: 1500px;
  }

  .hover-float {
    transition: transform 0.3s ease, box-shadow 0.3s ease;
    cursor: pointer;
  }

  .hover-float:hover {
    transform: translateY(-5px) scale(1.02);
  }

  .ring-glow {
    box-shadow: 
      0 0 20px rgba(265, 95%, 57%, 0.1),
      0 0 40px rgba(265, 95%, 57%, 0.05),
      0 10px 50px rgba(0, 0, 0, 0.3);
    transition: box-shadow 0.3s ease;
  }

  .ring-glow:hover {
    box-shadow: 
      0 0 30px rgba(265, 95%, 57%, 0.2),
      0 0 60px rgba(265, 95%, 57%, 0.1),
      0 15px 70px rgba(0, 0, 0, 0.4);
  }

  .daydonut {
    background: radial-gradient(theme("colors.background") 40%, transparent 41%),
      conic-gradient(
        theme("colors.summer") 0deg,
        theme("colors.summer") 45deg,
        theme("colors.autumn") 136deg,
        theme("colors.autumn") 136deg,
        theme("colors.winter") 227deg,
        theme("colors.winter") 227deg,
        theme("colors.spring") 318deg,
        theme("colors.spring") 318deg,
        theme("colors.summer") 360deg
      );
    margin: 10px;
    display: inline-block;
    border-radius: 50%;
    overflow: visible;
    position: relative;
  }

  .daydonut::before {
    content: '';
    position: absolute;
    top: -2px;
    left: -2px;
    right: -2px;
    bottom: -2px;
    border-radius: 50%;
    background: linear-gradient(45deg, 
      transparent 0%, 
      rgba(127, 100%, 18%, 0.2) 50%, 
      transparent 100%);
    opacity: 0;
    pointer-events: none;
  }

  .circular-progress-date {
    position: absolute;
  }

  .circular-progress-date circle {
    cx: 50%;
    cy: 50%;
    r: calc((100% - var(--k) * 20) / 2);
    stroke-width: calc(var(--k) * 20);
    fill: none;
    stroke-linecap: round;
    transition: stroke 0.3s ease;
  }

  .circular-progress-date circle.outer-bg {
    cx: 50%;
    cy: 50%;
    r: calc(50% - var(--k) * 10);
    stroke-width: calc(var(--k) * 20);
    fill: none;
    stroke: theme("colors.background");
  }

  .circular-progress-date circle.bg {
    stroke: transparent;
  }

  .circular-progress-date circle.fg {
    transform: rotate(-90deg);
    transform-origin: 50% 50%;
    stroke: theme("colors.year-progress");
    filter: drop-shadow(0 0 4px theme("colors.year-progress"));
  }

  .timedonut {
    background: radial-gradient(theme("colors.background") 40%, transparent 41%),
      conic-gradient(
        from -90deg,
        theme("colors.nighttime") 0deg var(--sunrise360deg),
        theme("colors.daytime") var(--sunrise360deg) var(--sunset360deg),
        theme("colors.nighttime") var(--sunset360deg) 360deg
      );
    margin: 10px;
    display: inline-block;
    border-radius: 50%;
    overflow: visible;
    position: relative;
  }

  .timedonut::before {
    content: '';
    position: absolute;
    top: -2px;
    left: -2px;
    right: -2px;
    bottom: -2px;
    border-radius: 50%;
    background: linear-gradient(90deg, 
      transparent 0%, 
      rgba(39, 100%, 50%, 0.2) 50%, 
      transparent 100%);
    opacity: 0;
    pointer-events: none;
  }

  .circular-progress-time {
    position: absolute;
    overflow: visible;
  }

  .circular-progress-time circle.outer-bg {
    cx: 50%;
    cy: 50%;
    r: calc(50% - var(--k) * 16.5);
    stroke-width: calc(var(--k) * 33);
    fill: none;
    stroke: theme("colors.background");
  }

  .circular-progress-time circle.bg {
    cx: 50%;
    cy: 50%;
    r: calc((100% - var(--k) * 33) / 2);
    stroke-width: calc(var(--k) * 33);
    fill: none;
    stroke: transparent;
  }

  .circular-progress-time circle.sun-marker {
    r: calc(var(--k) * 24);
    fill: theme("colors.sun");
    stroke: none;
    filter: drop-shadow(0 0 9px theme("colors.sun"));
  }

  .info-card {
    flex: 1 1 22rem;
    max-width: 36rem;
    min-width: 0;
    container-type: inline-size;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    padding: 2rem 1.5rem;
    border-radius: 1.5rem;
    text-align: center;
    background: hsla(var(--background), 0.3);
    border: 1px solid hsla(var(--foreground), 0.1);
    backdrop-filter: blur(6px);
    box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
  }
  .info-label {
    font-size: clamp(0.9rem, 1.1vw, 1.25rem);
    letter-spacing: 0.25em;
    text-transform: uppercase;
    color: hsl(var(--accent));
  }
  .info-value {
    font-size: min(4.5rem, 13cqw);
    white-space: nowrap;
    font-weight: 300;
    line-height: 1.1;
  }
  .info-sub {
    font-size: clamp(1rem, 1.5vw, 1.75rem);
    opacity: 0.7;
  }
  .sun-time {
    white-space: nowrap;
    font-size: clamp(1rem, 1.5vw, 1.7rem);
  }
  .sun-time span {
    font-size: 0.7em;
    opacity: 0.6;
    letter-spacing: 0.1em;
  }
  .info-details {
    margin-top: 0.75rem;
    font-size: 0.9rem;
    opacity: 0.5;
  }
  .info-details summary {
    cursor: pointer;
  }
  .info-details:hover,
  .info-details[open] {
    opacity: 0.9;
  }
  .info-text {
    animation: fadeInUp 1s ease-out;
  }

  @keyframes fadeInUp {
    from {
      opacity: 0;
      transform: translateY(20px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  /* Enhanced help overlay */
  .help-overlay {
    background: rgba(0, 0, 0, 0.7);
  }

  .daydonut-help {
    background: radial-gradient(theme("colors.background") 40%, transparent 41%),
      conic-gradient(
        theme("colors.summer") 0deg,
        theme("colors.summer") 45deg,
        theme("colors.autumn") 136deg,
        theme("colors.autumn") 136deg,
        theme("colors.winter") 227deg,
        theme("colors.winter") 227deg,
        theme("colors.spring") 318deg,
        theme("colors.spring") 318deg,
        theme("colors.summer") 360deg
      );
    border: 2px solid rgba(255, 255, 255, 0.1);
  }

  .timedonut-help {
    background: radial-gradient(theme("colors.background") 40%, transparent 41%),
      conic-gradient(
        from -90deg,
        theme("colors.nighttime") 0deg 90deg,
        theme("colors.daytime") 90deg 270deg,
        theme("colors.nighttime") 270deg 360deg
      );
    border: 2px solid rgba(255, 255, 255, 0.1);
  }
</style>
