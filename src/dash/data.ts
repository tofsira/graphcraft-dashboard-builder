// The dashboard reads one dataset at a time. The sample is built in; setDataset swaps in the person's own.
// Fixed slots keep every chart working: month = time, channel = first category, plan = second category.
import type { Dataset, DimInfo, DRow, MetricInfo } from "./dataset"

export type Row = DRow
export type DimId = string
export type MetricId = string

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function sampleDataset(): Dataset {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
  const channels = ["Search", "Social", "Referral", "Email", "Ads", "Direct"]
  const plans = ["Free", "Team", "Business", "Enterprise"]
  const chBase = [5600, 3900, 3000, 2100, 1600, 1400], planShare = [0.46, 0.31, 0.16, 0.07], arpu = [0, 9, 29, 99]
  const r = rng(49), rows: DRow[] = []
  months.forEach((month, mi) => channels.forEach((channel, ci) => plans.forEach((plan, pi) => {
    const grow = 1 + mi * (ci === 3 ? 0.03 : ci === 4 ? 0.04 : 0.075)
    const users = Math.round(chBase[ci] * planShare[pi] * grow * (0.92 + r() * 0.16) * 0.7)
    rows.push({
      month, mi, channel, plan, users,
      sessions: Math.round(users * (7 + r() * 3)),
      revenue: Math.round(users * arpu[pi] * (0.95 + r() * 0.1)),
      signups: Math.round(users * (0.07 + r() * 0.03)),
    })
  })))
  return {
    name: "Sample data: product growth", rows, periods: months, hasTime: true, grain: "month", sample: true, notes: [], left: [],
    cat1: channels, cat2: plans,
    dims: [{ id: "month", label: "Month", kind: "time" }, { id: "channel", label: "Channel", kind: "cat" }, { id: "plan", label: "Plan", kind: "cat" }],
    metrics: [
      { id: "users", label: "Active users", unit: "count" }, { id: "sessions", label: "Sessions", unit: "count" },
      { id: "revenue", label: "Revenue", unit: "currency" }, { id: "signups", label: "Signups", unit: "count" },
    ],
  }
}

export const SAMPLE: Dataset = sampleDataset()
/** The sample's own month names, for the made-up stories (roadmap, forecast) that are not tied to the data. */
export const SAMPLE_MONTH_NAMES = SAMPLE.periods

/* ----- current dataset: live bindings, read inside functions, never at module load ----- */
let cur: Dataset = SAMPLE
export let ROWS: DRow[] = cur.rows
export let MONTHS: string[] = cur.periods
export let CHANNELS: string[] = cur.cat1
export let PLANS: string[] = cur.cat2
export let DIMS: DimInfo[] = cur.dims
export let METRICS: MetricInfo[] = cur.metrics

export function setDataset(d: Dataset) {
  cur = d; ROWS = d.rows; MONTHS = d.periods; CHANNELS = d.cat1; PLANS = d.cat2; DIMS = d.dims; METRICS = d.metrics
}
export const getDataset = () => cur
export const isSample = () => !!cur.sample
/** names from the person's own file can be rewritten; the built-in sample's cannot */
export const canRename = (name: string) => !cur.sample && !!cur.source && name !== "Other"
export const askRename = (name: string) => window.dispatchEvent(new CustomEvent("gc-rename", { detail: name }))
export const hasTime = () => cur.hasTime
export const hasDim = (id: DimId) => cur.dims.some((d) => d.id === id)
export const isTimeDim = (d: DimId) => d === "month" && cur.hasTime
/** How many categories the data really has (0 means a single "All"). */
export const catCount = () => cur.dims.filter((d) => d.kind === "cat").length
/** First dimension that is not time, for charts that cannot use a time axis. */
export const firstCat = (): DimId => cur.dims.find((d) => d.kind === "cat")?.id ?? "channel"
export const metricAt = (i: number): MetricId => cur.metrics[Math.min(i, cur.metrics.length - 1)]?.id ?? "users"

/** the row field holding this number's target, when the data has one */
export const targetOf = (m: MetricId): MetricId | undefined => cur.metrics.find((x) => x.id === m)?.target as MetricId | undefined
/** what the target is called, lower case for running text: "budget", "sales target" */
export const goalWord = (m: MetricId) => cur.metrics.find((x) => x.id === m)?.targetLabel?.toLowerCase() ?? "goal"
export const targetedMetrics = () => cur.metrics.filter((m) => m.target).map((m) => m.id as MetricId)
export const metricLabel = (m: MetricId) => cur.metrics.find((x) => x.id === m)?.label ?? m
export const dimLabel = (d: DimId) => cur.dims.find((x) => x.id === d)?.label ?? (d === "month" ? "Time" : d === "channel" ? "Category" : d === "plan" ? "Group" : d)
export const metricUnit = (m: MetricId) => cur.metrics.find((x) => x.id === m)?.unit ?? "count"

export type Filters = { months: number; channels: string[]; plans: string[] }
/** Number of periods on the time axis. */
export const nPeriods = () => cur.periods.length
export const periodsOf = (f: Filters) => cur.periods.slice(Math.max(cur.periods.length - f.months, 0))
export const defaultFilters = (): Filters => ({ months: Math.min(12, Math.max(cur.periods.length, 1)), channels: [], plans: [] })

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 })
export const fmt = (m: MetricId, v: number) => (!Number.isFinite(v) ? "–" : metricUnit(m) === "currency" ? "$" + compact.format(v) : compact.format(v))

/** rows the filters keep; with a number named, only rows that have it (a page of several tables holds them all) */
export function filtered(f: Filters, metric?: MetricId) {
  const from = cur.periods.length - f.months
  return cur.rows.filter((r) => r.mi >= from && (metric === undefined || r[metric] !== undefined) && (f.channels.length === 0 || f.channels.includes(r.channel)) && (f.plans.length === 0 || f.plans.includes(r.plan)))
}

export const isMean = (m: MetricId) => !!cur.metrics.find((x) => x.id === m)?.mean
export function aggregate(f: Filters, dim: DimId, metric: MetricId) {
  const map = new Map<string, number>(), n = new Map<string, number>()
  for (const r of filtered(f, metric)) { map.set(r[dim], (map.get(r[dim]) ?? 0) + (r[metric] ?? 0)); n.set(r[dim], (n.get(r[dim]) ?? 0) + 1) }
  const rows = [...map.entries()].map(([key, value]) => ({ key, value: isMean(metric) ? value / n.get(key)! : value }))
  if (isTimeDim(dim)) rows.sort((a, b) => cur.periods.indexOf(a.key) - cur.periods.indexOf(b.key))
  else if (!cur.published) rows.sort((a, b) => b.value - a.value)
  return rows
}

export function total(f: Filters, metric: MetricId) {
  const rows = filtered(f, metric), sum = rows.reduce((s, r) => s + (r[metric] ?? 0), 0)
  return isMean(metric) ? sum / Math.max(rows.length, 1) : sum
}

// last period vs the one before, for the KPI delta
export function delta(f: Filters, metric: MetricId) {
  const s = aggregate(f, "month", metric)
  if (s.length < 2) return { last: s[0]?.value ?? 0, pct: 0 }
  const last = s[s.length - 1].value, prev = s[s.length - 2].value
  return { last, pct: prev ? ((last - prev) / prev) * 100 : 0 }
}
