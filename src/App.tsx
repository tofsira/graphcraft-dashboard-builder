import { createElement, type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from "react"
import ReactGridLayout, { useContainerWidth, verticalCompactor, type Layout, type LayoutItem } from "react-grid-layout"
import { createScaledStrategy } from "react-grid-layout/core"
import "react-grid-layout/css/styles.css"
import "react-resizable/css/styles.css"
import { PencilLine, Info as InfoIcon, Minus as MinusIcon, SquareArrowOutUpRight as LinkIcon, ChevronDown, Type as TypeIcon, Image as ImageIcon, Ellipsis, List as ListIcon, Palette, Lightbulb, AlignJustify, ArrowLeftRight, Candy, ChartBar, ChartCandlestick, ChartNoAxesColumn, Circle, Dumbbell, Flower2, Grid2x2, LayoutDashboard, AlertTriangle, CheckCircle2, Columns4, ListChecks, Network, PersonStanding, Play, Trophy, Ruler, Share2, ShieldCheck, TrendingDown, Users, Waves, Activity, BarChart3, BoxSelect, ChartColumn, ChartNoAxesCombined, ChartScatter, Cloud, Database, Filter, Gauge, LayoutTemplate, Redo2, Undo2, Grid3x3, IdCard, LayoutGrid, Map as MapIcon, Rows3, Sigma, Spline, Sun, Workflow, ArrowUpDown, CalendarRange, Hash, LineChart as LineIcon, MousePointerClick, PieChart as PieIcon, Plus, Radar as RadarIcon, RotateCcw, Table2, Target, TrendingUp, X, Download, FileImage, Code2, FolderOpen } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { MONTHS, CHANNELS, DIMS, METRICS, PLANS, SAMPLE, defaultFilters, dimLabel, firstCat, getDataset, hasDim, isSample, metricAt, metricLabel, nPeriods, setDataset, targetedMetrics, targetOf, type DimId, type Filters, type MetricId } from "@/dash/data"
import { buildDataset, profileTable, type Dataset, type Table, fromSource, readProfile } from "@/dash/dataset"
import { TEMPLATE_CSVS } from "@/dash/samples"
import { autoDashboard } from "@/dash/auto"
import { CopiesDialog } from "@/dash/copies"
import { ImportDialog, type Draft } from "@/dash/import"
import { joinParts, readTables } from "@/dash/files"
import { download, embedText, oldCopy, saveSvgFile } from "@/dash/export"
import { RenameDialog } from "@/dash/rename"
import { loadSaved, saveCopy, saveDash } from "@/dash/persist"
import { WidgetBoundary } from "@/dash/boundary"
import { FinishPicker, VariantGallery } from "@/dash/gallery"
import { AddDialog, WidgetPicker } from "@/dash/picker"
import { StartDialog } from "@/dash/start"
import { TEMPLATES } from "@/dash/templates"
import { RULES } from "@/dash/sizes"
import { BlockSetup, isBlock } from "@/dash/blocks"
import { PAIRS, PALETTES, TITLE_SIZES, cleanLook, lookStyle, paletteColors, type Look } from "@/dash/style"
import { COLS, GAP, ROW } from "@/dash/sizes"
import { CMP, GOAL_STEPS, perWord } from "@/dash/kpi"
import { ADVICE, suggest, verdict } from "@/dash/advice"
import { Body, CrossCtx, Frame, GROUPS, LookPatterns, splitOf, type SplitId, TYPE_LABEL, USES_DIM, VARIANTS, type WType, type Widget } from "@/dash/widgets"

type CanvasId = "fluid" | "desktop" | "wide" | "tablet" | "phone"
const CANVAS: { id: CanvasId; label: string; w: number; note: string }[] = [
  { id: "fluid", label: "Fluid (fills the width)", w: 0, note: "Grid stretches to the window" },
  { id: "desktop", label: "Desktop 1200", w: 1200, note: "Fixed page, scaled to fit" },
  { id: "wide", label: "Wide 1600", w: 1600, note: "Large monitor" },
  { id: "tablet", label: "Tablet 820", w: 820, note: "Same grid, narrower" },
  { id: "phone", label: "Phone 390 (stacked)", w: 390, note: "One column, order by position" },
]
const ICONS: Record<WType, typeof Hash> = { text: TypeIcon, image: ImageIcon, callout: InfoIcon, divider: MinusIcon, button: LinkIcon, kpi: Hash, area: TrendingUp, line: LineIcon, bar: BarChart3, pie: PieIcon, radar: RadarIcon, radial: Target, table: Table2,
  combo: ChartNoAxesCombined, scatter: ChartScatter, histogram: ChartColumn, heatmap: Grid3x3, cohort: Rows3, funnel: Filter, treemap: LayoutGrid, sunburst: Sun, sankey: Workflow, waterfall: ArrowUpDown,
  bullet: Gauge, map: MapIcon, boxplot: BoxSelect, candle: Activity, wordcloud: Cloud, gantt: CalendarRange, pivot: Sigma, parallel: Spline, record: IdCard,
  dumbbell: Dumbbell, slope: TrendingDown, lollipop: Candy, stream: Waves, marimekko: LayoutDashboard, bubblepack: Circle, seats: Users, multiples: Grid2x2, butterfly: ArrowLeftRight, race: Play, likert: ListChecks, bracket: Trophy, multikpi: Columns4, connected: Spline, alluvial: Workflow, pictogram: PersonStanding, sparktable: Rows3, horizon: AlignJustify,
  distribution: ChartNoAxesColumn, pareto: ChartBar, bands: ChartCandlestick, burndown: TrendingDown, rose: Flower2, hierarchy: Network, links: Share2, corr: Grid3x3, interval: Ruler, status: ShieldCheck, datatable: Table2, insights: Lightbulb }
const DEFAULT: Record<WType, Pick<Widget, "dim" | "metric" | "title" | "variant">> = {
  text: { dim: "month", metric: "revenue", title: "Text", variant: "paragraph" },
  image: { dim: "month", metric: "revenue", title: "Picture", variant: "fit" },
  callout: { dim: "month", metric: "revenue", title: "Good to know", variant: "info" },
  divider: { dim: "month", metric: "revenue", title: "Section", variant: "line" },
  button: { dim: "month", metric: "revenue", title: "Link", variant: "primary" },
  kpi: { dim: "month", metric: "users", title: "Active users", variant: "spark" },
  area: { dim: "month", metric: "revenue", title: "Revenue", variant: "gradient" },
  line: { dim: "month", metric: "users", title: "Users over time", variant: "smooth" },
  bar: { dim: "channel", metric: "users", title: "Users by channel", variant: "horizontal" },
  pie: { dim: "plan", metric: "users", title: "Users by plan", variant: "donut" },
  radar: { dim: "channel", metric: "sessions", title: "Sessions by channel", variant: "area" },
  radial: { dim: "month", metric: "revenue", title: "Revenue goal", variant: "ring" },
  table: { dim: "channel", metric: "revenue", title: "Channels", variant: "bars" },
  combo: { dim: "month", metric: "revenue", title: "Revenue and 3-month average", variant: "bars-avg" },
  scatter: { dim: "month", metric: "revenue", title: "Traffic vs revenue", variant: "bubble" },
  histogram: { dim: "month", metric: "revenue", title: "Revenue distribution", variant: "bars" },
  heatmap: { dim: "month", metric: "sessions", title: "Sessions by channel and month", variant: "grid" },
  cohort: { dim: "month", metric: "users", title: "Retention by signup month", variant: "retention" },
  funnel: { dim: "month", metric: "users", title: "Conversion funnel", variant: "steps" },
  treemap: { dim: "channel", metric: "revenue", title: "Revenue by channel and plan", variant: "nested" },
  sunburst: { dim: "month", metric: "revenue", title: "Revenue by channel and plan", variant: "channel-first" },
  sankey: { dim: "month", metric: "users", title: "Where users go", variant: "channel-to-plan" },
  waterfall: { dim: "month", metric: "revenue", title: "Revenue change by month", variant: "waterfall" },
  bullet: { dim: "channel", metric: "revenue", title: "Revenue vs target", variant: "bullet" },
  map: { dim: "month", metric: "users", title: "Users by state (sample)", variant: "tiles" },
  boxplot: { dim: "channel", metric: "users", title: "Monthly users, spread by channel", variant: "box" },
  candle: { dim: "month", metric: "revenue", title: "Revenue range by month", variant: "candles" },
  wordcloud: { dim: "month", metric: "users", title: "Top search terms (sample)", variant: "cloud" },
  gantt: { dim: "month", metric: "users", title: "Roadmap", variant: "bars" },
  pivot: { dim: "channel", metric: "revenue", title: "Revenue by channel and plan", variant: "heat" },
  parallel: { dim: "channel", metric: "users", title: "Channels across all metrics", variant: "lines" },
  record: { dim: "channel", metric: "revenue", title: "Top channel", variant: "card" },
  dumbbell: { dim: "channel", metric: "revenue", title: "Revenue, first month vs last", variant: "dumbbell" },
  slope: { dim: "channel", metric: "revenue", title: "Channel revenue, first vs last month", variant: "slope" },
  lollipop: { dim: "channel", metric: "users", title: "Channels ranked by users", variant: "lollipop" },
  stream: { dim: "month", metric: "revenue", title: "Revenue by plan over time", variant: "stream" },
  marimekko: { dim: "month", metric: "revenue", title: "Revenue: channel size, plan mix", variant: "mekko" },
  bubblepack: { dim: "channel", metric: "sessions", title: "Sessions by channel", variant: "packed" },
  seats: { dim: "month", metric: "users", title: "Users by plan", variant: "parliament" },
  multiples: { dim: "channel", metric: "sessions", title: "Sessions by channel, small multiples", variant: "lines" },
  butterfly: { dim: "channel", metric: "users", title: "Self-serve vs sales-led users", variant: "butterfly" },
  race: { dim: "channel", metric: "users", title: "Channel race", variant: "bars" },
  likert: { dim: "channel", metric: "users", title: "Plan mix by channel", variant: "diverging" },
  bracket: { dim: "month", metric: "revenue", title: "Best months, head to head", variant: "bracket" },
  multikpi: { dim: "month", metric: "users", title: "Key numbers", variant: "row" },
  insights: { dim: "month", metric: "revenue", title: "What stands out", variant: "list" },
  connected: { dim: "month", metric: "users", title: "Users against sessions", variant: "connected" },
  alluvial: { dim: "channel", metric: "users", title: "Where users flow", variant: "alluvial" },
  pictogram: { dim: "channel", metric: "users", title: "Users by channel, as icons", variant: "people" },
  sparktable: { dim: "channel", metric: "revenue", title: "Channels with trend", variant: "lines" },
  horizon: { dim: "channel", metric: "sessions", title: "Sessions by channel, horizon", variant: "horizon" },
  distribution: { dim: "channel", metric: "revenue", title: "Revenue spread by channel", variant: "ridge" },
  pareto: { dim: "channel", metric: "revenue", title: "Where revenue comes from", variant: "pareto" },
  bands: { dim: "month", metric: "revenue", title: "Revenue, control limits", variant: "control" },
  burndown: { dim: "month", metric: "signups", title: "Signups burndown", variant: "burndown" },
  rose: { dim: "channel", metric: "sessions", title: "Sessions by channel", variant: "rose" },
  hierarchy: { dim: "channel", metric: "revenue", title: "Revenue tree", variant: "icicle" },
  links: { dim: "month", metric: "revenue", title: "Channels and plans", variant: "chord" },
  corr: { dim: "month", metric: "users", title: "How the metrics move together", variant: "matrix" },
  interval: { dim: "channel", metric: "revenue", title: "Average month with 95% interval", variant: "forest" },
  status: { dim: "channel", metric: "revenue", title: "Channels vs target", variant: "scorecard" },
  datatable: { dim: "channel", metric: "revenue", title: "Channels, conditional formatting", variant: "heatcols" },
}

let seq = 1
const SAMPLE_METRICS = ["users", "sessions", "revenue", "signups"]
/** Sample defaults point at sample columns; on other data map them onto what exists. */
const fit = (w: Widget): Widget => {
  if (isSample()) return w
  const n = { ...w }
  if (!METRICS.some((m) => m.id === n.metric)) n.metric = metricAt(Math.max(SAMPLE_METRICS.indexOf(n.metric), 0))
  if (!hasDim(n.dim)) n.dim = n.dim === "month" ? firstCat() : hasDim("month") ? "month" : firstCat()
  if (n.split && !hasDim(n.split)) n.split = undefined
  if (!n.named) n.title = autoTitle(n)
  return n
}
const mk = (type: WType, over: Partial<Widget> = {}): Widget => fit({
  id: "w" + seq++, type, color: 1, showTitle: !isBlock(type), legend: true, grid: true, labels: false, callout: false, avg: false, rich: true, ...DEFAULT[type], ...over,
})
const item = (id: string, type: WType, x: number, y: number, w?: number, h?: number): LayoutItem => {
  const r = RULES[type]
  return { i: id, x, y, w: w ?? r.w, h: h ?? r.h, minW: r.minW, minH: r.minH, maxW: r.maxW, maxH: r.maxH }
}

// the last dashboard from this browser: rebuild its table first, so every widget finds its columns
const saved = (() => {
  const s = loadSaved()
  if (!s) return null
  if (s.source) {
    try { setDataset(fromSource(s.source)) } catch { return null }
  }
  // keep only widgets that still make sense: a known type, a real number and group column, and a layout box
  const boxes = new Set(s.layout.map((l) => l.i))
  const ok = s.widgets.filter((w) => w && typeof w.id === "string" && typeof w.title === "string" && w.type in VARIANTS && typeof w.variant === "string" && METRICS.some((m) => m.id === w.metric) && DIMS.some((d) => d.id === w.dim) && boxes.has(w.id))
  if (!ok.length) return null
  s.widgets = ok; s.layout = s.layout.filter((l) => ok.some((w) => w.id === l.i))
  s.filters = { ...defaultFilters(), ...s.filters }
  seq = Math.max(1, ...s.widgets.map((w) => Number(String(w.id).replace(/\D/g, "")) + 1 || 1))
  return s
})()

function initial() {
  seq = 1
  return TEMPLATES.find((t) => t.id === "exec")!.build(mk, item)
}

const autoTitle = (w: Widget) => {
  if (w.type === "text") return "Text"
  if (w.type === "image") return "Picture"
  if (w.type === "callout") return "Good to know"
  if (w.type === "divider") return "Section"
  if (w.type === "button") return "Link"
  if (w.type === "multikpi") return "Key numbers"
  if (w.type === "insights") return "What stands out"
  const m = metricLabel(w.metric), d = dimLabel(w.dim).toLowerCase()
  if (w.type === "kpi") return m
  if (USES_DIM.has(w.type)) {
    const base = w.dim === "month" ? `${m} over time` : `${m} by ${d}`
    const sx = w.type === "area" || w.type === "line" || w.type === "bar" ? splitOf(w) : null
    return sx?.split && (w.type !== "bar" || sx.variant === "vertical") ? `${base}${w.dim === "month" ? " by " : " and "}${dimLabel(sx.split).toLowerCase()}` : base
  }
  return `${m}, ${TYPE_LABEL[w.type].toLowerCase()}`
}
/** Take only positions and sizes from the grid; keep our own limits, and keep the same array when nothing moved so the grid does not loop. */
const syncGeom = (prev: LayoutItem[], next: LayoutItem[]) => {
  const by = new Map(next.map((n) => [n.i, n]))
  let changed = prev.length !== next.length
  const out = prev.map((p) => { const n = by.get(p.i); if (!n || (n.x === p.x && n.y === p.y && n.w === p.w && n.h === p.h)) return p; changed = true; return { ...p, x: n.x, y: n.y, w: n.w, h: n.h } })
  return changed ? (prev.length === next.length ? out : (next as LayoutItem[])) : prev
}
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b)
type Snap = { widgets: Widget[]; layout: LayoutItem[] }

export function App() {
  const init = useMemo(() => (saved ? { widgets: saved.widgets, layout: saved.layout } : initial()), [])
  const [widgets, setWidgets] = useState<Widget[]>(init.widgets)
  const [layout, setLayout] = useState<LayoutItem[]>(init.layout)
  const [filters, setFilters] = useState<Filters>(() => (saved && saved.filters.months <= nPeriods() ? saved.filters : defaultFilters()))
  const [sel, setSel] = useState<string | null>(null)
  const [edit, setEdit] = useState(true)
  const [dark, setDark] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches)
  const [startOpen, setStartOpen] = useState(() => {
    if (new URLSearchParams(window.location.search).get("demo") === "1") return false
    try { return localStorage.getItem("gc-started") !== "1" } catch { return true }
  })
  const [copiesOpen, setCopiesOpen] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [fly, setFly] = useState<"data" | "add" | "out" | "style" | null>(null)
  const [look, setLook] = useState<Look>(() => cleanLook(saved?.look))
  const [noFilters, setNoFilters] = useState(() => !!saved?.noFilters)
  const [menu, setMenu] = useState(false)
  const [hint, setHint] = useState(() => { try { return !localStorage.getItem("gc-hint") } catch { return true } })
  const [ftip, setFtip] = useState(() => { try { return !localStorage.getItem("gc-ftip") } catch { return true } })
  const dismissFtip = () => { setFtip(false); try { localStorage.setItem("gc-ftip", "1") } catch { /* private mode */ } }
  const dismissHint = () => { setHint(false); try { localStorage.setItem("gc-hint", "1") } catch { /* private mode */ } }
  const [flash, setFlash] = useState<string | null>(null)
  const [toast, setToast] = useState<{ msg: string; undo?: boolean | (() => void); check?: () => void } | null>(null)
  const toastT = useRef<number | undefined>(undefined)
  const [ds, setDs] = useState<Dataset>(getDataset)
  const dataName = ds.name
  const [importOpen, setImportOpen] = useState(false)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [dragging, setDragging] = useState(false)
  const newData = useRef(false)
  const [renaming, setRenaming] = useState<false | { only?: string }>(false)
  // a name clicked on a chart or in a table
  useEffect(() => {
    const ask = (e: Event) => setRenaming({ only: (e as CustomEvent<string>).detail })
    window.addEventListener("gc-rename", ask)
    return () => window.removeEventListener("gc-rename", ask)
  }, [])
  // what each table of a multi-table file looked like when you left it
  const stash = useRef<Record<number, { widgets: Widget[]; layout: LayoutItem[]; title: string; filters: Filters }>>({})
  const [title, setTitle] = useState(saved?.title ?? "Product growth dashboard")
  // keep the dashboard in this browser; say once if the table is too big to keep
  const tooBig = useRef(false)
  const pending = useRef<Parameters<typeof saveDash>[0] | null>(null)
  const notify = (msg: string, undo?: boolean) => { setToast({ msg, undo }); window.clearTimeout(toastT.current); toastT.current = window.setTimeout(() => setToast(null), 6000) }
  const flush = useCallback(() => {
    if (!pending.current) return
    const ok = saveDash(pending.current); pending.current = null
    if (!ok && !tooBig.current) { tooBig.current = true; notify("This table is too big to keep in the browser. The dashboard stays until you close the page.") }
  }, [])
  useEffect(() => {
    pending.current = { v: 1, title, widgets, layout, filters, look, noFilters, source: ds.sample ? undefined : ds.source }
    const t = setTimeout(flush, 400)
    return () => clearTimeout(t)
  }, [title, widgets, layout, filters, look, noFilters, ds, flush])
  // closing or reloading inside the wait still keeps the last change
  useEffect(() => { window.addEventListener("pagehide", flush); return () => window.removeEventListener("pagehide", flush) }, [flush])
  const { width: avail, containerRef, mounted } = useContainerWidth()
  const [canvas, setCanvas] = useState<CanvasId>("desktop")
  const phone = canvas === "phone"
  const cfg = CANVAS.find((c) => c.id === canvas)!
  const PAGE_W = cfg.w || Math.max(avail, 320)
  const scale = cfg.w ? Math.min(1, (avail || PAGE_W) / PAGE_W) : 1
  const canEdit = edit && !phone
  const cols = phone ? 2 : COLS
  const shown: LayoutItem[] = useMemo(() => {
    if (!phone) return layout
    let y = 0
    return [...layout].sort((a, b) => a.y - b.y || a.x - b.x).map((l) => { const r = { ...l, x: 0, y, w: 2, minW: 2, maxW: 2 }; y += l.h; return r })
  }, [layout, phone])
  const strategy = useMemo(() => createScaledStrategy(scale), [scale])
  const bottom = Math.max(0, ...shown.map((l) => l.y + l.h))
  const innerH = bottom * (ROW + GAP) + 24

  useEffect(() => { document.documentElement.classList.toggle("dark", dark) }, [dark])

  const cross = useCallback((dim: DimId, key: string) => {
    // the page of all tables has nothing to filter across
    if (dim === "month" || getDataset().overview) return
    const k = dim === "channel" ? "channels" : "plans"
    setFilters((f) => ({ ...f, [k]: f[k].length === 1 && f[k][0] === key ? [] : [key] }))
  }, [])

  const selected = widgets.find((w) => w.id === sel) ?? null
  const patch = (id: string, p: Partial<Widget>) => setWidgets((ws) => ws.map((w) => {
    if (w.id !== id) return w
    const n = { ...w, ...p }
    if ("title" in p) n.named = true
    else if (!n.named && ("dim" in p || "metric" in p || "split" in p)) n.title = autoTitle(n)
    return n
  }))
  const flashTo = (id: string) => { setFlash(id); window.setTimeout(() => document.querySelector(`[data-wid="${id}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" }), 160); window.setTimeout(() => setFlash(null), 1800) }
  const add = (type: WType) => {
    const w = mk(type, { title: "" }); w.title = autoTitle(w)
    const y = Math.max(0, ...layout.map((l) => l.y + l.h))
    setWidgets((ws) => [...ws, w]); setLayout((l) => [...l, item(w.id, type, 0, y)]); setSel(w.id); flashTo(w.id)
  }
  const remove = (id: string) => {
    const name = widgets.find((w) => w.id === id)?.title
    setWidgets((ws) => ws.filter((w) => w.id !== id)); setLayout((l) => l.filter((x) => x.i !== id)); if (sel === id) setSel(null)
    notify(`Deleted “${name}”`, true)
  }
  const retype = (id: string, type: WType) => {
    const r = RULES[type]
    setWidgets((ws) => ws.map((w) => { if (w.id !== id) return w; const n: Widget = { ...w, type, variant: VARIANTS[type][0].id, dim: ["pie", "radar", "bullet", "boxplot", "record", "treemap", "dumbbell", "slope", "lollipop", "bubblepack", "multiples", "butterfly", "sparktable", "horizon", "distribution", "pareto", "rose", "interval", "status", "datatable", "pictogram", "race", "likert"].includes(type) && w.dim === "month" ? "channel" : w.dim }; if (["radial", "bullet", "status"].includes(type) && !isSample() && !targetOf(n.metric) && targetedMetrics()[0]) n.metric = targetedMetrics()[0]; if (!n.named) n.title = autoTitle(n); return n }))
    setLayout((l) => l.map((x) => (x.i === id ? { ...x, minW: r.minW, minH: r.minH, maxW: r.maxW, maxH: r.maxH, w: Math.min(r.maxW, Math.max(r.minW, x.w)), h: Math.min(r.maxH, Math.max(r.minH, x.h)) } : x)))
  }
  const dropField = (id: string, kind: "dim" | "metric", fid: string) =>
    patch(id, kind === "dim" ? { dim: fid as DimId } : { metric: fid as MetricId })
  const load = (b: { widgets: Widget[]; layout: LayoutItem[] }, name?: string) => { setWidgets(b.widgets); setLayout(b.layout); setFilters(defaultFilters()); setSel(null); if (name) setTitle(name) }
  const reset = () => { if (!isSample()) { applyData(SAMPLE); return } load(initial(), "Product growth dashboard"); notify("Dashboard reset", true) }
  // swap the data, then build a first dashboard from its shape
  const applyData = (d: Dataset) => {
    setDataset(d); setDs(d); seq = 1; setNoFilters(!!d.overview)
    if (d.sample) { load(initial(), "Product growth dashboard"); notify("Back to the sample data"); return }
    const a = autoDashboard(d, mk, item, autoTitle)
    load(a, a.title); setEdit(true)
    if (a.only) setFilters((f) => ({ ...f, plans: [a.only!] }))
    // undo steps from the old data would point at columns that are gone
    newData.current = true
    notify(`Built ${a.widgets.length} widgets from “${d.name}”. ${a.why[0] ?? ""}`)
  }
  const closeStart = () => { setStartOpen(false); try { localStorage.setItem("gc-started", "1") } catch { /* private mode */ } }
  const build = (t: Table, tables: Table[], at: number) => fromSource({ csv: t.csv, opts: { name: t.name, published: t.published, shares: t.shares, rename: t.rename }, tables: tables.length > 1 ? tables : undefined, at })
  // at = -1 is the page that shows every table together
  const allOf = (tables: Table[], name: string, rename?: Record<string, string>) => fromSource({ csv: "", opts: { name, rename }, tables, at: -1 })
  const switchTable = (at: number) => {
    const tables = ds.source?.tables
    if (!tables) return
    stash.current[ds.source!.at ?? 0] = { widgets, layout, title, filters }
    const d = at < 0 ? allOf(tables, ds.source!.all ?? "Overview") : build(tables[at], tables, at), back = stash.current[at]
    if (ds.source!.all) d.source!.all = ds.source!.all
    setNoFilters(at < 0)
    if (!back) { applyData(d); setToast(null); return }
    setDataset(d); setDs(d); setWidgets(back.widgets); setLayout(back.layout); setTitle(back.title); setFilters(back.filters); setSel(null)
    newData.current = true
  }
  const renameAll = (name: string, rename: Record<string, string>) => {
    const src = ds.source!, at = src.at ?? 0
    const opts = { ...src.opts, name, rename }
    // titles we wrote follow the new names; titles you wrote stay as they are
    const auto = widgets.map((w) => w.title === autoTitle(w))
    const where = { channels: filters.channels.map((v) => CHANNELS.indexOf(v)), plans: filters.plans.map((v) => PLANS.indexOf(v)) }
    // names changed on the page of all tables apply to each table; elsewhere, to the one on screen
    const tables = src.tables?.map((t, i) => (at < 0 ? { ...t, rename } : i === at ? { ...t, name, rename } : t))
    const d = fromSource({ ...src, opts, tables, all: at < 0 ? name : src.all })
    setDataset(d); setDs(d)
    setWidgets(widgets.map((w, i) => {
      // the page of all tables writes its own titles from the column names
      const pick = ds.overview?.findIndex((o) => o.title === w.title) ?? -1
      return pick >= 0 ? { ...w, title: d.overview![pick].title } : auto[i] ? { ...w, title: autoTitle(w) } : w
    }))
    setFilters({ ...filters, channels: where.channels.map((i) => d.cat1[i]).filter(Boolean), plans: where.plans.map((i) => d.cat2[i]).filter(Boolean) })
    if (title === ds.name) setTitle(name)
    else if (title === `${ds.name} dashboard`) setTitle(`${name} dashboard`)
  }
  // drop or choose a file: build at once. Ask only when we are not sure what it says.
  const openFile = async (files: File[]) => {
    try {
      const label = files.length > 1 ? `${files.length} files` : files[0].name
      const read = (await Promise.all(files.map(readTables))).flat()
      const tables = files.length > 1 ? joinParts(read, "Combined files") : read
      const { csv, name, published } = tables[0], simple = tables.length === 1 && !published
      const prof = readProfile(csv, tables[0])
      if (!prof.rows.length) throw new Error("There is nothing in this file to chart.")
      if (simple && (prof.doubts.length || prof.columns.some((c) => c.type === "date" && c.dateOrder === "ambiguous"))) { setDraft({ csv, name }); closeStart(); setImportOpen(true); return }
      const all = label.replace(/\.[^.]+$/, "")
      const next = tables.length > 1 ? allOf(tables, all) : build(tables[0], tables, 0)
      if (tables.length > 1) next.source!.all = all
      stash.current = {}
      const before = { ds, widgets, layout, title, filters, seq }
      applyData(next)
      closeStart(); setImportOpen(false); setFly(null)
      const back = () => {
        setDataset(before.ds); setDs(before.ds); seq = Math.max(seq, before.seq)
        setWidgets(before.widgets); setLayout(before.layout); setFilters(before.filters); setTitle(before.title); setSel(null); setToast(null)
      }
      const msg = tables.length > 1 ? `Read ${tables.length} tables from “${label}”. This page shows all of them; pick one at the top to see it in full.` : `Built from “${name}”: ${prof.rows.length.toLocaleString("en-US")} rows.`
      setToast({ msg: published ? `${msg} Published figures are shown as printed, not added up.` : msg, undo: back, check: simple ? () => { setDraft({ csv, name }); setImportOpen(true); setToast(null) } : undefined })
      window.clearTimeout(toastT.current); toastT.current = window.setTimeout(() => setToast(null), 15000)
    } catch (e) {
      notify(e instanceof Error ? e.message : "We could not read that file.")
    }
  }
  const openRef = useRef(openFile)
  useEffect(() => { openRef.current = openFile })
  useEffect(() => {
    const files = (e: DragEvent) => !!e.dataTransfer?.types.includes("Files")
    const over = (e: DragEvent) => { if (files(e)) { e.preventDefault(); setDragging(true) } }
    const leave = (e: DragEvent) => { if (!e.relatedTarget) setDragging(false) }
    const drop = (e: DragEvent) => { if (!files(e)) return; e.preventDefault(); setDragging(false); const f = [...(e.dataTransfer?.files ?? [])]; if (f.length) openRef.current(f) }
    window.addEventListener("dragover", over); window.addEventListener("dragleave", leave); window.addEventListener("drop", drop)
    return () => { window.removeEventListener("dragover", over); window.removeEventListener("dragleave", leave); window.removeEventListener("drop", drop) }
  }, [])
  const useTemplate = (id: string) => {
    const t = TEMPLATES.find((x) => x.id === id)!
    load(t.build(mk, item), t.title); closeStart()
  }
  const useField = (kind: "dim" | "metric", id: string) => {
    if (!selected || !canEdit) { notify("Select a widget first, then click a field. You can also drag a field onto a widget."); return }
    if (kind === "dim" && !USES_DIM.has(selected.type)) { notify(`${TYPE_LABEL[selected.type]} does not use a dimension`); return }
    patch(selected.id, kind === "dim" ? { dim: id as DimId } : { metric: id as MetricId })
  }

  // undo and redo: every settled change is a step
  const hist = useRef<{ past: Snap[]; future: Snap[]; cur: Snap }>({ past: [], future: [], cur: { widgets: init.widgets, layout: init.layout } })
  const latest = useRef<Snap>({ widgets, layout })
  // eslint-disable-next-line react-hooks/refs -- the ref mirrors the current widgets for the undo commit, which runs outside render
  latest.current = { widgets, layout }
  const [, setHv] = useState(0)
  const commit = useCallback(() => {
    const h = hist.current, n = latest.current
    if (newData.current) { newData.current = false; h.past = []; h.future = []; h.cur = { widgets: n.widgets, layout: n.layout }; setHv((v) => v + 1); return }
    if (same(h.cur.widgets, n.widgets) && same(h.cur.layout, n.layout)) return
    h.past.push(h.cur); if (h.past.length > 80) h.past.shift(); h.future = []; h.cur = { widgets: n.widgets, layout: n.layout }; setHv((v) => v + 1)
  }, [])
  useEffect(() => { const t = window.setTimeout(commit, 350); return () => window.clearTimeout(t) }, [widgets, layout, commit])
  const undo = useCallback(() => {
    commit(); const h = hist.current, p = h.past.pop()
    if (!p) return
    h.future.push(h.cur); h.cur = p; setWidgets(p.widgets); setLayout(p.layout); setSel(null); setHv((v) => v + 1)
  }, [commit])
  const redo = useCallback(() => {
    const h = hist.current, n = h.future.pop()
    if (!n) return
    h.past.push(h.cur); h.cur = n; setWidgets(n.widgets); setLayout(n.layout); setHv((v) => v + 1)
  }, [])
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return
      const key = e.key.toLowerCase()
      if (key === "z" && !e.shiftKey) { e.preventDefault(); undo() } else if (key === "y" || (key === "z" && e.shiftKey)) { e.preventDefault(); redo() }
    }
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k)
  }, [undo, redo])
  // single-key shortcuts: A add, D data, O outline, Esc steps back one layer
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === "Escape" && fly) { setFly(null); return }
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable || t.getAttribute("role") === "combobox")) return
      if (document.querySelector("[role=dialog][data-state=open]")) return
      if (e.key === "Escape") { setSel(null); return }
      if (!edit) return
      const key = e.key.toLowerCase()
      const open = (v: "data" | "add" | "out" | "style") => { e.preventDefault(); setFly((f) => (f === v ? null : v)) }
      if (key === "a" && canEdit) open("add"); else if (key === "d") open("data"); else if (key === "o") open("out"); else if (key === "s") open("style")
    }
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k)
  }, [fly, edit, canEdit])


  // test hook: only in the dev server, never in the shipped build
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the hook is rebuilt after every render on purpose, so a script always sees the current dashboard
  useEffect(() => {
    if (!import.meta.env.DEV) return
    ;(window as unknown as { __dash: unknown }).__dash = {
      widgets, layout,
      setSize: (id: string, w: number, h: number) => setLayout((l) => l.map((x) => (x.i === id ? { ...x, w, h } : x))),
      select: setSel, setEdit, patch, retype, variants: Object.fromEntries(Object.entries(VARIANTS).map(([k, v]) => [k, v.map((x) => x.id)])), rules: RULES,
      useCsv: (csv: string, name: string) => applyData({ ...buildDataset(profileTable(csv), { name }), source: { csv, opts: { name } } }), useSample: () => applyData(SAMPLE), csvs: TEMPLATE_CSVS,
      grid: (n: number, w: number, h: number) => setLayout((l) => l.map((x, i) => (i < n ? { ...x, x: (i % Math.floor(12 / w)) * w, y: Math.floor(i / Math.floor(12 / w)) * h, w, h, minW: 1, minH: 1, maxW: 12, maxH: 20 } : { ...x, y: 100 }))),
    }
  })

  // time window chips: last 6, last 12, all; only the ones the data can fill
  const spans = (() => {
    const n = ds.hasTime ? nPeriods() : 0, g = ds.grain ?? "month"
    if (n <= 6) return []
    const out = [{ n: 6, label: `6 ${g}s` }]
    if (n > 12) out.push({ n: 12, label: `12 ${g}s` })
    out.push({ n, label: n === 12 && isSample() ? "Last 12 months" : `All ${n}` })
    return out
  })()
  // said on a downloaded picture
  const picked = [...filters.channels, ...filters.plans], shorter = ds.hasTime && filters.months < ds.periods.length
  const keptNote = noFilters || (!picked.length && !shorter) ? undefined : ["Filtered to", [...picked, ...(shorter ? [`last ${filters.months} ${ds.grain ?? "month"}s`] : [])].join(", ")].join(": ")
  const activeCross = [...filters.channels.map((c) => ["channels", c] as const), ...filters.plans.map((p) => ["plans", p] as const)]

  const canvasPane = (
          <div className="flex h-full flex-col">
            <div className="flex flex-none flex-wrap items-center gap-2 border-b bg-background px-4 py-2">
              {ds.source?.tables && (
                <Select value={String(ds.source.at ?? 0)} onValueChange={(v) => switchTable(Number(v))}>
                  <SelectTrigger size="sm" aria-label="Table" className="max-w-72"><SelectValue /></SelectTrigger>
                  <SelectContent className="max-w-[min(36rem,90vw)]"><SelectItem value="-1">All tables together</SelectItem>{ds.source.tables.map((t, i) => <SelectItem key={i} value={String(i)} className="whitespace-normal">{i + 1}. {t.name}</SelectItem>)}</SelectContent>
                </Select>
              )}
              {!ds.sample && ds.source && <Button variant="outline" size="sm" onClick={() => setRenaming({})}><PencilLine className="size-4" />Rename</Button>}
              {phone && <span className="text-xs text-muted-foreground">Phone preview is stacked and read-only. Switch the canvas to Desktop or Tablet to edit.</span>}
              {!noFilters && spans.length > 1 && <span className="text-xs text-muted-foreground" title="These choices change every chart on the dashboard at once">Time period</span>}
              {!noFilters && spans.length > 1 && <ToggleGroup type="single" variant="outline" size="sm" value={String(filters.months)} onValueChange={(v) => v && setFilters((f) => ({ ...f, months: Number(v) }))}>
                {spans.map((s) => <ToggleGroupItem key={s.n} value={String(s.n)} className="data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">{s.label}</ToggleGroupItem>)}
              </ToggleGroup>}
              <div className="order-last ml-auto flex items-center gap-2"><span className="text-xs text-muted-foreground">Canvas</span><Select value={canvas} onValueChange={(v) => setCanvas(v as CanvasId)}><SelectTrigger size="sm" className="w-[190px]"><SelectValue /></SelectTrigger><SelectContent>{CANVAS.map((c) => <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>)}</SelectContent></Select></div>
              {!noFilters && hasDim("channel") && <FilterPick label={dimLabel("channel")} options={CHANNELS} value={filters.channels} onChange={(v) => setFilters((f) => ({ ...f, channels: v }))} />}
              {!noFilters && hasDim("plan") && <FilterPick label={dimLabel("plan")} options={PLANS} value={filters.plans} onChange={(v) => setFilters((f) => ({ ...f, plans: v }))} />}
              {noFilters ? null : activeCross.length === 0 ? (
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><MousePointerClick className="size-3.5" />Tip: {ds.sample ? "click a bar or slice in any chart to filter the rest" : "click a name to rename it, or a bar to filter the rest"}</span>
              ) : (
                <>
                  {activeCross.map(([k, v]) => (
                    <Badge key={k + v} variant="secondary" className="gap-1">{k === "channels" ? dimLabel("channel") : dimLabel("plan")}: {v}
                      <button aria-label={`Remove ${v}`} onClick={() => setFilters((f) => ({ ...f, [k]: f[k].filter((x) => x !== v) }))}><X className="size-3" /></button></Badge>
                  ))}
                  <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={() => setFilters((f) => ({ ...f, channels: [], plans: [] }))}>Clear</Button>
                </>
              )}
            </div>
            {ftip && !noFilters && (
              <div className="flex flex-none items-center gap-3 border-b bg-muted/40 px-4 py-1.5 text-xs text-muted-foreground">
                <span className="min-w-0 flex-1">These choices change every chart at once. Time period picks how much history to show. The other menus keep only the groups you tick. You can also click a bar or slice in any chart.</span>
                <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={dismissFtip}>Got it</Button>
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-auto">
              <div data-export="page" data-filtered={keptNote} className="mx-auto max-w-[1240px] p-5" style={lookStyle(look, dark) as CSSProperties} onMouseDown={(e) => { if (e.target === e.currentTarget) setSel(null) }}>
                <h1 className="dash-heading mb-4 font-semibold tracking-tight" style={{ fontSize: `calc(1.5rem * var(--dash-hs, 1) * ${scale})` }}>{title}</h1>
                <div ref={containerRef} className={canEdit ? "dash-edit" : "dash-view"} style={{ height: innerH * scale }} onMouseDown={(e) => { if (e.target === e.currentTarget) setSel(null) }}>
                  <div style={{ width: PAGE_W, transform: `scale(${scale})`, transformOrigin: "top left" }}>
                  {mounted && (
                    <CrossCtx.Provider value={cross}>
                      {widgets.length === 0 && (
                          <div className="absolute inset-x-0 top-4 z-10 mx-auto flex max-w-md flex-col items-center gap-3 rounded-xl border border-dashed bg-background/70 p-8 text-center"><div className="text-base font-medium">Nothing here yet</div><p className="text-sm text-muted-foreground">Start from a question and we place the right charts, or add one widget at a time.</p><div className="flex gap-2"><Button size="sm" onClick={() => setStartOpen(true)}><LayoutTemplate className="size-4" />Start from a question</Button><Button size="sm" variant="outline" disabled={!canEdit} onClick={() => setAddOpen(true)}><Plus className="size-4" />Add a widget</Button></div></div>
                        )}
                      <ReactGridLayout
                        width={PAGE_W}
                        positionStrategy={strategy}
                        layout={shown as unknown as Layout}
                        gridConfig={{ cols, rowHeight: ROW, margin: [GAP, GAP] }}
                        dragConfig={{ enabled: canEdit, handle: ".widget-handle" }}
                        resizeConfig={{ enabled: canEdit }}
                        compactor={verticalCompactor}
                        onLayoutChange={(l) => { if (!phone) setLayout((prev) => syncGeom(prev, l as unknown as LayoutItem[])) }}
                      >
                        {widgets.map((w) => {
                          const li = shown.find((x) => x.i === w.id)
                          return (
                            <div key={w.id}>
                              <Frame w={w} edit={canEdit} selected={sel === w.id} cells={{ w: li?.w ?? 1, h: li?.h ?? 1 }}
                                onSelect={() => { if (canEdit) { setSel(w.id); dismissHint() } }} flash={flash === w.id} onDelete={() => remove(w.id)} onField={(k, id) => dropField(w.id, k, id)}>
                                {(size) => <WidgetBoundary label={w.title} resetKey={`${w.type}|${w.variant}|${w.metric}|${w.dim}`}><Body w={w} f={filters} size={size} edit={canEdit} data={ds} /></WidgetBoundary>}
                              </Frame>
                            </div>
                          )
                        })}
                      </ReactGridLayout>
                    </CrossCtx.Provider>
                  )}
                  </div>
                </div>
              </div>
            </div>
          </div>
  )

  const flyOpen = edit ? fly : null
  const flyTitle = flyOpen === "data" ? "Data" : flyOpen === "add" ? "Add a widget" : flyOpen === "style" ? "Style" : "Outline"
  const showHint = hint && edit && canEdit && !selected && !flyOpen && widgets.length > 0
  // wait for the menu to close and the panel to leave before picturing the page
  const savePage = () => setTimeout(() => download(document.querySelector<HTMLElement>("[data-export=page]"), title), 300)
  // a named dashboard opens with its own table, filters and look
  const snapshot = (): Parameters<typeof saveCopy>[1] => ({ v: 1, title, widgets, layout, filters, look, noFilters, source: ds.sample ? undefined : ds.source })
  const openCopy = (d: Parameters<typeof saveCopy>[1]) => {
    try {
      if (d.source) { const nd = fromSource(d.source); setDataset(nd); setDs(nd) } else { applyData(SAMPLE) }
    } catch { notify("That dashboard's table could not be read"); return }
    load({ widgets: d.widgets, layout: d.layout }, d.title)
    setFilters({ ...defaultFilters(), ...d.filters })
    setLook(cleanLook(d.look))
    setNoFilters(!!d.noFilters)
    notify(`Opened “${d.title}”`, true)
  }
  const saveSvgPage = () => setTimeout(() => {
    const n = document.querySelector<HTMLElement>("[data-export=page]")
    if (n) saveSvgFile(n, title).catch(() => alert("This browser could not save the SVG."))
  }, 300)
  const copyEmbed = () => setTimeout(() => {
    const n = document.querySelector<HTMLElement>("[data-export=page]")
    if (!n) return
    embedText(n, title).then((code) => new Promise<void>((ok, no) => {
      // the async clipboard can be refused when the window is not focused; the old way still works there
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(code).then(ok, () => (oldCopy(code) ? ok() : no()))
      else if (oldCopy(code)) ok()
      else no()
    })).then(() => notify("Embed code copied", true)).catch(() => alert("This browser could not copy the embed code."))
  }, 300)
  const menuItem = "flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent disabled:pointer-events-none disabled:opacity-50"

  return (
    <div className="flex h-svh flex-col bg-muted/30 text-foreground">
      <LookPatterns />
      {/* top bar: name, history, mode, add. Everything else lives in the menu. */}
      <header className="flex h-12 flex-none items-center gap-2 border-b bg-background px-3">
        <div className="flex shrink-0 items-center gap-2 whitespace-nowrap font-semibold"><span className="size-5 rounded-full bg-foreground" /><span className="hidden sm:inline">Graph Craft</span></div>
        <span className="text-muted-foreground">/</span>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} className="h-8 w-64 min-w-24 shrink border-transparent bg-transparent font-medium shadow-none hover:border-input focus-visible:bg-background" aria-label="Dashboard title" />
        <div className="flex-1" />
        <div className="flex items-center">
          {/* eslint-disable-next-line react-hooks/refs -- the undo buttons read the history lengths; the history rerenders its own counter */}
          <Button variant="ghost" size="icon-sm" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!hist.current.past.length && same(hist.current.cur, latest.current)} onClick={undo}><Undo2 className="size-4" /></Button>
          {/* eslint-disable-next-line react-hooks/refs -- same history ref, read only to enable or disable */}
          <Button variant="ghost" size="icon-sm" aria-label="Redo" title="Redo (Ctrl+Shift+Z)" disabled={!hist.current.future.length} onClick={redo}><Redo2 className="size-4" /></Button>
        </div>
        <Separator orientation="vertical" className="mx-1 h-5" />
        <ToggleGroup type="single" variant="outline" size="sm" value={edit ? "edit" : "view"} onValueChange={(v) => v && setEdit(v === "edit")}>
          <ToggleGroupItem value="edit">Edit</ToggleGroupItem><ToggleGroupItem value="view">View</ToggleGroupItem>
        </ToggleGroup>
        <Button size="sm" disabled={!canEdit} onClick={() => setFly("add")} title="Add widget (A)"><Plus className="size-4" /><span className="hidden md:inline">Add widget</span></Button>
        <Popover open={menu} onOpenChange={setMenu}>
          <PopoverTrigger asChild><Button variant="ghost" size="icon-sm" aria-label="More"><Ellipsis className="size-4" /></Button></PopoverTrigger>
          <PopoverContent align="end" className="w-56 p-1">
            <button type="button" className={menuItem} onClick={() => { setMenu(false); setStartOpen(true) }}><LayoutTemplate className="size-4 text-muted-foreground" />Start from a question</button>
            <button type="button" className={menuItem} onClick={() => { setMenu(false); setCopiesOpen(true) }}><FolderOpen className="size-4 text-muted-foreground" />Saved dashboards…</button>
            <button type="button" className={menuItem} onClick={() => { setMenu(false); setSel(null); notify("Making your picture…"); savePage() }}><Download className="size-4 text-muted-foreground" />Download page as image</button>
            <button type="button" className={menuItem} onClick={() => { setMenu(false); setSel(null); notify("Making the SVG…"); saveSvgPage() }}><FileImage className="size-4 text-muted-foreground" />Download page as SVG</button>
            <button type="button" className={menuItem} onClick={() => { setMenu(false); setSel(null); copyEmbed() }}><Code2 className="size-4 text-muted-foreground" />Copy embed code</button>
            <button type="button" className={menuItem} disabled={!edit} onClick={() => { setMenu(false); reset() }}><RotateCcw className="size-4 text-muted-foreground" />Reset dashboard</button>
            <Separator className="my-1" />
            <div className="flex items-center justify-between px-2 py-1.5 text-sm"><Label htmlFor="sf" className="font-normal">Show filters</Label><Switch checked={!noFilters} id="sf" onCheckedChange={(v) => { setNoFilters(!v); if (!v) setFilters(defaultFilters()) }} /></div>
            <div className="flex items-center justify-between px-2 py-1.5 text-sm"><Label htmlFor="dk" className="font-normal">Dark theme</Label><Switch checked={dark} onCheckedChange={setDark} id="dk" /></div>
          </PopoverContent>
        </Popover>
      </header>

      <div className="relative flex min-h-0 flex-1">
        {/* tool rail: panels open over the canvas, never beside it */}
        {edit && (
          <nav aria-label="Tools" className="flex w-12 flex-none flex-col items-center gap-1 border-r bg-background py-2">
            {([["data", Database, "Data (D)"], ["add", Plus, "Add widget (A)"], ["out", ListIcon, "Outline (O)"], ["style", Palette, "Style (S)"]] as const).map(([k, I, label]) => (
              <Button key={k} variant={flyOpen === k ? "secondary" : "ghost"} size="icon" aria-label={label} aria-pressed={flyOpen === k} title={label} onClick={() => setFly(flyOpen === k ? null : k)}><I className="size-[18px]" /></Button>
            ))}
          </nav>
        )}

        {/* canvas */}
        <div className="relative min-h-0 min-w-0 flex-1" onMouseDownCapture={() => { if (flyOpen) setFly(null) }}>
          {canvasPane}
          {showHint && (
            <div className="absolute bottom-6 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full border bg-popover py-1 pl-4 pr-1 text-sm text-muted-foreground shadow-lg">
              Click any widget to edit it
              <Button variant="ghost" size="icon-sm" className="rounded-full" aria-label="Dismiss hint" onClick={dismissHint}><X className="size-4" /></Button>
            </div>
          )}
        </div>

        {/* settings: only while a widget is selected */}
        {edit && selected && (
          <aside aria-label="Widget settings" className="flex w-[312px] flex-none flex-col border-l bg-background max-[900px]:absolute max-[900px]:inset-y-0 max-[900px]:right-0 max-[900px]:z-20 max-[900px]:w-full max-[900px]:max-w-[360px] max-[900px]:shadow-2xl">
            <ScrollArea className="min-h-0 flex-1">
              <div className="p-4">
                <Tabs defaultValue="setup">
                  <div className="mb-3 flex items-center gap-2"><h3 className="min-w-0 flex-1 truncate text-sm font-semibold">{selected.title}</h3><Badge variant="outline">{TYPE_LABEL[selected.type]}</Badge><Button variant="ghost" size="icon-sm" aria-label="Close settings" onClick={() => setSel(null)}><X className="size-4" /></Button></div>
                  <TabsList className="w-full"><TabsTrigger value="setup" className="flex-1">Setup</TabsTrigger><TabsTrigger value="style" className="flex-1">Format</TabsTrigger></TabsList>
                  <TabsContent value="setup" className="mt-4 space-y-4">
                    <Row label="Chart type">
                      <Select value={selected.type} onValueChange={(v) => retype(selected.id, v as WType)}>
                        <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                        <SelectContent>{GROUPS.map((g) => <SelectGroup key={g.label}><SelectLabel>{g.label}</SelectLabel>{g.types.map((t) => <SelectItem key={t} value={t}>{TYPE_LABEL[t]}</SelectItem>)}</SelectGroup>)}</SelectContent>
                      </Select>
                    </Row>
                    {isBlock(selected.type) && <BlockSetup w={selected} patch={patch} notify={notify} />}
                    {USES_DIM.has(selected.type) && (
                      <Row label="Dimension">
                        <Select value={selected.dim} onValueChange={(v) => patch(selected.id, { dim: v as DimId })}>
                          <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                          <SelectContent>{DIMS.map((d) => <SelectItem key={d.id} value={d.id}>{d.label}</SelectItem>)}</SelectContent>
                        </Select>
                      </Row>
                    )}
                    {selected.type !== "multikpi" && !isBlock(selected.type) && <Row label="Metric">
                      <Select value={selected.metric} onValueChange={(v) => patch(selected.id, { metric: v as MetricId })}>
                        <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                        <SelectContent>{METRICS.map((m) => <SelectItem key={m.id} value={m.id}>{m.label}</SelectItem>)}</SelectContent>
                      </Select>
                    </Row>}
                    {!ds.published && ["area", "line", "bar"].includes(selected.type) && (selected.type !== "bar" || splitOf(selected).variant === "vertical") && (
                      <Row label="Split by">
                        <Select value={splitOf(selected).split ?? "none"} onValueChange={(v) => patch(selected.id, { split: v === "none" ? undefined : (v as SplitId), variant: splitOf(selected).variant })}>
                          <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">Nothing: one total</SelectItem>
                            {(["plan", "channel"] as SplitId[]).filter((s) => s !== selected.dim).map((s) => <SelectItem key={s} value={s}>{s === "plan" ? "Plan" : "Channel"}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </Row>
                    )}
                    {selected.type === "bar" && splitOf(selected).split && splitOf(selected).variant === "vertical" && (
                      <Row label="Arrange the parts">
                        <Select value={splitOf(selected).arrange} onValueChange={(v) => patch(selected.id, { arrange: v as "stacked" | "grouped", variant: "vertical" })}>
                          <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="stacked">Stacked: parts add up to the total</SelectItem>
                            <SelectItem value="grouped">Grouped: side by side</SelectItem>
                          </SelectContent>
                        </Select>
                      </Row>
                    )}
                    {!isBlock(selected.type) && (
                      <div className="space-y-4">
                        <div>
                          <Label className="text-xs text-muted-foreground">Style</Label>
                          <p className="mb-1.5 text-[11px] text-muted-foreground">What the chart shows. Pick one.</p>
                          <VariantGallery key={selected.type} w={selected} f={filters} onPick={(v) => patch(selected.id, { variant: v })} />
                        </div>
                        {selected.type !== "kpi" && (
                          <div className="rounded-lg border bg-muted/30 p-2.5">
                            <Label className="text-xs text-muted-foreground">Finish · part of the style</Label>
                            <p className="mb-2 text-[11px] text-muted-foreground">The look laid on top of the style you picked: colour, weight, texture. It never changes what the chart shows.</p>
                            <FinishPicker key={selected.type + selected.variant} w={selected} f={filters} onPick={(v) => patch(selected.id, { look: v })} />
                          </div>
                        )}
                      </div>
                    )}
                    {!isBlock(selected.type) && <FitCard w={selected} onPick={(t) => retype(selected.id, t)} />}
                    <SizeInfo w={selected} layout={layout} />
                  </TabsContent>
                  <TabsContent value="style" className="mt-4 space-y-4">
                    <Row label="Title"><Input value={selected.title} onChange={(e) => patch(selected.id, { title: e.target.value })} /></Row>
                    <div className="flex items-center justify-between"><Label htmlFor="st">Show title</Label><Switch id="st" checked={selected.showTitle} onCheckedChange={(v) => patch(selected.id, { showTitle: v })} /></div>
                    {selected.type !== "kpi" && <Sw id="lg" label="Legend" on={selected.legend} set={(v) => patch(selected.id, { legend: v })} />}
                    {selected.type === "kpi" && (
                      <>
                        <Row label="Compare with">
                          <Select value={selected.cmp ?? "prev"} onValueChange={(v) => patch(selected.id, { cmp: v })}>
                            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                            <SelectContent>{CMP.map((c) => <SelectItem key={c.id} value={c.id}>{perWord(c.label)}</SelectItem>)}</SelectContent>
                          </Select>
                        </Row>
                        <Row label="Goal is above the best month by">
                          <Select value={String(selected.goalPct ?? 8)} onValueChange={(v) => patch(selected.id, { goalPct: Number(v) })}>
                            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                            <SelectContent>{GOAL_STEPS.map((g) => <SelectItem key={g} value={String(g)}>{g}%</SelectItem>)}</SelectContent>
                          </Select>
                        </Row>
                        <Sw id="fn" label="Show the full number" on={!!selected.full} set={(v) => patch(selected.id, { full: v })} />
                      </>
                    )}
                    {["area", "line", "bar", "radar", "combo", "scatter", "histogram", "waterfall", "boxplot", "candle"].includes(selected.type) && <Sw id="gr" label="Gridlines" on={selected.grid} set={(v) => patch(selected.id, { grid: v })} />}
                    {["area", "line", "bar", "pie"].includes(selected.type) && <Sw id="lb" label="Data labels" on={selected.labels} set={(v) => patch(selected.id, { labels: v })} />}
                    {(selected.type === "area" || selected.type === "line" || selected.type === "histogram" || (selected.type === "bar" && ["vertical"].includes(selected.variant))) && (
                      <>
                        <Sw id="co" label="Callout on the peak" on={selected.callout} set={(v) => patch(selected.id, { callout: v })} />
                        <Sw id="av" label="Average line" on={selected.avg} set={(v) => patch(selected.id, { avg: v })} />
                      </>
                    )}
                    {selected.type === "bar" && ["vertical", "horizontal", "overlay"].includes(selected.variant) && (
                      <Row label="Sort">
                        <Select value={selected.sort ?? "default"} onValueChange={(v) => patch(selected.id, { sort: v })}>
                          <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                          <SelectContent>{[["default", "As the data comes"], ["high", "Largest first"], ["low", "Smallest first"], ["name", "A to Z"]].map(([i, l]) => <SelectItem key={i} value={i}>{l}</SelectItem>)}</SelectContent>
                        </Select>
                      </Row>
                    )}
                    {(["area", "line"].includes(selected.type) || (selected.type === "bar" && ["vertical", "horizontal", "overlay"].includes(selected.variant))) && <Sw id="tg" label="Target line" on={!!selected.target} set={(v) => patch(selected.id, { target: v })} />}
                    {(["area", "line", "bar"].includes(selected.type) && selected.variant !== "horizontal" && !splitOf(selected).split) && <Notes w={selected} onPatch={(o) => patch(selected.id, o)} />}
                    {selected.type === "line" && splitOf(selected).split && <Sw id="el" label="Name each line at its end" on={!!selected.endLabels} set={(v) => patch(selected.id, { endLabels: v })} />}
                    {selected.type === "line" && splitOf(selected).split && <Sw id="tl" label="Show the total line" on={!!selected.total} set={(v) => patch(selected.id, { total: v })} />}
                    {["bar", "pie", "lollipop"].includes(selected.type) && <Sw id="em" label="Highlight the largest, grey the rest" on={!!selected.emph} set={(v) => patch(selected.id, { emph: v })} />}
                    {["area", "line", "bar"].includes(selected.type) && <Sw id="ri" label="Detailed tooltip" on={selected.rich} set={(v) => patch(selected.id, { rich: v })} />}
                    <Row label="Colour">
                      <div className="flex gap-2">{[1, 2, 3, 4, 5].map((n) => (
                        <button key={n} aria-label={`Colour ${n}`} aria-pressed={selected.color === n} onClick={() => patch(selected.id, { color: n })}
                          className={`size-7 rounded-full border-2 border-background ring-1 ring-border ${selected.color === n ? "ring-2 ring-foreground" : ""}`} style={{ background: `var(--chart-${n})` }} />))}
                      </div>
                    </Row>
                  </TabsContent>
                </Tabs>
              </div>
            </ScrollArea>
          </aside>
        )}

        {/* flyout */}
        {flyOpen && (
          <div role="dialog" aria-label={flyTitle} className="absolute bottom-2 left-14 top-2 z-30 flex w-[304px] max-w-[calc(100%-4rem)] flex-col overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-xl animate-in fade-in slide-in-from-left-2 duration-200">
            <div className="flex items-center justify-between py-2 pl-4 pr-2"><h3 className="text-sm font-semibold">{flyTitle}</h3><Button variant="ghost" size="icon-sm" aria-label="Close panel" onClick={() => setFly(null)}><X className="size-4" /></Button></div>
            <ScrollArea className="min-h-0 flex-1">
              <div className="px-4 pb-4">
                {flyOpen === "data" && (
              <section>
                <p className="mb-1.5 truncate text-xs text-muted-foreground" title={dataName}>{dataName}</p>
                <div className="mb-3 flex flex-wrap gap-1.5"><Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => setImportOpen(true)}>Use my own data</Button>{!ds.sample && <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => applyData(SAMPLE)}>Back to sample</Button>}</div>
                <div className="space-y-3">
                  <div><div className="mb-1 text-xs font-medium">Dimensions <span className="font-normal text-muted-foreground">split the data</span></div>
                    <div className="flex flex-wrap gap-1.5">{DIMS.map((d) => <Field key={d.id} kind="dim" id={d.id} label={d.label} onUse={useField} />)}</div></div>
                  <div><div className="mb-1 text-xs font-medium">Metrics <span className="font-normal text-muted-foreground">are measured</span></div>
                    <div className="flex flex-wrap gap-1.5">{METRICS.map((m) => <Field key={m.id} kind="metric" id={m.id} label={m.label} onUse={useField} />)}</div></div>
                </div>
                <p className="mt-2 text-[11px] leading-snug text-muted-foreground">Select a widget, then click a field. Or drag a field onto any widget.</p>
              </section>
                )}
                {flyOpen === "add" && <WidgetPicker icons={ICONS} disabled={!canEdit} autoFocus onAdd={(t) => { add(t); setFly(null) }} />}
                {flyOpen === "style" && (
                  <div className="space-y-5">
                    <section>
                      <h4 className="mb-2 text-xs font-medium text-muted-foreground">Colours</h4>
                      <div className="grid grid-cols-2 gap-2">
                        {PALETTES.map((p) => (
                          <button key={p.id} type="button" aria-pressed={look.palette === p.id} onClick={() => setLook((l) => ({ ...l, palette: p.id }))} className="rounded-lg border p-2 text-left transition-colors hover:bg-accent aria-pressed:border-primary aria-pressed:ring-1 aria-pressed:ring-primary">
                            <span className="mb-1.5 flex gap-0.5">{paletteColors(p.id, dark).slice(0, 6).map((c, i) => <i key={i} className="h-4 flex-1 first:rounded-l-sm last:rounded-r-sm" style={{ background: c }} />)}</span>
                            <span className="text-xs font-medium">{p.name}</span>
                          </button>
                        ))}
                      </div>
                    </section>
                    <section>
                      <h4 className="mb-2 text-xs font-medium text-muted-foreground">Title size</h4>
                      <div role="radiogroup" aria-label="Title size" className="grid grid-cols-4 gap-2">
                        {TITLE_SIZES.map((t) => (
                          <button key={t.id} type="button" role="radio" aria-checked={look.titles === t.id} onClick={() => setLook((l) => ({ ...l, titles: t.id }))} className="rounded-md border px-1 py-2 text-xs transition-colors hover:bg-accent aria-checked:border-primary aria-checked:ring-1 aria-checked:ring-primary">{t.name}</button>
                        ))}
                      </div>
                    </section>
                    <section>
                      <h4 className="mb-2 text-xs font-medium text-muted-foreground">Fonts</h4>
                      <div className="space-y-2">
                        {PAIRS.map((p) => (
                          <button key={p.id} type="button" aria-pressed={look.fonts === p.id} onClick={() => setLook((l) => ({ ...l, fonts: p.id }))} className="block w-full rounded-lg border p-3 text-left transition-colors hover:bg-accent aria-pressed:border-primary aria-pressed:ring-1 aria-pressed:ring-primary">
                            <span className="block truncate text-base font-semibold leading-tight" style={{ fontFamily: p.head }}>Revenue by channel</span>
                            <span className="mt-1 block truncate text-xl font-semibold tabular-nums" style={{ fontFamily: p.body, fontVariantNumeric: "lining-nums tabular-nums" }}>$304.3K <span className="text-xs font-normal text-muted-foreground">up 3.0% on last month</span></span>
                            <span className="mt-1.5 block text-[11px] text-muted-foreground">{p.name}{p.with ? ` with ${p.with}` : " (default)"}</span>
                          </button>
                        ))}
                      </div>
                    </section>
                  </div>
                )}
                {flyOpen === "out" && (widgets.length === 0
                  ? <p className="py-6 text-center text-sm text-muted-foreground">No widgets yet.</p>
                  : widgets.map((w) => (
                    <button key={w.id} type="button" onClick={() => { setFly(null); if (canEdit) setSel(w.id) }} className="flex h-9 w-full items-center gap-3 rounded-md px-2 text-left text-sm hover:bg-accent">
                      {createElement(ICONS[w.type], { className: "size-4 shrink-0 text-muted-foreground" })}
                      <span className="min-w-0 flex-1 truncate">{w.title}</span><span className="text-xs text-muted-foreground">{TYPE_LABEL[w.type]}</span>
                    </button>
                  )))}
              </div>
            </ScrollArea>
          </div>
        )}
      </div>
      <AddDialog open={addOpen} onOpenChange={setAddOpen} icons={ICONS} onAdd={add} />
      {copiesOpen && <CopiesDialog open onOpenChange={(v) => { if (!v) setCopiesOpen(false) }} onPick={openCopy} current={snapshot()} />}
      <StartDialog open={startOpen} onOpenChange={(v) => (v ? setStartOpen(true) : closeStart())} onTemplate={useTemplate} onBlank={() => { load({ widgets: [], layout: [] }, "Untitled dashboard"); closeStart() }} onImport={() => { closeStart(); setImportOpen(true) }} dataName={dataName} />
      {renaming && ds.source && <RenameDialog only={renaming.only} source={ds.source} name={ds.name} onClose={() => setRenaming(false)} onSave={renameAll} />}
      <ImportDialog open={importOpen} onOpenChange={(v) => { setImportOpen(v); if (!v) setDraft(null) }} onUse={applyData} onFile={openFile} draft={draft} />
      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-[100] grid place-items-center bg-background/80 p-6 backdrop-blur-sm">
          <div className="grid h-full w-full place-items-center rounded-2xl border-2 border-dashed border-primary text-center">
            <div><p className="text-xl font-semibold">Drop your file to build a dashboard</p><p className="mt-1 text-sm text-muted-foreground">CSV, Excel or a zip of them. It stays in this browser.</p></div>
          </div>
        </div>
      )}
      {toast && (
        <div role="status" className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-lg border bg-popover px-4 py-2.5 text-sm text-popover-foreground shadow-lg">
          <span>{toast.msg}</span>
          {toast.check && <Button size="sm" variant="secondary" onClick={toast.check}>Check columns</Button>}
          {toast.undo && <Button size="sm" variant="secondary" onClick={typeof toast.undo === "function" ? toast.undo : () => { undo(); setToast(null) }}>Undo</Button>}
        </div>
      )}
    </div>
  )
}

function Notes({ w, onPatch }: { w: Widget; onPatch: (o: Partial<Widget>) => void }) {
  const keys = w.dim === "month" ? MONTHS : w.dim === "channel" ? CHANNELS : PLANS
  const pick = (label: string, val: string | undefined, key: keyof Widget) => (
    <Row label={label}>
      <Select value={val ?? "none"} onValueChange={(v) => onPatch({ [key]: v === "none" ? undefined : v } as Partial<Widget>)}>
        <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="none">None</SelectItem>{keys.map((k) => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
      </Select>
    </Row>
  )
  return (
    <div className="space-y-3 rounded-lg border p-3">
      <div className="text-xs font-medium">Annotation</div>
      <Row label="Note text"><Input value={w.note ?? ""} placeholder="e.g. Launch week" onChange={(e) => onPatch({ note: e.target.value || undefined })} /></Row>
      {pick("Note sits at", w.noteAt, "noteAt")}
      {pick("Shade from", w.shadeFrom, "shadeFrom")}
      {pick("Shade to", w.shadeTo, "shadeTo")}
    </div>
  )
}

function FitCard({ w, onPick }: { w: Widget; onPick: (t: WType) => void }) {
  const a = ADVICE[w.type], v = verdict(w), alt = v.level === "poor" ? suggest(w, 4) : suggest(w, 3)
  return (
    <div className="space-y-2 rounded-lg border bg-muted/30 p-3 text-xs" aria-live="polite">
      <div className="flex items-center gap-1.5 font-medium">
        {v.level === "good" ? <CheckCircle2 aria-hidden className="size-4 text-chart-3" /> : <AlertTriangle aria-hidden className="size-4 text-chart-4" />}
        {v.level === "good" ? "Good fit for this data" : "Weak fit for this data"}
      </div>
      <p className="text-muted-foreground">{v.note}</p>
      <p><span className="font-medium">Use it for: </span><span className="text-muted-foreground">{a.when}</span></p>
      <p><span className="font-medium">Avoid it for: </span><span className="text-muted-foreground">{a.avoid}</span></p>
      {alt.length > 0 && (
        <div>
          <div className="mb-1 font-medium">{v.level === "good" ? "Other good options" : "Try instead"}</div>
          <div className="flex flex-wrap gap-1.5">{alt.map((t) => <button key={t} onClick={() => onPick(t)} className="rounded-md border bg-background px-2 py-1 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">{TYPE_LABEL[t]}</button>)}</div>
        </div>
      )}
    </div>
  )
}

function Sw({ id, label, on, set }: { id: string; label: string; on: boolean; set: (v: boolean) => void }) {
  return <div className="flex items-center justify-between"><Label htmlFor={id}>{label}</Label><Switch id={id} checked={on} onCheckedChange={set} /></div>
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label className="text-xs text-muted-foreground">{label}</Label>{children}</div>
}

function SizeInfo({ w, layout }: { w: Widget; layout: LayoutItem[] }) {
  const li = layout.find((x) => x.i === w.id); const r = RULES[w.type]
  return (
    <div className="rounded-md border p-3 text-xs text-muted-foreground">
      <div className="font-medium text-foreground">Size {li?.w}×{li?.h} cells</div>
      <div>Allowed {r.minW}×{r.minH} to {r.maxW}×{r.maxH}. The editor stops the drag at these limits.</div>
    </div>
  )
}

function Field({ kind, id, label, onUse }: { kind: "dim" | "metric"; id: string; label: string; onUse: (kind: "dim" | "metric", id: string) => void }) {
  return (
    <button type="button" draggable onClick={() => onUse(kind, id)} onDragStart={(e) => e.dataTransfer.setData("text/field", JSON.stringify({ kind, id }))}
      title="Click to use on the selected widget, or drag onto a widget"
      className={`cursor-grab select-none rounded-md border px-2 py-1 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-ring active:cursor-grabbing ${kind === "dim" ? "border-chart-2/40 bg-chart-2/10 hover:bg-chart-2/20" : "border-chart-3/40 bg-chart-3/10 hover:bg-chart-3/20"}`}>
      {label}
    </button>
  )
}

function FilterPick({ label, options, value, onChange }: { label: string; options: string[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5">{label}: <span className={value.length ? "font-semibold" : "font-normal text-muted-foreground"}>{value.length ? `${value.length} selected` : "All"}</span><ChevronDown className="size-3.5 opacity-60" /></Button>
      </PopoverTrigger>
      <PopoverContent className="w-52 p-0" align="start">
        <Command>
          <CommandInput placeholder={`Find ${label.toLowerCase()}…`} />
          <CommandList>
            <CommandEmpty>No match.</CommandEmpty>
            <CommandGroup>
              {options.map((o) => (
                <CommandItem key={o} value={o} onSelect={() => onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o])}>
                  <Checkbox checked={value.includes(o)} className="pointer-events-none" />{o}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

export default App
