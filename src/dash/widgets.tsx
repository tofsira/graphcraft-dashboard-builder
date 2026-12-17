import { createContext, useContext, useEffect, useRef, useState, type ReactNode, memo } from "react"
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Label, LabelList, Line, LineChart, Pie, PieChart,
  PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, RadialBar, RadialBarChart, ReferenceArea, ReferenceDot, ReferenceLine, XAxis, YAxis,
} from "recharts"
import { ArrowDownRight, ArrowUpRight, GripVertical, X, Download } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { Dataset } from "./dataset"
import { unmet } from "./needs"
import { download } from "./export"
import { aggregate, CHANNELS, dimLabel, filtered, firstCat, fmt, getDataset, isSample, isTimeDim, metricAt, metricLabel, METRICS, goalWord, targetedMetrics, targetOf as targetCol, nPeriods, PLANS, type DimId, type Filters, type MetricId, canRename, askRename, isMean } from "./data"
import { RULES } from "./sizes"
import { MoreBody } from "./more"
import { KpiBody2 } from "./kpi"
import { ButtonBody, CalloutBody, DividerBody, ImageBody, TextBody } from "./blocks"

export type WType = "text" | "image" | "callout" | "divider" | "button" | "kpi" | "area" | "line" | "bar" | "pie" | "radar" | "radial" | "table"
  | "combo" | "scatter" | "histogram" | "heatmap" | "cohort" | "funnel" | "treemap" | "sunburst" | "sankey" | "waterfall"
  | "bullet" | "map" | "boxplot" | "candle" | "wordcloud" | "gantt" | "pivot" | "parallel" | "record"
  | "dumbbell" | "slope" | "lollipop" | "stream" | "marimekko" | "bubblepack" | "seats" | "multiples" | "butterfly" | "sparktable" | "horizon" | "distribution" | "pareto" | "bands" | "burndown" | "rose" | "hierarchy" | "links" | "corr" | "interval" | "status" | "datatable" | "connected" | "alluvial" | "pictogram" | "race" | "likert" | "bracket" | "multikpi" | "insights"
export type SplitId = "plan" | "channel"
export type Widget = {
  id: string; type: WType; variant: string; title: string; dim: DimId; metric: MetricId
  color: number; showTitle: boolean; legend: boolean; grid: boolean; labels: boolean
  callout: boolean; avg: boolean; rich: boolean
  text?: string; src?: string; fs?: number
  cmp?: string; full?: boolean; goalPct?: number; emph?: boolean; look?: string; sort?: string; target?: boolean; endLabels?: boolean; note?: string; noteAt?: string; shadeFrom?: string; shadeTo?: string; named?: boolean; split?: SplitId; arrange?: "stacked" | "grouped"; total?: boolean
}
export const TYPE_LABEL: Record<WType, string> = {
  text: "Text", image: "Image", callout: "Note box", divider: "Section divider", button: "Link button",
  kpi: "Number", area: "Area", line: "Line", bar: "Bar", pie: "Pie / donut", radar: "Radar", radial: "Progress ring / gauge", table: "Table",
  combo: "Combo (bar + line)", scatter: "Scatter / bubble", histogram: "Histogram", heatmap: "Heatmap / calendar", cohort: "Cohort retention", funnel: "Funnel",
  treemap: "Treemap", sunburst: "Sunburst", sankey: "Sankey flow", waterfall: "Waterfall", bullet: "Bullet / progress", map: "Tile map (US)",
  boxplot: "Box plot", candle: "Candlestick", wordcloud: "Word cloud", gantt: "Timeline / Gantt", pivot: "Pivot table", parallel: "Parallel coordinates", record: "Single record",
  dumbbell: "Dot / dumbbell / arrow", slope: "Slope / bump", lollipop: "Lollipop / ranking", stream: "Streamgraph / 100% area", marimekko: "Marimekko / 100% bars", bubblepack: "Circle packing",
  race: "Bar / line race", likert: "Survey / diverging bars", bracket: "Tournament bracket", multikpi: "Multiple numbers", insights: "Highlights", connected: "Connected scatter", alluvial: "Alluvial / flow", pictogram: "Pictogram", seats: "Parliament / waffle", multiples: "Small multiples", butterfly: "Butterfly / pyramid", sparktable: "Table with sparklines", horizon: "Horizon", distribution: "Ridgeline / violin / strip",
  pareto: "Pareto", bands: "Control / run / fan", burndown: "Burndown", rose: "Rose / radial bars", hierarchy: "Icicle / tree / drivers", links: "Chord / arc / network",
  corr: "Correlation matrix", interval: "Forest / error bars", status: "Status scorecard", datatable: "Conditional / frequency table",
}
export const VARIANTS: Record<WType, { id: string; label: string; group?: string }[]> = {
  text: [{ id: "heading", label: "Heading" }, { id: "paragraph", label: "Paragraph" }],
  image: [{ id: "fit", label: "Whole picture" }, { id: "fill", label: "Fill the box" }],
  callout: [{ id: "info", label: "Note" }, { id: "success", label: "Good" }, { id: "warning", label: "Warning" }],
  divider: [{ id: "line", label: "Line" }],
  button: [{ id: "primary", label: "Solid" }, { id: "outline", label: "Outline" }],
  kpi: [
    { id: "plain", label: "Number only", group: "Simple" }, { id: "delta", label: "Big change badge", group: "Simple" }, { id: "icon", label: "Icon tile", group: "Simple" }, { id: "accent", label: "Accent colour card", group: "Simple" },
    { id: "spark", label: "With trend line", group: "Trend over time" }, { id: "bars", label: "With mini columns", group: "Trend over time" }, { id: "heat", label: "With {t} strip", group: "Trend over time" }, { id: "forecast", label: "With forecast", group: "Trend over time" },
    { id: "goal", label: "With goal bar", group: "Goal and status" }, { id: "ring", label: "With progress ring", group: "Goal and status" }, { id: "gauge", label: "With gauge", group: "Goal and status" }, { id: "status", label: "Status against goal", group: "Goal and status" },
    { id: "compare", label: "This {t} against before", group: "Context" }, { id: "range", label: "Low, average, high", group: "Context" }, { id: "plans", label: "Split by {b}", group: "Context" }, { id: "multi", label: "With related metrics", group: "Context" }, { id: "ranked", label: "Top by {a}", group: "Context" },
  ],
  area: [{ id: "gradient", label: "Smooth gradient" }, { id: "linear", label: "Linear" }, { id: "step", label: "Step" }, { id: "stacked", label: "Stacked by {b}" }, { id: "stackedch", label: "Stacked by {a}", group: "Split" }, { id: "dots", label: "With dots", group: "Marks" }],
  line: [{ id: "smooth", label: "Smooth" }, { id: "linear", label: "Linear" }, { id: "step", label: "Step" }, { id: "dots", label: "With dots" }, { id: "multi", label: "One line per {b}" }, { id: "multich", label: "One line per {a}", group: "Split" }, { id: "area", label: "Area under the line", group: "Area" }],
  bar: [{ id: "vertical", label: "Vertical" }, { id: "horizontal", label: "Horizontal" }, { id: "overlay", label: "Overlay: against before" }, { id: "stacked", label: "Stacked by {b}" }, { id: "grouped", label: "Grouped by {b}" }, { id: "stacked100", label: "100% stacked by {b}", group: "Share" }, { id: "diverging", label: "Above and below average", group: "Compare" }, { id: "sorted", label: "Sorted by value", group: "Compare" }, { id: "target", label: "With target line", group: "Compare" }, { id: "stackedch", label: "Stacked by {a}", group: "Split" }, { id: "groupedch", label: "Grouped by {a}", group: "Split" }],
  pie: [{ id: "donut", label: "Donut" }, { id: "text", label: "Donut with total" }, { id: "pie", label: "Pie" }, { id: "thin", label: "Thin ring" }, { id: "labels", label: "Labels outside" }, { id: "half", label: "Half ring" }],
  radar: [{ id: "area", label: "Filled" }, { id: "lines", label: "Lines only" }, { id: "dots", label: "Filled with dots" }, { id: "norm", label: "Percent of the biggest", group: "Compare" }, { id: "target", label: "Against the average", group: "Compare" }, { id: "split", label: "One shape per {b}", group: "Split" }],
  radial: [{ id: "ring", label: "Progress ring" }, { id: "gauge", label: "Gauge" }, { id: "plans", label: "Rings by {b}" }, { id: "channels", label: "Rings by {a}", group: "Split" }],
  table: [{ id: "plain", label: "Plain" }, { id: "bars", label: "With in-cell bars" }, { id: "heat", label: "Heat cells", group: "Values and order" }, { id: "share", label: "Share of total", group: "Values and order" }, { id: "rank", label: "Ranked rows", group: "Values and order" }, { id: "compact", label: "Compact rows", group: "Density" }, { id: "zebra", label: "Banded rows", group: "Density" }],
  combo: [{ id: "bars-avg", label: "Bars + average line" }, { id: "area-avg", label: "Area + average line" }, { id: "bars-goal", label: "Bars vs goal" }],
  scatter: [{ id: "scatter", label: "Scatter" }, { id: "bubble", label: "Bubble (size by {m3})" }, { id: "trend", label: "With trend line" }, { id: "quadrant", label: "Quadrants" }, { id: "small", label: "Small dots", group: "Point styles" }, { id: "hollow", label: "Hollow points", group: "Point styles" }, { id: "trendquad", label: "Trend inside quadrants", group: "Trend and quadrants" }],
  histogram: [{ id: "bars", label: "Bars" }, { id: "area", label: "Smooth area" }],
  heatmap: [{ id: "grid", label: "{T} by {a}" }, { id: "calendar", label: "Calendar (daily)" }, { id: "hours", label: "Weekday by hour" }, { id: "share", label: "Share of each row", group: "Value shading" }, { id: "diverging", label: "Above and below average", group: "Value shading" }],
  cohort: [{ id: "retention", label: "Retention %" }, { id: "users", label: "Users retained" }],
  funnel: [{ id: "steps", label: "Steps with drop-off" }, { id: "classic", label: "Classic funnel" }, { id: "percent", label: "Percent of first step", group: "Measurement" }, { id: "labels", label: "Classic with conversions", group: "Measurement" }],
  treemap: [{ id: "nested", label: "{A} and {b}" }, { id: "flat", label: "Single level" }, { id: "heat", label: "Heat by value", group: "Colour and nesting" }, { id: "swap", label: "{B} and {a}", group: "Colour and nesting" }],
  sunburst: [{ id: "channel-first", label: "{A}, then {b}" }, { id: "plan-first", label: "{B}, then {a}" }, { id: "channel-only", label: "One ring by {a}", group: "One level" }, { id: "plan-only", label: "One ring by {b}", group: "One level" }],
  sankey: [{ id: "channel-to-plan", label: "{A} to {b}" }, { id: "plan-to-channel", label: "{B} to {a}" }, { id: "vertical", label: "Top to bottom", group: "Layout" }, { id: "emphasis", label: "Biggest flows in front", group: "Emphasis" }],
  waterfall: [{ id: "waterfall", label: "Waterfall" }, { id: "diverging", label: "Change from zero" }, { id: "line", label: "With a running total line", group: "More" }],
  bullet: [{ id: "bullet", label: "Bullet with target" }, { id: "progress", label: "Progress to target" }],
  map: [{ id: "tiles", label: "Filled tiles" }, { id: "bubbles", label: "Bubbles" }],
  boxplot: [{ id: "box", label: "Box and whiskers" }, { id: "range", label: "Range bars" }],
  candle: [{ id: "candles", label: "Filled candles" }, { id: "hollow", label: "Hollow when up" }],
  wordcloud: [{ id: "cloud", label: "Cloud" }, { id: "tags", label: "Ranked tags" }],
  gantt: [{ id: "bars", label: "Bars" }, { id: "milestones", label: "Milestones" }],
  pivot: [{ id: "heat", label: "Heat cells" }, { id: "plain", label: "Plain" }],
  parallel: [{ id: "lines", label: "Straight lines" }, { id: "smooth", label: "Smooth" }],
  record: [{ id: "card", label: "Card with shares" }, { id: "compact", label: "Compact grid" }],
  dumbbell: [{ id: "dumbbell", label: "Dumbbell" }, { id: "arrow", label: "Arrow plot" }, { id: "range", label: "Range plot" }],
  slope: [{ id: "slope", label: "Slope chart" }, { id: "bump", label: "Bump chart (rank)" }],
  lollipop: [{ id: "lollipop", label: "Lollipop" }, { id: "leaderboard", label: "Leaderboard with change" }],
  stream: [{ id: "stream", label: "Streamgraph" }, { id: "share", label: "100% stacked area" }, { id: "stacked", label: "Stacked area" }],
  marimekko: [{ id: "mekko", label: "Marimekko" }, { id: "percent", label: "100% stacked bars" }],
  bubblepack: [{ id: "packed", label: "Colour by category" }, { id: "heat", label: "Colour by size" }],
  seats: [{ id: "parliament", label: "Parliament" }, { id: "waffle", label: "Waffle (100 squares)" }],
  multiples: [{ id: "lines", label: "Small lines" }, { id: "columns", label: "Small columns" }, { id: "donuts", label: "Small donuts" }, { id: "spark", label: "Sparkline tiles, no numbers", group: "Compact" }],
  butterfly: [{ id: "butterfly", label: "Butterfly" }, { id: "share", label: "Diverging share" }],
  race: [{ id: "bars", label: "Bar race" }, { id: "lines", label: "Line race" }],
  likert: [{ id: "diverging", label: "Diverging bars" }, { id: "sorted", label: "Sorted by higher tiers" }],
  bracket: [{ id: "bracket", label: "Bracket with values" }, { id: "names", label: "Names only" }],
  insights: [{ id: "list", label: "Key points" }],
  multikpi: [
    { id: "row", label: "Side by side", group: "Compact" }, { id: "strip", label: "Single strip", group: "Compact" }, { id: "grid", label: "Tiles with trend", group: "Detailed" }, { id: "list", label: "Rows with trend", group: "Detailed" },
    { id: "goals", label: "Progress to goal", group: "Goals and change" }, { id: "variance", label: "Change against before", group: "Goals and change" },
  ],
  connected: [{ id: "connected", label: "Connected points" }, { id: "trail", label: "Fading trail" }],
  alluvial: [{ id: "alluvial", label: "{A} to {b} to half-year" }, { id: "flow", label: "{B} to {a}" }],
  pictogram: [{ id: "people", label: "People icons" }, { id: "blocks", label: "Square icons" }],
  sparktable: [{ id: "lines", label: "Sparkline" }, { id: "bars", label: "Mini columns" }],
  horizon: [{ id: "horizon", label: "Horizon bands" }],
  distribution: [{ id: "ridge", label: "Ridgeline" }, { id: "violin", label: "Violin" }, { id: "strip", label: "Strip (every point)" }, { id: "ecdf", label: "ECDF" }],
  pareto: [{ id: "pareto", label: "Pareto" }],
  bands: [{ id: "control", label: "Control chart" }, { id: "run", label: "Run chart" }, { id: "fan", label: "Fan (forecast)" }],
  burndown: [{ id: "burndown", label: "Burndown" }],
  rose: [{ id: "rose", label: "Rose (polar bars)" }, { id: "radialbar", label: "Radial bars" }],
  hierarchy: [{ id: "icicle", label: "Icicle" }, { id: "tree", label: "Tree" }, { id: "drivers", label: "KPI driver tree" }],
  links: [{ id: "chord", label: "Chord" }, { id: "arc", label: "Arc diagram" }, { id: "network", label: "Network" }],
  corr: [{ id: "matrix", label: "Full matrix" }, { id: "triangle", label: "Triangle" }],
  interval: [{ id: "forest", label: "Forest plot" }, { id: "errorbar", label: "Columns with error bars" }],
  status: [{ id: "scorecard", label: "RAG scorecard" }, { id: "strip", label: "Status strip" }, { id: "segmented", label: "Segmented bar" }],
  datatable: [{ id: "heatcols", label: "Conditional formatting" }, { id: "freq", label: "Frequency table" }, { id: "stem", label: "Stem and leaf" }],
}

// picker groups, in the order a person looks for them
const LOOK_R: Record<string, number> = { clean: 4, bold: 2, soft: 999, minimal: 0, outline: 4, vivid: 9, mono: 1, dark: 4, tint: 8, hairline: 2, dashed: 3, square: 0, hatch: 2, dotfill: 2, shadow: 5, lineonly: 4, flatfill: 4, chartory: 3 }
/** Bar corner radius for the chosen look. A pill for soft, square for minimal and bold. */
export const barR = (w: Widget, horiz = false): number | [number, number, number, number] => { const r = LOOK_R[w.look ?? "clean"] ?? 4; return horiz ? r : [r, r, 0, 0] }
export const LOOKS = [
  { id: "clean", label: "Clean (default)" }, { id: "bold", label: "Bold: thick lines, rounded bars, no grid" }, { id: "soft", label: "Soft: pill bars, light fills, dotted grid" },
  { id: "minimal", label: "Minimal: no axis, no grid" }, { id: "outline", label: "Outline: hollow marks" }, { id: "vivid", label: "Vivid: richer colour" }, { id: "mono", label: "Mono: greyscale" },
  { id: "dark", label: "Night: dark card, light text" }, { id: "tint", label: "Tint: card washed in the series colour" }, { id: "hairline", label: "Hairline: fine 1px marks, faint fills" },
  { id: "dashed", label: "Dashed: dashed series, hollow bars" }, { id: "square", label: "Square: crisp edges, no rounding" },
  { id: "hatch", label: "Hatch: diagonal stripes inside the marks" }, { id: "dotfill", label: "Dot grid: marks filled with dots" }, { id: "shadow", label: "Shadow: soft lift under the marks" },
  { id: "lineonly", label: "Line only: no area fill, quiet grid" }, { id: "flatfill", label: "Flat fill: solid 30% wash" },
  { id: "chartory", label: "Chartory: orange focus, soft 24% wash, quiet grid" },
]

/** Stripes or dots drawn inside a mark, in that mark's own colour (bar, area and pie read it). */
export function patDefs(w: Widget, items: { id: string; color: string }[]) {
  const kind = w.look
  if (kind !== "hatch" && kind !== "dotfill") return null
  return (
    <defs>
      {items.map(({ id, color }) => (
        <pattern key={id} id={`pat-${w.id}-${id}`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform={kind === "hatch" ? "rotate(45)" : undefined}>
          <rect width="8" height="8" fill={color} />
          {kind === "hatch"
            ? <line x1="0" y1="0" x2="0" y2="8" stroke="var(--card)" strokeWidth="3" />
            : <circle cx="4" cy="4" r="1.5" fill="var(--card)" />}
        </pattern>
      ))}
    </defs>
  )
}
export const pfill = (w: Widget, id: string, color: string) => (w.look === "hatch" || w.look === "dotfill") ? `url(#pat-${w.id}-${id})` : color

/** Patterns for the eight palette colours, drawn once for the whole page, so hand-built svg charts get the same stripes as Recharts ones. */
export function LookPatterns() {
  return (
    <svg aria-hidden width="0" height="0" className="absolute">
      <defs>
        {Array.from({ length: 8 }, (_, i) => `var(--chart-${i + 1})`).map((c, i) => (
          <g key={i}>
            <pattern id={`lk-hatch-${i + 1}`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="8" height="8" fill={c} />
              <line x1="0" y1="0" x2="0" y2="8" stroke="var(--card)" strokeWidth="3" />
            </pattern>
            <pattern id={`lk-dot-${i + 1}`} width="8" height="8" patternUnits="userSpaceOnUse">
              <rect width="8" height="8" fill={c} />
              <circle cx="4" cy="4" r="1.5" fill="var(--card)" />
            </pattern>
          </g>
        ))}
      </defs>
    </svg>
  )
}

export const GROUPS: { label: string; types: WType[] }[] = [
  { label: "Text and images", types: ["text", "image", "callout", "divider", "button"] },
  { label: "Numbers and tables", types: ["kpi", "multikpi", "insights", "record", "table", "pivot", "sparktable", "datatable"] },
  { label: "Goals and progress", types: ["radial", "bullet", "status", "burndown"] },
  { label: "Over time", types: ["area", "line", "combo", "stream", "race", "waterfall", "candle", "horizon", "bands", "gantt"] },
  { label: "Compare", types: ["bar", "lollipop", "dumbbell", "slope", "butterfly", "likert", "bracket", "radar", "rose", "multiples"] },
  { label: "Part of a whole", types: ["pie", "treemap", "sunburst", "hierarchy", "marimekko", "bubblepack", "pictogram", "seats", "pareto"] },
  { label: "Distribution", types: ["histogram", "distribution", "boxplot", "interval"] },
  { label: "Relationship", types: ["scatter", "connected", "corr", "parallel"] },
  { label: "Flow and pattern", types: ["sankey", "alluvial", "funnel", "links", "heatmap", "cohort"] },
  { label: "Place and text", types: ["map", "wordcloud"] },
]
// style names follow the data: {a}/{A} first group, {b}/{B} second group, {t}/{T} time step, {m3} third number column
const cap1 = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
export const vLabel = (s: string) => {
  const a = dimLabel("channel"), b = dimLabel("plan"), t = getDataset().grain ?? "month"
  return s.replace(/{A}/g, cap1(a)).replace(/{a}/g, a.toLowerCase()).replace(/{B}/g, cap1(b)).replace(/{b}/g, b.toLowerCase())
    .replace(/{T}/g, cap1(t)).replace(/{t}/g, t).replace(/{m3}/g, metricLabel(metricAt(2)).toLowerCase())
}
// types that read the Dimension setting
export const USES_DIM = new Set<WType>(["area", "line", "bar", "pie", "radar", "table", "combo", "bullet", "boxplot", "record", "treemap", "dumbbell", "slope", "lollipop", "bubblepack", "multiples", "butterfly", "sparktable", "horizon", "distribution", "pareto", "rose", "interval", "status", "datatable", "pictogram", "race", "likert", "bracket"])

// charts draw in with motion unless the visitor asked for less
// ?still turns motion off too, for screenshots and checks
// 450 ms keeps a redraw under the 500 ms transition ceiling the Microsoft motion guidance sets; "still" and reduced motion turn it off for screenshots
export const anim = {
  isAnimationActive: typeof window === "undefined" || !(window.matchMedia("(prefers-reduced-motion: reduce)").matches || new URLSearchParams(window.location.search).has("still")),
  animationDuration: 450,
  animationBegin: 0,
  animationEasing: "ease-out" as const,
}
// cross-filter: dim every mark outside the active filter
export const dimOf = (f: Filters, dim: DimId, key: string) => {
  const on = dim === "channel" ? f.channels : dim === "plan" ? f.plans : []
  return on.length && !on.includes(key) ? 0.3 : 1
}

// a breakdown keeps showing every member of its own dimension, so the filtered one reads as selected
export const ownF = (f: Filters, dim: DimId): Filters => ({ ...f, channels: dim === "channel" ? [] : f.channels, plans: dim === "plan" ? [] : f.plans })

export const CrossCtx = createContext<(dim: DimId, key: string) => void>(() => {})

export function useSize() {
  const ref = useRef<HTMLDivElement>(null)
  const [s, setS] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => {
      const w = Math.round(e.contentRect.width), h = Math.round(e.contentRect.height)
      setS((p) => (p.w === w && p.h === h ? p : { w, h }))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, s] as const
}

export type Size = { w: number; h: number }
// pixel geometry that always fits: a full ring, or a half ring sitting on the floor of the tile
/** Font size that keeps `text` inside a hole of this radius (semibold digits are about 0.6em wide). */
export const fitPx = (text: string, innerR: number, max: number, min = 11) => Math.max(min, Math.min(max, (innerR * 2 * 0.84) / Math.max(text.length * 0.6, 1)))
/** Half ring: biggest number whose top corners stay inside the hole. The number sits on the flat edge, so it never touches the arc. */
export function halfFit(text: string, inner: number, max: number) {
  const fits = (px: number, base: number) => { const hw = (text.length * 0.6 * px) / 2 + 2; return Math.sqrt(Math.max(inner * inner - hw * hw, 0)) >= base + 0.78 * px + 3 }
  for (let px = max; px >= 14; px--) if (fits(px, 19)) return { px, base: 19, sub: true }
  for (let px = max; px >= 10; px--) if (fits(px, 5)) return { px, base: 5, sub: false }
  return { px: 0, base: 5, sub: false }
}
export function ringGeo(size: Size, showTitle: boolean, half: boolean, reserve = 0) {
  const W = Math.max(size.w - 16, 60), H = Math.max(size.h - (showTitle ? 58 : 22) - reserve, 60)
  const R = half ? Math.max(Math.min(W / 2 - 6, H - 30), 24) : Math.max(Math.min(W, H) / 2 - 6, 24)
  return { cx: W / 2, cy: half ? H - 12 : H / 2, outer: R, inner: R * (half ? 0.72 : 0.74) }
}
type FrameProps = {
  w: Widget; edit: boolean; selected: boolean; flash?: boolean; cells: { w: number; h: number }
  onSelect: () => void; onDelete: () => void; onField: (kind: "dim" | "metric", id: string) => void
  children: (size: Size) => ReactNode
}

export function Frame({ w, edit, selected, flash, cells, onSelect, onDelete, onField, children }: FrameProps) {
  const [ref, size] = useSize()
  const [headRef, head] = useSize()
  // a bigger title takes height from the chart, so tell the chart about it
  const extra = w.showTitle ? Math.max(0, head.h - 36) : 0
  const [over, setOver] = useState(false)
  const rule = RULES[w.type]
  const atMin = cells.w <= rule.minW || cells.h <= rule.minH
  const atMax = cells.w >= rule.maxW || cells.h >= rule.maxH
  const sx = w.type === "area" || w.type === "line" || w.type === "bar" ? splitOf(w) : null
  const tail0 = sx && (w.type !== "bar" || sx.variant === "vertical") ? (sx.split ? `, split by ${dimLabel(sx.split).toLowerCase()}` : ", total") : ""
  const sub0 = w.type === "kpi" || w.type === "multikpi" ? "" : `${metricLabel(w.metric)}${USES_DIM.has(w.type) ? " by " + dimLabel(w.dim).toLowerCase() : ""}${tail0}`
  // on the page of all tables the title already says where each chart comes from
  // grouping printed rows is the one place a number nobody printed appears, so say what it is
  const averaged = getDataset().published && !getDataset().overview && USES_DIM.has(w.type) && w.dim === "plan" ? ", simple average of rows" : ""
  const subtitle = getDataset().overview || (!averaged && sub0.toLowerCase() === w.title.trim().toLowerCase()) ? "" : sub0 + averaged
  return (
    <Card
      ref={ref}
      onMouseDown={onSelect}
      tabIndex={0}
      role="group"
      aria-label={w.title}
      data-wid={w.id}
      data-chrome={w.look && w.look !== "clean" ? w.look : undefined}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect() }
        if (edit && selected && (e.key === "Delete" || e.key === "Backspace")) { e.preventDefault(); onDelete() }
      }}
      onDragOver={(e) => { if (edit) { e.preventDefault(); setOver(true) } }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        setOver(false)
        const raw = e.dataTransfer.getData("text/field")
        if (raw) { const f = JSON.parse(raw); onField(f.kind, f.id) }
      }}
      className={`widget-card group/w relative h-full min-h-0 gap-0 overflow-hidden py-0 transition-shadow ${["text", "divider", "button", "callout"].includes(w.type) ? "border-transparent bg-transparent shadow-none ring-0" + (edit ? " hover:border-border" : "") : ""} ${selected && edit ? "ring-2 ring-primary" : ""} ${over || flash ? "ring-2 ring-chart-2" : ""}`}
    >
      {w.showTitle && (
        <CardHeader ref={headRef} className={`widget-handle flex-none grid-cols-[minmax(0,1fr)] px-4 pt-3 ${size.h < 150 ? "pb-0" : "pb-1"} ${edit ? "cursor-grab active:cursor-grabbing" : ""}`}>
          <div className="flex items-start gap-1.5">
            <div className="min-w-0 flex-1">
              <CardTitle className={`dash-heading ${size.h >= 170 ? "line-clamp-2" : "truncate"} text-[calc(0.875rem*var(--dash-hs,1))] leading-tight`}>{w.title}</CardTitle>
              {size.h >= 170 && subtitle && <CardDescription className={`${size.h >= 170 ? "line-clamp-2" : "truncate"} text-xs`} style={{ marginTop: "var(--dash-gap, 2px)" }}>{subtitle}</CardDescription>}
            </div>
            {(edit || !["text", "image", "callout", "divider", "button"].includes(w.type)) && (
              <div data-noexport className="absolute right-2 top-2 z-10 flex items-center gap-0.5 rounded-md bg-card/90 p-0.5 opacity-0 backdrop-blur transition-opacity group-hover/w:opacity-100 group-focus-within/w:opacity-100">
                {edit && <GripVertical aria-hidden className="size-4 text-muted-foreground" />}
                {!["text", "image", "callout", "divider", "button"].includes(w.type) && <button aria-label={`Download ${w.title} as an image`} title="Download as image" onMouseDown={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}
                  onClick={(e) => download(e.currentTarget.closest<HTMLElement>(".widget-card"), w.title)}
                  className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
                  <Download className="size-4" />
                </button>}
                {edit && <button aria-label={`Delete ${w.title}`} onMouseDown={(e) => e.stopPropagation()} onClick={onDelete}
                  className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
                  <X className="size-4" />
                </button>}
              </div>
            )}
          </div>
        </CardHeader>
      )}
      <CardContent data-look={w.look} className={`min-h-0 flex-1 px-2 pb-2 ${w.showTitle ? "pt-1" : "pt-3"} ${!w.showTitle && edit ? "widget-handle cursor-grab" : ""}`}>
        {size.w > 0 && children({ w: size.w, h: size.h - extra })}
      </CardContent>
      {edit && (
        <div data-noexport className="pointer-events-none absolute bottom-1 left-2 z-10 opacity-0 transition-opacity group-hover/w:opacity-100">
          <Badge variant={atMin || atMax ? "secondary" : "outline"} className="h-5 bg-background/90 text-[10px] font-normal tabular-nums">
            {cells.w}×{cells.h}{atMin ? " min" : atMax ? " max" : ""}
          </Badge>
        </div>
      )}
    </Card>
  )
}

// 8 series colours, checked for colour blindness between neighbours; a 9th repeats, so legends and labels carry the name
export const col = (n: number) => `var(--chart-${((((n - 1) % 8) + 8) % 8) + 1})`
/** Series are keyed s0, s1, ... so names with spaces or symbols never break a css variable. */
export const serKey = (i: number) => "s" + i
export const planKeys = () => PLANS.map((_, i) => serKey(i))
export const planConfig = (): ChartConfig => Object.fromEntries(PLANS.map((p, i) => [serKey(i), { label: p, color: col((i % 8) + 1) }])) as ChartConfig
export const valueConfig = (w: Widget) => ({ value: { label: metricLabel(w.metric), color: col(w.color) } }) satisfies ChartConfig
const money = (w: Widget) => (v: unknown) => <span className="font-mono">{fmt(w.metric, Number(v))}</span>

/* ---------------- chart details: tooltip, labels, callouts ---------------- */
type Pt = { key: string; value: number }

// Tooltip: title, one row per series, change vs previous (time) or vs average (category), share of total
function RichTip({ w, data, multi, active, payload, label }: { w: Widget; data: any[]; multi?: boolean; active?: boolean; payload?: any[]; label?: string }) {
  if (!active || !payload?.length) return null
  const key = String(label ?? payload[0]?.payload?.key ?? "")
  const idx = data.findIndex((d) => d.key === key)
  const rowVal = (d: any) => (multi ? Object.keys(d).filter((k) => k !== "key" && k !== "total").reduce((s, k) => s + (Number(d[k]) || 0), 0) : Number(d.value))
  const cur = idx >= 0 ? rowVal(data[idx]) : 0
  const total = data.reduce((s, d) => s + rowVal(d), 0) || 1
  const isTime = isTimeDim(w.dim)
  const base = isTime ? (idx > 0 ? rowVal(data[idx - 1]) : null) : total / data.length
  const ch = base ? ((cur - base) / base) * 100 : null
  return (
    <div className="grid min-w-44 gap-1.5 rounded-lg border bg-background px-3 py-2 text-xs shadow-xl">
      <div className="font-medium">{key}</div>
      <div className="grid gap-1">
        {payload.filter((p: any) => p.dataKey !== "total").map((p: any) => (
          <div key={p.dataKey} className="flex items-center gap-2">
            <span className="size-2 shrink-0 rounded-[2px]" style={{ background: p.color ?? p.fill ?? p.stroke }} />
            <span className="text-muted-foreground">{multi ? p.name : metricLabel(w.metric)}</span>
            <span className="ml-auto font-mono font-medium tabular-nums">{fmt(w.metric, Number(p.value))}</span>
          </div>
        ))}
        {multi && <div className="flex items-center gap-2 border-t pt-1"><span className="text-muted-foreground">Total</span><span className="ml-auto font-mono font-medium tabular-nums">{fmt(w.metric, cur)}</span></div>}
      </div>
      {ch !== null && (
        <div className={`flex items-center gap-1 ${ch >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}`}>
          {ch >= 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
          <span className="tabular-nums">{Math.abs(ch).toFixed(1)}%</span>
          <span className="text-muted-foreground">{isTime ? "vs previous" : "vs average"}</span>
        </div>
      )}
      <div className="flex items-center gap-2 text-muted-foreground">
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-foreground/60" style={{ width: `${Math.min(100, (cur / total) * 100)}%` }} /></div>
        <span className="tabular-nums">{((cur / total) * 100).toFixed(1)}% of total</span>
      </div>
    </div>
  )
}
const tipFor = (w: Widget, data: any[], multi = false, simple?: (v: unknown) => ReactNode) =>
  w.rich ? <RichTip w={w} data={data} multi={multi} /> : <ChartTooltipContent indicator="line" formatter={multi ? undefined : simple} />

// value label that thins itself out so neighbours never collide
function valueLabel(w: Widget, data: Pt[], width: number, bar = false) {
  const n = data.length
  const top = w.callout ? Math.max(...data.map((r) => r.value)) : null // the callout already names the peak
  const thin = Math.max(1, Math.ceil((n * 46) / Math.max(width - 60, 80)))
  return function VL(p: any) {
    const { x, y, value, index } = p
    if (top !== null && Number(value) === top) return null
    if (index % thin !== 0 && !(index === n - 1 && (n - 1) % thin >= Math.ceil(thin / 2))) return null
    const cx = Number(x) + (bar ? Number(p.width) / 2 : 0)
    return <text x={cx} y={Number(y) - 8} textAnchor="middle" className="fill-foreground text-[11px] font-medium tabular-nums" style={{ paintOrder: "stroke", stroke: "var(--card)", strokeWidth: 3 }}>{fmt(w.metric, Number(value))}</text>
  }
}

// callout: ring on the point, leader line, and a pill that stays inside the plot
function calloutShape(text: string, sub: string, width: number) {
  return function CO(p: any) {
    const { cx, cy } = p
    if (cx == null || cy == null) return <g />
    // generous per-letter widths, so the label still fits in the wider font pairs
    const tw = Math.max(text.length * 7, sub.length * 6) + 18
    const above = cy > 70
    const px = Math.min(Math.max(cx - tw / 2, 6), Math.max(width - tw - 20, 6))
    const py = above ? cy - 54 : cy + 16
    const ly = above ? py + 38 : py
    return (
      <g pointerEvents="none">
        <line x1={cx} x2={cx} y1={cy} y2={ly} stroke="var(--foreground)" strokeOpacity={0.45} strokeWidth={1} />
        <circle cx={cx} cy={cy} r={5} fill="var(--card)" stroke="var(--foreground)" strokeWidth={2} />
        <rect x={px} y={py} width={tw} height={38} rx={6} fill="var(--foreground)" />
        <text x={px + 9} y={py + 16} className="text-[11px] font-semibold" fill="var(--background)">{text}</text>
        <text x={px + 9} y={py + 30} className="text-[10px]" fill="var(--background)" fillOpacity={0.7}>{sub}</text>
      </g>
    )
  }
}
const peakOf = (d: Pt[]) => d.reduce((m, r) => (r.value > m.value ? r : m), d[0])
const avgOf = (d: Pt[]) => d.reduce((s, r) => s + r.value, 0) / Math.max(d.length, 1)
const avgLine = (w: Widget, d: Pt[]) => (
  <ReferenceLine key="avg" y={avgOf(d)} stroke="var(--muted-foreground)" strokeDasharray="5 4" strokeOpacity={0.8}
    label={{ value: `Avg ${fmt(w.metric, avgOf(d))}`, position: "insideBottomLeft", fontSize: 11, fill: "var(--muted-foreground)" }} />
)
const peakDot = (w: Widget, d: Pt[], width: number) => {
  const p = peakOf(d)
  return <ReferenceDot key="peak" x={p.key} y={p.value} r={5} ifOverflow="extendDomain" shape={calloutShape(`Peak ${fmt(w.metric, p.value)}`, `${p.key}${isTimeDim(w.dim) ? `, best ${getDataset().grain ?? "month"}` : ", highest"}`, width)} />
}
const targetOf = (d: Pt[]) => avgOf(d) * 1.15
const orderBy = <T extends { key: string; value: number }>(w: Widget, d: T[]) => (w.sort === "high" ? [...d].sort((a, b) => b.value - a.value) : w.sort === "low" ? [...d].sort((a, b) => a.value - b.value) : w.sort === "name" ? [...d].sort((a, b) => a.key.localeCompare(b.key)) : d)
const targetLine = (w: Widget, d: Pt[], horiz = false) => {
  const t = targetOf(d), label = { value: `Target ${fmt(w.metric, t)}`, position: horiz ? "insideTopRight" : "insideTopLeft", fontSize: 11, fill: "var(--foreground)" } as const
  return horiz ? <ReferenceLine key="tg" x={t} stroke="var(--foreground)" strokeWidth={1.5} label={label} /> : <ReferenceLine key="tg" y={t} stroke="var(--foreground)" strokeWidth={1.5} ifOverflow="extendDomain" label={label} />
}
// small tiles drop callouts and the average label so they never look cramped
const notes = (w: Widget, d: Pt[]) => {
  const keys = d.map((r) => r.key), at = w.noteAt ? keys.indexOf(w.noteAt) : -1
  return [
    w.shadeFrom && w.shadeTo && keys.includes(w.shadeFrom) && keys.includes(w.shadeTo) && <ReferenceArea key="sh" x1={w.shadeFrom} x2={w.shadeTo} fill="var(--chart-4)" fillOpacity={0.14} stroke="none" ifOverflow="extendDomain" />,
    w.note && at >= 0 && <ReferenceLine key="nt" x={w.noteAt} stroke="var(--foreground)" strokeDasharray="3 3" label={{ value: w.note, position: at < keys.length / 2 ? "insideTopRight" : "insideTopLeft", fontSize: 11, fill: "var(--foreground)" }} />,
  ]
}
const extras = (w: Widget, d: Pt[], size: Size) => [...notes(w, d), w.avg && size.h >= 170 && avgLine(w, d), w.target && size.h >= 170 && targetLine(w, d), w.callout && size.h >= 230 && size.w >= 320 && peakDot(w, d, size.w)]

/* Split by: one series per plan or per channel. Old saved widgets used the variants multi, stacked and grouped. */
export const seriesOf = (s: SplitId) => (s === "plan" ? PLANS : CHANNELS)
export function splitOf(w: Widget): { variant: string; split?: SplitId; arrange: "stacked" | "grouped" } {
  let v = w.variant, split = w.split, arrange = w.arrange ?? "stacked"
  if (w.type === "line" && v === "multi") { v = "smooth"; split ??= "plan" }
  if (w.type === "area" && v === "stacked") { v = "gradient"; split ??= "plan" }
  if (w.type === "bar" && (v === "stacked" || v === "grouped")) { arrange = v; v = "vertical"; split ??= "plan" }
  if (w.type === "bar" && v === "stacked100") { arrange = "stacked"; split ??= "plan" }
  if (w.type === "bar" && (v === "stackedch" || v === "groupedch")) { arrange = v === "stackedch" ? "stacked" : "grouped"; v = "vertical"; split ??= "channel" }
  if (w.type === "line" && v === "multich") { v = "smooth"; split ??= "channel" }
  if (w.type === "area" && v === "stackedch") { v = "gradient"; split ??= "channel" }
  if (split === w.dim || getDataset().published) split = undefined
  return { variant: v, split, arrange }
}
export const splitKeys = (s: SplitId) => seriesOf(s).map((_, i) => serKey(i))
export const splitConfig = (s: SplitId) => Object.fromEntries(seriesOf(s).map((x, i) => [serKey(i), { label: x, color: col((i % 8) + 1) }])) as ChartConfig
// rows over `dim`, one numeric key per series of the split
function bySplit(f: Filters, dim: DimId, metric: MetricId, split: SplitId, withTotal = false) {
  const keys = aggregate(f, dim, metric).map((r) => r.key)
  const rows = filtered(f, metric)
  const series = seriesOf(split)
  return keys.map((k) => {
    const o: Record<string, string | number> = { key: k }
    series.forEach((p, i) => { const mine = rows.filter((r) => r[dim] === k && r[split] === p), sum = mine.reduce((s, r) => s + r[metric], 0); o[serKey(i)] = isMean(metric) ? sum / Math.max(mine.length, 1) : sum })
    if (withTotal) o.total = series.reduce((s, _p, i) => s + (o[serKey(i)] as number), 0)
    return o
  })
}

function axes(w: Widget, size: Size, horizontalLabels = true) {
  return [
    w.grid && <CartesianGrid key="g" vertical={false} />,
    <XAxis key="x" dataKey="key" tickLine={false} axisLine={false} tickMargin={8} interval={size.w < 330 ? 1 : 0} hide={!horizontalLabels} />,
    size.w >= 300 && <YAxis key="y" tickLine={false} axisLine={false} width="auto" tickFormatter={(v) => fmt(w.metric, v)} />,
  ]
}

/* ---------------- area ---------------- */
function AreaBody({ w, f, size }: { w: Widget; f: Filters; size: Size }) {
  const id = `g${w.id}`
  const sp = splitOf(w), stacked = !!sp.split
  const curve = sp.variant === "linear" ? "linear" : sp.variant === "step" ? "step" : "monotone"
  const data = stacked ? bySplit(f, w.dim, w.metric, sp.split!) : aggregate(f, w.dim, w.metric)
  return (
    <ChartContainer config={stacked ? splitConfig(sp.split!) : valueConfig(w)} className="aspect-auto h-full w-full">
      <AreaChart data={data} margin={{ left: 0, right: 16, top: 14 }}>
        {patDefs(w, [{ id: "value", color: "var(--color-value)" }])}
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--color-value)" stopOpacity={0.45} />
            <stop offset="95%" stopColor="var(--color-value)" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        {axes(w, size)}
        <ChartTooltip cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 3" }} content={tipFor(w, data, stacked, money(w))} />
        {stacked ? (
          <>
            {splitKeys(sp.split!).map((k) => <Area {...anim} key={k} dataKey={k} type={curve} stackId="a" fill={pfill(w, k, `var(--color-${k})`)} fillOpacity={0.7} stroke={`var(--color-${k})`} />)}
            {w.legend && size.h >= 200 && <ChartLegend content={<ChartLegendContent />} />}
          </>
        ) : (
          <>
            <Area {...anim} dataKey="value" type={curve} dot={sp.variant === "dots" ? { r: 2.5, fill: "var(--color-value)", strokeWidth: 0 } : undefined} fill={pfill(w, "value", sp.variant === "gradient" ? `url(#${id})` : "var(--color-value)")} fillOpacity={w.look === "hatch" || w.look === "dotfill" ? 1 : sp.variant === "gradient" ? 1 : 0.18} stroke="var(--color-value)" strokeWidth={2} activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--card)" }}>
              {w.labels && size.w >= 300 && size.h >= 190 && <LabelList dataKey="value" content={valueLabel(w, data as Pt[], size.w)} />}
            </Area>
            {extras(w, data as Pt[], size)}
          </>
        )}
      </AreaChart>
    </ChartContainer>
  )
}

/* ---------------- line ---------------- */
function LineBody({ w, f, size }: { w: Widget; f: Filters; size: Size }) {
  if (w.variant === "area") return <AreaBody w={w} f={f} size={size} />
  const sp = splitOf(w), multi = !!sp.split
  const curve = sp.variant === "linear" ? "linear" : sp.variant === "step" ? "step" : "monotone"
  const data = multi ? bySplit(f, w.dim, w.metric, sp.split!, !!w.total) : aggregate(f, w.dim, w.metric)
  const cfg = multi ? { ...splitConfig(sp.split!), total: { label: "Total", color: "var(--foreground)" } } : valueConfig(w)
  return (
    <ChartContainer config={cfg as ChartConfig} className="aspect-auto h-full w-full">
      <LineChart data={data} margin={{ left: 0, right: multi && w.endLabels && size.w >= 300 ? 64 : 12, top: 14 }}>
        {axes(w, size)}
        <ChartTooltip cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 3" }} content={tipFor(w, data, multi, money(w))} />
        {multi ? (
          <>
            {splitKeys(sp.split!).map((k) => <Line {...anim} key={k} dataKey={k} type={curve} stroke={`var(--color-${k})`} strokeWidth={2} dot={sp.variant === "dots" ? { r: 3, fill: `var(--color-${k})` } : false} activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--card)" }}
              label={w.endLabels && size.w >= 300 ? (p: any) => (p.index === data.length - 1 ? <text key={k} x={p.x + 8} y={p.y} dy="0.33em" className="fill-foreground text-[11px]">{(cfg as any)[k]?.label ?? k}</text> : <g key={`${k}${p.index}`} />) : false} />)}
            {w.legend && size.h >= 200 && <ChartLegend content={<ChartLegendContent />} />}
          </>
        ) : (
          <>
            <Line {...anim} dataKey="value" type={curve} stroke="var(--color-value)" strokeWidth={2.25} dot={sp.variant === "dots" ? { r: 3.5, fill: "var(--color-value)" } : false} activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--card)" }}>
              {w.labels && size.w >= 300 && size.h >= 190 && <LabelList dataKey="value" content={valueLabel(w, data as Pt[], size.w)} />}
            </Line>
            {extras(w, data as Pt[], size)}
          </>
        )}
      </LineChart>
    </ChartContainer>
  )
}

/* ---------------- bar ---------------- */
function BarBody({ w, f, size }: { w: Widget; f: Filters; size: Size }) {
  const cross = useContext(CrossCtx)
  const click = (d: any) => cross(w.dim, String(d.key ?? d.payload?.key))
  const sp = splitOf(w), v = sp.variant
  if (sp.split && (v === "vertical" || v === "stacked100")) {
    const arr = sp.arrange, keys = splitKeys(sp.split)
    const raw = bySplit(ownF(f, w.dim), w.dim, w.metric, sp.split)
    const pct = v === "stacked100"
    const data = pct
      ? raw.map((r) => { const o: Record<string, string | number> = { key: r.key }; const tot = keys.reduce((s, k) => s + Number(r[k] ?? 0), 0) || 1; keys.forEach((k) => { o[k] = (Number(r[k] ?? 0) / tot) * 100 }); return o })
      : raw
    return (
      <ChartContainer config={splitConfig(sp.split)} className="aspect-auto h-full w-full">
        <BarChart data={data} margin={{ top: 10 }}>
          {patDefs(w, keys.map((k) => ({ id: k, color: `var(--color-${k})` })))}
          {w.grid && <CartesianGrid vertical={false} />}
          <XAxis dataKey="key" tickLine={false} axisLine={false} tickMargin={8} interval={size.w < 330 ? 1 : 0} />
          {size.w >= 300 && (pct
            ? <YAxis tickLine={false} axisLine={false} width="auto" domain={[0, 100]} tickFormatter={(x) => `${Math.round(Number(x))}%`} />
            : <YAxis tickLine={false} axisLine={false} width="auto" tickFormatter={(x) => fmt(w.metric, x)} />)}
          <ChartTooltip cursor={{ fill: "var(--muted)", opacity: 0.5 }} content={tipFor(w, data, true)} />
          {w.legend && size.h >= 200 && <ChartLegend content={<ChartLegendContent />} />}
          {keys.map((k, i) => (
            <Bar {...anim} key={k} dataKey={k} stackId={arr === "stacked" || pct ? "a" : undefined} fill={pfill(w, k, `var(--color-${k})`)} radius={arr === "stacked" ? (i === keys.length - 1 ? barR(w) : 0) : barR(w)} />
          ))}
        </BarChart>
      </ChartContainer>
    )
  }
  const all = orderBy(w, aggregate(ownF(f, w.dim), w.dim, w.metric))
  if (v === "overlay") {
    const mean = all.reduce((s, r) => s + r.value, 0) / Math.max(all.length, 1)
    const data = all.map((r, i) => ({ ...r, prev: isTimeDim(w.dim) ? (all[i - 1]?.value ?? r.value) : mean }))
    const cfg2 = { value: { label: metricLabel(w.metric), color: col(w.color) }, prev: { label: isTimeDim(w.dim) ? "Period before" : "Average", color: "var(--muted-foreground)" } }
    return (
      <ChartContainer config={cfg2} className="aspect-auto h-full w-full">
        <BarChart data={data} margin={{ top: 16 }} barCategoryGap="12%">
          {w.grid && <CartesianGrid vertical={false} />}
          <XAxis xAxisId={1} dataKey="key" hide />
          <XAxis dataKey="key" tickLine={false} axisLine={false} tickMargin={8} interval={size.w < 330 ? 1 : 0} />
          {size.w >= 300 && <YAxis tickLine={false} axisLine={false} width="auto" tickFormatter={(x) => fmt(w.metric, x)} />}
          <ChartTooltip cursor={{ fill: "var(--muted)", opacity: 0.4 }} content={tipFor(w, all)} />
          <Bar {...anim} xAxisId={1} dataKey="prev" fill="var(--color-prev)" fillOpacity={0.28} radius={barR(w)} />
          <Bar {...anim} dataKey="value" fill="var(--color-value)" radius={barR(w)} barSize={Math.max(8, Math.min(28, (size.w - 60) / data.length / 2.4))} onMouseDown={click} className="cursor-pointer" />
          {extras(w, all as Pt[], size)}
          {w.legend && size.h >= 210 && <ChartLegend content={<ChartLegendContent />} />}
        </BarChart>
      </ChartContainer>
    )
  }
  if (v === "diverging") {
    const mean = all.reduce((s, r) => s + r.value, 0) / Math.max(all.length, 1)
    const data = all.map((r) => ({ ...r, delta: r.value - mean }))
    const cfg = { delta: { label: `vs average`, color: col(w.color) } } satisfies ChartConfig
    return (
      <ChartContainer config={cfg} className="aspect-auto h-full w-full">
        <BarChart data={data} margin={{ top: 16 }}>
          {axes(w, size)}
          <ReferenceLine y={0} stroke="var(--border)" />
          <ChartTooltip cursor={{ fill: "var(--muted)", opacity: 0.5 }} content={tipFor(w, data)} />
          <Bar {...anim} dataKey="delta" radius={barR(w)} className="cursor-pointer" onMouseDown={click}>
            {data.map((r) => <Cell key={r.key} fill={r.delta >= 0 ? col(w.color) : "var(--muted-foreground)"} fillOpacity={r.delta >= 0 ? 1 : 0.45} />)}
            {w.labels && size.w >= 300 && <LabelList dataKey="delta" position="top" className="fill-foreground text-xs font-medium tabular-nums" formatter={(x: unknown) => fmt(w.metric, Number(x))} />}
          </Bar>
          {extras(w, all as Pt[], size)}
        </BarChart>
      </ChartContainer>
    )
  }
  if (v === "horizontal" || v === "sorted") {
    const fit = Math.max(3, Math.floor(size.h / 34))
    // sorted = biggest first; over time keep the latest periods; for groups keep the biggest
    const shown = v === "sorted" ? [...all].sort((a, b) => b.value - a.value).slice(0, fit) : isTimeDim(w.dim) ? all.slice(-fit) : all.slice(0, fit)
    const data = shown
    const labelRoom = w.labels && size.w >= 240
    const labelW = Math.min(Math.max(size.w < 220 ? 58 : 76, ...data.map((d) => String(d.key).length * 6.5 + 8)), size.w * 0.4)
    return (
      <ChartContainer config={valueConfig(w)} className="aspect-auto h-full w-full">
        <BarChart data={data} layout="vertical" margin={{ left: 0, right: labelRoom ? 44 : 4 }}>
          {patDefs(w, [{ id: "value", color: "var(--color-value)" }])}
          <XAxis type="number" hide />
          <YAxis dataKey="key" type="category" tickLine={false} axisLine={false} width={labelW}
            // a long name takes a second line where the row is tall enough, then is cut short; hovering shows all of it
            tick={({ x, y, payload }) => <NameTick x={x} y={y} name={String(payload.value)} max={Math.floor(labelW / 6.5)} two={size.h / data.length >= 28} edit={!isTimeDim(w.dim) && canRename(String(payload.value))} />} />
          <ChartTooltip cursor={{ fill: "var(--muted)", opacity: 0.5 }} content={tipFor(w, all)} />
          {w.target && targetLine(w, all as Pt[], true)}
          <Bar {...anim} dataKey="value" fill={pfill(w, "value", "var(--color-value)")} radius={barR(w, true)} className="cursor-pointer" onMouseDown={click}>
            {shown.map((r) => <Cell key={r.key} fillOpacity={dimOf(f, w.dim, r.key)} {...(w.emph && r.value < all[0].value ? { fill: "var(--muted-foreground)", fillOpacity: 0.35 } : {})} />)}
            {labelRoom && <LabelList dataKey="value" position="right" offset={6} className="fill-foreground text-xs font-medium tabular-nums" formatter={(x: unknown) => fmt(w.metric, Number(x))} />}
          </Bar>
        </BarChart>
      </ChartContainer>
    )
  }
  return (
    <ChartContainer config={valueConfig(w)} className="aspect-auto h-full w-full">
      <BarChart data={all} margin={{ top: 16 }}>
        {patDefs(w, [{ id: "value", color: "var(--color-value)" }])}
        {axes(w, size)}
        <ChartTooltip cursor={{ fill: "var(--muted)", opacity: 0.5 }} content={tipFor(w, all)} />
        <Bar {...anim} dataKey="value" fill={pfill(w, "value", "var(--color-value)")} radius={barR(w)} className="cursor-pointer" onMouseDown={click}>
          {all.map((r) => <Cell key={r.key} fillOpacity={dimOf(f, w.dim, r.key)} {...(w.emph && r.value < Math.max(...all.map((x) => x.value)) ? { fill: "var(--muted-foreground)", fillOpacity: 0.35 } : {})} />)}
          {w.labels && size.w >= 300 && size.h >= 190 && <LabelList dataKey="value" content={valueLabel(w, all as Pt[], size.w, true)} />}
        </Bar>
        {v === "target" && targetLine(w, all as Pt[])}
        {extras(w, all as Pt[], size)}
      </BarChart>
    </ChartContainer>
  )
}

/* ---------------- pie ---------------- */
function PieBody({ w, f, size }: { w: Widget; f: Filters; size: Size }) {
  const cross = useContext(CrossCtx)
  const dim: DimId = isTimeDim(w.dim) ? firstCat() : w.dim
  const rows = aggregate(ownF(f, dim), dim, w.metric)
  const data = rows.map((r, i) => ({ key: r.key, value: r.value, fill: col((i % 8) + 1) }))
  const sum = rows.reduce((s, r) => s + r.value, 0)
  const config = Object.fromEntries(rows.map((r, i) => [r.key, { label: r.key, color: col((i % 8) + 1) }])) as ChartConfig
  const showLegend = w.legend && size.h >= 230
  const center = w.variant === "text"
  const thin = w.variant === "thin", half = w.variant === "half", outside = w.variant === "labels"
  // a long legend wraps, so leave room for every row it needs
  const legendRows = Math.ceil(rows.reduce((s, r) => s + r.key.length * 6.5 + 26, 0) / Math.max(size.w - 32, 80))
  const legendH = showLegend ? 12 + legendRows * 18 : 0
  const g = ringGeo(size, w.showTitle, false, legendH)
  const numPx = fitPx(fmt(w.metric, sum), g.inner, size.w < 200 ? 20 : 24)
  const sub = size.h >= 190 && g.inner >= 38 && numPx >= 14
  // the legend sits outside the chart so the ring and the number inside it always share one centre
  return (
    <div className="flex h-full w-full flex-col">
    <ChartContainer config={config} className="mx-auto aspect-auto min-h-0 w-full flex-1">
      <PieChart>
        {patDefs(w, data.map((d) => ({ id: d.key, color: d.fill })))}
        <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel nameKey="key" />} />
        <Pie {...anim} data={data} dataKey="value" nameKey="key" className="cursor-pointer" onMouseDown={(d: any) => cross(dim, String(d.key ?? d.payload?.key))}
          label={w.labels && size.w >= 230 ? (p: any) => {
            if (p.percent < 0.06) return null
            const pct = Math.round(p.percent * 100)
            if (!outside) return <text x={p.x} y={p.y} textAnchor={p.x > p.cx ? "start" : "end"} dominantBaseline="central" className="fill-foreground text-[11px] font-medium tabular-nums">{pct}%</text>
            const rad = (-p.midAngle * Math.PI) / 180, r0 = g.outer, r1 = g.outer + 12
            const x0 = p.cx + Math.cos(rad) * r0, y0 = p.cy + Math.sin(rad) * r0
            const x1 = p.cx + Math.cos(rad) * r1, y1 = p.cy + Math.sin(rad) * r1
            const right = x1 >= p.cx
            return <g><path d={`M${x0},${y0} L${x1},${y1} L${x1 + (right ? 8 : -8)},${y1}`} fill="none" stroke="var(--border)" /><text x={x1 + (right ? 11 : -11)} y={y1} textAnchor={right ? "start" : "end"} dominantBaseline="central" className="fill-foreground text-[11px] font-medium tabular-nums">{pct}%</text></g>
          } : false}
          labelLine={false}
          cx="50%" cy="50%" innerRadius={w.variant === "pie" ? 0 : thin ? Math.max(16, g.outer * 0.8) : g.inner} outerRadius={w.labels && size.w >= 230 ? g.outer * (outside ? 0.78 : 0.84) : g.outer} strokeWidth={3}
          startAngle={half ? 180 : 90} endAngle={half ? 0 : -270}>
          {data.map((d) => <Cell key={d.key} fill={pfill(w, d.key, d.fill)} fillOpacity={dimOf(f, dim, d.key)} {...(w.emph && d.value < Math.max(...data.map((x) => x.value)) ? { fill: "var(--muted-foreground)", fillOpacity: 0.3 } : {})} />)}
          {center && (
            <Label content={({ viewBox }) => viewBox && "cx" in viewBox && "cy" in viewBox ? (
              <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle" dominantBaseline="middle">
                <tspan x={viewBox.cx} y={(viewBox.cy || 0) - (sub ? 0.45 * numPx : 0)} className="fill-foreground font-semibold" style={{ fontSize: numPx }}>{fmt(w.metric, sum)}</tspan>
                {sub && <tspan x={viewBox.cx} y={(viewBox.cy || 0) + 0.55 * numPx + 2} className="fill-muted-foreground" style={{ fontSize: 12 }}>{metricLabel(w.metric)}</tspan>}
              </text>
            ) : null} />
          )}
        </Pie>
      </PieChart>
    </ChartContainer>
    {showLegend && (
      <div className="flex flex-none flex-wrap content-center items-center justify-center gap-x-4 gap-y-0.5 overflow-hidden px-2 text-xs" style={{ height: legendH }}>
        {data.map((d) => <span key={d.key} className="flex items-center gap-1.5"><i className="size-2 shrink-0 rounded-[2px]" style={{ background: d.fill }} />{d.key}</span>)}
      </div>
    )}
    </div>
  )
}

/* ---------------- radar ---------------- */
function RadarBody({ w, f, size }: { w: Widget; f: Filters; size: Size }) {
  const dim: DimId = isTimeDim(w.dim) ? firstCat() : w.dim
  const base = aggregate(ownF(f, dim), dim, w.metric)
  if (w.variant === "split") {
    const rows = filtered(f)
    const data = base.map((d) => ({ key: d.key, ...Object.fromEntries(PLANS.map((p, i) => [serKey(i), rows.filter((r) => r[dim] === d.key && r.plan === p).reduce((s, r) => s + r[w.metric], 0)])) }))
    return (
      <ChartContainer config={planConfig()} className="mx-auto aspect-auto h-full w-full">
        <RadarChart data={data} outerRadius={size.h < 220 ? "68%" : "74%"}>
          <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel />} />
          <PolarAngleAxis dataKey="key" tick={{ fontSize: 11 }} />
          {w.grid && <PolarGrid />}
          {PLANS.map((p, i) => <Radar {...anim} key={p} name={serKey(i)} dataKey={serKey(i)} stroke={col(i + 1)} fill={col(i + 1)} fillOpacity={0.1} strokeWidth={2} dot={{ r: 2.5, fill: col(i + 1), strokeWidth: 0 }} />)}
          {w.legend && size.h >= 210 && <ChartLegend content={<ChartLegendContent />} />}
        </RadarChart>
      </ChartContainer>
    )
  }
  const max = Math.max(1, ...base.map((d) => d.value))
  const norm = w.variant === "norm"
  const target = w.variant === "target"
  const avg = base.reduce((s, d) => s + d.value, 0) / Math.max(base.length, 1)
  const data = base.map((d) => ({ key: d.key, value: norm ? Math.round((d.value / max) * 1000) / 10 : d.value, target: norm ? Math.round((avg / max) * 1000) / 10 : avg * 1.15 }))
  return (
    <ChartContainer config={valueConfig(w)} className="mx-auto aspect-auto h-full w-full">
      <RadarChart data={data} outerRadius={size.h < 220 ? "68%" : "74%"}>
        <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel formatter={norm ? (v) => `${v}%` : money(w)} />} />
        <PolarAngleAxis dataKey="key" tick={{ fontSize: 11 }} />
        {w.grid && <PolarGrid />}
        <Radar {...anim} dataKey="value" stroke="var(--color-value)" strokeWidth={2} fill="var(--color-value)" fillOpacity={w.variant === "lines" ? 0 : 0.22}
          dot={w.variant === "dots" ? { r: 3.5, fillOpacity: 1, fill: "var(--color-value)" } : norm ? { r: 2.5, fill: "var(--color-value)", strokeWidth: 0 } : false} />
        {target && <Radar {...anim} dataKey="target" stroke="var(--muted-foreground)" fill="none" strokeDasharray="4 4" strokeWidth={1.5} dot={false} />}
      </RadarChart>
    </ChartContainer>
  )
}

/* ---------------- radial ---------------- */
const GOAL: Record<MetricId, number> = { users: 190000, sessions: 1500000, revenue: 1400000, signups: 16000 }
/** Target for the window: the sample has fixed goals, other data aims 10 percent above its best period. */
function goalFor(metric: MetricId, f: Filters) {
  const tk = targetCol(metric)
  if (tk) return filtered(f, metric).reduce((s, r) => s + (r[tk] ?? 0), 0) || 1
  if (isSample() && GOAL[metric]) return GOAL[metric] * (f.months / 12)
  const best = Math.max(...aggregate({ ...f, months: nPeriods() }, "month", metric).map((r) => r.value), 1)
  return best * 1.1 * Math.min(f.months, nPeriods())
}
function RadialBody({ w, f, size }: { w: Widget; f: Filters; size: Size }) {
  if (w.variant === "plans" || w.variant === "channels") {
    const byPlan = w.variant === "plans"
    const groups = byPlan ? PLANS : CHANNELS
    const cfg = Object.fromEntries(groups.map((p, i) => [serKey(i), { label: p, color: col(i + 1) }])) as ChartConfig
    const rows = filtered(f, w.metric)
    const total = rows.reduce((s, r) => s + r[w.metric], 0) || 1
    const data = groups.map((p, i) => ({ plan: serKey(i), v: Math.round((rows.filter((r) => (byPlan ? r.plan === p : r.channel === p)).reduce((s, r) => s + r[w.metric], 0) / total) * 100), fill: col(i + 1) }))
    const gp = ringGeo(size, w.showTitle, false, w.legend && size.h >= 230 ? 30 : 0)
    return (
      <ChartContainer config={cfg} className="mx-auto aspect-auto h-full w-full">
        <RadialBarChart data={data} cx="50%" cy="50%" innerRadius={gp.outer * 0.28} outerRadius={gp.outer} startAngle={90} endAngle={-270}>
          <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel nameKey="plan" />} />
          <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
          <RadialBar {...anim} dataKey="v" background cornerRadius={6} />
          {w.legend && size.h >= 230 && <ChartLegend content={<ChartLegendContent nameKey="plan" />} />}
        </RadialBarChart>
      </ChartContainer>
    )
  }
  const total = aggregate(f, "month", w.metric).reduce((s, r) => s + r.value, 0)
  const pct = Math.min(100, Math.round((total / goalFor(w.metric, f)) * 100))
  const gauge = w.variant === "gauge"
  const g = ringGeo(size, w.showTitle, gauge)
  const rPx = fitPx(`${pct}%`, g.inner * (gauge ? 0.9 : 1), size.w < 200 ? 24 : 36, 14)
  const rsub = size.h >= 190 && g.inner >= 56 && rPx >= 18
  const goalTxt = isSample() ? `of ${f.months}-month goal` : `of ${goalWord(w.metric)}`
  const gf = halfFit(`${pct}%`, g.inner, size.w < 200 ? 24 : 36)
  const gsub = gf.sub && size.h >= 190 && Math.sqrt(Math.max(g.inner ** 2 - (goalTxt.length * 3.4) ** 2, 0)) >= 14
  return (
    <ChartContainer config={valueConfig(w)} className="mx-auto aspect-auto h-full w-full">
      <RadialBarChart data={[{ v: pct, fill: "var(--color-value)" }]} startAngle={gauge ? 180 : 90} endAngle={gauge ? 0 : -270} cx={gauge ? g.cx : "50%"} cy={gauge ? g.cy : "50%"} innerRadius={g.inner} outerRadius={g.outer}>
        <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
        <RadialBar {...anim} dataKey="v" background cornerRadius={10} />
        <PolarRadiusAxis tick={false} tickLine={false} axisLine={false}>
          <Label content={({ viewBox }) => viewBox && "cx" in viewBox && "cy" in viewBox ? (
            gauge ? (
            <text x={g.cx} y={g.cy} textAnchor="middle">
              {gf.px > 0 && <tspan x={g.cx} y={g.cy - gf.base} className="fill-foreground font-semibold" style={{ fontSize: gf.px }}>{pct}%</tspan>}
              {gsub && <tspan x={g.cx} y={g.cy - 3} className="fill-muted-foreground" style={{ fontSize: 12 }}>{goalTxt}</tspan>}
            </text>
            ) : (
            <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle" dominantBaseline="middle">
              <tspan x={viewBox.cx} y={(viewBox.cy || 0) - (rsub ? 0.4 * rPx : 0)} className="fill-foreground font-semibold" style={{ fontSize: rPx }}>{pct}%</tspan>
              {rsub && <tspan x={viewBox.cx} y={(viewBox.cy || 0) + 0.5 * rPx + 4} className="fill-muted-foreground" style={{ fontSize: 12 }}>{goalTxt}</tspan>}
            </text>
            )
          ) : null} />
        </PolarRadiusAxis>
      </RadialBarChart>
    </ChartContainer>
  )
}

/* ---------------- table ---------------- */
/** a name from the file on a chart axis: click it to rewrite it */
// Thai vowels and tone marks sit above or below a letter, so they take no width
const wide = (s: string) => s.replace(/\p{Mn}/gu, "").length
/** a long name over two lines, broken between words (Thai has no spaces, the browser knows where its words end) */
function lines2(name: string, max: number, two: boolean): string[] {
  if (wide(name) <= max) return [name]
  const cut = (s: string) => (wide(s) <= max ? s : s.slice(0, max - 1) + "…")
  if (!two) return [cut(name)]
  let first = ""
  for (const { segment } of new Intl.Segmenter("th", { granularity: "word" }).segment(name)) {
    if (wide(first + segment) > max) break
    first += segment
  }
  first ||= name.slice(0, max)
  return [first.trim(), cut(name.slice(first.length).trim())]
}

function NameTick({ x, y, name, max, two, edit }: { x: number | string; y: number | string; name: string; max: number; two: boolean; edit: boolean }) {
  const lines = lines2(name, max, two)
  return (
    <text x={x} y={y} dy="0.355em" textAnchor="end" className={edit ? "cursor-pointer fill-muted-foreground hover:fill-foreground hover:underline" : "fill-muted-foreground"}
      {...(edit && { role: "button", tabIndex: 0, onMouseDown: (e) => e.stopPropagation(), onClick: (e) => { e.stopPropagation(); askRename(name) }, onKeyDown: (e) => { if (e.key === "Enter") { e.stopPropagation(); askRename(name) } } })}>
      <title>{edit ? `${name} (click to rename)` : name}</title>
      {lines.length === 1 ? lines[0] : lines.map((l, i) => <tspan key={i} x={x} dy={i ? "1.2em" : "-0.6em"}>{l}</tspan>)}
    </text>
  )
}

function TableBody2({ w, f, size }: { w: Widget; f: Filters; size: Size }) {
  const dim: DimId = w.dim
  const got = aggregate(f, dim, w.metric), printed = !!getDataset().published && !getDataset().overview
  // a printed row without this figure still belongs in the table, shown as a dash
  const rows = printed ? [...new Set(filtered(f).map((r) => r[dim]))].map((key) => got.find((r) => r.key === key) ?? { key, value: NaN }) : got
  const fit = Math.max(2, Math.floor((size.h - 36) / 37))
  // on the page of all tables another table's number has nothing to say about these rows
  const metrics = METRICS.filter((m) => (m.id === w.metric ? true : getDataset().overview ? false : size.w >= (m.id === "users" ? 420 : m.id === "sessions" ? 540 : 660)))
  const val = (key: string, m: MetricId) => aggregate(f, dim, m).find((r) => r.key === key)?.value ?? (printed ? NaN : 0)
  const max = Math.max(1, ...rows.map((r) => r.value || 0))
  const total = rows.reduce((s, r) => s + (r.value || 0), 0) || 1
  const heat = w.variant === "heat", share = w.variant === "share", rank = w.variant === "rank", zebra = w.variant === "zebra"
  const compact = w.variant === "compact"
  return (
    <div className="h-full overflow-auto [&>[data-slot=table-container]]:overflow-visible">
      <Table className={compact ? "[&_th]:h-7 [&_td]:py-1 [&_td]:text-xs" : undefined}>
        <TableHeader><TableRow>
          {rank && <TableHead className="w-7 pr-0">#</TableHead>}
          <TableHead>{dimLabel(dim)}</TableHead>
          {metrics.map((m) => <TableHead key={m.id} className="text-right">{m.label}</TableHead>)}
          {share && <TableHead className="text-right">Share</TableHead>}
        </TableRow></TableHeader>
        <TableBody>
          {rows.slice(0, fit).map((r, i) => (
            <TableRow key={r.key} className={zebra && i % 2 === 1 ? "bg-muted/40" : undefined}>
              {rank && <TableCell className="w-7 pr-0 tabular-nums text-muted-foreground">{i + 1}</TableCell>}
              <TableCell className="font-medium">
                {!isTimeDim(dim) && canRename(r.key) ? <button type="button" title="Click to rename" className="text-left hover:underline" onMouseDown={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); askRename(r.key) }}>{r.key}</button> : r.key}
              </TableCell>
              {metrics.map((m) => (
                <TableCell key={m.id} className={`text-right tabular-nums${heat && m.id === w.metric ? " rounded-[2px]" : ""}`}
                  style={heat && m.id === w.metric ? { background: `color-mix(in oklab, ${col(w.color)} ${Math.round(((r.value || 0) / max) * 52)}%, transparent)` } : undefined}>
                  {w.variant === "bars" && m.id === w.metric ? (
                    <div className="flex items-center justify-end gap-2">
                      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${((r.value || 0) / max) * 100}%`, background: col(w.color) }} /></div>
                      {fmt(m.id, val(r.key, m.id))}
                    </div>
                  ) : fmt(m.id, val(r.key, m.id))}
                </TableCell>
              ))}
              {share && <TableCell className="text-right tabular-nums text-muted-foreground">{(((r.value || 0) / total) * 100).toFixed(1)}%</TableCell>}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

/** A chart is drawn again only when what it shows changes. Redrawn for a mere opened menu, it restarts and its numbers blink. */
export const Body = memo(
  function Body({ w, f, size, edit }: { w: Widget; f: Filters; size: Size; edit: boolean; data: Dataset }) { return renderBody(w, f, size, edit) },
  (a, b) => a.w === b.w && a.f === b.f && a.data === b.data && a.edit === b.edit && a.size.w === b.size.w && a.size.h === b.size.h,
)

export function renderBody(w: Widget, f: Filters, size: Size, edit = false) {
  if (w.type === "text") return <TextBody w={w} size={size} edit={edit} />
  if (w.type === "image") return <ImageBody w={w} edit={edit} />
  if (w.type === "callout") return <CalloutBody w={w} edit={edit} />
  if (w.type === "divider") return <DividerBody w={w} />
  if (w.type === "button") return <ButtonBody w={w} edit={edit} />
  const why = unmet(w.type, getDataset())
  if (why) return <div className="grid h-full place-items-center p-4 text-center text-sm text-muted-foreground">{why}</div>
  // goal charts on real data measure against the target column, so the chosen number must have one
  if (["radial", "bullet", "status"].includes(w.type) && !isSample() && !targetCol(w.metric) && !(w.type === "radial" && w.variant === "plans"))
    return <div className="grid h-full place-items-center p-4 text-center text-sm text-muted-foreground">{`${metricLabel(w.metric)} has no target. Choose ${targetedMetrics().map(metricLabel).join(" or ")} as the number.`}</div>
  switch (w.type) {
    case "kpi": return <KpiBody2 w={w} f={f} size={size} />
    case "area": return <AreaBody w={w} f={f} size={size} />
    case "line": return <LineBody w={w} f={f} size={size} />
    case "bar": return <BarBody w={w} f={f} size={size} />
    case "pie": return <PieBody w={w} f={f} size={size} />
    case "radar": return <RadarBody w={w} f={f} size={size} />
    case "radial": return <RadialBody w={w} f={f} size={size} />
    case "table": return <TableBody2 w={w} f={f} size={size} />
    default: return <MoreBody w={w} f={f} size={size} />
  }
}
