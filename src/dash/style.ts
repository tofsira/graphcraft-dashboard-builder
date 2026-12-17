// The dashboard's look: a short list of tested colour sets and font pairs. Never a free picker, so it stays good-looking.
import type { CSSProperties } from "react"
import "@fontsource-variable/space-grotesk"
import "@fontsource-variable/inter"
import "@fontsource-variable/playfair-display"
import "@fontsource-variable/source-sans-3"
import "@fontsource-variable/lora"
import "@fontsource-variable/libre-franklin"
import "@fontsource-variable/dm-sans"
import "@fontsource-variable/karla"

export type Look = { palette: string; fonts: string; titles: string }
export const DEFAULT_LOOK: Look = { palette: "classic", fonts: "geist", titles: "m" }
export const TITLE_SIZES = [{ id: "s", name: "Small", k: 0.9 }, { id: "m", name: "Normal", k: 1 }, { id: "l", name: "Large", k: 1.15 }, { id: "xl", name: "Extra large", k: 1.3 }]

// Each set: eight hues in order. The first three do most of the work, so they sit in one family and the rest widen out.
const SETS: { id: string; name: string; chroma: number; hues: number[] | null }[] = [
  { id: "classic", name: "Classic", chroma: 0, hues: null },
  { id: "ocean", name: "Ocean", chroma: 1, hues: [240, 195, 160, 50, 300, 90, 20, 340] },
  { id: "sunset", name: "Sunset", chroma: 1, hues: [30, 350, 60, 300, 250, 160, 100, 200] },
  { id: "forest", name: "Forest", chroma: 1, hues: [150, 110, 190, 60, 240, 25, 300, 85] },
  { id: "berry", name: "Berry", chroma: 1, hues: [335, 300, 265, 200, 150, 60, 25, 100] },
  { id: "calm", name: "Calm", chroma: 0.55, hues: [250, 215, 285, 175, 320, 140, 40, 95] },
  { id: "tremor", name: "Tremor", chroma: 1, hues: [217, 160, 258, 38, 189, 330, 84, 292] },
  { id: "chartory", name: "Chartory", chroma: 1, hues: [32, 242, 178, 290, 70, 320, 152, 210] },
]
export const PALETTES = SETS.map(({ id, name }) => ({ id, name }))

export function paletteColors(id: string, dark: boolean): string[] {
  const s = SETS.find((x) => x.id === id)
  if (!s || !s.hues) return Array.from({ length: 8 }, (_, i) => `var(--chart-${i + 1})`)
  const L = dark ? 0.72 : 0.58, C = (dark ? 0.14 : 0.15) * s.chroma
  return s.hues.map((h) => `oklch(${L} ${C.toFixed(3)} ${h})`)
}

// Each pair carries its own setting. size: thin or small-looking display faces get bigger titles so they stay clean when small.
// weight, track, lead: how the heading is set. gap: air between a title and its subtitle.
export const PAIRS = [
  { id: "geist", name: "Geist", with: "", head: "'Geist Variable', sans-serif", body: "'Geist Variable', sans-serif", size: 1, weight: 600, track: "-0.01em", lead: 1.3, gap: 2 },
  { id: "modern", name: "Space Grotesk", with: "Inter", head: "'Space Grotesk Variable', sans-serif", body: "'Inter Variable', sans-serif", size: 1.04, weight: 600, track: "-0.02em", lead: 1.3, gap: 2 },
  { id: "editorial", name: "Playfair Display", with: "Source Sans 3", head: "'Playfair Display Variable', serif", body: "'Source Sans 3 Variable', sans-serif", size: 1.16, weight: 700, track: "0em", lead: 1.25, gap: 4 },
  { id: "newsroom", name: "Lora", with: "Libre Franklin", head: "'Lora Variable', serif", body: "'Libre Franklin Variable', sans-serif", size: 1.1, weight: 600, track: "-0.005em", lead: 1.3, gap: 4 },
  { id: "friendly", name: "Karla", with: "DM Sans", head: "'Karla Variable', sans-serif", body: "'DM Sans Variable', sans-serif", size: 1.08, weight: 700, track: "-0.015em", lead: 1.25, gap: 3 },
]

export function cleanLook(x: Partial<Look> | undefined): Look {
  return {
    palette: SETS.some((s) => s.id === x?.palette) ? x!.palette! : DEFAULT_LOOK.palette,
    fonts: PAIRS.some((p) => p.id === x?.fonts) ? x!.fonts! : DEFAULT_LOOK.fonts,
    titles: TITLE_SIZES.some((t) => t.id === x?.titles) ? x!.titles! : DEFAULT_LOOK.titles,
  }
}

export function lookStyle(look: Look, dark: boolean): CSSProperties {
  const out: Record<string, string> = {}
  const set = SETS.find((s) => s.id === look.palette)
  if (set?.hues) paletteColors(look.palette, dark).forEach((c, i) => { out[`--chart-${i + 1}`] = c })
  const pair = PAIRS.find((p) => p.id === look.fonts) ?? PAIRS[0]
  out["--dash-head"] = pair.head
  out["--dash-body"] = pair.body
  out["--dash-hs"] = String((TITLE_SIZES.find((t) => t.id === look.titles)?.k ?? 1) * pair.size)
  out["--dash-hw"] = String(pair.weight)
  out["--dash-ht"] = pair.track
  out["--dash-hl"] = String(pair.lead)
  out["--dash-gap"] = `${pair.gap}px`
  // Geist's x-height for every face, so small text reads the same size whichever pair is picked
  out.fontSizeAdjust = "0.53"
  out.fontFamily = "var(--dash-body)"
  // one numeral style for every pair: same height as capitals, so numbers never look smaller or older than the words next to them
  out.fontVariantNumeric = "lining-nums"
  return out as CSSProperties
}
