// SVG to PNG on the edge, with resvg compiled to WebAssembly.
import { initWasm, Resvg } from "@resvg/resvg-wasm"
// Workers and wrangler bundle `.wasm` imports as compiled modules.
// @ts-expect-error no types for the wasm import
import wasm from "@resvg/resvg-wasm/index_bg.wasm"
import { notoSansLight, notoSansRegular } from "./fonts/data"

const bytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))

let ready: Promise<void> | undefined

export async function svgToPng(svg: string): Promise<Uint8Array> {
  ready ??= initWasm(wasm)
  await ready
  const resvg = new Resvg(svg, {
    font: { fontBuffers: [bytes(notoSansLight), bytes(notoSansRegular)], defaultFontFamily: "Noto Sans", loadSystemFonts: false },
    fitTo: { mode: "width", value: 1200 }
  })
  return resvg.render().asPng()
}
