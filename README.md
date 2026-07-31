# SpaceTime Clock

This is a SvelteKit app that displays the current date and time in a unique way.
Created during the 2024 Solar Hackathon event in
[*Space](https://starspace.group).

![Screenshot of app, two pie chart sort of displays, one for day one for time.](screenshot.png)

## The Idea

Spacetime Clock aims to provide a new way to think of date and time that works
on any planet in a solar system. The date and time are represented as decimal
numbers between 0-359. The 0 day represents the summer soltice and the 0 time
represents solar noon.

## Why?

The idea for this clock was created by with the hopes that Earth may eventually
operate without timezones. In such a case it would be helpful (at the very least
conversationally) to have a way to express the current position of the sun
relative to your current position on Earth (or whichever planet you are on).

## Setting a location in the URL

By default the clock asks the browser for your location, which it needs to work
out solar noon. You can skip that entirely by putting coordinates in the path:

```
/33.4484,-112.074      # Phoenix, AZ
/@-33.8688,151.2093    # Sydney — a leading @ is allowed
```

When the path contains coordinates the browser is never asked for a location, so
there is no permission prompt — useful for kiosks, screenshots, and looking at
the clock somewhere you aren't. Latitude comes first, and the pair must be in
range (-90..90, -180..180); anything else 404s rather than silently falling back.

Once the clock knows where it is — from the path or from the browser — the footer
shows the permalink for that spot, with a copy button. Coordinates there are
rounded to four decimals (~11m), so sharing the clock doesn't share your address.

## Developing

Once you've cloned the repository and installed dependencies with `npm install`
(or `pnpm install` or `yarn`), start a development server:

```bash
npm run dev

# or start the server and open the app in a new browser tab
npm run dev -- --open
```

The dev server is pinned to **port 4249** over https (self-signed, via
`@vitejs/plugin-basic-ssl` — the geolocation prompt needs a secure context).
The port is fixed because the Cloudflare tunnel config points at it:

| | |
|---|---|
| Public dev URL | `https://dev-spacetime-clock-7763a1.starspace.group` |
| Tunnel | `spacetime-clock-dev-7763a1` (`~/.cloudflared/spacetime-clock-dev-7763a1.yml`) |

```bash
cloudflared tunnel --no-autoupdate --config ~/.cloudflared/spacetime-clock-dev-7763a1.yml run
```
